#!/usr/bin/python3
"""Checks the sign-in screen: the PIN, the conversation with LightDM, the sky, and that the plain sign-in screen takes over when ours cannot run.
Run it on a computer with python3-gi, python3-cairo and GTK 3 (Upario has them): python3 os/tests/signin.py [folder with signin, pin, greeter]
Everything happens in a temporary folder. LightDM and the persons are stand-ins."""
import importlib.machinery, importlib.util, io, json, os, pwd, shutil, subprocess, sys, tempfile, time
from pathlib import Path
from types import SimpleNamespace as NS

sys.dont_write_bytecode = True
WHERE = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "shell").resolve()
bad, done, T = [], 0, Path(tempfile.mkdtemp(prefix="signin"))


def same(what, got, want=True):
    global done
    done += 1
    if got != want:
        bad.append(what)
        print(f"  WRONG {what}: got {got!r}, expected {want!r}")


def load(name):
    l = importlib.machinery.SourceFileLoader("t_" + name, str(WHERE / name))
    m = importlib.util.module_from_spec(importlib.util.spec_from_loader(l.name, l))
    l.exec_module(m)
    return m


# ---------- the PIN ----------
pin = load("pin")
pin.LIB, pin.SECRET, pin.PEOPLE = T / "lib", T / "lib/pin", T / "lib/people"
me = pwd.struct_passwd(("ana", "x", os.getuid(), os.getgid(), "Ana Lima", str(T), "/bin/bash"))
pin.pwd = NS(getpwall=lambda: [me], getpwuid=lambda _u: me, getpwnam=lambda n: me if n == "ana" else pwd.getpwnam("nobody-at-all"))
pin.everyone = lambda: [me]
pin.profiles = lambda on: calls.append(on) or True
calls = []
card = lambda: json.loads((pin.PEOPLE / f"{me.pw_uid}.json").read_text())


def settings(op, new=""):
    os.environ["PKEXEC_UID"], keep = str(me.pw_uid), (sys.stdin, sys.stdout, os.geteuid)
    sys.stdin, sys.stdout, os.geteuid = io.StringIO(new), io.StringIO(), lambda: 0
    try:
        pin.from_settings(op)
        return "done"
    except SystemExit:
        return json.loads(sys.stdout.getvalue())["error"]
    finally:
        sys.stdin, sys.stdout, os.geteuid = keep


def enter(word, op="check", service="lightdm", user="ana"):
    os.environ.update(PAM_USER=user, PAM_SERVICE=service)
    keep, sys.stdin = sys.stdin, NS(buffer=io.BytesIO(word.encode() + b"\0"))
    try:
        return pin.signing_in(op)
    finally:
        sys.stdin = keep


for weak in ("123", "123456789", "12a4", "0000", "2345", "8765", ""):
    same(f"PIN {weak!r} is refused", settings("set", weak) != "done")
same("nothing was kept of them", list(pin.SECRET.glob("*.json")), [])
same("a good PIN is taken", settings("set", "4071\n"), "done")
same("signing in with a PIN is switched on", calls, [True])
kept = pin.SECRET / f"{me.pw_uid}.json"
same("only the system can read it", kept.stat().st_mode & 0o777, 0o600)
same("the PIN itself is not in the file", "4071" in kept.read_text(), False)
same("the screen knows how many numbers to draw", card(), {"pin": 4, "off": False, "finger": False})
same("the right PIN opens", enter("4071"))
same("a wrong one does not", enter("4072"), False)
same("not for installing software", enter("4071", service="polkit-1"), False)
same("not for sudo", enter("4071", service="sudo"), False)
same("not for somebody else", enter("4071", user="ben"), False)
same("nothing typed is noticed, for the finger", (enter("", "empty"), enter("4", "empty")), (True, False))
same("nothing typed is not a PIN", enter(""), False)
for i in range(4):
    enter(f"500{i}")
