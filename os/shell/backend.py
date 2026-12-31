"""Everything the desktop asks the machine to do. No function here builds a shell command line."""
import base64, glob, hashlib, json, os, pwd, re, shutil, subprocess, threading, time
from pathlib import Path

HELPER = "/usr/lib/updraft/helper"
CONF = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config")) / "updraft"
SHARE = Path(os.environ.get("UPDRAFT_SHARE", "/usr/share/updraft"))
SYS = os.environ.get("UPDRAFT_SYS", "/sys")
RUN = os.environ.get("UPDRAFT_RUN", "/run/updraft")
LIVE = os.path.isdir("/run/live/medium") or os.path.isdir("/lib/live/mount/medium")


class Problem(Exception):
    """A message that is fit to show to the person using the computer."""


def run(*cmd, stdin=None, timeout=20, check=False):
    try:
        p = subprocess.run(cmd, input=stdin, capture_output=True, text=True, timeout=timeout, env={**os.environ, "LC_ALL": "C.UTF-8"})
    except FileNotFoundError:
        raise Problem(f"{cmd[0]} is not installed.")
    except subprocess.TimeoutExpired:
        raise Problem("That took too long. Try again.")
    if check and p.returncode:
        raise Problem((p.stderr or p.stdout).strip().splitlines()[-1] if (p.stderr or p.stdout).strip() else "That did not work.")
    return p.stdout


def read(path, default=""):
    try:
        return Path(path).read_text().strip()
    except OSError:
        return default


def terse(line):
    """Split one line of `nmcli -t`, where a colon inside a value is written as \\: ."""
    return [re.sub(r"\\(.)", r"\1", x) for x in re.split(r"(?<!\\):", line)]


# ---------- network ----------
def network():
    out = {"on": False, "has": False, "net": "", "signal": 0, "wired": False, "online": False}
    try:
        out["on"] = run("nmcli", "-t", "radio", "wifi").strip() == "enabled"
        for line in run("nmcli", "-t", "-f", "TYPE,STATE,CONNECTION", "device").splitlines():
            t, state, name = (terse(line) + ["", ""])[:3]
            if t == "wifi":
                out["has"] = True
                if state == "connected":
                    out["net"] = name
            if t == "ethernet" and state == "connected":
                out["wired"] = True
        out["online"] = run("nmcli", "-t", "networking", "connectivity").strip() in ("full", "limited")
    except Problem:
        pass
    return out


