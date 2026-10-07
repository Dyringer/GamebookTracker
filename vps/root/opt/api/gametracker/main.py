import re
import tempfile
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import PlainTextResponse

DATA_DIR = Path("/opt/www/gametracker-data")
KEY_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")
MAX_BODY_BYTES = 5 * 1024 * 1024  # 5MB, generous for saves that run tens-to-low-hundreds of KB

app = FastAPI()


def key_path(key: str) -> Path:
    if not KEY_PATTERN.match(key):
        raise HTTPException(status_code=400, detail="Invalid key")
    return DATA_DIR / f"{key}.json"


@app.get("/kv/{key}", response_class=PlainTextResponse)
def get_value(key: str):
    path = key_path(key)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Not found")
    return path.read_text(encoding="utf-8")


@app.put("/kv/{key}", response_class=PlainTextResponse)
async def set_value(key: str, request: Request):
    path = key_path(key)
    body = await request.body()
    if len(body) > MAX_BODY_BYTES:
        raise HTTPException(status_code=413, detail="Payload too large")

    text = body.decode("utf-8")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(dir=DATA_DIR, prefix=".tmp-")
    try:
        with open(fd, "w", encoding="utf-8") as f:
            f.write(text)
        Path(tmp_path).replace(path)
    finally:
        Path(tmp_path).unlink(missing_ok=True)

    return "ok"


@app.delete("/kv/{key}", response_class=PlainTextResponse)
def delete_value(key: str):
    path = key_path(key)
    path.unlink(missing_ok=True)
    return "ok"