same("after five wrong ones the right one is refused", enter("4071"), False)
same("and the screen asks for the password", card()["off"])
same("signing in with the password", enter("", "ok"))
same("brings the PIN back", (enter("4071"), card()["off"]), (True, False))
same("changing it", (settings("set", "839201"), enter("4071"), enter("839201"), card()["pin"]), ("done", False, True, 6))
same("removing it", (settings("drop"), enter("839201"), card()["pin"], calls[-1]), ("done", False, 0, False))
(pin.PEOPLE / "4242.json").write_text("{}")
(pin.PEOPLE / "4242").mkdir()
pin.people()
same("somebody who left is forgotten", sorted(p.name for p in pin.PEOPLE.iterdir()), [str(me.pw_uid), f"{me.pw_uid}.json"])

# ---------- what people say about themselves ----------
s = load("signin")
s.PEOPLE = pin.PEOPLE
own = pin.PEOPLE / str(me.pw_uid)
P = lambda: s.Person(me.pw_uid, "ana", "Ana Lima")
at = time.time() + 3600
(own / "me.json").write_text(json.dumps({"name": " Ana ", "colour": 2, "h24": True, "next": [{"x": "Dentist", "at": at}, {"x": 5}, "?"]}))
p = P()
same("name, colour, clock and appointment", (p.name, p.colour[:3], p.h24, p.next), ("Ana", s.sky.hexa(s.COLOURS[2])[:3], True, [("Dentist", at)]))
for text in ("", "[]", "{", '{"colour":99,"h24":"yes","next":{"x":1},"name":7}', "x" * 9000, '{"colour":true}', '{"next":[{"x":"a","at":null}]}'):
    (own / "me.json").write_text(text)
    p = P()
    same(f"nonsense is ignored: {text[:24]!r}", (p.name, p.h24, p.next), ("Ana Lima", None, []))
(own / "me.json").unlink()
(own / "me.json").symlink_to("/etc/passwd")
os.mkfifo(own / "face")
same("links and pipes are left alone", (P().next, P().face), ([], None))
(own / "face").unlink()
(own / "face").write_bytes(b"\x10\x20\x30\xff" * 65536)
same("a picture of the right size is used", P().face is not None)
(own / "face").write_bytes(b"\x89PNG" * 100)
same("any other file is not", P().face, None)
auth = T / "common-auth"
auth.write_text("auth\t[success=ignore default=2]\tpam_succeed_if.so quiet service = lightdm\nauth\t[success=ignore default=1]\tpam_exec.so quiet expose_authtok /usr/lib/updraft/pin empty\nauth\t[success=2 default=ignore]\tpam_fprintd.so\n")
same("the finger is offered when it opens the screen", s.finger_opens(auth))
auth.write_text("auth\t[success=ignore default=1]\tpam_succeed_if.so quiet service = polkit-1\nauth\t[success=2 default=ignore]\tpam_fprintd.so\n")
same("and not when it is only for software", s.finger_opens(auth), False)

# ---------- battery ----------
s.POWER = T / "power"
same("a computer without a battery", s.battery(), None)


def cell(name, **v):
    d = s.POWER / name
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    for k, x in v.items():
        (d / k).write_text(f"{x}\n")


cell("AC", type="Mains", online=0)
cell("hidpp_0", type="Battery", scope="Device", capacity=5, status="Discharging")
same("the battery of a mouse does not count", s.battery(), None)
cell("BAT0", type="Battery", capacity=82, status="Discharging", energy_now=40000000, power_now=7000000)
same("on battery", s.battery(), (82, False, "About 6 hours left"))
cell("BAT0", type="Battery", capacity=9, status="Discharging", charge_now=200000, current_now=400000)
same("nearly empty", s.battery(), (9, False, "About 30 minutes left"))
cell("BAT0", type="Battery", capacity=50, status="Charging", energy_now=1, power_now=0)
same("charging", s.battery(), (50, True, "Charging"))
cell("BAT0", type="Battery", capacity=100, status="Full")
same("full", s.battery(), (100, False, "Full"))

