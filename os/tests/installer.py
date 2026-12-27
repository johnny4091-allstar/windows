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
