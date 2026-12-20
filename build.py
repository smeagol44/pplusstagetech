"""Build a self-contained stage viewer from the published measurement archive."""

import base64
import csv
import gzip
import io
import json
from pathlib import Path
import shutil
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT / "data" / "ProjectPlus-3.2.1-Stage-Data.zip"
OUT = ROOT / "dist"


def read_csv(archive, name):
    with archive.open(name) as stream:
        return list(csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig", newline="")))


def validate(archive):
    bad = archive.testzip()
    if bad:
        raise ValueError(f"Bad ZIP entry {bad}")
    raw = archive.read("atlas.json")
    data = json.loads(raw)
    routes = [r for r in data["routes"] if r["group"] == "Versus"]
    names = {r["param"] for r in routes}
    if len(names) != 299 or len(routes) != 299 or sum(r["button"] == "Default" for r in routes) != 61:
        raise ValueError("Unexpected Versus roster")
    if len({r["outlineID"] for r in routes}) != 172 or len({r["koID"] for r in routes}) != 174:
        raise ValueError("Unexpected outline groups")
    summaries = read_csv(archive, "Versus.csv")
    if len(summaries) != len(names) or {r["parameter"] for r in summaries} != names:
        raise ValueError("CSV and JSON rosters disagree")
    by_id = {r["parameter"]: r for r in summaries}
    for route in routes:
        key = route["param"]
        summary = by_id[key]
        if not route["files"] or summary["file"] != route["files"][0] or summary["selection"] != route["name"]:
            raise ValueError(f"Mismatched stage record for {key}")
        for filename in route["files"]:
            file = data["files"][filename]
            view = route["views"][filename]
            bounds = file["positions"][view["position"]]
            if not bounds["valid"] or not any(file["collisions"][i]["lines"] for i in view["sets"]):
                raise ValueError(f"Missing bounds or collision data for {key} in {filename}")
            if filename == summary["file"]:
                for field in ("left", "right", "top", "bottom"):
                    if abs(float(summary[field]) - bounds[field]) > 0.00001:
                        raise ValueError(f"Blast line mismatch for {key} at {field}")
    checks = read_csv(archive, "Validation.csv")
    if len(checks) != 80 or any(abs(float(r["sheetValue"]) - float(r["extracted"])) > 0.011 for r in checks):
        raise ValueError("Reference checks failed")
    print(f"Verified {len(routes)} Versus choices and {len(checks)} reference measurements.")
    return raw


def main():
    with ZipFile(ARCHIVE) as archive:
        raw = validate(archive)
    template = (ROOT / "viewer.html").read_text(encoding="utf-8")
    for ext in ("css", "js"):
        marker = f"/* COMPARISON_{ext.upper()} */"
        if template.count(marker) != 1:
            raise ValueError(f"Expected one {marker} in viewer.html")
        template = template.replace(marker, (ROOT / f"comparison.{ext}").read_text(encoding="utf-8"))
    if template.count("DATA_GZIP") != 1 or ARCHIVE.name not in template:
        raise ValueError("Viewer template is missing its data slot or download link")
    payload = base64.b64encode(gzip.compress(raw, compresslevel=6, mtime=0)).decode("ascii")
    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(template.replace("DATA_GZIP", payload), encoding="utf-8")
    shutil.copyfile(ARCHIVE, OUT / ARCHIVE.name)
    print("Open dist/index.html to browse the atlas.")


if __name__ == "__main__":
    main()
