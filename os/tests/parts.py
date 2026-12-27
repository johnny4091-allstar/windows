#!/usr/bin/python3
"""Checks what os/shell/hardware.py finds on made-up computers, and what it does when a setting changes. Run it as it is; it changes nothing."""
import importlib, os, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "shell")]
sys.dont_write_bytecode = True
import computers

PATH, bad, done = os.environ["PATH"], [], 0


def same(what, got, want):
    global done
    done += 1
    if got != want:
        bad.append(f"{what}: got {got!r}, expected {want!r}")


def computer(name):
    root = tempfile.mkdtemp()
    c = computers.build(name, root)
    os.environ.update(UPDRAFT_SYS=root + "/sys", UPDRAFT_UDEV=root + "/udev", XDG_CONFIG_HOME=root + "/config", PATH=root + "/bin:" + PATH)
    for m in ("hardware", "backend"):
        sys.modules.pop(m, None)
    h = importlib.import_module("hardware")
    h.finger = lambda: c["finger"] and {**c["finger"], "path": "/"}
    calls = lambda: (Path(root, "calls").read_text().splitlines() if Path(root, "calls").exists() else [], Path(root, "calls").unlink(missing_ok=True))[0]
    return h, h.parts(), calls, Path(root)


def rules(h):
    try:
        h.choose("mode; rm", 1)
        return False
    except h.Problem:
        return True


h, p, calls, root = computer("laptop")
same("laptop kind", (p["kind"], p["model"]), ("laptop", "LENOVO ThinkPad T14 Gen 3"))
same("laptop screen", [(s["own"], s["inch"], s["w"], s["h"], s["hz"], s["rates"], s["name"]) for s in p["screens"]], [(True, 14, 1920, 1200, 60, [48, 60], "B140UAN02.1")])
same("laptop camera", p["cams"], [{"name": "Integrated Camera", "node": "/dev/video0", "on": True, "usb": True}])
same("a touchpad is no mouse", (p["pad"], p["mouse"]), (True, []))
same("laptop parts", [bool(p[k]) for k in ("lid", "light", "bright", "bt", "touch", "pen", "turn", "folds", "keys")], [True, True, True, True, False, False, False, False, True])
same("laptop battery", p["batt"], {"health": 90, "cycles": 118, "limit": False})
same("laptop lights", (p["kbd"], p["now"]["kl"]), ({"steps": 2}, 1))
same("laptop network", (p["lan"], bool(p["wifi"]), p["dead"]), ([{"on": False, "speed": 0}], True, []))
same("laptop modes", (p["modes"], p["now"]["mode"], p["now"]["rest"]), (["save", "bal", "fast"], "bal", "20"))
same("laptop sound", (len(p["sound"]["outs"]), p["sound"]["outs"][0]["on"], p["sound"]["jack"], p["sound"]["plug"], p["sound"]["mic"]), (1, True, True, False, {"vol": 70, "on": True}))
same("laptop heat", (p["temp"], p["fan"], p["card"]), (46, 0, {"in": False}))
calls()
h.apply_input()
got = [c for c in calls() if "set-prop" in c]
same("tap to click is switched on", "xinput set-prop 11 libinput Tapping Enabled 1" in got, True)
same("only changes are sent", got, ["xinput set-prop 11 libinput Tapping Enabled 1"])
h.choose("natural", True)
same("scrolling follows fingers", "xinput set-prop 11 libinput Natural Scrolling Enabled 1" in calls(), True)
h.choose("pad", False)
same("touchpad off", "xinput set-prop 11 libinput Send Events Mode Enabled 1 0" in calls(), True)
h.choose("speed", 100)
same("pointer speed", "xinput set-prop 13 libinput Accel Speed 1.000000" in calls(), True)
same("choices are kept", (h.prefs()["pad"], h.prefs()["natural"], h.prefs()["speed"], h.prefs()["tap"]), (False, True, 100, True))
h.choose("limit", True); h.choose("lid", "none"); h.choose("cam", False)
same("administrator parts", [c for c in calls() if c.startswith("pkexec")], [f"pkexec /usr/lib/updraft/part {x}" for x in ("limit 80", "lid none", "camera off")])
h.choose("kl", 2)
same("keyboard lights", "brightnessctl -q -c leds -d tpacpi::kbd_backlight set 2" in calls(), True)
same("unknown settings are refused", rules(h), True)

