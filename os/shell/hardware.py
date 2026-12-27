"""What this computer has, and the settings that belong to those parts.

`parts` reads the machine and leaves out what is not there, so the desktop shows only what fits. `choose` changes one
setting and remembers it. `Watch` tells the desktop when something is plugged in, folded, pressed or played."""
import functools
import ctypes, fcntl, glob, json, os, pwd, re, shutil, struct, subprocess, threading, time
from pathlib import Path

import backend
from backend import CONF, LIVE, SYS, Problem, about, read


def run(*cmd, **kw):
    """Like the one in backend.py, but a program that is not there has nothing to say."""
    return backend.run(*cmd, **kw) if kw.get("check") or shutil.which(cmd[0]) else ""


def lacks():
    """Parts of this version that did not come along with the update."""
    want = re.findall(r"[a-z0-9][a-z0-9.+-]+", run("dpkg-query", "-W", "-f", "${Recommends}", "updraft-desktop"))
    have = {l.split()[0] for l in run("dpkg-query", "-W", "-f", "${Package} ${db:Status-Status}\n", *want).splitlines() if l.endswith(" installed")} if want else set()
    return sorted(set(want) - have)


# Tests point this, and SYS in backend.py, at the parts of another computer.
UDEV = os.environ.get("UPDRAFT_UDEV", "/run/udev/data")
PART = "/usr/lib/updraft/part"
USER = pwd.getpwuid(os.getuid()).pw_name
SAVED = CONF / "hardware.json"
lock = threading.RLock()

DEFAULTS = {"pad": True, "tap": True, "natural": False, "typing": True, "mouseoff": False, "speed": 50, "left": False, "klidle": True,
            "touch": True, "osk": True, "turn": True, "tablet": False, "autob": False, "btn": "ask", "rest": None, "scr": {}, "hz": {}, "seen": []}


def prefs():
    try:
        return {**DEFAULTS, **json.loads(read(SAVED) or "{}")}
    except ValueError:
        return dict(DEFAULTS)


def keep(**new):
    with lock:
        now = {**prefs(), **new}
        CONF.mkdir(parents=True, exist_ok=True)
        tmp = SAVED.with_suffix(".new")
        tmp.write_text(json.dumps(now))
        tmp.replace(SAVED)
    return now


def number(path):
    try:
        return int(read(path))
    except ValueError:
        return None


def part(*args):
    """The few switches that need an administrator. /usr/lib/updraft/part accepts nothing else."""
    p = subprocess.run(["pkexec", PART, *args], capture_output=True, text=True, timeout=60)
    if p.returncode:
        raise Problem(p.stderr.strip().splitlines()[-1] if p.stderr.strip() and p.returncode == 1 else "This computer did not allow that change.")


# ---------- names ----------
MAKERS = {"8086": "Intel", "10de": "NVIDIA", "1002": "AMD", "1022": "AMD", "10ec": "Realtek", "14c3": "MediaTek", "14e4": "Broadcom", "168c": "Qualcomm", "17cb": "Qualcomm", "1af4": "Virtual", "1234": "Virtual", "15ad": "VMware", "80ee": "VirtualBox"}
_ids = {}


def pci_name(vendor, device):
    """What the maker calls this chip, short enough for one line."""
    if not _ids:
        now = ""
        for line in read("/usr/share/misc/pci.ids").splitlines():
            if line[:1] not in ("#", "\t", "") and line[4:6] == "  ":
                now = line[:4]
            elif line.startswith("C "):
                break
            elif line[:1] == "\t" and line[1:2] != "\t":
                _ids[now + line[1:5]] = line[7:]
        _ids.setdefault("", "")
    name = _ids.get(vendor + device, "")
    brand = re.search(r"\[(.+?)\]", name)
    name = re.sub(r"\s+", " ", re.sub(r"\(.*?\)|\b(Wireless|Network|Adapter|Controller|802\.11\S*|PCIe?|Express|Gigabit Ethernet|Graphics Family)\b", " ", brand[1].split(" / ")[0] if brand else name)).strip(" ,-")
    maker = MAKERS.get(vendor, "")
    return name if maker and name.startswith(maker) else f"{maker} {name}".strip()


def pci():
    out = []
    for d in sorted(glob.glob(SYS + "/bus/pci/devices/*")):
        v, i = read(d + "/vendor")[2:], read(d + "/device")[2:]
        out.append({"path": d, "class": read(d + "/class")[2:6], "vendor": v, "name": pci_name(v, i), "driver": os.path.basename(os.path.realpath(d + "/driver")) if os.path.exists(d + "/driver") else ""})
    return out


# ---------- input: touchpad, mouse, touchscreen, pen, controllers, switches ----------
def inputs():
    out = []
    for e in glob.glob(SYS + "/class/input/event*"):
        tags = set(re.findall(r"^E:ID_INPUT_(\w+)=1", read(f"{UDEV}/c{read(e + '/dev')}"), re.M))
        sw = read(e + "/device/capabilities/sw").split()
        out.append({"node": "/dev/input/" + os.path.basename(e), "name": read(e + "/device/name"), "is": tags, "bus": read(e + "/device/id/bustype"), "sw": int(sw[-1], 16) if sw else 0})
    return out


def of_kind(l, *kinds):
    return [d for d in l if d["is"] & set(kinds)]


def mice(l, desktop):
    """Mice someone plugged in. Many touchpads also call themselves a mouse, on the I2C or PS/2 wires inside a laptop."""
    wires = ("0003", "0005", "0006") + (("0011",) if desktop else ())
    return sorted({re.sub(r"\s+Mouse$", "", d["name"]) or "Mouse" for d in of_kind(l, "MOUSE") if d["bus"] in wires and not d["is"] & {"TOUCHPAD", "TOUCHSCREEN", "POINTINGSTICK", "TABLET", "JOYSTICK"} and "eyboard" not in d["name"]})


def pointers():
    """The settings X keeps for each device: {node: (number, {name: value})}."""
    out = {}
    for n in re.findall(r"id=(\d+)\s+\[(?:slave  pointer|floating slave)", run("xinput", "list", "--short")):
        p = dict(re.findall(r"^\s+(.+?) \(\d+\):\s*(.*)$", run("xinput", "list-props", n), re.M))
        if "Device Node" in p:
            out[p["Device Node"].strip('"')] = (n, p)
    return out


