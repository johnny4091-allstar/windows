"""The desktop's side of sharing with phones: it runs /usr/lib/updraft/share, and makes a Wi-Fi of its own where there is none."""
import getpass, json, os, re, secrets, subprocess, sys, threading, time
from pathlib import Path

import backend
from backend import Problem

PROGRAM = os.path.join(os.path.dirname(os.path.realpath(__file__)), "share")
CONF = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "updraft/share.json"
OWN = "Upario own Wi-Fi"


class Share:
    """Started when somebody opens Share for the first time, and from then on with the desktop, for as long as sharing is on."""

    def __init__(self, tell):
        self.tell, self.p, self.waiting, self.turn, self.lock, self.busy = tell, None, {}, 0, threading.Lock(), False
        try:
            c = json.loads(CONF.read_text())
            if c.get("on"):
                self.ask("state")
        except (OSError, ValueError, Problem):
            pass

    def begin(self):
        self.p = subprocess.Popen([PROGRAM], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        threading.Thread(target=self.hear, args=(self.p,), daemon=True).start()

    def hear(self, p):
        for line in p.stdout:
            m = json.loads(line)
            if m.get("ev"):
                if m["ev"] == "state":
                    self.busy = any(j["state"] == "go" for j in m["jobs"]) or (m.get("old") or {}).get("stage") == "go"
                self.tell(m)
            elif w := self.waiting.pop(m.get("id"), None):
                w[1].update(m)
                w[0].set()
        self.busy = False
        for w in list(self.waiting.values()):
            w[0].set()

    def ask(self, op, *args):
        with self.lock:
            if not self.p or self.p.poll() is not None:
                self.begin()
            self.turn += 1
            n, w = self.turn, (threading.Event(), {})
            self.waiting[n] = w
            try:
                self.p.stdin.write(json.dumps({"id": n, "op": op, "args": args}) + "\n")
                self.p.stdin.flush()
            except OSError:
                raise Problem("Sharing stopped. Try again.")
        w[0].wait(30)
        if "ok" not in w[1]:
            raise Problem(w[1].get("error") or "Sharing stopped. Try again.")
        return w[1]["ok"]


# ---------- its own Wi-Fi ----------
def nm(*args, wait=15):
    try:
        p = subprocess.run(["nmcli", "-w", str(wait), *args], capture_output=True, text=True, timeout=wait + 10, env={**os.environ, "LC_ALL": "C.UTF-8"})
        return p.returncode, p.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return 1, ""


def card():
    """A Wi-Fi part that can be the middle of a network, not only join one."""
    for l in nm("-t", "-f", "DEVICE,TYPE", "device")[1].splitlines():
        dev, _, kind = l.rpartition(":")
        if kind == "wifi" and nm("-g", "WIFI-PROPERTIES.AP", "device", "show", dev)[1] == "yes":
            return dev
    return ""


def own_wifi(on):
    """Makes a Wi-Fi with a new password for this one time. The computer leaves the Wi-Fi it was on until this one is stopped."""
    nm("connection", "delete", "id", OWN)
    if not on:
        return None
    dev = card()
    if not dev:
        raise Problem("The Wi-Fi of this computer cannot do that. Connect both to the same Wi-Fi.")
    if nm("radio", "wifi")[1] != "enabled":
        raise Problem("Switch on Wi-Fi first.")
    letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    word = lambda n: "".join(secrets.choice(letters) for _ in range(n))
    name, key = "Upario " + word(4), word(12).lower()
    code, _ = nm("connection", "add", "type", "wifi", "ifname", dev, "con-name", OWN, "autoconnect", "no", "connection.permissions", "user:" + getpass.getuser(), "ssid", name, "802-11-wireless.mode", "ap", "802-11-wireless.band", "bg",
                 "ipv4.method", "shared", "ipv6.method", "disabled", "802-11-wireless-security.key-mgmt", "wpa-psk", "802-11-wireless-security.proto", "rsn",
                 "802-11-wireless-security.pairwise", "ccmp", "802-11-wireless-security.group", "ccmp", "802-11-wireless-security.psk", key)
    if code or nm("connection", "up", "id", OWN, wait=40)[0]:
        nm("connection", "delete", "id", OWN)
        raise Problem("This computer could not make its own Wi-Fi. Connect both to the same Wi-Fi.")
    for _ in range(20):
        m = re.search(r"\d+\.\d+\.\d+\.\d+", nm("-g", "IP4.ADDRESS", "device", "show", dev)[1])
        if m:
            return {"name": name, "ip": m[0], "code": f"WIFI:T:WPA;S:{name};P:{key};;"}
        time.sleep(.3)
    nm("connection", "delete", "id", OWN)
    raise Problem("This computer could not make its own Wi-Fi. Connect both to the same Wi-Fi.")
