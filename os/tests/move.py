#!/usr/bin/python3
"""Checks os/shell/mover with a made-up Windows: python3 os/tests/move.py [firefox]
Everything happens in a temporary folder, with a home folder of its own. "firefox" also puts bookmarks into a real Firefox there."""
import importlib.machinery, importlib.util, json, os, shutil, signal, sqlite3, subprocess, sys, tempfile, threading, time
from pathlib import Path

sys.dont_write_bytecode = True
TOOL = Path(__file__).resolve().parent.parent / "shell/mover"
bad, done, T = [], 0, Path(tempfile.mkdtemp(prefix="move", dir="/var/tmp"))
H = T / "home"


def same(what, got, want=True):
    global done
    done += 1
    if got != want:
        bad.append(what)
        print(f"  WRONG {what}: got {got!r}, expected {want!r}")


def put(path, data="x", when=1600000000):
    p = W / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data if isinstance(data, bytes) else data.encode())
    os.utime(p, (when, when))
    return p


def mover(*a, give=None, home=H, tool=TOOL):
    home.mkdir(exist_ok=True)
    r = subprocess.run([sys.executable, "-I", str(tool), *a], input=json.dumps(give) if give else None, capture_output=True, text=True, timeout=320, env={"HOME": str(home), "PATH": os.environ["PATH"], "LANG": "C.UTF-8"})
    if r.stderr.strip() and "bookmarks:" not in r.stderr:
        print(r.stderr)
    return [json.loads(l) for l in r.stdout.splitlines()]


ALL = ["docs", "pics", "media", "desk", "rest", "web", "wall"]
C = T / "windows"
W = C / "Users/Dana"
put("Documents/letter.docx", "Dear Theo")
put("Documents/Taxes/2025/return.pdf", b"%PDF" + os.urandom(300000))
put("Documents/desktop.ini")
put("Documents/~$letter.docx")
put("Documents/" + "長" * 82 + ".txt", "a long name")
put("Documents/caf\u00e9 & \"co\" \u2014 100%.txt", "odd name")
put("Documents/empty.txt", "")
(W / "Documents/My Music").symlink_to("/etc")
put("Pictures/beach.jpg", b"\xff\xd8" + os.urandom(700000))
put("Pictures/Thumbs.db")
put("Music/song.mp3", os.urandom(200000))
put("Videos/party.mp4", os.urandom(3000000))
put("Desktop/note.txt", "on the desktop")
put("Downloads/tool.zip", os.urandom(90000))
put("OneDrive/Documents/shared.xlsx", "from the cloud")
put("OneDrive/Documents/letter.docx", "Dear Mia")  # the same name as in Documents, but another letter
put("OneDrive/Work/plan.txt", "a plan")
put("Projects/house/roof.dwg", "a roof")
put("Saved Games/slot1.sav", "level 9")
put("loose.txt", "a loose file")
for junk in ("NTUSER.DAT", "ntuser.dat.LOG1", "AppData/Local/Temp/x.tmp", "Links/a.lnk", "Searches/b.search-ms"):
    put(junk, "junk")