def apply_input():
    """Give every pointing device its settings. X forgets them when a device goes and comes back."""
    c, have, seen = prefs(), {d["node"]: d for d in inputs()}, pointers()

    def put(n, p, name, *v):
        # libinput lists only what a device can do, and answers an error for the rest.
        if name in p and p[name].replace(" ", "") != ",".join(v):
            run("xinput", "set-prop", n, name, *v)
    yes, speed = lambda b: "1" if b else "0", f"{(c['speed'] - 50) / 50:.6f}"
    own = next((s["id"] for s in screens() if s["own"] and s["on"]), None)
    for node, (n, p) in seen.items():
        kind = have.get(node, {}).get("is", set())
        if "libinput Tapping Enabled" in p:
            put(n, p, "libinput Tapping Enabled", yes(c["tap"]))
            put(n, p, "libinput Natural Scrolling Enabled", yes(c["natural"]))
            put(n, p, "libinput Disable While Typing Enabled", yes(c["typing"]))
            put(n, p, "libinput Accel Speed", speed)
            put(n, p, "libinput Send Events Mode Enabled", yes(not c["pad"]), yes(c["pad"] and c["mouseoff"]))
        elif kind & {"TOUCHSCREEN", "TABLET"}:
            if "TOUCHSCREEN" in kind:
                run("xinput", "enable" if c["touch"] else "disable", n)
            if own:
                run("xinput", "map-to-output", n, own)
        elif "libinput Accel Speed" in p:
            put(n, p, "libinput Accel Speed", speed)
            put(n, p, "libinput Left Handed Enabled", yes(c["left"]))


# ---------- screens ----------
def edid_name(hexa):
    try:
        b = bytes.fromhex(hexa)
        for at in range(54, 126, 18):
            if b[at:at + 5] == b"\0\0\0\xfc\0":
                return b[at + 5:at + 18].decode("ascii", "ignore").strip()
    except ValueError:
        pass
    return ""


def screens(look=False):
    out, now, edid = [], None, None
    for line in run("xrandr", *(() if look else ("--current",)), "--prop").splitlines():
        m = re.match(r"(\S+) (connected|disconnected)( primary)?(?: (\d+)x(\d+)\+(-?\d+)\+(-?\d+))?(?: (left|right|inverted))?[^)]*\)(?: (\d+)mm x (\d+)mm)?", line)
        if m:
            now = edid = None
            if m[2] == "connected":
                w, h = int(m[9] or 0), int(m[10] or 0)
                now = {"id": m[1], "own": bool(re.match(r"(eDP|LVDS|DSI)", m[1])), "main": bool(m[3]), "on": bool(m[4]), "w": int(m[4] or 0), "h": int(m[5] or 0), "at": (int(m[6] or 0), int(m[7] or 0)), "turn": m[8] or "normal", "inch": round((w * w + h * h) ** .5 / 25.4) if w * h > 5000 else 0, "name": "", "modes": {}, "hz": 0, "rates": []}
                out.append(now)
        elif now and "EDID:" in line:
            edid = ""
        elif now and edid is not None and re.fullmatch(r"\s+[0-9a-f]{32}", line):
            edid += line.strip()
            if len(edid) == 256:
                now["name"], now["key"] = edid_name(edid), edid[16:40]
        elif now and ":" in line:
            edid = None
        elif now and (m := re.match(r"\s+(\d+x\d+)\s+(\d.*)", line)):
            now["modes"].setdefault(m[1], []).extend(float(r) for r in re.findall(r"([\d.]+)", m[2]))
            if "*" in m[2]:
                now["hz"], now["mode"] = round(float(re.search(r"([\d.]+)\*", m[2])[1])), m[1]
    for s in out:
        s["rates"] = sorted({round(r) for r in s["modes"].get(s.get("mode"), [])})
        s["best"] = next(iter(s["modes"]), "")
        if not s["on"] and s["best"]:
            s["w"], s["h"] = (int(n) for n in s["best"].split("x"))
        s.setdefault("key", s["id"])
    return out


def main_screen(l):
    return next((s for s in l if s["own"]), None) or next((s for s in l if s["main"]), None) or (l[0] if l else None)


def arrange(how=None, shut=False):
    """Use two or more screens together: 'ext' side by side, 'same' picture, only the 'two' new ones, only this 'one'."""
    l = screens(look=True)
    me = main_screen(l)
    rest = [s for s in l if s is not me]
    if not me:
        return
    how = how or prefs()["scr"].get(rest[0]["key"], "ext") if rest else "one"
    if shut and rest:
        how = "two"
    cmd, size = ["xrandr"], lambda m: [int(x) for x in m.split("x")]
    for gone in re.findall(r"^(\S+) disconnected (?:primary )?\d+x", run("xrandr", "--current"), re.M):
        cmd += ["--output", gone, "--off"]
    if how == "same":
        both = [m for m in me["modes"] if all(m in s["modes"] for s in rest)]
        mode = max(both, key=lambda m: size(m)[0] * size(m)[1]) if both else me["best"]
        cmd += ["--output", me["id"], "--mode", mode, "--pos", "0x0", "--primary"]
        for s in rest:
            cmd += ["--output", s["id"], "--same-as", me["id"]] + (["--mode", mode, "--scale", "1x1"] if mode in s["modes"] else ["--auto", "--scale-from", mode])
    else:
        on = [me] * (how in ("ext", "one")) + rest * (how in ("ext", "two"))
        before = None
        for s in [me, *rest]:
            if s in on:
                cmd += ["--output", s["id"], "--auto", "--scale", "1x1"] + (["--right-of", before] if before else ["--pos", "0x0", "--primary"])
                before = s["id"]
            else:
                cmd += ["--output", s["id"], "--off"]
    run(*cmd, check=True)
    for s in l:
        r = prefs()["hz"].get(s["key"])
        if r and s["best"] and r in {round(x) for x in s["modes"].get(s["best"], [])} and how != "same":
            smooth(s["id"], r)


def smooth(name, hz):
    s = next((s for s in screens() if s["id"] == name and s["on"]), None)
    if not s or int(hz) not in s["rates"]:
        raise Problem("That screen cannot do that.")
    exact = next(r for r in s["modes"][s["mode"]] if round(r) == int(hz))
    if s["hz"] != int(hz):
        run("xrandr", "--output", name, "--mode", s["mode"], "--rate", str(exact), check=True)
    return s["key"]


def turn(way):
    """Turn the built-in screen, and its touch layer with it."""
    s = next((s for s in screens() if s["own"] and s["on"]), None)
    if s and s["turn"] != way:
        run("xrandr", "--output", s["id"], "--rotate", way)
        apply_input()


