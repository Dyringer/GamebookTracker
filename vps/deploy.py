#!/usr/bin/env python3
"""Deploys this project's vps/ folder to the VPS.

    python vps/deploy.py              pack, upload, install
    python vps/deploy.py --dry-run    pack only and list what would be deployed
    python vps/deploy.py --out x.tgz  also save the package

vps/ layout:
    vps.conf      NAME=<app> (required), DEPLOY_CONF=<connection file relative to vps/>
                  (required to upload), PORT=<internal port>, VERSION=<x> or
                  VERSION_FILE=<file relative to vps/> (shown in sysinfo), any other KEY=value
    root/         files deployed to the same paths on the VPS
    include.list  optional "<source relative to vps/>  <path under root/>" lines,
                  for build outputs that live elsewhere in the project
    install.sh    optional hook, sourced by vpslib.sh as root on the VPS

{{KEY}} in config files and scripts is replaced with the vps.conf value.

Connection settings come from the DEPLOY_CONF file (server/core/deploy.conf):
    SSH_HOST, SSH_PORT, SSH_USER, REMOTE_DIR, and optional files relative to it:
    SSH_KEY, PASSWORD_FILE (ssh fallback and sudo, asked for if missing),
    KNOWN_HOSTS (instead of ~/.ssh/known_hosts)

Shared file: the original is server/core/vps-tools/deploy.py, every project's vps/
has a copy (server/core/scripts/sync_tools.py). Standard library only.
"""

import argparse
import getpass
import io
import os
import platform
import re
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
NAME_RE = re.compile(r"[a-z][a-z0-9-]*")
PLACEHOLDER_RE = re.compile(r"\{\{([A-Z_][A-Z0-9_]*)\}\}")
SKIP_NAMES = {"__pycache__", ".DS_Store", ".gitkeep", "Thumbs.db"}
SKIP_SUFFIXES = {".pyc", ".pyo"}
# CRLF -> LF for these (a script with \r\n fails on the VPS in odd ways);
# {{KEY}} is replaced only in the TEMPLATE ones, so built web pages stay byte-exact.
TEXT_SUFFIXES = {".conf", ".sh", ".py", ".txt", ".ini", ".service", ".env", ".list"}
TEMPLATE_SUFFIXES = {".conf", ".sh", ".ini", ".service", ".env"}
PC_ONLY_KEYS = {"DEPLOY_CONF", "VERSION_FILE"}


class DeployError(Exception):
    pass


def read_kv(path: Path) -> dict[str, str]:
    values = {}
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, sep, value = line.partition("=")
        if not sep or not re.fullmatch(r"[A-Z_][A-Z0-9_]*", key.strip()):
            raise DeployError(f"{path}:{n}: expected KEY=value")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        values[key.strip()] = value
    return values


@dataclass
class Bundle:
    name: str
    port: str
    version: str
    source: Path
    deploy_conf: Path | None
    manifest: list[str]
    data: bytes  # tar.gz


def _is_script(data: bytes) -> bool:
    return data.startswith(b"#!")


def _prepare(rel: str, data: bytes, conf: dict[str, str]) -> bytes:
    suffix = Path(rel).suffix
    if _is_script(data) or suffix in TEXT_SUFFIXES:
        data = data.replace(b"\r\n", b"\n")
    if _is_script(data) or suffix in TEMPLATE_SUFFIXES:
        text = data.decode("utf-8")

        def sub(m: re.Match) -> str:
            if m.group(1) not in conf:
                raise DeployError(f"{rel}: {{{{{m.group(1)}}}}} is not set in vps.conf")
            return conf[m.group(1)]

        data = PLACEHOLDER_RE.sub(sub, text).encode("utf-8")
    return data


def _collect(vps_dir: Path) -> dict[str, Path]:
    """root/ files plus include.list entries, keyed by path under root/."""
    files: dict[str, Path] = {}
    root = vps_dir / "root"
    if root.is_dir():
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = sorted(d for d in dirnames if d not in SKIP_NAMES)
            for fn in sorted(filenames):
                if fn in SKIP_NAMES or Path(fn).suffix in SKIP_SUFFIXES:
                    continue
                p = Path(dirpath, fn)
                files[p.relative_to(root).as_posix()] = p

    include = vps_dir / "include.list"
    if include.is_file():
        for n, line in enumerate(include.read_text(encoding="utf-8").splitlines(), 1):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = line.split()
            if len(parts) != 2:
                raise DeployError(f"{include}:{n}: expected '<source> <path under root/>'")
            src, dest = (vps_dir / parts[0]).resolve(), parts[1].strip("/")
            if not src.is_file():
                raise DeployError(f"{include}:{n}: {src} not found (build the project first?)")
            if dest in files:
                raise DeployError(f"{include}:{n}: {dest} is also in root/")
            files[dest] = src

    for rel in files:
        if re.search(r"\s", rel):
            raise DeployError(f"no whitespace allowed in deployed paths: {rel!r}")
    return files