put("AppData/Roaming/Microsoft/Windows/Themes/TranscodedWallpaper", b"\xff\xd8\xff\xe0 a picture")
node = lambda t, u=None, c=None: {"type": "folder", "name": t, "children": c} if c is not None else {"type": "url", "name": t, "url": u}
put("AppData/Local/Google/Chrome/User Data/Default/Bookmarks", json.dumps({"roots": {"bookmark_bar": node("Bar", c=[node("News", "https://news.example/"), node("Cooking", c=[node("Soup", "https://soup.example/a?b=1&c=2"), node("Nothing", c=[])]), node("Trick", "javascript:alert(1)"), node("Own page", "chrome://settings")]), "other": node("Other", c=[node("Bank", "https://bank.example/")]), "synced": node("Phone", c=[])}, "version": 1}))
put("AppData/Local/Microsoft/Edge/User Data/Default/Bookmarks", json.dumps({"roots": {"bookmark_bar": node("Bar", c=[node("News", "https://news.example/"), node("Weather", "https://weather.example/")]), "other": node("Other", c=[])}}))
put("AppData/Local/Microsoft/Edge/User Data/Profile 1/Bookmarks", "{broken")
fox = put("AppData/Roaming/Mozilla/Firefox/Profiles/abc.default/places.sqlite", b"")
db = sqlite3.connect(fox)
db.executescript("""CREATE TABLE moz_places(id INTEGER PRIMARY KEY, url TEXT); CREATE TABLE moz_bookmarks(id INTEGER PRIMARY KEY, type INT, fk INT, parent INT, position INT, title TEXT, guid TEXT);
INSERT INTO moz_places VALUES(1,'https://birds.example/'),(2,'https://bank.example/'),(3,'place:sort=8');
INSERT INTO moz_bookmarks VALUES(1,2,NULL,0,0,'','root________'),(2,2,NULL,1,0,'menu','menu________'),(3,2,NULL,1,1,'toolbar','toolbar_____'),(5,2,NULL,1,3,'unfiled','unfiled_____'),
(10,1,1,3,0,'Birds','aaaaaaaaaaaa'),(11,1,3,3,1,'Most visited','bbbbbbbbbbbb'),(12,1,2,2,0,'Bank','cccccccccccc');""")
db.commit()
db.close()
menu = C / "ProgramData/Microsoft/Windows/Start Menu/Programs"
for n in ("Google Chrome.lnk", "Microsoft Office/Word.lnk", "Steam/Steam.lnk", "Steam/Uninstall Steam.lnk", "Accessories/Paint.lnk", "Game/Read Me.lnk"):
    (menu / n).parent.mkdir(parents=True, exist_ok=True)
    (menu / n).write_text("")
put("AppData/Local/Packages/SpotifyAB.SpotifyMusic_zpdnekdrzrea0/x")
put("AppData/Local/Packages/Microsoft.Windows.Photos_8wekyb3d8bbwe/x")
before = {str(p.relative_to(C)): (p.lstat().st_size, p.lstat().st_mtime_ns) for p in C.rglob("*")}

# ---------- looking ----------
l = mover("look", str(W))[-1]
n = {k: (v["files"], v["away"]) for k, v in l["things"].items()}
same("what is there", n, {"docs": (7, 0), "pics": (1, 0), "media": (2, 0), "desk": (2, 0), "rest": (4, 0)})
same("other folders by name", l["rest"], ["Work", "Projects", "Saved Games", "loose.txt"])
same("bookmarks", (l["marks"], l["browsers"]), (7, ["Chrome", "Edge", "Firefox"]))
same("wallpaper", l["wall"])
same("programs", l["progs"], ["Google Chrome", "SpotifyMusic", "Steam", "Word"])
same("nobody there", mover("look", str(C / "Users/Nobody")), [{"ev": "gone"}])

