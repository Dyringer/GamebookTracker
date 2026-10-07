#!/bin/sh
# Installs one uploaded package on the VPS. Run as root (deploy.py does it via sudo):
#   sh /home/frog/vps/.incoming/<name>/vpslib.sh
#
# Moves the package to /home/frog/vps/<name>, links every file of its root/
# into /, removes links the previous install had and this one doesn't, runs
# the project's install.sh hook, then checks and reloads nginx. If the nginx
# check fails, the previous install comes back.
#
# Shared file: the original is server/core/vps-tools/vpslib.sh, every project's
# vps/ has a copy (server/core/scripts/sync_tools.py).
set -eu

STAGE="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
VPS_ROOT="$(dirname -- "$(dirname -- "$STAGE")")"

. "$STAGE/vps.conf"
PORT="${PORT:-}"
APP_DIR="$VPS_ROOT/$NAME"
OLD="$VPS_ROOT/.old-$NAME"

log() { echo "==> [$NAME] $*"; }
die() { echo "!!! [$NAME] $*" >&2; exit 1; }

# ---- helpers for install.sh hooks ------------------------------------------

# ensure_user <name>: system user + group, no shell, no home, no sudo.
ensure_user() {
    id "$1" >/dev/null 2>&1 && return 0
    log "creating system user $1"
    addgroup -S "$1"
    adduser -S -D -H -G "$1" -s /sbin/nologin "$1"
}

# add_to_group <user> <group>
add_to_group() {
    id -nG "$1" | tr ' ' '\n' | grep -Fxq "$2" || addgroup "$1" "$2"
}

# data_dir <path> <owner>: app data, lives outside the package so deploys never touch it.
data_dir() {
    mkdir -p "$1"
    chown -R "$2:$2" "$1"
}

# restart_service <service>: enable in the default runlevel and (re)start.
restart_service() {
    rc-update add "$1" default >/dev/null 2>&1 || true
    if rc-service "$1" status >/dev/null 2>&1; then
        rc-service "$1" restart
    else
        rc-service "$1" start
    fi
}

# require_htpasswd <name>: logins are created by hand on the VPS, never deployed.
require_htpasswd() {
    [ -f "/etc/nginx/htpasswd/$1.htpasswd" ] && return 0
    die "missing /etc/nginx/htpasswd/$1.htpasswd, create it on the VPS: sudo htpasswd -c /etc/nginx/htpasswd/$1.htpasswd <user>"
}

# setup_api: FastAPI/uvicorn backend in /opt/api/$NAME, run as user $NAME by the
# OpenRC service $NAME-api. The venv lives outside the package (/opt/api/$NAME-venv).
setup_api() {
    _venv="/opt/api/$NAME-venv"
    ensure_user "$NAME"
    if [ ! -x "$_venv/bin/python" ]; then
        command -v python3 >/dev/null 2>&1 || apk add --no-cache python3 py3-pip
        log "creating venv $_venv"
        mkdir -p "$_venv"
        chown "$NAME:$NAME" "$_venv"
        sudo -u "$NAME" python3 -m venv "$_venv"
    fi
    chown -R "$NAME:$NAME" "$_venv"
    log "installing Python requirements"
    sudo -u "$NAME" "$_venv/bin/pip" install --quiet -r "/opt/api/$NAME/requirements.txt"
    touch "/var/log/$NAME-api.log"
    chown "$NAME:$NAME" "/var/log/$NAME-api.log"
    restart_service "$NAME-api"
}

# ---- linking ----------------------------------------------------------------