# ---------- the sky ----------
same("night, day and the times between", [s.sky.at(h)["at"][1] for h in (0, 2, 6.5, 12, 18.5, 23)], [350, 350, 640, 330, 560, 350])
same("nothing jumps in between", max(abs(s.sky.at(m / 60)["at"][1] - s.sky.at((m + 1) / 60)["at"][1]) for m in range(1439)) < 6)
same("greetings", [s.sky.greeting(h) for h in (3, 7, 13, 20, 23)], ["Good night", "Good morning", "Good afternoon", "Good evening", "Good night"])
import cairo
for w, h in ((1366, 768), (800, 1280), (3440, 1440)):
    c = cairo.ImageSurface(cairo.FORMAT_RGB24, w, h)
    s.sky.paint(cairo.Context(c), w, h, s.sky.at(8))
    c.flush()
    d, n = c.get_data(), c.get_stride()
    same(f"{w} by {h} is painted up to every corner", all(any(d[y * n + x * 4 + i] for i in range(3)) for x in (0, w - 1) for y in (0, h - 1)))


# ---------- the conversation ----------
class Greeter:
    """LightDM as far as the conversation goes."""
    def __init__(self):
        self.on, self.log, self.inside, self.good = {}, [], False, False

    connect = lambda self, name, f: self.on.__setitem__(name, f)
    get_in_authentication = lambda self: self.inside
    get_is_authenticated = lambda self: self.good

    def cancel_authentication(self):
        self.log.append("cancel")
        self.inside = False

    def authenticate(self, name):
        self.log.append("begin " + name)
        self.inside, self.good = True, False

    def respond(self, word):
        self.log.append(f"say {word!r}")

    ask = lambda self, text="Password: ", kind=1: self.on["show-prompt"](self, text, kind)

    def end(self, good):
        self.inside, self.good = False, good
        self.on["authentication-complete"](self)


def talk(finger=False):
    g, told = Greeter(), []
    t = s.Talk(g, lambda *a: told.append(a))
    t.begin("ana", finger=finger)
    return g, t, told


g, t, told = talk()
g.ask()
t.say("secret")
g.end(True)
same("a password", (g.log, told), (["begin ana", "say 'secret'"], [("ready",), ("in",)]))
g, t, told = talk()
t.say("quick")
g.ask()
same("typed before LightDM asked", g.log, ["begin ana", "say 'quick'"])
g, t, told = talk(finger=True)
g.ask()
same("the finger reader is asked by itself", (g.log, told), (["begin ana", "say ''"], [("finger",)]))
t.say("4071")
g.ask()
g.end(True)
same("typing does not wait for the finger", (g.log[2:], told[-1]), (["cancel", "begin ana", "say '4071'"], ("in",)))
g, t, told = talk(finger=True)
g.ask()
g.on["show-message"](g, "Failed to match fingerprint", 1)
g.end(False)
same("a finger that does not fit", told[1:], [("message", "Failed to match fingerprint", True, True), ("no", True)])
g, t, told = talk()
g.ask()
t.say("old")
g.ask("New password: ")
t.say("new")
g.end(True)
same("a password that has to be changed", (g.log, told), (["begin ana", "say 'old'", "say 'new'"], [("ready",), ("ask", "New password: ", True), ("in",)]))
g, t, told = talk()
try:
    for _ in range(9):
        g.end(False)
        g.inside = True
    same("a sign-in that never asks ends it", False)
except RuntimeError:
    same("a sign-in that never asks ends it", True)