# ---------- copying ----------
(H / "Documents").mkdir(parents=True)
(H / "Documents/letter.docx").write_text("My own letter")
r = mover("copy", give={"from": str(W), "things": ALL})
e = r[-1]
same("the result", {k: e[k] for k in ("ev", "copied", "same", "both", "away", "bad", "note", "marks")}, {"ev": "done", "copied": 16, "same": 0, "both": 2, "away": 0, "bad": 0, "note": None, "marks": True})
D = H / "Documents"
same("the letter that was here is untouched", (D / "letter.docx").read_text(), "My own letter")
same("both others are next to it", sorted((D / f"letter ({i}).docx").read_text() for i in (2, 3)), ["Dear Mia", "Dear Theo"])
same("folders keep their shape", (D / "Taxes/2025/return.pdf").read_bytes() == (W / "Documents/Taxes/2025/return.pdf").read_bytes())
same("times are kept", (H / "Pictures/beach.jpg").stat().st_mtime, 1600000000.0)
same("only the owner of a file may change it", (H / "Pictures/beach.jpg").stat().st_mode & 0o022, 0)
same("OneDrive goes into the same folders", (D / "shared.xlsx").read_text(), "from the cloud")
same("other folders have a place", sorted(str(p.relative_to(D / "From Windows")) for p in (D / "From Windows").rglob("*") if p.is_file()), ["OneDrive/Work/plan.txt", "Projects/house/roof.dwg", "Saved Games/slot1.sav", "loose.txt"])
names = {p.name for p in H.rglob("*")}
same("no junk", names & {"desktop.ini", "~$letter.docx", "Thumbs.db", "NTUSER.DAT", "x.tmp", "My Music", "a.lnk"}, set())
same("odd names", "caf\u00e9 & \"co\" \u2014 100%.txt" in names and any(x.startswith("長") and x.endswith(".txt") and len(x.encode()) <= 240 for x in names))
same("wallpaper", ((H / "Pictures/Old wallpaper.jpg").exists(), Path(e["wall"]).name), (True, "Old wallpaper.jpg"))
same("progress reaches the end", [(x["done"], x["files"]) for x in r if x["ev"] == "go"][-1], (e["bytes"], 16))
same("nothing is left of the work", (H / ".local/state/updraft/moving").exists(), False)
same("the old disk is as it was", {str(p.relative_to(C)): (p.lstat().st_size, p.lstat().st_mtime_ns) for p in C.rglob("*")}, before)
e = mover("copy", give={"from": str(W), "things": ALL})[-1]
same("a second time there is nothing to do", (e["copied"], e["same"], e["both"]), (0, 16, 0))
os.utime(H / "Music/song.mp3")
(H / "Videos/party.mp4").unlink()
e = mover("copy", give={"from": str(W), "things": ["media"]})[-1]
same("it goes on with what is missing", (e["copied"], e["same"], e["marks"]), (1, 1, True))
same("only what was asked for", len(list((T / "home2").glob("*"))) if mover("copy", give={"from": str(W), "things": ["pics"]}, home=T / "home2") and shutil.rmtree(T / "home2/.local") is None else 0, 1)

# ---------- trouble ----------
if os.geteuid():
    (W / "Documents/letter.docx").chmod(0)
    e = mover("copy", give={"from": str(W), "things": ["docs"]}, home=T / "home3")[-1]
    same("a file that cannot be read", (e["bad"], "letter.docx" in Path(e["note"]).read_text()), (1, True))
    (W / "Documents/letter.docx").chmod(0o644)
l = importlib.machinery.SourceFileLoader("mover", str(TOOL))
m = importlib.util.module_from_spec(importlib.util.spec_from_loader("mover", l))
l.exec_module(m)
m.HOME, m.STATE, m.STAGE, m.MARKS = T / "home4", T / "home4/s", T / "home4/s/moving", T / "home4/s/b.json"
m.HOME.mkdir()
os.environ["HOME"] = str(m.HOME)  # xdg-user-dir looks here, and would find the real folders otherwise
told = []
m.say = lambda **x: told.append(x)
real = m.digest
once = []


def flip(path, fresh=False):
    """A disk that writes something else the first time."""
    d = real(path, fresh)
    if fresh and str(path).endswith("/moving/1") and not once:
        once.append(1)
        return b"?"
    return d


m.digest = flip
m.copy(str(W), {"pics"})
same("a bad copy is noticed and made again", (len(once), told[-1]["copied"], told[-1]["bad"]), (1, 1, 0))
m.digest = lambda p, fresh=False: os.urandom(8) if fresh else real(p)
m.copy(str(W), {"desk"})
same("a disk that never keeps it right is told", (told[-1]["copied"], told[-1]["bad"], (m.HOME / "Desktop/note.txt").exists()), (0, 2, False))
m.digest, spot = real, []
move = shutil.move
m.shutil.move = lambda *a: (_ for _ in ()).throw(OSError(28, "No space left on device"))
m.copy(str(W), {"media"})
m.shutil.move = move
same("no room left", (told[-1], m.STAGE.exists()), ({"ev": "full", "copied": 0}, False))
online = m.online
m.online = lambda p, st: p.endswith("shared.xlsx")
m.copy(str(W), {"docs"})
same("a file that is only on the internet is counted, not made up", (told[-1]["away"], (m.HOME / "Documents/shared.xlsx").exists()), (1, False))
m.online = online
for p, t in (("Documents/only there.docx", "unsupported reparse tag 0x9000601a"), ("OneDrive/Old", "unsupported reparse point"), ("Documents/elsewhere", "/etc")):
    (W / p).symlink_to(t)