# mkdir -p that also replaces directory symlinks left by the old
# /home/frog/mikrus-config setup (e.g. /opt/www/gametracker -> repo dir).
ensure_dir_path() {
    _p=""
    for _c in $(echo "$1" | tr '/' ' '); do
        _p="$_p/$_c"
        if [ -L "$_p" ]; then
            case "$(readlink "$_p")" in
                "$(dirname -- "$VPS_ROOT")"/*) log "replacing old link $_p"; rm "$_p" ;;
                *) [ -d "$_p" ] && continue; die "$_p is a symlink, expected a directory" ;;
            esac
        fi
        [ -d "$_p" ] || mkdir "$_p"
    done
}

# link_files <manifest>: /<file> -> /home/frog/vps/<name>/root/<file>
link_files() {
    while IFS= read -r f; do
        [ -n "$f" ] || continue
        dest="/$f"
        ensure_dir_path "$(dirname -- "$dest")"
        if [ -L "$dest" ]; then
            case "$(readlink "$dest")" in
                "$APP_DIR"/*) ;;
                "$VPS_ROOT"/*) die "$dest belongs to another app: $(readlink "$dest")" ;;
            esac
        elif [ -e "$dest" ]; then
            log "keeping existing $dest as $dest.vps-orig"
            mv "$dest" "$dest.vps-orig"
        fi
        ln -sfn "$APP_DIR/root/$f" "$dest"
    done < "$1"
}

# unlink_stale <old manifest> <new manifest>: drop our links for files that
# are gone, plus directories left empty by that.
unlink_stale() {
    [ -f "$1" ] || return 0
    while IFS= read -r f; do
        [ -n "$f" ] || continue
        grep -Fxq -- "$f" "$2" && continue
        dest="/$f"
        if [ -L "$dest" ] && [ "$(readlink "$dest")" = "$APP_DIR/root/$f" ]; then
            log "removing $dest"
            rm "$dest"
            d="$(dirname -- "$dest")"
            while [ "$d" != / ] && rmdir "$d" 2>/dev/null; do d="$(dirname -- "$d")"; done
        fi
    done < "$1"
}

# Back to the previous install (or nothing) after a failed nginx test.
revert() {
    log "nginx config test failed, restoring the previous install"
    if [ -f "$OLD/MANIFEST" ]; then
        unlink_stale "$APP_DIR/MANIFEST" "$OLD/MANIFEST"
    else
        unlink_stale "$APP_DIR/MANIFEST" /dev/null
    fi
    rm -rf "$APP_DIR"
    if [ -d "$OLD" ]; then
        mv "$OLD" "$APP_DIR"
        link_files "$APP_DIR/MANIFEST"
    fi
    die "deploy failed, nginx config is unchanged"
}

nginx_test() {
    command -v nginx >/dev/null 2>&1 || return 0
    nginx -t 2>&1 || revert
}

# ---- install ----------------------------------------------------------------

[ "$(id -u)" = 0 ] || die "run as root: sudo sh $0"

if [ "$NAME" != base ] && [ ! -f "$VPS_ROOT/base/vps.conf" ]; then
    die "base is not deployed yet, deploy server/core/vps first"
fi

if [ -n "$PORT" ]; then
    for c in "$VPS_ROOT"/*/vps.conf; do
        [ -f "$c" ] || continue
        other="$(NAME=; PORT=; . "$c"; echo "${NAME}:${PORT}")"
        if [ "${other%%:*}" != "$NAME" ] && [ "${other#*:}" = "$PORT" ]; then
            die "port $PORT is already used by ${other%%:*}"
        fi
    done
fi

# An interrupted earlier deploy may have left only the parked copy.
if [ ! -d "$APP_DIR" ] && [ -d "$OLD" ]; then
    mv "$OLD" "$APP_DIR"
fi

log "installing package packed $(sed -n 's/^packed=//p' "$STAGE/INFO")"
# Root-owned, so files linked into /etc can only be changed through sudo.
chown -R root:root "$STAGE"
chmod 755 "$VPS_ROOT"
rm -rf "$OLD"
if [ -d "$APP_DIR" ]; then
    mv "$APP_DIR" "$OLD"
fi
mv "$STAGE" "$APP_DIR"

link_files "$APP_DIR/MANIFEST"
if [ -f "$OLD/MANIFEST" ]; then
    unlink_stale "$OLD/MANIFEST" "$APP_DIR/MANIFEST"
fi
nginx_test

if [ -f "$APP_DIR/install.sh" ]; then
    log "running install.sh"
    cd "$APP_DIR"
    . "$APP_DIR/install.sh"
fi

if command -v nginx >/dev/null 2>&1; then
    nginx_test
    rc-update add nginx default >/dev/null 2>&1 || true
    if rc-service nginx status >/dev/null 2>&1; then
        rc-service nginx reload
    else
        rc-service nginx start
    fi
fi

rm -rf "$OLD"
log "done"