# ---------- typing, on a screen nobody sees ----------
WINDOW = """
import importlib.machinery, importlib.util, sys, os
l = importlib.machinery.SourceFileLoader("signin", sys.argv[1]); m = importlib.util.module_from_spec(importlib.util.spec_from_loader("signin", l)); sys.modules["signin"] = m; l.exec_module(m)
log = lambda *a: print(*a, flush=True)
class G:
    on, inside = {}, False
    connect = lambda s, n, f: s.on.__setitem__(n, f)
    get_lock_hint = lambda s: False
    get_select_user_hint = lambda s: None
    get_in_authentication = lambda s: s.inside
    get_is_authenticated = lambda s: False
    def cancel_authentication(s): s.inside = False
    def authenticate(s, n): s.inside = True; m.GLib.timeout_add(100, lambda: s.on["show-prompt"](s, "Password: ", 1) and False)
    def respond(s, w): log("word", repr(w))
class L:
    get_can_suspend = get_can_restart = get_can_shutdown = staticmethod(lambda: True)
    suspend, restart, shutdown = (staticmethod(lambda n=n: log("pressed", n)) for n in ("sleep", "restart", "off"))
p = m.Person(os.getuid(), "ana", "Ana Lima"); p.refresh = lambda: None; p.pin, p.finger = int(sys.argv[2]), False
if "touch" not in sys.argv:
    m.shutil.which = lambda n: None  # a computer without the keyboard on the screen
if "again" in sys.argv:
    m.GLib.timeout_add(1500, lambda: w.build() and False)
w = m.SignIn(G(), [p], L)
log("up")
m.Gtk.main()
"""


def types(*keys, pin=0, more=(), wait=0, ends="word"):
    """What comes out when somebody types this into a fresh sign-in screen."""
    j = subprocess.Popen([sys.executable, "-c", WINDOW, str(WHERE / "signin"), str(pin), *more], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, env={**os.environ, "DISPLAY": ":77", "HOME": str(T), "GDK_BACKEND": "x11"})
    j.stdout.readline()
    time.sleep(wait)
    for k in keys:
        subprocess.run(["xdotool", *k], env={**os.environ, "DISPLAY": ":77"}, stderr=subprocess.DEVNULL)
        time.sleep(.15)
    subprocess.run(["timeout", "2", "sh", "-c", "sleep 1"])
    j.terminate()
    return j.stdout.read().splitlines()