def _git_info(path: Path) -> str:
    try:
        rev = subprocess.run(["git", "-C", str(path), "rev-parse", "--short", "HEAD"],
                             capture_output=True, text=True, check=True).stdout.strip()
        dirty = subprocess.run(["git", "-C", str(path), "status", "--porcelain"],
                               capture_output=True, text=True, check=True).stdout.strip()
        return rev + ("-dirty" if dirty else "")
    except (OSError, subprocess.CalledProcessError):
        return "-"


def pack(vps_dir: Path) -> Bundle:
    vps_dir = vps_dir.resolve()
    conf_path = vps_dir / "vps.conf"
    if not conf_path.is_file():
        raise DeployError(f"{conf_path} not found")
    conf = read_kv(conf_path)
    name, port = conf.get("NAME", ""), conf.get("PORT", "")
    if not NAME_RE.fullmatch(name):
        raise DeployError(f"{conf_path}: NAME must match {NAME_RE.pattern}")
    if port and not port.isdigit():
        raise DeployError(f"{conf_path}: PORT must be a number")
    version = conf.get("VERSION", "")
    if not version and conf.get("VERSION_FILE"):
        version_file = (vps_dir / conf["VERSION_FILE"]).resolve()
        if not version_file.is_file():
            raise DeployError(f"{conf_path}: VERSION_FILE {version_file} not found")
        version = version_file.read_text(encoding="utf-8").strip()
    deploy_conf = (vps_dir / conf["DEPLOY_CONF"]).resolve() if conf.get("DEPLOY_CONF") else None

    entries: dict[str, bytes] = {}
    files = _collect(vps_dir)
    for rel, src in files.items():
        entries["root/" + rel] = _prepare(rel, src.read_bytes(), conf)
    manifest = sorted(files)

    if (vps_dir / "install.sh").is_file():
        entries["install.sh"] = _prepare("install.sh", (vps_dir / "install.sh").read_bytes(), conf)
    entries["vpslib.sh"] = (TOOLS_DIR / "vpslib.sh").read_bytes().replace(b"\r\n", b"\n")
    entries["vps.conf"] = "".join(f"{k}={shlex.quote(v)}\n" for k, v in conf.items()
                                  if k not in PC_ONLY_KEYS).encode()
    entries["MANIFEST"] = "".join(f + "\n" for f in manifest).encode()
    entries["INFO"] = (
        f"name={name}\nversion={version or '-'}\nsource={vps_dir.parent.name}\ngit={_git_info(vps_dir)}\n"
        f"packed={time.strftime('%Y-%m-%d %H:%M:%S')}\nby={getpass.getuser()}@{platform.node()}\n"
    ).encode()

    buf = io.BytesIO()
    now = int(time.time())
    with tarfile.open(fileobj=buf, mode="w:gz", format=tarfile.PAX_FORMAT) as tar:
        dirs = set()
        for p in entries:
            parent = Path(p).parent
            while parent != Path("."):
                dirs.add(parent.as_posix())
                parent = parent.parent
        for d in sorted(dirs):
            info = tarfile.TarInfo(d)
            info.type, info.mode, info.mtime = tarfile.DIRTYPE, 0o755, now
            tar.addfile(info)
        for path, data in sorted(entries.items()):
            info = tarfile.TarInfo(path)
            info.size, info.mtime = len(data), now
            info.mode = 0o755 if _is_script(data) else 0o644
            tar.addfile(info, io.BytesIO(data))
    return Bundle(name, port, version, vps_dir, deploy_conf, manifest, buf.getvalue())


# ---- remote -------------------------------------------------------------------

def load_config(path: Path) -> dict[str, str]:
    if not path.is_file():
        raise DeployError(f"{path} not found")
    cfg = read_kv(path)
    missing = [k for k in ("SSH_HOST", "SSH_PORT", "SSH_USER", "REMOTE_DIR") if not cfg.get(k)]
    if missing:
        raise DeployError(f"{path}: missing {', '.join(missing)}")
    for key in ("SSH_KEY", "PASSWORD_FILE", "KNOWN_HOSTS"):
        if cfg.get(key):
            cfg[key] = str((path.parent / cfg[key]).resolve())
    return cfg


def _ssh_binary() -> str:
    # Windows' own OpenSSH runs .cmd askpass helpers and checks key ACLs the Windows way.
    win = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "OpenSSH" / "ssh.exe"
    if os.name == "nt" and win.is_file():
        return str(win)
    found = shutil.which("ssh")
    if not found:
        raise DeployError("ssh not found")
    return found


