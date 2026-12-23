"""Build a clean store upload from an explicit list of runtime files."""
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "manifest.json").read_text())
files = ["manifest.json", "service-worker.js", "content.js", "content.css",
         "providers.js", "popup.html", "popup.js", "popup.css",
         "icons/16.png", "icons/32.png", "icons/48.png", "icons/128.png"]
payload = {}
for name in files:
    data = (root / name).read_bytes()
    if re.search(rb"config\.local\.js|sk-(?:or-v1|proj|svcacct)-[A-Za-z0-9_-]{12,}|AIza[\w-]{35}|AQ\.[\w.-]{20,}", data):
        raise SystemExit(f"Refusing to package possible local credentials in {name}")
    payload[name] = data

archive = root / "dist" / f"natural-reader-{manifest['version']}.zip"
archive.parent.mkdir(exist_ok=True)
with ZipFile(archive, "w", compression=ZIP_DEFLATED) as release:
    for name, data in payload.items():
        release.writestr(name, data)
print(archive)