# ---------- sound ----------
def sound():
    out = {"outs": [], "ins": [], "jack": False, "plug": False, "mic": None}
    try:
        l = json.loads(run("pw-dump", timeout=6) or "[]")
    except (Problem, ValueError):
        return out
    default = {}
    for o in l:
        if o.get("type", "").endswith(":Metadata") and o.get("props", {}).get("metadata.name") == "default":
            default.update({m["key"]: (m.get("value") or {}).get("name") for m in o.get("metadata", []) if isinstance(m.get("value"), dict)})
    for o in l:
        info = o.get("info") or {}
        p = info.get("props") or {}
        if o.get("type", "").endswith(":Device"):
            for r in (info.get("params") or {}).get("EnumRoute") or []:
                if "headphone" in r.get("name", "").lower() and r.get("direction") == "Output":
                    out["jack"], out["plug"] = True, out["plug"] or r.get("available") == "yes"
        kind = {"Audio/Sink": "outs", "Audio/Source": "ins"}.get(p.get("media.class"))
        name = p.get("node.name", "")
        if kind and name != "auto_null":
            what = "bt" if name.startswith("bluez") else "screen" if re.search("hdmi|displayport", name, re.I) else "usb" if ".usb-" in name else "phones" if re.search("headphone", name, re.I) else "own"
            out[kind].append({"id": o["id"], "name": p.get("node.description") or p.get("node.nick") or name, "kind": what, "on": default.get("default.audio." + ("sink" if kind == "outs" else "source")) == name})
    if out["ins"]:
        m = re.search(r"Volume: ([\d.]+)(.*MUTED)?", run("wpctl", "get-volume", "@DEFAULT_AUDIO_SOURCE@", timeout=4))
        out["mic"] = {"vol": round(float(m[1]) * 100), "on": not m[2]} if m else None
    return out


# ---------- camera ----------
def usb():
    """Everything on USB, with the kinds of its parts."""
    out = []
    for d in sorted(glob.glob(SYS + "/bus/usb/devices/*")):
        if ":" not in os.path.basename(d) and read(d + "/idVendor"):
            faces = [(read(f + "/bInterfaceClass"), read(f + "/bInterfaceSubClass"), f) for f in glob.glob(d + "/" + os.path.basename(d) + ":*")]
            out.append({"path": d, "id": read(d + "/idVendor") + ":" + read(d + "/idProduct"), "name": read(d + "/product"), "faces": faces, "hub": read(d + "/bDeviceClass") == "09", "fixed": read(d + "/removable") == "fixed"})
    return out


def cameras(on_usb=None):
    """Cameras, also one that is switched off. An infrared camera for face recognition is not one to show a picture with."""
    out = []
    for d in on_usb if on_usb is not None else usb():
        control = [f for c, s, f in d["faces"] if (c, s) == ("0e", "01")]
        nodes = [v for f in control for v in glob.glob(f + "/video4linux/video*") if read(v + "/index") == "0"]
        for v in sorted(nodes, key=lambda v: int(v.rsplit("video", 1)[1])) or control[:1]:
            name = read(v + "/name").split(":")[0] or d["name"] or "Camera"
            if not re.search(r"\b(IR|infrared)\b", name):
                out.append({"name": name, "node": "/dev/" + os.path.basename(v) if v in nodes else "", "on": v in nodes, "usb": True})
    for v in sorted(glob.glob(SYS + "/class/video4linux/video*")):
        node = "/dev/" + os.path.basename(v)
        if read(v + "/index") == "0" and "/usb" not in os.path.realpath(v) and not re.search(r"ipu\d|isys|meta|codec|m2m", read(v + "/name"), re.I) and node not in [c["node"] for c in out]:
            out.append({"name": read(v + "/name").split(":")[0], "node": node, "on": True, "usb": False})
    return out[:4]


def camera_user():
    """The program that has a camera open now, if any."""
    nodes, found = set(glob.glob("/dev/video*")), ""
    for p in glob.glob("/proc/[0-9]*") if nodes else ():
        try:
            if any(os.readlink(f) in nodes for f in glob.glob(p + "/fd/*")):
                name = read(p + "/comm")
                if int(p[6:]) == os.getpid():
                    return "Upario"
                found = "An app" if re.match("pipewire|wireplumber", name) else re.sub(r"[-.](bin|esr|x86.*)$", "", name).capitalize() or "An app"
                if found != "An app":
                    return found
        except OSError:
            continue
    return found


class Camera:
    """Pictures from a camera, one at a time, for the test in Settings."""
    line = sink = None

    @classmethod
    def start(cls, node):
        if node not in [c["node"] for c in cameras() if c["on"]]:
            raise Problem("That camera is not there any more.")
        import gi
        gi.require_version("Gst", "1.0")
        from gi.repository import Gst
        Gst.init(None)
        cls.stop()
        # Most cameras send finished JPEG pictures. The others are turned into some.
        for form in ("image/jpeg,width=[320,1280],height=[180,800]", "video/x-raw ! videoconvert ! videoscale ! video/x-raw,width=640,height=480,pixel-aspect-ratio=1/1 ! jpegenc quality=80", "image/jpeg"):
            try:
                line = Gst.parse_launch(f"v4l2src device={node} ! {form} ! appsink name=out max-buffers=1 drop=true sync=false")
            except Exception:  # this camera cannot send that form
                continue
            line.set_state(Gst.State.PLAYING)
            if line.get_state(5 * Gst.SECOND)[0] != Gst.StateChangeReturn.FAILURE and line.get_by_name("out").emit("try-pull-sample", 5 * Gst.SECOND):
                cls.line, cls.sink = line, line.get_by_name("out")
                return True
            line.set_state(Gst.State.NULL)
        raise Problem("The camera did not send a picture. Another program may be using it.")

    @classmethod
    def frame(cls):
        s = cls.sink and cls.sink.emit("try-pull-sample", 500_000_000)
        if not s:
            raise FileNotFoundError("camera")
        b = s.get_buffer()
        return b.extract_dup(0, b.get_size())

    @classmethod
    def stop(cls):
        if cls.line:
            from gi.repository import Gst
            cls.line.set_state(Gst.State.NULL)
        cls.line = cls.sink = None
        return True


# ---------- power ----------
def supply():
    for p in sorted(glob.glob(SYS + "/class/power_supply/*")):
        if read(p + "/type") == "Battery" and read(p + "/scope") != "Device":
            return p
    return None


def battery():
    p = supply()
    if not p:
        return None
    full, new = (number(p + "/energy_" + k) or number(p + "/charge_" + k) for k in ("full", "full_design"))
    limit = number(p + "/charge_control_end_threshold")
    return {"health": min(100, round(100 * full / new)) if full and new else None, "cycles": number(p + "/cycle_count") or None, "limit": limit if limit is None else 0 < limit <= 85}


def modes():
    """What the processor can do: some computers have no fastest mode."""
    try:
        text = run("busctl", "get-property", "net.hadess.PowerProfiles", "/net/hadess/PowerProfiles", "net.hadess.PowerProfiles", "Profiles", "ActiveProfile", timeout=5)
    except Problem:
        return [], ""
    names = {"power-saver": "save", "balanced": "bal", "performance": "fast"}
    have, _, now = text.partition("\ns ")
    return [v for k, v in names.items() if f'"Profile" s "{k}"' in have], names.get(now.strip().strip('"'), "")


