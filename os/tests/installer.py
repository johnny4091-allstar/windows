#!/usr/bin/python3
"""Checks what the installer does with the answers from the setup, without touching a disk. Run as root it also divides a disk that is only a file."""
import importlib.machinery, importlib.util, json, os, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_loader("installer", importlib.machinery.SourceFileLoader("installer", str(HERE.parent / "shell/installer")))
i = importlib.util.module_from_spec(spec)
spec.loader.exec_module(i)
bad, done, T = [], 0, Path(tempfile.mkdtemp())
i.LOG = str(T / "log")


def same(what, got, want):
    global done
    done += 1
    if got != want:
        bad.append(f"{what}: got {got!r}, expected {want!r}")


def stops(what, f, *a):
    global done
    done += 1
    try:
        bad.append(f"{what}: went through as {f(*a)!r}")
    except i.Stop:
        pass


# ---------- names ----------
for name, want in {"Dana Winter": "dana", "Łukasz ß.": "lukasz", "Åse": "ase", "José María": "jose", "李 小龙": "me", "Root": "root1", "admin": "admin1", "42": "me", "7up": "up", "O'Neil": "oneil", "Jean-Luc": "jeanluc", "ß": "ss", "x" * 60: "x" * 24, "sudo;reboot": "sudoreboot"}.items():
    same(f"the account of {name[:12]}", i.account(name), want)
for name, want in {"Dana laptop": "dana-laptop", "Büro / Empfang": "buro-empfang", "---": "upario", "李的电脑": "upario", "a" * 80: "a" * 60, "PC 1": "pc-1"}.items():
    same(f"the name {name[:12]}", i.hostname(name), want)

# ---------- answers ----------
GOOD = {"name": "Dana Winter", "pc": "Dana laptop", "password": "hafen lampe 4417", "lang": "de_DE.UTF-8", "kbd": "de", "variant": "nodeadkeys", "tz": "Europe/Berlin", "kits": ["every", "tech", "nonsense"], "disk": "/dev/x", "size": 5, "display": {"DISPLAY": ":0", "LD_PRELOAD": "/tmp/x"}}
p = i.plan(json.dumps(GOOD))
same("only kits that exist", p["kits"], ["every", "tech"])
same("only the screen is taken over", p["display"], {"DISPLAY": ":0"})
same("the password itself is gone", ["hafen" in json.dumps(p), p["hash"][:3]], [False, "$y$"])
same("the password fits", subprocess.run([sys.executable, "-c", "import ctypes,sys;l=ctypes.CDLL('libcrypt.so.1');l.crypt.restype=ctypes.c_char_p;print(l.crypt(sys.argv[1].encode(),sys.argv[2].encode()).decode()==sys.argv[2])", GOOD["password"], p["hash"]], capture_output=True, text=True).stdout.strip(), "True")
same("signs that mean something elsewhere", i.plan(json.dumps({**GOOD, "name": 'Da:na,`rm`\n$x"\\='}))["name"], "Da na  rm   x")
for what, more in {"no name": {"name": " "}, "a name of signs only": {"name": "::"}, "no computer name": {"pc": ""}, "a short password": {"password": "short"}, "a password of two lines": {"password": "hafen lampe\nroot:x"}, "a made-up language": {"lang": "de_DE.UTF-8; reboot"}, "a made-up keyboard": {"kbd": "../x"},
                   "a made-up kind of keyboard": {"variant": "a b"}, "a time zone outside": {"tz": "../../etc/passwd"}, "a time zone nobody has": {"tz": "Europe/Nowhere"}}.items():
    stops(what, i.plan, json.dumps({**GOOD, **more}))

# ---------- languages ----------
L = lambda lang, *kits: i.languages({"lang": lang + ".UTF-8", "kits": kits})
same("American English needs nothing", L("en_US"), [])
same("German with letters", [x[-1] for x in L("de_DE", "every")], ["firefox-esr-l10n-de", "libreoffice-l10n-de", "thunderbird-l10n-de", "hunspell-de"])
same("Brazilian before Portuguese", L("pt_BR")[0], ["firefox-esr-l10n-pt-br", "firefox-esr-l10n-pt"])
same("letters for Japanese", "fonts-noto-cjk" in L("ja_JP"), True)