class Remote:
    def __init__(self, cfg: dict[str, str]):
        self.cfg = cfg
        self.password_file = Path(cfg["PASSWORD_FILE"]) if cfg.get("PASSWORD_FILE") else None
        if self.password_file and not self.password_file.is_file():
            self.password_file = None
        self._tmp = tempfile.TemporaryDirectory(prefix="vps-deploy-")
        self.cmd = [_ssh_binary(), "-p", cfg["SSH_PORT"],
                    "-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=15"]
        if cfg.get("KNOWN_HOSTS"):
            self.cmd += ["-o", f"UserKnownHostsFile={Path(cfg['KNOWN_HOSTS']).as_posix()}"]
        if cfg.get("SSH_KEY") and Path(cfg["SSH_KEY"]).is_file():
            key = Path(cfg["SSH_KEY"])
            if os.name != "nt":
                # ssh refuses keys others can read; files on Windows drives under WSL always look 0777.
                key = Path(self._tmp.name, "key")
                key.write_bytes(Path(cfg["SSH_KEY"]).read_bytes())
                key.chmod(0o600)
            self.cmd += ["-i", str(key), "-o", "IdentitiesOnly=yes"]
        self.cmd.append(f"{cfg['SSH_USER']}@{cfg['SSH_HOST']}")
        self.env = os.environ.copy()
        if self.password_file:
            # Password login as a fallback for the key: ssh asks this script.
            if os.name == "nt":
                helper = Path(self._tmp.name, "askpass.cmd")
                helper.write_text(f'@"{sys.executable}" "{TOOLS_DIR / "deploy.py"}" --askpass\r\n')
            else:
                helper = Path(self._tmp.name, "askpass")
                helper.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{TOOLS_DIR / "deploy.py"}" --askpass\n')
                helper.chmod(0o700)
            self.env.update(SSH_ASKPASS=str(helper), SSH_ASKPASS_REQUIRE="force",
                            VPS_PASSWORD_FILE=str(self.password_file))

    def close(self) -> None:
        self._tmp.cleanup()

    def run(self, command: str, stdin: bytes = b"") -> None:
        result = subprocess.run(self.cmd + [command], input=stdin, env=self.env)
        if result.returncode != 0:
            raise DeployError(f"remote command failed ({result.returncode})")

    def sudo_password(self) -> str:
        if self.password_file:
            return self.password_file.read_text(encoding="utf-8").strip("\r\n")
        return getpass.getpass(f"sudo password for {self.cfg['SSH_USER']}@{self.cfg['SSH_HOST']}: ")


def deploy(bundles: list[Bundle], deploy_conf: Path) -> None:
    """Uploads all bundles in one package and installs them in list order."""
    cfg = load_config(deploy_conf)
    remote = Remote(cfg)
    try:
        base = cfg["REMOTE_DIR"].rstrip("/")
        stages = [f"{base}/.incoming/{b.name}" for b in bundles]

        outer = io.BytesIO()
        with tarfile.open(fileobj=outer, mode="w") as tar:
            for b in bundles:
                info = tarfile.TarInfo(f"{b.name}.tar.gz")
                info.size, info.mtime = len(b.data), int(time.time())
                tar.addfile(info, io.BytesIO(b.data))

        print(f"==> Uploading {', '.join(b.name for b in bundles)} ({len(outer.getvalue()) // 1024} KiB)")
        unpack = ["set -e", 't="$(mktemp -d)"', 'trap \'rm -rf "$t"\' EXIT', 'tar -xf - -C "$t"']
        for b, stage in zip(bundles, stages):
            unpack += [f"rm -rf {shlex.quote(stage)}", f"mkdir -p {shlex.quote(stage)}",
                       f'tar -xzf "$t/{b.name}.tar.gz" -C {shlex.quote(stage)}']
        remote.run("; ".join(unpack), outer.getvalue())

        print("==> Installing (sudo)")
        install = "; ".join(f"sh {shlex.quote(stage)}/vpslib.sh </dev/null || exit 1" for stage in stages)
        remote.run(f"sudo -S -p '' sh -c {shlex.quote(install)}",
                   (remote.sudo_password() + "\n").encode())
        print(f"==> Deployed {', '.join(b.name for b in bundles)}")
    finally:
        remote.close()


def describe(b: Bundle) -> str:
    lines = [f"{b.name}{f' {b.version}' if b.version else ''}"
             f"{f' (port {b.port})' if b.port else ''} from {b.source}, "
             f"{len(b.data) // 1024} KiB packed"]
    lines += [f"    /{f}" for f in b.manifest]
    return "\n".join(lines)


def main() -> int:
    if sys.argv[1:2] == ["--askpass"]:  # called by ssh through the askpass helper
        print(Path(os.environ["VPS_PASSWORD_FILE"]).read_text(encoding="utf-8").strip("\r\n"))
        return 0

    parser = argparse.ArgumentParser(description="Deploy this vps/ folder to the VPS.")
    parser.add_argument("--dry-run", action="store_true", help="pack only, list files")
    parser.add_argument("--out", type=Path, help="also write the package to this file")
    args = parser.parse_args()

    try:
        bundle = pack(Path(__file__).resolve().parent)
        print(describe(bundle))
        if args.out:
            args.out.write_bytes(bundle.data)
            print(f"==> Wrote {args.out}")
        if not args.dry_run:
            if not bundle.deploy_conf:
                raise DeployError("vps.conf: DEPLOY_CONF is not set")
            deploy([bundle], bundle.deploy_conf)
    except DeployError as e:
        print(f"!!! {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
