#!/usr/bin/env python3
"""Check os/programs/list.txt against Debian and Flathub, then write preview/programs.js and preview/programs.webp (the logos).

Needs python3-yaml, python3-pil, dpkg-deb and rsvg-convert. Downloads are kept in the folder given as the first argument."""
import fnmatch, gzip, io, json, lzma, re, subprocess, sys, tarfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT, KEEP = HERE.parent.parent / "preview", Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/updraft-programs")
DEBIAN, SUITE = "https://deb.debian.org/debian", "trixie"
CELL, COLS = 96, 18
OURS = {f.name for f in (HERE / "menu").glob("*.desktop")}  # Debian ships no menu entry for these, so os/shell/helper adds ours


def get(url, name=None):
    f = KEEP / (name or re.sub(r"\W+", "_", url))
    if not f.exists():
        f.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    return f


def index():
    packages, menu = {}, {}
    for part in ("main", "contrib"):
        text = lzma.decompress(get(f"{DEBIAN}/dists/{SUITE}/{part}/binary-amd64/Packages.xz").read_bytes()).decode()
        for name, file in re.findall(r"^Package: (\S+)\n(?:.+\n)*?Filename: (\S+)", text, re.M):
            packages[name] = file
    loader = getattr(yaml, "CSafeLoader", yaml.SafeLoader)
    for d in yaml.load_all(gzip.open(get(f"{DEBIAN}/dists/{SUITE}/main/dep11/Components-amd64.yml.gz"), "rt"), Loader=loader):
        if d.get("Type") == "desktop-application":
            icon = next((i["name"] for i in d.get("Icon", {}).get("cached", []) if i["width"] == 128), None)
            for app in d.get("Launchable", {}).get("desktop-id", []):
                menu.setdefault(d["Package"], []).append((app, f"{d['Package']}_{icon}" if icon and not icon.startswith(d["Package"] + "_") else icon))
    return packages, menu, tarfile.open(get(f"{DEBIAN}/dists/{SUITE}/main/dep11/icons-128x128.tar.gz"))