def wifi_scan(rescan=True):
    seen, known = {}, wifi_known()
    for line in run("nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "device", "wifi", "list", "--rescan", "yes" if rescan else "auto", timeout=30).splitlines():
        use, ssid, sig, sec = (terse(line) + [""] * 4)[:4]
        if ssid and (ssid not in seen or use == "*" or int(sig or 0) > seen[ssid]["signal"] and not seen[ssid]["on"]):
            seen[ssid] = {"name": ssid, "signal": int(sig or 0), "lock": sec not in ("", "--"), "on": use == "*" or seen.get(ssid, {}).get("on", False), "known": ssid in known}
    return sorted(seen.values(), key=lambda n: (not n["on"], -n["signal"]))


def wifi_known():
    return [terse(l)[0] for l in run("nmcli", "-t", "-f", "NAME,TYPE", "connection").splitlines() if terse(l)[-1] == "802-11-wireless"]


def wifi_join(name, password=None):
    if password:
        # The password goes through standard input, so it never shows in the process list.
        run("nmcli", "connection", "delete", "id", name)
        p = subprocess.run(["nmcli", "--ask", "--wait", "40", "device", "wifi", "connect", name], input=password + "\n", capture_output=True, text=True, timeout=60)
        if p.returncode:
            run("nmcli", "connection", "delete", "id", name)
            raise Problem("Could not join. Check the password and try again.")
    elif name in wifi_known():
        run("nmcli", "--wait", "40", "connection", "up", "id", name, timeout=60, check=True)
    else:
        run("nmcli", "--wait", "40", "device", "wifi", "connect", name, timeout=60, check=True)
    return network()


def wifi_leave():
    for line in run("nmcli", "-t", "-f", "DEVICE,TYPE,STATE", "device").splitlines():
        d, t, s = (terse(line) + ["", ""])[:3]
        if t == "wifi" and s == "connected":
            run("nmcli", "device", "disconnect", d, check=True)
    return network()


def wifi_forget(name):
    run("nmcli", "connection", "delete", "id", name, check=True)


def wifi_power(on):
    run("nmcli", "radio", "wifi", "on" if on else "off", check=True)


def airplane(on):
    run("nmcli", "radio", "all", "off" if on else "on")
    run("rfkill", "block" if on else "unblock", "bluetooth")


# ---------- Bluetooth ----------
def bluetooth(full=False):
    if not glob.glob(SYS + "/class/bluetooth/hci*"):
        return {"has": False, "on": False, "dev": []}
    show = run("bluetoothctl", "show", timeout=5)
    out = {"has": True, "on": "Powered: yes" in show, "dev": []}
    for kind in ("Paired", "Connected") if full else ("Connected",):
        for line in run("bluetoothctl", "devices", kind, timeout=5).splitlines():
            m = re.match(r"Device (\S+) (.+)", line)
            if m:
                d = next((x for x in out["dev"] if x["id"] == m[1]), None)
                if not d:
                    d = {"id": m[1], "name": m[2], "on": False}
                    out["dev"].append(d)
                d["on"] = d["on"] or kind == "Connected"
    return out


def bt_power(on):
    run("rfkill", "unblock", "bluetooth")
    run("bluetoothctl", "power", "on" if on else "off")


def bt_link(mac, on):
    if not re.fullmatch(r"[0-9A-F:]{17}", mac):
        raise Problem("Unknown device.")
    if "successful" not in run("bluetoothctl", "connect" if on else "disconnect", mac, timeout=30).lower():
        raise Problem("The device did not answer. Make sure it is on and close by.")


# ---------- power, screen, sound ----------
def battery():
    for p in glob.glob(SYS + "/class/power_supply/*"):
        if read(p + "/type") == "Battery" and read(p + "/scope") != "Device" and read(p + "/capacity"):
            now, rate = (float(read(p + a) or read(p + b) or 0) for a, b in (("/energy_now", "/charge_now"), ("/power_now", "/current_now")))
            state = read(p + "/status")
            return {"has": True, "level": int(read(p + "/capacity")) / 100, "charging": state in ("Charging", "Full", "Not charging"), "left": now / rate * 3600 if rate and state == "Discharging" else 0}
    return {"has": False, "level": 1, "charging": True, "left": 0}


def brightness(value=None):
    if not glob.glob(SYS + "/class/backlight/*"):
        return None
    if value is not None:
        run("brightnessctl", "-c", "backlight", "set", f"{max(5, min(100, int(value)))}%")
    m = re.search(r"(\d+)%", run("brightnessctl", "-c", "backlight", "-m"))
    return int(m[1]) if m else None


def volume(value=None, mute=None):
    if value is not None:
        run("wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", f"{max(0, min(100, int(value)))}%")
    if mute is not None:
        run("wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "1" if mute else "0")
    m = re.search(r"Volume: ([\d.]+)(.*MUTED)?", run("wpctl", "get-volume", "@DEFAULT_AUDIO_SINK@", timeout=4))
    return {"has": bool(m), "vol": round(float(m[1]) * 100) if m else 0, "mute": bool(m and m[2])}


def saver(on=None):
    if on is not None:
        run("powerprofilesctl", "set", "power-saver" if on else "balanced", check=True)
    try:
        # Asked every few seconds, so not through powerprofilesctl, which starts Python each time.
        return "power-saver" in run("busctl", "get-property", "net.hadess.PowerProfiles", "/net/hadess/PowerProfiles", "net.hadess.PowerProfiles", "ActiveProfile", timeout=4)
    except Problem:
        return False


def night_light(on):
    run("redshift", "-P", "-O", "4300") if on else run("redshift", "-x")


def status():
    out = {"live": LIVE}
    for name, ask, none in (("net", network, {"on": False, "has": False, "net": "", "signal": 0, "wired": False, "online": False}), ("bt", bluetooth, {"has": False, "on": False, "dev": []}),
                            ("batt", battery, {"has": False, "level": 1, "charging": True, "left": 0}), ("bright", brightness, None), ("vol", volume, {"has": False, "vol": 0, "mute": False}), ("saver", saver, False)):
        try:
            out[name] = ask()
        except Exception as e:  # one part that does not answer must not hide the others
            print(f"status: {name} {e!r}", flush=True)
            out[name] = none
    return out


def theme(dark):
    """Match window frames and other programs to the desktop's day or night look."""
    name = "Updraft-dark" if dark else "Updraft"
    run("xfconf-query", "-c", "xsettings", "-p", "/Net/ThemeName", "-n", "-t", "string", "-s", name)
    run("xfconf-query", "-c", "xfwm4", "-p", "/general/theme", "-n", "-t", "string", "-s", name)
    run("gsettings", "set", "org.gnome.desktop.interface", "color-scheme", "prefer-dark" if dark else "default")


# ---------- about, storage, region ----------
def os_release():
    return dict(re.findall(r'^(\w+)="?(.*?)"?$', read("/etc/os-release"), re.M))


def about():
    mem = int(re.search(r"MemTotal:\s+(\d+)", read("/proc/meminfo"))[1]) / 1048576
    cpu = re.search(r"model name\s*:\s*(.+)", read("/proc/cpuinfo"))
    r = os_release()
    return {"version": r.get("VERSION_ID", ""), "base": "Debian " + read("/etc/debian_version"), "cpu": re.sub(r"\s+", " ", cpu[1]) if cpu else "Unknown", "cores": os.cpu_count(), "mem": round(mem, 1), "kernel": os.uname().release, "model": model_name() or "Unknown", "live": LIVE, "user": "" if LIVE else pwd.getpwuid(os.getuid()).pw_gecos.split(",")[0], "boost": read("/proc/sys/net/ipv4/tcp_congestion_control") == "bbr"}


def storage():
    d = shutil.disk_usage("/")
    folders = []

    def measure(path):
        try:
            size = run("du", "-sb", path, timeout=60).split()
            return int(size[0]) if size else 0
        except Problem:
            return None  # one slow folder does not keep back the others
    for key, name in (("DOCUMENTS", "Documents"), ("DOWNLOAD", "Downloads"), ("PICTURES", "Pictures"), ("MUSIC", "Music"), ("VIDEOS", "Videos")):
        path = run("xdg-user-dir", key).strip()
        if path and Path(path).is_dir() and Path(path) != Path.home():
            folders.append({"name": name, "path": path})
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(5) as at_once:
        for f, size in zip(folders, at_once.map(measure, [f["path"] for f in folders])):
            f["size"] = size
    return {"total": d.total, "used": d.used, "free": d.free, "folders": folders, "live": LIVE}


def region():
    return {"tz": run("timedatectl", "show", "-p", "Timezone", "--value").strip(), "zones": run("timedatectl", "list-timezones").split(), "kbd": (re.search(r"layout:\s+(\S+)", run("setxkbmap", "-query")) or [0, "us"])[1]}


def set_zone(tz):
    if tz not in run("timedatectl", "list-timezones").split():
        raise Problem("Unknown time zone.")
    run("timedatectl", "set-timezone", tz, check=True, timeout=90)


def set_keyboard(layout):
    if not re.fullmatch(r"[a-z]{2,5}", layout):
        raise Problem("Unknown keyboard layout.")
    run("setxkbmap", layout, check=True)


_cpu = [0, 0]


def activity():
    v = [int(x) for x in read("/proc/stat").splitlines()[0].split()[1:]]
    total, idle = sum(v[:8]), v[3] + v[4]
    dt, di = total - _cpu[0], idle - _cpu[1]
    _cpu[:] = [total, idle]
    m = {k: int(n) for k, n in re.findall(r"(\w+):\s+(\d+)", read("/proc/meminfo"))}
    return {"cpu": round(100 * (1 - di / dt)) if dt else 0, "used": (m["MemTotal"] - m["MemAvailable"]) / 1048576, "mem": m["MemTotal"] / 1048576, "up": float(read("/proc/uptime").split()[0])}


# ---------- files ----------
def folder(key):
    p = run("xdg-user-dir", key).strip()
    return Path(p) if p else Path.home()


def save_picture(name, data):
    head, _, body = data.partition(",")
    ext = {"data:image/jpeg;base64": ".jpg", "data:image/png;base64": ".png"}.get(head)
    if not ext:
        raise Problem("That picture could not be saved.")
    base = re.sub(r"[^\w -]", "", name)[:60] or "Sketch"
    d = folder("PICTURES")
    d.mkdir(parents=True, exist_ok=True)
    n = 1
    while (path := d / f"{base} {n}{ext}").exists():
        n += 1
    path.write_bytes(base64.b64decode(body))
    return str(path)


# ---------- programs, updates, licence: the privileged half is in `helper` ----------
PERSON = Path("/var/lib/updraft/people")


def sign():
    """How many numbers the PIN of this person has. Nobody can read the PIN itself."""
    try:
        return {"pin": int(json.loads(read(PERSON / f"{os.getuid()}.json") or "{}").get("pin", 0))}
    except ValueError:
        return {"pin": 0}


def pin(new):
    return helper("set" if new else "drop", stdin=new, path="/usr/lib/updraft/pin")


def leave(name, data):
    """For the sign-in screen, which cannot look into the home folder."""
    d = PERSON / str(os.getuid())
    if not d.is_dir():
        raise Problem("Restart the computer first.")
    new = d / (name + ".new")
    new.write_bytes(data)
    new.chmod(0o644)
    new.replace(d / name)


def me(d):
    leave("me.json", json.dumps(d).encode()[:4000])


def face(data):
    """A picture of 256 by 256 as plain colours, so that the sign-in screen has no picture file to understand."""
    if not data:
        return (PERSON / str(os.getuid()) / "face").unlink(missing_ok=True)
    raw = bytearray(base64.b64decode(data))
    if len(raw) != 256 * 256 * 4:
        raise Problem("That picture could not be used.")
    raw[0::4], raw[2::4] = raw[2::4], raw[0::4]
    leave("face", bytes(raw))


def helper(*args, progress=None, stdin=None, path=HELPER):
    p = subprocess.Popen(["pkexec", path, *args], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if stdin:
        p.stdin.write(stdin)
    p.stdin.close()
    err = []
    t = threading.Thread(target=lambda: err.extend(p.stderr.read().splitlines()))
    t.start()
    last = {}
    for line in p.stdout:
        try:
            last = json.loads(line)
        except ValueError:
            continue
        if progress and "pct" in last:
            progress(last)
    p.wait()
    t.join()
    if p.returncode in (126, 127):
        raise Problem("You need to enter the password of an administrator for that.")
    if p.returncode:
        raise Problem(last.get("error") or "That did not finish. Check your internet connection and try again.")
    return last


def installed():
    """Which entries of App Depot are on this computer."""
    items = json.loads((SHARE / "depot.json").read_text())
    out = run("dpkg-query", "-W", "-f", "${Package} ${db:Status-Abbrev}\n", *{p["packages"][0] for p in items if "packages" in p})
    have = {l.split()[0] for l in out.splitlines() if l.split()[1:2] == ["ii"]}
    return [p["id"] for p in items if (p["packages"][0] in have if "packages" in p else Path("/var/lib/flatpak/app", p["flat"], "current").exists())]


def channel():
    try:
        return json.loads(read(os.environ.get("UPDRAFT_CHANNEL", "/etc/updraft/channel.json")) or "{}")
    except ValueError:
        return {}


class Missing(Problem):
    """The maker's channel answered, and it does not have that file."""


def verified(key, sig, body):
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
    try:
        Ed25519PublicKey.from_public_bytes(base64.b64decode(key)).verify(base64.b64decode(sig), body)
        return True
    except (InvalidSignature, ValueError, TypeError):
        return False


def signed_file(name):
    """Fetch a file from the maker's channel and check its signature before anyone reads it."""
    import urllib.error, urllib.request
    c = channel()
    if not c.get("url"):
        raise Problem("The maker has not connected this service yet.")
    try:
        body, sig = (urllib.request.urlopen(c["url"].rstrip("/") + "/" + n, timeout=15).read(4 << 20) for n in (name, name + ".sig"))
    except urllib.error.HTTPError as e:
        raise (Missing if e.code == 404 else Problem)("The service did not answer. Try again in a moment.")
    except OSError:
        raise Problem("The service did not answer. Check your internet connection and try again.")
    if not verified(c["key"], sig, body):
        raise Problem("The answer from the service was not signed by the maker, so it was ignored.")
    return body, sig


def channel_file(name):
    return json.loads(signed_file(name)[0])


# ---------- the licence: one key, one computer ----------
def key_id(key):
    return hashlib.sha256(("updraft-licence:" + key).encode()).hexdigest()


def computer():
    """The scrambled marks of this computer that /usr/lib/updraft/computer wrote when it started."""
    try:
        c = json.loads(read(RUN + "/computer.json"))
        return c if len(c["parts"]) == 4 and any(c["parts"]) else None
    except (ValueError, KeyError, TypeError):
        return None


def marks(c, key):
    """Scrambled once more with the key, so the marks sent for two keys cannot be compared."""
    return [hashlib.sha256(f"{p}:{key}".encode()).hexdigest()[:32] if p else "" for p in c["parts"]]


def put_away(name, data):
    CONF.mkdir(parents=True, exist_ok=True)
    tmp = CONF / (name + ".new")
    tmp.write_text(data)
    tmp.replace(CONF / name)


def lock_service():
    """Where keys are locked to computers, or None when the maker does not do that. Kept, so a licence can be checked without the internet."""
    try:
        body, sig = signed_file("lock.json")
    except Missing:
        return None
    put_away("lock.json", json.dumps({"body": body.decode(), "sig": sig.decode()}))
    return json.loads(body)


def ask_lock(service, do, kid, **more):
    import secrets, urllib.error, urllib.request
    c = computer()
    if not c:
        raise Problem("Restart the computer once, then try again.")
    nonce = secrets.token_urlsafe(18)
    ask = {"do": do, "nonce": nonce, "parts": marks(c, kid), "code": c["code"], "name": model_name() or "Computer", **more}
    try:
        got = json.loads(urllib.request.urlopen(urllib.request.Request(service["url"], json.dumps(ask).encode(), {"content-type": "application/json", "user-agent": "Upario"}), timeout=25).read(1 << 16))
        said = json.loads(got["body"]) if verified(service["key"], got["sig"], got["body"].encode()) else {}
    except urllib.error.HTTPError as e:
        if e.code == 400:
            return {"state": "again"}, None
        raise Problem("Too many tries. Wait a minute, then try again." if e.code == 429 else "The licence service did not answer. Try again in a moment.")
    except (OSError, ValueError, KeyError, AttributeError):
        raise Problem("The licence service did not answer. Check your internet connection and try again.")
    if said.get("nonce") != nonce:
        raise Problem("The answer from the licence service was not signed by the maker, so it was ignored.")
    return said, {"body": got["body"], "sig": got["sig"]}


def first():
    """The answers of the setup for the first start of the desktop. They are handed over once."""
    try:
        said = json.loads(read(CONF / "first.json") or "null")
    except ValueError:
        said = None
    (CONF / "first.json").unlink(missing_ok=True)
    return said if isinstance(said, dict) else None


def saved_licence():
    try:
        l = json.loads(read(CONF / "licence.json") or "null")
        return l if isinstance(l, dict) and "id" in l else None
    except ValueError:
        return None


def signed_answer(t):
    """What the licence service said, or None when it was not the service that said it. Works without the internet."""
    try:
        s = json.loads(read(CONF / "lock.json"))
        if verified(channel()["key"], s["sig"], s["body"].encode()) and verified(json.loads(s["body"])["key"], t["sig"], t["body"].encode()):
            return json.loads(t["body"])
    except (ValueError, KeyError, TypeError):
        pass
    return None


def for_this(said, salt):
    c = computer()
    if not c:  # not worked out yet, which is no reason to take anything away
        return True
    was, here = said["parts"], marks(c, salt)
    return sum(bool(a) and a == b for a, b in zip(was, here)) >= max(1, sum(map(bool, was)) - 1)


def holds(l):
    """Is this signed licence for this computer?"""
    said = signed_answer(l["ticket"])
    if not said or said.get("state") != "ok" or said.get("id") != l["id"]:
        return "check"
    return "" if for_this(said, l["id"]) else "other"


# ---------- the free trial: one for each computer, also after Upario is installed again ----------
def trial():
    """The trial that the licence service wrote down for this computer, or None when it has not been asked yet."""
    import calendar
    try:
        said = signed_answer(json.loads(read(CONF / "trial.json") or "null"))
        if not said or said.get("state") != "trial" or not for_this(said, "trial"):
            return None
        start, ends, at = (calendar.timegm(time.strptime(said[k], "%Y-%m-%dT%H:%M:%SZ")) for k in ("start", "ends", "at"))
    except (ValueError, KeyError, TypeError):
        return None
    return {"start": start * 1000, "ends": ends * 1000, "at": at * 1000}  # a clock that was turned back is not believed


def begin_trial(since=None):
    """Asks for this computer's trial. One that began before trials were written down says when."""
    service = lock_service()
    if service:
        said, ticket = ask_lock(service, "trial", "trial", **({"since": int(since)} if since else {}))
        if said["state"] == "trial":
            put_away("trial.json", json.dumps(ticket))
        elif said["state"] == "busy":
            raise Problem("The licence service is busy. Try again in a moment.")
    return licence()


def licence():
    l, c = saved_licence(), computer()
    if l and l.get("ticket") and l["status"] == "active":
        l["status"] = holds(l) or "active"
    if l:
        l["locked"] = bool(l.pop("ticket", None))
    return {"ready": bool(channel().get("url")), "lic": l, "live": LIVE, "trial": trial(), "pc": {"code": c["code"], "has": [bool(p) for p in c["parts"]]} if c else None}


def model_name():
    """What its maker calls this computer. Some makers forget to fill it in."""
    said = [read(f"{SYS}/class/dmi/id/{x}") for x in ("sys_vendor", "product_name")]
    return " ".join(x for x in said if x and not re.search(r"to be filled|default string|^system (manufacturer|product)|^o\.?e\.?m", x, re.I))[:60]


def activate(key):
    k, service = key_id(key), lock_service()
    new = {"id": k, "tail": key[-5:], "status": "active", "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    if service:
        said, new["ticket"] = ask_lock(service, "lock", k, key=key)
        if said["state"] != "ok":
            raise Problem({"other": f"This key is already used on another computer ({said.get('name') or 'unknown'}). One key works on one computer. Free it there first, or buy one more key.",
                           "off": "That key has been turned off.", "busy": "The licence service is busy. Try again in a moment."}.get(said["state"], "That key was not issued for Upario. Check each group and try again."))
    elif k not in channel_file("licences.json").get("active", []):
        raise Problem("That key was not issued for this system, or it has been turned off.")
    put_away("licence.json", json.dumps(new))
    return licence()


def recheck(since=None):
    """Called now and then. Being offline never turns a licence off; only a signed answer does."""
    l = saved_licence()
    if l:
        service = lock_service()
        if not service:
            l["status"] = "active" if l["id"] in channel_file("licences.json").get("active", []) else "off"
        else:
            # A computer from before keys were locked has no ticket yet, and gets one here.
            said, ticket = ask_lock(service, "check", l["id"], **l["ticket"]) if l.get("ticket") else ask_lock(service, "claim", l["id"], id=l["id"])
            if said["state"] == "ok":
                l.update(status="active", ticket=ticket)
            elif ticket and said["state"] != "busy":  # without a signature it is not the maker who says so
                l["status"], l["name"] = "off" if said["state"] == "unknown" else said["state"], said.get("name", "")
        put_away("licence.json", json.dumps(l))
    if since and (not l or l["status"] != "active"):
        return begin_trial(since)
    return licence()


def deactivate():
    """Frees the key for another computer. That has to reach the service, or the key would stay locked to this one."""
    l = saved_licence()
    if l and l.get("ticket") and l["status"] == "active":
        service = lock_service()
        if service:
            ask_lock(service, "free", l["id"], **l["ticket"])
    (CONF / "licence.json").unlink(missing_ok=True)
    return licence()


def power(what):
    if what not in ("suspend", "reboot", "poweroff"):
        raise Problem("Unknown power action.")
    run("systemctl", what, check=True)