# ---------- which disks the setup shows ----------
import ast
tree = ast.parse((HERE.parent / "shell/setup").read_text())
ask = {"json": json, "GB": 1 << 30, "backend": type("B", (), {"run": staticmethod(lambda *c: subprocess.run(c, capture_output=True, text=True).stdout)})}
exec(compile(ast.Module([n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in ("look", "disks")], []), "setup", "exec"), ask)
part = lambda path, size, **k: {"path": path, "type": "part", "size": size << 20, "ro": False, **k}
disk = lambda path, *kids, size=500 << 30, **k: {"path": path, "type": "disk", "size": size, "ro": False, "mountpoints": [None], "children": list(kids), **k}
own = part("/dev/a2", 16, parttype="E3C9E316-0B5C-4DB8-817D-F92DF00215AE")
real, ask["look"] = ask["look"], lambda *_: [disk("/dev/a", part("/dev/a1", 100, fstype="vfat"), own, part("/dev/a3", 400000, fstype="ntfs"), model="Good_SSD"), disk("/dev/b", own, part("/dev/b3", 400000, fstype="BitLocker")), disk("/dev/c", part("/dev/c1", 400000, fstype="ntfs"), tran="usb"),
    disk("/dev/d", part("/dev/d1", 1200, fstype="iso9660", mountpoints=["/run/live/medium"]), tran="usb"), disk("/dev/e", {**part("/dev/e1", 400000), "children": [{"path": "/dev/mapper/x", "type": "crypt", "size": 1, "mountpoints": ["/run/live/persistence/e1"]}]}), disk("/dev/f", size=8 << 30), disk("/dev/g")]
same("Windows, a locked Windows, a disk with files, an empty one; never the drive it runs from", {d["path"]: (d["win"], d["parts"], d["usb"]) for d in ask["disks"]()}, {"/dev/a": ("yes", 3, False), "/dev/b": ("locked", 2, False), "/dev/g": ("", 0, False), "/dev/c": ("", 1, True)})
ask["look"] = real
if os.geteuid() == 0:
    # The same with the real lsblk, and a disk as an older Windows leaves it: a file that Linux takes for a disk.
    import struct
    image, start, size = T / "windows.img", 2048, 18 << 21
    with open(image, "wb") as f:
        f.truncate(20 << 30)
        f.seek(446)
        f.write(struct.pack("<B3sB3sII", 0x80, b"\0" * 3, 7, b"\0" * 3, start, size) + b"\0" * 48 + b"\x55\xaa")
        f.seek(start * 512)
        f.write((b"\xebR\x90NTFS    " + struct.pack("<HB", 512, 8)).ljust(40, b"\0") + struct.pack("<QQQb3xb3xQ", size - 1, 4, 8, -10, 1, 0x1234) + b"\0" * 430 + b"\x55\xaa")
        for record in range(4):
            f.seek(start * 512 + 4 * 4096 + record * 1024)
            f.write(b"FILE".ljust(20, b"\0") + struct.pack("<H", 56) + b"\0" * 34 + b"\xff" * 4)
    loop = subprocess.run(["losetup", "-fP", "--show", image], capture_output=True, text=True).stdout.strip()
    subprocess.run(["partx", "-a", loop], capture_output=True)  # not every kernel looks for these by itself

    def seen(*which):
        """What is inside a partition comes from udev. Where that does not run, blkid says the same."""
        found = real(*which)
        for x in [k for d in found for k in d.get("children", [])]:
            says = dict(l.split("=", 1) for l in subprocess.run(["blkid", "-p", "-o", "export", x["path"]], capture_output=True, text=True).stdout.split("\n") if "=" in l)
            x["fstype"], x["partflags"] = x["fstype"] or says.get("TYPE"), x["partflags"] or says.get("PART_ENTRY_FLAGS")
        return found
    ask["look"] = seen
    try:
        same("a disk with Windows, seen by the real lsblk", [(d["path"], d["win"], d["parts"]) for d in ask["disks"](loop, kind="loop")], [(loop, "yes", 1)])
    finally:
        subprocess.run(["losetup", "-d", loop])

