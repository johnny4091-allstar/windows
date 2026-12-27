"""Everything the desktop asks the machine to do. No function here builds a shell command line."""
import base64, glob, hashlib, json, os, pwd, re, shutil, subprocess, threading, time
from pathlib import Path

HELPER = "/usr/lib/updraft/helper"
CONF = Path(os.environ.get("XDG_CONFIG_HOME", Path.home() / ".config")) / "updraft"
SHARE = Path(os.environ.get("UPDRAFT_SHARE", "/usr/share/updraft"))
SYS = os.environ.get("UPDRAFT_SYS", "/sys")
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
    model = " ".join(x for x in (read(SYS + "/class/dmi/id/sys_vendor"), read(SYS + "/class/dmi/id/product_name")) if x)
    r = os_release()
    return {"version": r.get("VERSION_ID", ""), "base": "Debian " + read("/etc/debian_version"), "cpu": re.sub(r"\s+", " ", cpu[1]) if cpu else "Unknown", "cores": os.cpu_count(), "mem": round(mem, 1), "kernel": os.uname().release, "model": model or "Unknown", "live": LIVE, "user": "" if LIVE else pwd.getpwuid(os.getuid()).pw_gecos.split(",")[0], "boost": read("/proc/sys/net/ipv4/tcp_congestion_control") == "bbr"}


def storage():
    d = shutil.disk_usage("/")
    folders = []
    for key, name in (("DOCUMENTS", "Documents"), ("DOWNLOAD", "Downloads"), ("PICTURES", "Pictures"), ("MUSIC", "Music"), ("VIDEOS", "Videos")):
        path = run("xdg-user-dir", key).strip()
        if path and Path(path).is_dir() and Path(path) != Path.home():
            size = run("du", "-sb", path, timeout=60).split()
            folders.append({"name": name, "path": path, "size": int(size[0]) if size else 0})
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
def helper(*args, progress=None, stdin=None, path=HELPER):
    p = subprocess.Popen(["pkexec", path, *(args if path == HELPER else ())], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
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
        return json.loads(read("/etc/updraft/channel.json") or "{}")
    except ValueError:
        return {}


def channel_file(name):
    """Fetch a file from the maker's channel and check its signature before anyone reads it."""
    import urllib.request
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
    c = channel()
    if not c.get("url"):
        raise Problem("The maker has not connected this service yet.")
    try:
        body, sig = (urllib.request.urlopen(c["url"].rstrip("/") + "/" + n, timeout=15).read(4 << 20) for n in (name, name + ".sig"))
    except OSError:
        raise Problem("The service did not answer. Check your internet connection and try again.")
    try:
        Ed25519PublicKey.from_public_bytes(base64.b64decode(c["key"])).verify(base64.b64decode(sig), body)
    except (InvalidSignature, ValueError):
        raise Problem("The answer from the service was not signed by the maker, so it was ignored.")
    return json.loads(body)


def key_id(key):
    return hashlib.sha256(("updraft-licence:" + key).encode()).hexdigest()


def licence():
    try:
        saved = json.loads(read(CONF / "licence.json") or "null")
    except ValueError:
        saved = None
    return {"ready": bool(channel().get("url")), "lic": saved, "live": LIVE}


def activate(key):
    k = key_id(key)
    if k not in channel_file("licences.json").get("active", []):
        raise Problem("That key was not issued for this system, or it has been turned off.")
    CONF.mkdir(parents=True, exist_ok=True)
    (CONF / "licence.json").write_text(json.dumps({"id": k, "tail": key[-5:], "status": "active", "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}))
    return licence()


def recheck():
    """Called now and then. Being offline never turns a licence off; only a signed list without the key does."""
    now = licence()
    if now["lic"]:
        on = now["lic"]["id"] in channel_file("licences.json").get("active", [])
        now["lic"]["status"] = "active" if on else "off"
        (CONF / "licence.json").write_text(json.dumps(now["lic"]))
    return now


def deactivate():
    (CONF / "licence.json").unlink(missing_ok=True)
    return licence()


def power(what):
    if what not in ("suspend", "reboot", "poweroff"):
        raise Problem("Unknown power action.")
    run("systemctl", what, check=True)