def picture(data):
    if data.lstrip()[:5] in (b"<?xml", b"<svg ", b"<svg\n", b"<!DOC") or b"<svg" in data[:600]:
        data = subprocess.run(["rsvg-convert", "-a", "-w", str(CELL * 2), "-h", str(CELL * 2)], input=data, capture_output=True, check=True).stdout
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    im = im.crop(im.getbbox() or (0, 0, *im.size))
    im.thumbnail((CELL - 4, CELL - 4), Image.LANCZOS)
    if max(im.size) < CELL - 4:
        k = (CELL - 4) / max(im.size)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    cell = Image.new("RGBA", (CELL, CELL))
    cell.paste(im, ((CELL - im.width) // 2, (CELL - im.height) // 2))
    return cell


def from_package(files, want_app, want_icon):
    """Menu entry and logo of a program that Debian's catalogue does not describe."""
    app, best, seen = want_app, None, set(OURS)
    for file in files:
        deb = get(f"{DEBIAN}/{file}", file.rsplit("/", 1)[1])
        tar = tarfile.open(fileobj=io.BytesIO(subprocess.run(["dpkg-deb", "--fsys-tarfile", deb], capture_output=True, check=True).stdout))
        for m in tar:
            n = m.name.lstrip(".")
            if n.startswith("/usr/share/applications/"):
                seen.add(n.rsplit("/", 1)[1])
            if not m.isfile():
                continue
            if not app and re.fullmatch(r"/usr/share/applications/[^/]+\.desktop", n) and b"NoDisplay=true" not in tar.extractfile(m).read():
                app = n.rsplit("/", 1)[1]
            if want_icon and (fnmatch.fnmatch(n, want_icon) or n.endswith("/" + want_icon)):
                best = (99, tar.extractfile(m).read())
            elif not want_icon and (k := re.search(r"/(?:hicolor/(256x256|128x128|scalable|64x64)/apps|pixmaps)/[^/]+\.(?:png|svg|xpm)$", n)) and "symbolic" not in n:
                rank = {"128x128": 5, "256x256": 4, "scalable": 3, "64x64": 2}.get(k[1], 1)
                if not best or rank > best[0]:
                    best = (rank, tar.extractfile(m).read())
    if want_app and want_app not in seen:
        raise ValueError(f"has no menu entry called {want_app}")
    return app, best and best[1]


def main():
    KEEP.mkdir(parents=True, exist_ok=True)
    packages, menu, icons = index()
    rows, ids = [], set()
    for line in (HERE / "list.txt").read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            kind, what, name, words, *more = [x.strip() for x in line.split("|")]
            rows.append((kind, what, name, words, dict(x.split("=", 1) for x in more[0].split(";")) if more and more[0] else {}))

    def one(row):
        kind, what, name, words, x = row
        p = {"id": re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-"), "c": kind, "t": name, "d": words}
        image = None
        if what.startswith("flathub:"):
            ref = what[8:]
            a = json.loads(get(f"https://flathub.org/api/v2/appstream/{ref}", ref + ".json").read_text())
            if "name" not in a or a.get("is_eol"):
                return name, "is not on Flathub any more"
            p.update(flat=ref, app=(a.get("launchable") or {}).get("value") or ref + ".desktop", free=bool(a.get("is_free_license")))
            image = get(a["icon"], ref + ".icon").read_bytes()
        else:
            p["packages"] = what.split()
            missing = [n for n in p["packages"] if n not in packages]
            if missing:
                return name, "has no package " + ", ".join(missing)
            found = [e for n in p["packages"] for e in menu.get(n, []) if x.get("app") in (None, e[0])]
            if "art" in x:
                pass
            elif found and found[0][1] and "icon" not in x:
                p["app"] = found[0][0]
                image = icons_read(found[0][1])
            else:
                p["app"], image = from_package([packages[n] for n in p["packages"]], x.get("app"), x.get("icon"))
                if kind == "addons" and "app" not in x:
                    p.pop("app")
            if kind != "addons" and not p.get("app"):
                return name, "has no menu entry"
            if not image and "art" not in x:
                return name, "has no logo"
        p.update({k: x[k] for k in ("size", "note", "art") if k in x})
        return p, image and picture(image)

    names = {Path(m).name: m for m in icons.getnames()}
    lock = __import__("threading").Lock()

    def icons_read(n):
        with lock:
            return icons.extractfile(names[n]).read()

    def safe(row):
        try:
            return one(row)
        except Exception as e:
            return row[2], repr(e)
    with ThreadPoolExecutor(8) as pool:
        got = list(pool.map(safe, rows))
    bad = [g for g in got if isinstance(g[0], str)]
    for name, why in bad:
        print(f"{name}: {why}")
    good = [g for g in got if not isinstance(g[0], str)]
    for p, _ in good:
        if p["id"] in ids:
            sys.exit(f"Two programs are called {p['t']}.")
        ids.add(p["id"])
    if bad:
        sys.exit(1)
    logos = [(p, im) for p, im in good if im]
    sheet = Image.new("RGBA", (COLS * CELL, -(-len(logos) // COLS) * CELL))
    for i, (p, im) in enumerate(logos):
        p["i"] = i
        sheet.paste(im, (i % COLS * CELL, i // COLS * CELL))
    sheet.save(OUT / "programs.webp", quality=82, alpha_quality=90, method=6)
    (OUT / "programs.js").write_text("/* Made by os/programs/build.py from os/programs/list.txt. Change the list, not this file. */\nconst PROGRAMS=[\n" + ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p, _ in good) + "\n];\n")
    print(len(good), "programs,", len(logos), "logos,", (OUT / "programs.webp").stat().st_size // 1024, "KB")


main()