if shutil.which("Xvfb") and shutil.which("xdotool"):
    x = subprocess.Popen(["Xvfb", ":77", "-screen", "0", "1280x800x24", "-ac"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    t, k = (lambda w: ("type", "--delay", "25", w)), (lambda *w: ("key", *w))
    PW = "hafen lampe 4417"
    same("a password with spaces, typed while the screen still fades in", types(t(PW), k("Return")), [f"word {PW!r}"])
    same("and typed later", types(t(PW), k("Return"), wait=2.2), [f"word {PW!r}"])
    same("spaces and Enter alone press no button", types(k("space"), k("space"), k("Return"), pin=4), [])
    same("a PIN, typed at once", types(t("4071"), pin=4), ["word '4071'"])
    same("a password instead of the PIN", types(t(PW), k("Return"), pin=4), [f"word {PW!r}"])
    same("the screen is built anew while typing", types(t("hafen lam"), ("sleep", "1.6"), t("pe 4417"), k("Return"), more=("again",)), [f"word {PW!r}"])
    same("with Tab the buttons can be reached and pressed", types(k("Tab"), k("Tab"), k("space"), wait=1), ["pressed sleep"])
    if shutil.which("onboard"):
        tap = lambda x, y: ("mousemove", str(x), str(y), "sleep", "0.3", "click", "1")
        same("the keyboard on the screen, and the real one with it", types(t("ab"), tap(1017, 734), ("sleep", "7"), t("cd"), tap(420, 672), t("ef"), tap(1194, 50), ("sleep", "1"), t("gh"), k("Return"), more=("touch",), wait=2.2), ["word 'abcdsefgh'"])
    x.terminate()
else:
    print("  no Xvfb or xdotool here, so typing was not checked")


# ---------- the plain sign-in screen takes over ----------
box = T / "greeter"
box.mkdir()
text = (WHERE / "greeter").read_text()
for real, fake in (("/usr/sbin/lightdm-gtk-greeter", box / "plain"), ("/usr/lib/updraft/signin", box / "ours"), ("/usr/lib/*/girepository-1.0/LightDM-1.typelib", box / "typelib")):
    same(f"greeter knows {real}", real in text)
    text = text.replace(real, str(fake))
(box / "greeter").write_text(text)
(box / "plain").write_text("#!/bin/sh\necho plain\n")
(box / "bin").mkdir()
(box / "bin/xset").write_text(f"#!/bin/sh\n[ ! -e {box}/dark ]\n")  # answers like xset does, with or without a screen
for f in ("greeter", "plain", "bin/xset"):
    (box / f).chmod(0o755)


def start(ours, typelib=True, fresh=True, home=box / "home"):
    (box / "ours").write_text("#!/bin/sh\n" + ours + "\n")
    (box / "ours").chmod(0o755)
    (box / "typelib").write_text("") if typelib else (box / "typelib").unlink(missing_ok=True)
    if fresh:
        shutil.rmtree(box / "home", ignore_errors=True)
        (box / "home").mkdir()
    return subprocess.run([str(box / "greeter")], capture_output=True, text=True, timeout=20, env={"PATH": f"{box}/bin:/usr/bin:/bin", "HOME": str(home)}).stdout.split()


same("ours, when all is well", start('echo ours; rm "$1"'), ["ours"])
same("and again", start('echo ours; rm "$1"', fresh=False), ["ours"])
same("the part it needs is not there yet", start("echo ours", typelib=False), ["plain"])
same("it stops with a fault", start("echo ours; exit 3"), ["ours", "plain"])
same("and is left alone until the next start", start("echo ours", fresh=False), ["plain"])
note = next((box / "home/upario-sign-in").iterdir())
note.write_text("another start\n")
same("after a restart it gets another chance", start('echo ours; rm "$1"', fresh=False), ["ours"])
same("it is killed", start("echo ours; kill -SEGV $$"), ["ours", "plain"])
same("no place for its note", start("echo ours", home="/proc/nowhere"), ["plain"])
(box / "dark").write_text("")
same("the graphics ended: that is no fault", (start("echo ours; exit 1"), list((box / "home/upario-sign-in").iterdir())), (["ours"], []))
(box / "dark").unlink()
start("true")
(box / "ours").write_text('#!/bin/sh\ntrap \'rm "$1"; exit 0\' TERM\necho ours\nwhile :; do sleep .05; done\n')
shutil.rmtree(box / "home/upario-sign-in")
j = subprocess.Popen([str(box / "greeter")], stdout=subprocess.PIPE, text=True, env={"PATH": f"{box}/bin:/usr/bin:/bin", "HOME": str(box / "home")})
j.stdout.readline()
j.terminate()
same("LightDM ends it: no plain one, and no note left", (j.communicate(timeout=10)[0], j.returncode, list((box / "home/upario-sign-in").iterdir())), ("", 0, []))
(box / "ours").write_text("#!/bin/sh\ntrap 'exit 1' TERM\necho ours\nwhile :; do sleep .05; done\n")
j = subprocess.Popen([str(box / "greeter")], stdout=subprocess.PIPE, text=True, env={"PATH": f"{box}/bin:/usr/bin:/bin", "HOME": str(box / "home")})
j.stdout.readline()
j.terminate()
same("even when ours could not take its note away", (j.communicate(timeout=10)[0], list((box / "home/upario-sign-in").iterdir())), ("", []))

shutil.rmtree(T)
print(f"{done} checks, {len(bad)} wrong" if bad else f"All {done} checks passed")
sys.exit(1 if bad else 0)
