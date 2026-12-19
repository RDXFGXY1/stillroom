"""Build only the localhost page. Never package the EXE, tools, or personal files."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("version")
parser.add_argument("--minimum-launcher", required=True)
parser.add_argument("--change", required=True, action="append")
args = parser.parse_args()
for value in [args.version, args.minimum_launcher]:
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]+){0,3}", value) or max(map(int, value.split("."))) > 65535:
        parser.error("Use a numeric version like 3.0.1")
if len(args.change) > 30 or any(not line.strip() or len(line)>1000 for line in args.change):
    parser.error("Provide up to 30 short release notes")

out = root / "docs" / "updates"
out.mkdir(exist_ok=True)
archive = out / f"web-{args.version}.zip"
manifest = json.loads((root / "manifest.json").read_text(encoding="utf8"))
manifest["version"] = args.version
html = (root / "index.html").read_text(encoding="utf8").replace(
    "<head>", f'<head>\n  <meta name="stillroom-desktop" content="{args.version}">', 1)
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as package:
    package.writestr("manifest.json", json.dumps(manifest))
    package.writestr("index.html", html)
    package.write(root / "launcher/pip.ico", "favicon.ico")
    for name in ("icon-16.png", "icon-48.png", "icon-128.png", "update-config.json"):
        package.write(root / name, name)
    for folder, types in {"js":{".js"}, "css":{".css"}, "fonts":{".woff2",".ttf",".txt"},
                          "assets":{".svg",".png",".jpg",".ico",".webp"}}.items():
        for file in sorted((root / folder).rglob("*")):
            if file.is_file() and file.suffix.lower() in types and not file.is_symlink():
                package.write(file, file.relative_to(root).as_posix())
    for name in ("vendor/js-yaml.min.js", "vendor/js-yaml-LICENSE"):
        package.write(root / name, name)
record = dict(version=args.version, minimumLauncher=args.minimum_launcher, changes=args.change,
              size=archive.stat().st_size, sha256=hashlib.sha256(archive.read_bytes()).hexdigest())
(root / "web-update.json").write_text(json.dumps(record, indent=2)+"\n", encoding="utf8")
print(archive)