# ---------- the ring ----------
import contextlib, io, time
out = io.StringIO()
with contextlib.redirect_stdout(out):
    with i.Creep("start", 0, 89):
        time.sleep(2.3)
    time.sleep(1.2)
pct = [json.loads(l)["pct"] for l in out.getvalue().splitlines()]
same("the ring moves on by itself, never back, and rests afterwards", [bool(pct), pct == sorted(pct), 85 <= min(pct or [0]) and max(pct or [0]) < 90, len(pct) <= 3], [True, True, True, True])

# ---------- links in the new system ----------
new = T / "new"
(new / "run/x").mkdir(parents=True), (new / "etc").mkdir()
os.symlink("/run/x", new / "etc/abs"), os.symlink("../run/x", new / "etc/rel"), os.symlink("../../../../../etc", new / "etc/out")
same("a link stays in the new system", [i.inside(str(new), "/etc/abs/f"), i.inside(str(new), "/etc/rel/f")], [str(new / "run/x/f")] * 2)
stops("a link that leads out", i.inside, str(new), "/etc/out/passwd")

# ---------- dividing the disk by hand ----------
import re
(T / "program/qml/calamares").mkdir(parents=True), (T / "program/branding/default").mkdir(parents=True)
i.disk_only(str(T / "conf"), i.plan(json.dumps({**GOOD, "need": 20 << 30}))["need"], str(T / "program"), str(HERE.parent / "files/etc/calamares"))
text = (T / "conf/settings.conf").read_text()
same("the program finds its own screens and ours", [(T / "conf" / d).is_dir() for d in ("qml/calamares", "branding/default", "branding/updraft", "modules")], [True] * 4)
same("it asks about the disk and nothing else", re.findall(r"show: *\[(.*)\]", text), [" partition, summary ", " finished "])
same("every step has its settings", [c for c in re.findall(r"config: *(\S+)", text) if not (T / "conf/modules" / c).is_file()], [])
same("every step is known", [x for x in re.findall(r"shellprocess@(\w+)", text) if f"- id: {x}\n" not in text], [])
same("it knows how much room the kits need, with a point, or it never offers to go next to Windows", re.findall(r"^requiredStorage: *(.*)$", (T / "conf/modules/partition.conf").read_text(), re.M), ["20.0"])
same("and without kits", [p["need"], re.findall(r"^requiredStorage: *(.*)$", (HERE.parent / "files/etc/calamares/modules/partition.conf").read_text(), re.M)], [i.NEED, ["12.0"]])
same("it closes by itself, and never restarts on its own", [re.findall(r"^quit-at-end: *(\w+)", text, re.M), (T / "conf/modules/finished.conf").read_text().split()[1:]], [["true"], ["restartNowMode:", "never"]])
same("the first step says that it began, only the very last that it is installed", [re.findall(r"exec: *\[ (\S+),.* (\S+) \]", text), i.NOTE + ".done" in (T / "conf/modules/shellprocess-done.conf").read_text()], [[("shellprocess@begin", "shellprocess@done")], True])

# ---------- a disk that is a file ----------
stops("a disk that is not there", i.the_disk, {"disk": "/dev/none", "size": 0})
if os.geteuid() == 0:
    def disk(gb):
        f = T / f"{gb}.img"
        with open(f, "wb") as h:
            h.truncate(gb << 30)
        out = subprocess.run(["losetup", "-fP", "--show", f], capture_output=True, text=True)
        return out.stdout.strip()

    small, big = disk(4), disk(20)
    try:
        if big:
            size = 20 << 30
            stops("a disk that is too small", i.the_disk, {"disk": small, "size": 0})
            stops("another disk than the one that was chosen", i.the_disk, {"disk": big, "size": size - 1})
            same("the chosen disk", i.the_disk({"disk": big, "size": size}), (big, size))
        else:
            print("No loop disks here, so that part was left out.")
    finally:
        for d in filter(None, (small, big)):
            subprocess.run(["losetup", "-d", d])
subprocess.run(["rm", "-rf", str(T)])
print("\n".join(bad) or f"{done} checks, all right")
sys.exit(bool(bad))