def lid_choice():
    m = re.search(r"^HandleLidSwitch=(\w+)", read("/etc/systemd/logind.conf.d/50-updraft-lid.conf"), re.M)
    return {"ignore": "none", "poweroff": "off"}.get(m[1] if m else "", "sleep")


def lights():
    for d in glob.glob(SYS + "/class/leds/*kbd_backlight*"):
        top = number(d + "/max_brightness")
        if top:
            return {"dev": os.path.basename(d), "path": d, "max": top, "steps": min(3, top), "now": -(-(number(d + "/brightness") or 0) * min(3, top) // top)}
    return None


def shine(step):
    k = lights()
    if k:
        run("brightnessctl", "-q", "-c", "leds", "-d", k["dev"], "set", str(round(k["max"] * max(0, min(k["steps"], int(step))) / k["steps"])))
        return {"step": max(0, min(k["steps"], int(step))), "steps": k["steps"]}


# ---------- fingerprint: fprintd does the work ----------
FP = "net.reactivated.Fprint"
READERS = {"138a", "06cb", "27c6", "04f3", "10a5", "1c7a", "2808", "147e", "0a5c", "05ba", "298d", "2541"}


@functools.cache  # one that nobody holds is closed again, and the fingerprint reader forgets who claimed it
def bus():
    from gi.repository import Gio
    return Gio.bus_get_sync(Gio.BusType.SYSTEM, None)


def fp(path, face, method, args=None, wait=5000):
    from gi.repository import GLib
    try:
        return bus().call_sync(FP, path, f"{FP}.{face}", method, args, None, 0, wait, None).unpack()
    except GLib.Error as e:
        raise Problem(e.message)


FINGERS = [f"{side}-{f}" for f in ("index-finger", "thumb", "middle-finger", "ring-finger", "little-finger") for side in ("right", "left")]


def finger():
    from gi.repository import GLib
    try:
        l = fp("/net/reactivated/Fprint/Manager", "Manager", "GetDevices")[0]
    except Problem:
        return None
    if not l:
        return None
    try:
        saved = fp(l[0], "Device", "ListEnrolledFingers", GLib.Variant("(s)", (USER,)))[0]
    except Problem:
        saved = []
    auth = read("/etc/pam.d/common-auth")
    return {"path": l[0], "saved": len(saved), "lock": "service = lightdm" in auth, "ask": "service = polkit-1" in auth, "names": saved}


class Enrol:
    """Learning a new finger: several touches, each one reported to the page."""
    now = None

    @classmethod
    def start(cls, tell):
        from gi.repository import Gio, GLib
        cls.stop()
        f = finger()
        if not f:
            raise Problem("The fingerprint reader did not answer.")
        path, b, state = f["path"], bus(), {"n": 0}
        fp(path, "Device", "Claim", GLib.Variant("(s)", (USER,)))
        stages = b.call_sync(FP, path, "org.freedesktop.DBus.Properties", "Get", GLib.Variant("(ss)", (FP + ".Device", "num-enroll-stages")), None, 0, 3000, None).unpack()[0]

        def heard(_b, _s, _p, _i, _n, args):
            result, done = args.unpack()
            if result == "enroll-stage-passed":
                state["n"] += 1
            tell(ev="finger", n=state["n"], of=max(1, stages), done=done, ok=result == "enroll-completed", again=result not in ("enroll-stage-passed", "enroll-completed"))
            if done:
                cls.stop()
        sub = b.signal_subscribe(FP, FP + ".Device", "EnrollStatus", path, None, 0, heard)
        cls.now = (path, sub)
        try:
            # Asks for the password of the person first, which can take a while.
            free = [n for n in FINGERS if n not in f["names"]] or FINGERS
            fp(path, "Device", "EnrollStart", GLib.Variant("(s)", (free[0],)), wait=120000)
        except Problem:
            cls.stop()
            raise Problem("The finger was not added. You need to enter your password for that.")
        return max(1, stages)

    @classmethod
    def stop(cls):
        if cls.now:
            (path, sub), cls.now = cls.now, None
            for m in ("EnrollStop", "Release"):
                try:
                    fp(path, "Device", m)
                except Problem:
                    pass
            bus().signal_unsubscribe(sub)
        return True


def forget_fingers():
    from gi.repository import GLib
    f = finger()
    if f:
        fp(f["path"], "Device", "Claim", GLib.Variant("(s)", (USER,)))
        try:
            fp(f["path"], "Device", "DeleteEnrolledFingers2", wait=120000)
        finally:
            fp(f["path"], "Device", "Release")
    return True


def finger_use(where, on):
    """Where a saved finger may stand in for the password: 'lock' screen, or to 'ask' for approval."""
    part("finger", where, "on" if on else "off")
    return True


# ---------- printers ----------
def printers():
    """Printers that were added, and those that answer on the network or a cable."""
    try:
        added = dict(re.findall(r"^device for (\S+?): (.+)$", run("lpstat", "-v", timeout=8), re.M))
        seen = [l.split(None, 3) for l in run("lpstat", "-l", "-e", timeout=12).splitlines()]
    except Problem:
        return []
    nice = lambda n: re.sub(r"\s+", " ", n.replace("_", " ")).strip()
    out = [{"id": n, "name": nice(n), "uri": u, "added": True} for n, u in added.items()]
    host = lambda u: re.sub(r"^\w+://", "", u).split("/")[0].split(":")[0].lower()
    for l in seen:
        if len(l) == 4 and l[1] == "network" and l[0] not in added and re.match(r"ipps?://", l[3]) and host(l[3]) not in [host(p["uri"]) for p in out]:
            out.append({"id": l[0], "name": nice(l[0]), "uri": l[3], "added": False})
    return out


def printer_add(name):
    p = next((p for p in printers() if p["id"] == name and not p["added"]), None)
    if not p:
        raise Problem("That printer does not answer any more. Is it switched on?")
    part("printer", "add", re.sub(r"\W", "_", p["id"])[:60], p["uri"])
    return printers()


def printer_drop(name):
    part("printer", "remove", name)
    return printers()


def printer_test(name):
    page = next((f for f in ("/usr/share/cups/data/default-testpage.pdf", "/usr/share/cups/data/testprint") if os.path.exists(f)), None)
    if name not in [p["id"] for p in printers() if p["added"]] or not page:
        raise Problem("That printer is not there any more.")
    run("lp", "-d", name, "--", page, check=True)
    return True


# ---------- everything together ----------
def secure_boot():
    try:
        return Path(glob.glob(SYS + "/firmware/efi/efivars/SecureBoot-*")[0]).read_bytes()[-1] == 1
    except (IndexError, OSError):
        return False


def graphics(chips):
    out = []
    for c in chips:
        if c["class"][:2] != "03":
            continue
        g = {"name": c["name"] or "Graphics", "nv": ""}
        if c["vendor"] == "10de":
            mark = Path("/var/lib/dpkg/info/nvidia-driver.list")
            if c["driver"] == "nvidia":
                g["nv"] = "ok"
            elif mark.exists():
                g["nv"] = "boot" if mark.stat().st_mtime > time.time() - float(read("/proc/uptime", "0 0").split()[0]) else "bad"
            else:
                g["nv"] = "live" if LIVE else "secure" if secure_boot() else "need"
        out.append(g)
    return out


def disks():
    out, health = [], {}
    if SYS == "/sys":
        try:
            from gi.repository import GLib
            for path, faces in bus().call_sync("org.freedesktop.UDisks2", "/org/freedesktop/UDisks2", "org.freedesktop.DBus.ObjectManager", "GetManagedObjects", None, None, 0, 4000, None).unpack()[0].items():
                d = faces.get("org.freedesktop.UDisks2.Drive")
                ata, nvme = faces.get("org.freedesktop.UDisks2.Drive.Ata", {}), faces.get("org.freedesktop.UDisks2.NVMe.Controller", {})
                if d and (ata.get("SmartUpdated") or nvme.get("SmartUpdated")):
                    health[d.get("Model", "").strip()] = not ata.get("SmartFailing") and not nvme.get("SmartCriticalWarning")
        except GLib.Error:
            pass
    for d in sorted(glob.glob(SYS + "/block/*")):
        n = os.path.basename(d)
        if re.match(r"(sd|nvme|mmcblk|vd|xvd)", n) and not re.search(r"(boot|rpmb)", n) and read(d + "/removable") != "1" and "/usb" not in os.path.realpath(d) and number(d + "/size") and read(d + "/device/type") != "SD":
            model = read(d + "/device/model")
            out.append({"size": number(d + "/size") * 512, "ok": health.get(model)})
    return out


def heat():
    temp, fan = None, None
    for h in glob.glob(SYS + "/class/hwmon/hwmon*"):
        t = number(h + "/temp1_input")
        if t and (read(h + "/name") in ("coretemp", "k10temp", "zenpower") or temp is None and read(h + "/name") in ("acpitz", "thinkpad", "dell_smm")):
            temp = round(t / 1000)
        for f in glob.glob(h + "/fan*_input"):
            fan = max(fan or 0, number(f) or 0)
    return temp, fan


_slow = {}


def parts(fresh=False):
    """Everything the desktop needs to know about this computer. What is missing here is missing there."""
    chips, on_usb, pads, c = pci(), usb(), inputs(), prefs()
    chassis = number(SYS + "/class/dmi/id/chassis_type") or 0
    lid = any(d["sw"] & 1 for d in pads)
    touch = [d for d in of_kind(pads, "TOUCHSCREEN")]
    portable = chassis in (8, 9, 10, 14, 30, 31, 32) or lid or bool(supply())
    kind = ("touch" if touch else "laptop") if portable else "desktop"
    # The reader and the drives answer slowly and change only with what is on USB.
    now = [d["id"] for d in on_usb]
    if fresh or _slow.get("usb") != now:
        _slow.update(usb=now, finger=finger(), disks=disks())
    elif _slow["finger"]:
        _slow["finger"] = finger()
    me, fing, cams, power, k = about(), _slow["finger"], cameras(on_usb), battery(), lights()
    inner = {"cpu": re.sub(r"\s+", " ", re.sub(r"\(R\)|\(TM\)|\b(CPU|Processor|\d+-Core)\b|@.*$|with Radeon.*$|\d+th Gen", " ", me["cpu"])).strip(), "cores": me["cores"], "mem": me["mem"]}
    dead = [{"what": {"02": "Network", "04": "Sound"}[d["class"][:2]] if d["class"] != "0280" else "Wi-Fi", "name": d["name"]} for d in chips
            if d["class"] in ("0200", "0280", "0401", "0403") and (not d["driver"] or d["class"] == "0280" and not glob.glob(d["path"] + "/net/*") and not glob.glob(d["path"] + "/*/net/*"))]
    if any(re.search(r"ipu\d", read(v + "/name"), re.I) for v in glob.glob(SYS + "/class/video4linux/video*")) and not cams:
        dead.append({"what": "Camera", "name": "Upario has no driver for it yet"})
    if not fing and any(d["id"][:4] in READERS and d["faces"] and all(f[0] == "ff" for f in d["faces"]) for d in on_usb):
        dead.append({"what": "Fingerprint reader", "name": "Upario has no driver for it yet"})
    lan, wifi = [], ""
    for n in sorted(glob.glob(SYS + "/class/net/*")):
        if not os.path.exists(n + "/device") or read(n + "/type") != "1":
            continue
        if os.path.isdir(n + "/wireless") or os.path.exists(n + "/phy80211"):
            chip = next((d["name"] for d in chips if os.path.realpath(d["path"]) == os.path.realpath(n + "/device")), "")
            wifi = chip or "Wi-Fi"
        else:
            up = read(n + "/carrier") == "1"
            lan.append({"on": up, "speed": max(0, number(n + "/speed") or 0) if up else 0})
    temp, fan = heat()
    mode, active = modes()
    card = any(d["class"] == "0805" or d["driver"].startswith("rtsx") for d in chips) or bool(glob.glob(SYS + "/bus/usb/drivers/rtsx_usb/*:*"))
    inside = {"0e", "e0", "ff", "09"}
    show = screens()
    me = main_screen(show)
    others = [s for s in show if s is not me]
    how = ("two" if not me["on"] else "one" if not any(s["on"] for s in others) else "same" if any(s["on"] and s["at"] == me["at"] for s in others) else "ext") if me and others else ""
    return {
        **inner, "kind": kind, "live": LIVE, "model": " ".join(x for x in (read(SYS + "/class/dmi/id/sys_vendor"), read(SYS + "/class/dmi/id/product_name")) if x),
        "screens": [{k: s[k] for k in ("id", "own", "on", "w", "h", "inch", "name", "hz", "rates", "key")} for s in ([me] if me else []) + others],
        "lacks": [] if LIVE else lacks(), "gpu": graphics(chips), "cams": cams, "light": bool(glob.glob(SYS + "/bus/iio/devices/iio:device*/in_illuminance*")), "bright": bool(glob.glob(SYS + "/class/backlight/*")),
        "turn": portable and bool(glob.glob(SYS + "/bus/iio/devices/iio:device*/in_accel*")) and bool(touch), "sound": sound(),
        "keys": bool(of_kind(pads, "KEYBOARD")), "kbd": k and {"steps": k["steps"]}, "pad": bool(of_kind(pads, "TOUCHPAD")), "mouse": mice(pads, not portable), "touch": bool(touch), "pen": any("TABLET" in d["is"] and "TABLET_PAD" not in d["is"] for d in pads),
        "joy": sorted({d["name"] for d in of_kind(pads, "JOYSTICK") if not d["is"] & {"MOUSE", "TOUCHPAD"} and "Motion" not in d["name"]}), "folds": any(d["sw"] & 2 for d in pads), "finger": fing and {k: fing[k] for k in ("saved", "lock", "ask")},
        "lan": lan, "wifi": wifi, "bt": bool(glob.glob(SYS + "/class/bluetooth/hci*")), "card": {"in": any(read(m + "/type") == "SD" for m in glob.glob(SYS + "/class/mmc_host/*/mmc*:*"))} if card else None,
        "usb": sorted({d["name"] for d in on_usb if d["name"] and not d["hub"] and not d["fixed"] and not {f[0] for f in d["faces"]} & inside}), "batt": power, "lid": lid, "disks": _slow["disks"], "temp": temp, "fan": fan, "dead": dead, "modes": mode,
        "now": {**{x: c[x] for x in DEFAULTS if x not in ("scr", "hz", "seen")}, "rest": rest_time(c, portable), "kl": k["now"] if k else 0, "cam": all(x["on"] for x in cams), "lid": lid_choice() if lid else "", "limit": bool(power and power["limit"]), "mode": active, "scr": how, "fplock": bool(fing and fing["lock"]), "fpask": bool(fing and fing["ask"])}}


def rest_time(c, portable):
    """Minutes until the computer sleeps by itself. A desktop PC stays on unless someone chooses otherwise."""
    return str(c["rest"]) if c["rest"] is not None else "20" if portable and not LIVE else "0"


def choose(what, value):
    """Change one setting and keep it."""
    if what in ("pad", "tap", "natural", "typing", "mouseoff", "left", "touch", "speed"):
        keep(**{what: max(0, min(100, int(value))) if what == "speed" else bool(value)})
        apply_input()
    elif what in ("klidle", "osk", "turn", "tablet", "autob"):
        keep(**{what: bool(value)})
    elif what == "btn" and value in ("ask", "sleep", "off") or what == "rest" and str(value) in ("10", "20", "60", "0"):
        keep(**{what: value})
    elif what == "kl":
        shine(value)
    elif what == "cam":
        Camera.stop()
        part("camera", "on" if value else "off")
        time.sleep(.6)
    elif what == "limit":
        part("limit", "80" if value else "100")
    elif what == "lid" and value in ("sleep", "none", "off"):
        part("lid", value)
    elif what == "mic":
        run("wpctl", "set-mute", "@DEFAULT_AUDIO_SOURCE@", "0" if value else "1")
    elif what == "micv":
        run("wpctl", "set-volume", "@DEFAULT_AUDIO_SOURCE@", f"{max(0, min(100, int(value)))}%")
    elif what in ("out", "in"):
        run("wpctl", "set-default", str(int(value)))
    elif what == "mode":
        run("powerprofilesctl", "set", {"save": "power-saver", "bal": "balanced", "fast": "performance"}[value], check=True)
    elif what == "scr" and value in ("ext", "same", "two", "one"):
        l = screens()
        new = [s for s in l if s is not main_screen(l)]
        arrange(value)
        if new:
            keep(scr={**prefs()["scr"], new[0]["key"]: value})
    elif what == "hz":
        name, hz = value
        keep(hz={**prefs()["hz"], smooth(name, hz): int(hz)})
    else:
        raise Problem("Unknown setting.")
    return True


# ---------- what happens while the computer is on ----------
class Idle(ctypes.Structure):
    _fields_ = [("window", ctypes.c_ulong), ("state", ctypes.c_int), ("kind", ctypes.c_int), ("til", ctypes.c_ulong), ("idle", ctypes.c_ulong), ("mask", ctypes.c_ulong)]


class Watch:
    """Runs beside the desktop. `tell` sends an event to the page, `later` runs slow work away from the screen."""

    def __init__(self, tell, later, awake=lambda: False):
        import gi
        gi.require_version("GUdev", "1.0")
        from gi.repository import Gio, GLib, GUdev
        self.gio, self.glib, self.tell, self.later, self.awake = Gio, GLib, tell, later, awake
        self.timers, self.fds, self.rested, self.warned, self.dimmed = {}, {}, time.monotonic(), False, None
        self.closed = self.folded = False
        self.udev = GUdev.Client(subsystems=["input", "drm", "usb", "power_supply", "video4linux", "bluetooth", "leds"])
        self.udev.connect("uevent", self.changed)
        self.each(self.drives, self.hold_button, self.idle_setup, self.eyes, self.switches, self.light_keys, self.hear, self.sensors)
        GLib.timeout_add_seconds(5, self.tick)
        later(lambda: self.each(apply_input, lambda: arrange() if len(screens()) > 1 or prefs()["hz"] else None))

    def each(self, *jobs):
        for job in jobs:
            try:
                job()
            except Exception as e:  # one stubborn part must not stop the others
                print(f"hardware: {getattr(job, '__name__', '')} {e!r}", flush=True)

    def soon(self, name, ms, fn):
        """Do something once things have settled: one plug makes many events."""
        if name in self.timers:
            self.glib.source_remove(self.timers[name])

        def go():
            self.timers.pop(name, None)
            fn()
            return False
        self.timers[name] = self.glib.timeout_add(ms, go)

    def changed(self, _c, action, device):
        kind = device.get_subsystem()
        if kind == "power_supply":
            return self.soon("power", 300, lambda: self.tell(ev="power"))
        if kind == "leds" or kind == "drm" and action != "change" or kind == "usb" and device.get_devtype() != "usb_device":
            return
        if kind == "input" and action == "add":
            self.soon("input", 700, lambda: self.later(apply_input))
            self.soon("switches", 1500, self.switches)
        if kind == "video4linux":
            self.soon("eyes", 1500, self.eyes)
        self.soon("screens" if kind == "drm" else "parts", 900, self.new_screen if kind == "drm" else lambda: self.tell(ev="parts"))

    # ---------- screens ----------
    def new_screen(self):
        def work():
            was, l = getattr(self, "shown", None), screens(look=True)
            now = {s["key"] for s in l}
            if was != now:
                self.shown = now
                arrange(shut=self.closed)
                self.glib.idle_add(lambda: self.tell(ev="parts", screens=True) and False)
        self.later(work)

    # ---------- drives ----------
    def drives(self):
        self.vm = self.gio.VolumeMonitor.get()

        def added(_m, v):
            d = v.get_drive()
            if v.get_mount() or not v.can_mount() or d and not (d.is_removable() or d.is_media_removable()):
                return

            def done(v, r):
                try:
                    v.mount_finish(r)
                    root = v.get_mount().get_root()
                    i = root.query_filesystem_info("filesystem::size,filesystem::free", None)
                    self.tell(ev="drive", name=v.get_name(), path=root.get_path(), size=i.get_attribute_uint64("filesystem::size"), free=i.get_attribute_uint64("filesystem::free"))
                except self.glib.Error as e:
                    self.tell(ev="drive", name=v.get_name(), error=e.message)
            v.mount(0, None, None, done)
        self.vm.connect("volume-added", added)

    # ---------- the power button ----------
    def hold_button(self):
        """While the desktop runs, the power button asks here first. On the sign-in screen it still switches off."""
        try:
            r, l = bus().call_with_unix_fd_list_sync("org.freedesktop.login1", "/org/freedesktop/login1", "org.freedesktop.login1.Manager", "Inhibit", self.glib.Variant("(ssss)", ("handle-power-key", "Upario", "The desktop asks what to do", "block")), None, 0, 3000, None, None)
            self.fds["button"] = l.get(r.unpack()[0])
        except self.glib.Error as e:
            print("power button:", e.message)

    # ---------- being away ----------
    def idle_setup(self):
        self.xss = None
        try:
            x, s = ctypes.CDLL("libX11.so.6"), ctypes.CDLL("libXss.so.1")
            x.XOpenDisplay.restype, x.XDefaultRootWindow.restype = ctypes.c_void_p, ctypes.c_ulong
            x.XDefaultRootWindow.argtypes, s.XScreenSaverQueryInfo.argtypes = [ctypes.c_void_p], [ctypes.c_void_p, ctypes.c_ulong, ctypes.POINTER(Idle)]
            d = x.XOpenDisplay(None)
            if d:
                self.xss = (s, d, x.XDefaultRootWindow(d), Idle())
        except OSError as e:
            print("idle:", e)

    def away(self):
        """Seconds since someone last touched the computer."""
        if not self.xss:
            return 0
        s, d, w, i = self.xss
        return i.idle / 1000 if s.XScreenSaverQueryInfo(d, w, ctypes.byref(i)) else 0

    def tick(self):
        away, c = self.away(), prefs()
        if self.dimmed is None and c["klidle"] and away > 60:
            k = lights()
            if k and k["now"]:
                self.dimmed = k["now"]
                self.later(lambda: shine(0))
                self.glib.timeout_add(250, self.relight)
        after = int(rest_time(c, bool(supply()))) * 60
        if self.awake():
            self.rested = time.monotonic()
        away = min(away, time.monotonic() - self.rested)
        if after and away >= after - 60:
            if not self.warned:
                self.warned = True
                self.later(lambda: None if self.in_use() else self.glib.idle_add(lambda: self.tell(ev="sleepy") and False))
            elif away >= after:
                self.later(self.sleep)
        else:
            self.warned = False
        return True

    def relight(self):
        if self.away() < 1 and self.dimmed is not None:
            n, self.dimmed = self.dimmed, None
            self.later(lambda: shine(n))
        return self.dimmed is not None

    def in_use(self):
        """Music, a film, a call or an update keeps the computer awake."""
        try:
            held = run("busctl", "get-property", "org.freedesktop.login1", "/org/freedesktop/login1", "org.freedesktop.login1.Manager", "BlockInhibited", timeout=4)
            sounds = json.loads(run("pw-dump", timeout=6) or "[]")
        except (Problem, ValueError):
            return True
        return bool(re.search(r'[":](idle|sleep|shutdown)[":]', held)) or any((o.get("info") or {}).get("state") == "running" and (o["info"].get("props") or {}).get("media.class", "").startswith("Stream/") and o["info"]["props"].get("node.name") != "pw-record" for o in sounds)

    def sleep(self):
        if self.away() < 30 or self.in_use():
            return
        self.rested = time.monotonic()
        run("systemctl", "suspend")
        time.sleep(2)
        # Waking up is not the end of being away: count from here again.
        self.rested = time.monotonic()

    # ---------- the lid, and folding into a tablet ----------
    def switches(self):
        for name in [n for n in self.fds if n.startswith("/dev/input/")]:
            if not os.path.exists(name):
                os.close(self.fds.pop(name))
        for d in inputs():
            if d["sw"] & 3 and d["node"] not in self.fds:
                try:
                    fd = os.open(d["node"], os.O_RDONLY | os.O_NONBLOCK)
                except OSError:
                    continue
                self.fds[d["node"]] = fd
                b = bytearray(8)
                fcntl.ioctl(fd, 0x8008451B, b)  # EVIOCGSW: how the switches stand now
                self.stand(lid=bool(b[0] & 1) if d["sw"] & 1 else None, fold=bool(b[0] & 2) if d["sw"] & 2 else None)
                self.glib.io_add_watch(fd, self.glib.IOCondition.IN | self.glib.IOCondition.ERR | self.glib.IOCondition.HUP, self.switched)

    def switched(self, fd, cond):
        try:
            data = os.read(fd, 24 * 64)
        except OSError:
            return False
        for at in range(0, len(data) - 23, 24):
            kind, code, value = struct.unpack_from("HHi", data, at + 16)
            if kind == 5 and code in (0, 1):
                self.stand(**{("lid", "fold")[code]: bool(value)})
        return True

    def stand(self, lid=None, fold=None):
        if lid is not None and lid != self.closed:
            self.closed = lid
            # With another screen connected, everything moves there while the lid is closed.
            self.later(lambda: arrange(shut=lid) if len(screens()) > 1 else None)
            self.tell(ev="lid", closed=lid)
        if fold is not None and fold != self.folded:
            self.folded = fold
            keep(tablet=fold)
            self.tell(ev="fold", on=fold)

    # ---------- keyboard lights that the keyboard changes by itself ----------
    def light_keys(self):
        k = lights()
        path = k and k["path"] + "/brightness_hw_changed"
        if path and os.path.exists(path):
            try:
                fd = os.open(path, os.O_RDONLY)
                os.read(fd, 16)
            except OSError as e:
                if e.errno != 61:  # nothing has changed yet
                    return
            self.fds["lights"] = fd

            def pressed(fd, _c):
                os.lseek(fd, 0, 0)
                try:
                    os.read(fd, 16)
                except OSError:
                    pass
                n = lights()
                self.tell(ev="osd", what="glow", n=n["now"], of=n["steps"])
                return True
            self.glib.io_add_watch(fd, self.glib.IOCondition.PRI | self.glib.IOCondition.ERR, pressed)

    # ---------- who uses the camera ----------
    def eyes(self):
        """Linux says when a camera is opened or closed, so there is no need to keep looking."""
        libc = ctypes.CDLL(None, use_errno=True)
        if "eyes" not in self.fds:
            fd = libc.inotify_init1(os.O_NONBLOCK | os.O_CLOEXEC)
            if fd < 0:
                return
            self.fds["eyes"], self.user = fd, ""

            def seen(fd, _c):
                try:
                    os.read(fd, 4096)
                except OSError:
                    pass
                self.soon("eye", 500, lambda: self.later(look))
                return True

            def look():
                now = camera_user()
                if now != self.user:
                    self.user = now
                    self.glib.idle_add(lambda: self.tell(ev="camera", by=now) and False)
            self.glib.io_add_watch(fd, self.glib.IOCondition.IN, seen)
        for n in glob.glob("/dev/video*"):
            libc.inotify_add_watch(self.fds["eyes"], n.encode(), 0x20 | 0x18)  # opened, closed

    # ---------- headphones and other sound changes ----------
    def hear(self):
        try:
            p = subprocess.Popen(["pw-dump", "--monitor", "--no-colors"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL)
        except OSError:
            return
        self.ear = p
        os.set_blocking(p.stdout.fileno(), False)

        def news(fd, cond):
            try:
                data = os.read(fd, 1 << 18)
            except BlockingIOError:
                return True
            except OSError:
                data = b""
            if not data:
                p.wait()
                self.glib.timeout_add_seconds(10, lambda: self.hear() and False)
                return False
            self.soon("sound", 700, lambda: self.later(compare))
            return True

        def compare():
            s = sound()
            now = [s["plug"], [(o["id"], o["on"]) for o in s["outs"] + s["ins"]], s["mic"]]
            if now != getattr(self, "heard", None):
                self.heard = now
                self.glib.idle_add(lambda: self.tell(ev="sound", sound=s) and False)
        self.glib.io_add_watch(p.stdout.fileno(), self.glib.IOCondition.IN | self.glib.IOCondition.HUP, news)

    # ---------- light and turning ----------
    def sensors(self):
        """iio-sensor-proxy reads the sensors only while someone asks, so ask only for what is used."""
        if not glob.glob(SYS + "/bus/iio/devices/iio:device*"):
            return
        path, face, prop = "/net/hadess/SensorProxy", "net.hadess.SensorProxy", "org.freedesktop.DBus.Properties"
        ways = {"normal": "normal", "bottom-up": "inverted", "left-up": "left", "right-up": "right"}
        b = bus()

        def news(_b, _s, _p, _i, _n, args):
            new, c = args.unpack()[1], prefs()
            if new.get("AccelerometerOrientation") in ways and c["turn"]:
                self.soon("turn", 400, lambda: self.later(lambda: turn(ways[new["AccelerometerOrientation"]])))
            if "LightLevel" in new and c["autob"] and new.get("LightLevel") is not None:
                self.soon("lux", 1200, lambda: self.later(lambda: self.bright(new["LightLevel"])))
        b.signal_subscribe(face, prop, "PropertiesChanged", path, None, 0, news)
        for m in ("ClaimAccelerometer", "ClaimLight"):
            b.call(face, path, face, m, None, None, 0, 5000, None, None)

    def bright(self, lux):
        """Ten steps from a dark room to daylight, and no change for a small difference."""
        import math
        from backend import brightness
        want = max(12, min(100, round(12 + 20 * math.log10(1 + max(0, lux)))))
        now = brightness()
        if now is not None and abs(now - want) >= 8:
            brightness(want)
            self.glib.idle_add(lambda: self.tell(ev="power") and False)

    # ---------- the microphone test ----------
    def level(self, on):
        """Send how loud it is, about ten times a second, while the page shows the bars."""
        old = self.fds.pop("mic", None)
        if old:
            old.kill()
        if not on:
            return True
        try:
            p = self.fds["mic"] = subprocess.Popen(["pw-record", "--rate", "8000", "--channels", "1", "--format", "s16", "--latency", "100ms", "-"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        except OSError:
            return False

        def listen():
            while data := p.stdout.read(1600):
                peak = max((abs(x) for x in struct.unpack(f"<{len(data) // 2}h", data[:len(data) // 2 * 2])), default=0)
                self.glib.idle_add(lambda n=round(min(1, (peak / 32768) ** .5) * 100): self.tell(ev="level", n=n) and False)
            p.wait()
        threading.Thread(target=listen, daemon=True).start()
        return True


# ---------- special keys ----------
def player(what):
    """Pass a play key on to the program that plays now, or else to the first one that could."""
    from gi.repository import Gio, GLib
    b, found = Gio.bus_get_sync(Gio.BusType.SESSION, None), []
    ask = lambda name, path, face, method, args=None: b.call_sync(name, path, face, method, args, None, 0, 1500, None).unpack()
    try:
        for n in ask("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus", "ListNames")[0]:
            if n.startswith("org.mpris.MediaPlayer2."):
                state = ask(n, "/org/mpris/MediaPlayer2", "org.freedesktop.DBus.Properties", "Get", GLib.Variant("(ss)", ("org.mpris.MediaPlayer2.Player", "PlaybackStatus")))[0]
                found.append((["Playing", "Paused"].index(state) if state in ("Playing", "Paused") else 2, n))
        if found:
            ask(min(found)[1], "/org/mpris/MediaPlayer2", "org.mpris.MediaPlayer2.Player", {"play": "PlayPause", "next": "Next", "back": "Previous"}[what])
    except GLib.Error as e:
        print("player:", e.message)


def key(name):
    """Do what a key on the keyboard says, and answer what to show."""
    from backend import brightness, volume
    if name in ("louder", "quieter", "mute"):
        if name == "mute":
            run("wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "toggle")
        else:
            run("wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "0")
            run("wpctl", "set-volume", "-l", "1", "@DEFAULT_AUDIO_SINK@", "5%+" if name == "louder" else "5%-")
        v = volume()
        return {"what": "mute" if v["mute"] else "vol", "n": v["vol"], "of": 100} if v["has"] else None
    if name in ("brighter", "darker"):
        now = brightness()
        return None if now is None else {"what": "bright", "n": brightness(now + (8 if name == "brighter" else -8)), "of": 100}
    if name == "mic":
        run("wpctl", "set-mute", "@DEFAULT_AUDIO_SOURCE@", "toggle")
        m = sound()["mic"]
        return m and {"what": "mic" if m["on"] else "nomic"}
    if name in ("glow", "glow-up", "glow-down"):
        k = lights()
        if not k:
            return None
        n = (k["now"] + 1) % (k["steps"] + 1) if name == "glow" else k["now"] + (1 if name == "glow-up" else -1)
        r = shine(n)
        return {"what": "glow", "n": r["step"], "of": r["steps"]}
    if name == "pad":
        on = not prefs()["pad"]
        choose("pad", on)
        return {"what": "pad" if on else "nopad"}
    if name in ("play", "next", "back"):
        player(name)
        return None
    raise Problem("Unknown key.")