m.look(str(W))
t = told[-1]["things"]
same("the older disk driver shows them as links", (t["docs"]["away"], t["rest"]["away"]), (1, 1))
m.copy(str(W), {"docs"})
same("only those are counted, and no link is followed", (told[-1]["away"], told[-1]["bad"], (m.HOME / "Documents/elsewhere").exists()), (1, 0, False))
for p in ("Documents/only there.docx", "OneDrive/Old", "Documents/elsewhere"):
    (W / p).unlink()
big = W / "Videos/big.bin"
with open(big, "wb") as f:
    for _ in range(40):
        f.write(os.urandom(1 << 20))
one = m.Copy.one


def pull(self, src, to, st):
    if self.n == 1:
        os.rename(W, C / "gone")
    return one(self, src, to, st)


m.Copy.one = pull
shutil.rmtree(m.HOME / "Videos", ignore_errors=True)
m.copy(str(W), {"media"})
m.Copy.one = one
os.rename(C / "gone", W)
same("the disk is pulled out", (told[-1]["ev"], m.STAGE.exists() and any(m.STAGE.iterdir())), ("gone", False))
p = subprocess.Popen([sys.executable, "-I", str(TOOL), "copy"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, env={"HOME": str(T / "home5"), "PATH": os.environ["PATH"]})
p.stdin.write(json.dumps({"from": str(W), "things": ["media"]}))
p.stdin.close()
p.stdout.readline()
p.send_signal(signal.SIGTERM)
same("stopped by hand", (json.loads(p.stdout.read().splitlines()[-1])["ev"], p.wait(), (T / "home5/.local/state/updraft/moving").exists()), ("stopped", 0, False))

# ---------- bookmarks ----------
if "firefox" in sys.argv:
    seen, stop = [], threading.Event()

    def watch():
        """Firefox is led through a door while the bookmarks go in. Other accounts must not find it."""
        while not stop.wait(.05):
            seen.extend(l.split()[1] for f in ("/proc/net/tcp", "/proc/net/tcp6") if os.path.exists(f) for l in open(f).read().splitlines()[1:] if l.split()[3] == "0A" and l.split()[1].endswith(":0B0C"))
    threading.Thread(target=watch, daemon=True).start()
    r = mover("marks")[-1]
    stop.set()
    same("new bookmarks in Firefox", r, {"ev": "marks", "n": 5})
    same("nobody else could reach it meanwhile", seen, [])
    prof = next(p for p in (*H.glob(".mozilla/firefox/*/places.sqlite"), *H.glob(".config/mozilla/firefox/*/places.sqlite")))

    def tree():
        db = sqlite3.connect(prof)
        rows = db.execute("SELECT b.title, p.title, q.url FROM moz_bookmarks b JOIN moz_bookmarks p ON p.id = b.parent LEFT JOIN moz_places q ON q.id = b.fk WHERE b.title IS NOT NULL").fetchall()
        db.close()
        return {(t, up) for t, up, url in rows if (url or "").endswith((".example/", "c=2")) or t in ("Cooking", "Edge", "Firefox", "From Chrome", "Trick")}
    same("each in its place", tree(), {("News", "toolbar"), ("Cooking", "toolbar"), ("Soup", "Cooking"), ("From Chrome", "menu"), ("Bank", "From Chrome"), ("Edge", "toolbar"), ("Weather", "Edge"), ("Firefox", "toolbar"), ("Birds", "Firefox")})
    same("nothing waits any more", mover("marks")[-1], {"ev": "marks", "n": 0})
    mover("copy", give={"from": str(W), "things": ["web"]})
    same("a second time adds none", (mover("marks")[-1]["n"], len(tree())), (0, 9))
else:
    fake = T / "bin"
    fake.mkdir()
    (fake / "firefox-esr").write_text("#!/bin/sh\nexit 1\n")
    (fake / "firefox-esr").chmod(0o755)
    os.environ["PATH"] = f"{fake}:{os.environ['PATH']}"
    r = mover("marks")[-1]
    same("without Firefox they become a page", (r["n"], '<A HREF="https://soup.example/a?b=1&amp;c=2">Soup</A>' in Path(r["page"]).read_text()), (0, True))

shutil.rmtree(T)
print(f"{done} checks, {len(bad)} wrong" if bad else f"All {done} checks passed")
sys.exit(1 if bad else 0)