h, p, calls, root = computer("fold")
same("fold kind", (p["kind"], p["touch"], p["pen"], p["turn"], p["folds"]), ("touch", True, True, True, True))
same("two screens", [(s["id"], s["inch"], s["name"]) for s in p["screens"]], [("eDP", 13, "LQ133M1"), ("HDMI-A-0", 27, "DELL U2719D")])
same("side by side", p["now"]["scr"], "ext")
same("Bluetooth mouse", p["mouse"], ["Logitech M720 Triathlon"])
same("a new battery", p["batt"], {"health": 95, "cycles": None, "limit": None})
same("no driver", [d["what"] for d in p["dead"]], ["Wi-Fi", "Fingerprint reader"])
same("headphones", (p["sound"]["plug"], [o["kind"] for o in p["sound"]["outs"]]), (True, ["own", "screen"]))
same("two modes", p["modes"], ["save", "bal"])
calls()
h.arrange("two")
same("only the new screen", [c for c in calls() if "--output" in c and "--off" in c], ["xrandr --output eDP --off --output HDMI-A-0 --auto --scale 1x1 --pos 0x0 --primary"])
h.arrange("same")
same("the same picture", [c for c in calls() if "--same-as" in c], ["xrandr --output eDP --mode 1920x1080 --pos 0x0 --primary --output HDMI-A-0 --same-as eDP --mode 1920x1080 --scale 1x1"])
h.choose("scr", "one")
h.choose("hz", ["HDMI-A-0", 75])
got = calls()
same("only the laptop", "xrandr --output eDP --auto --scale 1x1 --pos 0x0 --primary --output HDMI-A-0 --off" in got, True)
same("smoother", "xrandr --output HDMI-A-0 --mode 2560x1440 --rate 75.0" in got, True)
h.arrange(shut=True)
same("lid closed, all on the other screen", any("--output eDP --off" in c for c in calls()), True)
h.choose("touch", False)
same("touchscreen off", "xinput disable 12" in calls(), True)

h, p, calls, root = computer("tower")
same("tower kind", (p["kind"], p["pad"], p["lid"], p["batt"], p["cams"], p["kbd"], p["bright"]), ("desktop", False, False, None, [], None, False))
same("tower graphics", (p["gpu"][0]["nv"], "RTX 3060" in p["gpu"][0]["name"] or not Path("/usr/share/misc/pci.ids").exists()), ("need", True))
same("tower screen", (p["screens"][0]["inch"], p["screens"][0]["rates"], p["screens"][0]["hz"]), (27, [60, 120, 165], 60))
same("tower mouse and controller", (p["mouse"], p["joy"]), (["Logitech G502 HERO Gaming"], ["Microsoft X-Box 360 pad"]))
same("tower cable", p["lan"], [{"on": True, "speed": 1000}])
same("tower drives", [d["size"] // 10**9 for d in p["disks"]], [1000, 2000])
same("a desktop stays on", (p["now"]["rest"], p["fan"], p["sound"]["ins"]), ("0", 900, []))
h.choose("rest", "60")
same("until someone chooses", h.parts()["now"]["rest"], "60")

h, p, calls, root = computer("virtual")
same("virtual PC", (p["kind"], p["screens"][0]["inch"], p["mouse"], p["modes"], p["sound"]["outs"], p["gpu"][0]["nv"], p["dead"]), ("desktop", 0, ["ImExPS/2 Generic Explorer"], [], [], "", []))
same("missing answers are no trouble", h.key("glow"), None)

# What the fingerprint switches write is what Settings looks for.
shell = Path(__file__).parents[1]
code, pam = (shell / "shell/hardware.py").read_text(), shell / "files/usr/share/pam-configs"
for where, name in (("lock", "lightdm"), ("ask", "polkit-1")):
    same(f"finger switch {where}", (f"service = {name}" in (pam / f"updraft-finger-{where}").read_text(), f'"{where}": "service = {name}" in auth' in code), (True, True))

print("\n".join(bad) if bad else f"{done} checks passed")
sys.exit(bool(bad))
