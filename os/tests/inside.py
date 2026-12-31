#!/usr/bin/python3
"""Checks the firewall and VPNs of a running Upario with its own kernel, its own NetworkManager and the desktop on the screen.
Run it as root in a virtual PC that has no network card, started from the ISO: python3 inside.py [folder with wg, qrencode]
It builds a small world behind a cable: a website, a WireGuard server and an OpenVPN server."""
import base64, json, os, re, shutil, socket, subprocess, sys, threading, time
from pathlib import Path

sys.path.insert(0, "/usr/lib/updraft")
import protect
from backend import Problem

os.environ["PATH"] = "/usr/sbin:/usr/bin:/sbin:/bin:" + ":".join(sys.argv[1:])
bad, done, SLOW = [], 0, float(os.environ.get("SLOW", 1))
D = Path("/var/tmp/inside")
shutil.rmtree(D, ignore_errors=True)
D.mkdir()
D.chmod(0o755)


def same(what, got, want):
    global done
    done += 1
    ok = got == want
    print("  ok   " if ok else "  WRONG", what, "" if ok else f": got {got!r}, expected {want!r}", flush=True)
    if not ok:
        bad.append(what)


def sh(text, **kw):
    return subprocess.run(["bash", "-c", text], capture_output=True, text=True, **kw)


def must(text):
    r = sh("set -e\n" + text)
    if r.returncode:
        sys.exit(f"Could not prepare: {text[:200]}\n{r.stdout}{r.stderr}")
    return r.stdout.strip()


def until(f, seconds=20):
    end = time.time() + seconds * SLOW
    while not (r := f()) and time.time() < end:
        time.sleep(.3)
    return r


state = lambda: protect.guard("state")


def person(op, *args):
    """Asks the firewall as the person at the desktop, because a question about an app is only for the one who opened it."""
    r = subprocess.run([sys.executable, "-B", "-c", "import json,sys;sys.path.insert(0,'/usr/lib/updraft');import protect;print(json.dumps(protect.guard(*json.loads(sys.argv[1]))))", json.dumps([op, *args])], capture_output=True, text=True, user=1000, group=1000, cwd="/")
    return json.loads(r.stdout) if r.returncode == 0 else {"asks": [], "error": r.stderr[-300:]}


# ---------- a clean start, when it ran here before ----------
protect.guard("vpn", None)
for v in state()["vpns"]:
    protect.vpn_drop(v["uuid"])
for a in person("state")["asks"]:
    person("answer", a["id"], "none")
for a in state()["apps"]:
    protect.guard("forget", a["id"])

# ---------- the world ----------
must("""ip netns del world 2>/dev/null || true; ip link del pc0 2>/dev/null || true; sleep 1
ip netns add world; ip link add pc0 type veth peer name w0 netns world
W="ip -n world"; $W link set lo up; $W addr add 10.77.0.1/24 dev w0; $W link set w0 up
for a in 203.0.113.66 203.0.113.10; do $W addr add $a/32 dev lo; done; ip netns exec world sysctl -qw net.ipv4.ip_forward=1""")
WEB = """import http.server, socket, struct, threading
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        t = s.client_address[0].encode(); open('/var/tmp/inside/web', 'a').write(s.path + '\\n'); s.send_response(200); s.send_header('content-length', len(t)); s.end_headers(); s.wfile.write(t)
    def log_message(*a): pass
def dns(ip):
    u = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); u.bind((ip, 53))
    while 1:
        q, a = u.recvfrom(600); open('/var/tmp/inside/dns', 'a').write(ip + ' ' + a[0] + '\\n'); i = 12
        while q[i]: i += q[i] + 1
        four = q[i + 1:i + 3] == b'\\0\\1'
        u.sendto(q[:2] + b'\\x81\\x80\\0\\1' + (b'\\0\\1' if four else b'\\0\\0') + b'\\0\\0\\0\\0' + q[12:i + 5] + (b'\\xc0\\x0c\\0\\1\\0\\1\\0\\0\\0\\1\\0\\4' + socket.inet_aton('203.0.113.66') if four else b''), a)
for ip in ('10.77.0.1', '203.0.113.10'): threading.Thread(target=dns, args=(ip,), daemon=True).start()
print('ready', flush=True); http.server.ThreadingHTTPServer(('203.0.113.66', 80), H).serve_forever()"""
web = subprocess.Popen(["ip", "netns", "exec", "world", sys.executable, "-c", WEB], stdout=subprocess.PIPE, text=True)
web.stdout.readline()
# An app nobody knows: a copy of Python that fetches a page and says who the website saw.
shutil.copy("/usr/bin/python3", D / "Clip-Grabber")
FETCH = "import urllib.request,sys\ntry: print(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(sys.argv[1],timeout=float(sys.argv[2])).read().decode())\nexcept Exception as e: print('no')"


def app(seconds=6, where="http://203.0.113.66/", wait=True):
    p = subprocess.Popen([str(D / "Clip-Grabber"), "-c", FETCH, where, str(seconds * SLOW)], user=1000, group=1000, cwd="/", stdout=subprocess.PIPE, text=True)
    return p.communicate()[0].strip() if wait else p


# ---------- the services ----------
print("Services")
for s in ("updraft-guard.service", "updraft-computer.service"):
    same(s, sh(f"systemctl is-active {s}").stdout.strip(), "active")
same("nothing went wrong in the log", sh("journal() { journalctl -b -u updraft-guard.service -p warning -o cat; }; journal").stdout.strip(), "")
rules = sh("nft list table inet upario").stdout
same("the real question rule", bool(re.search(r"queue flags bypass to 77", rules)), True)
same("the computer's own fingerprint", oct(os.stat("/run/updraft/computer.json").st_mode)[-3:], "644")
same("the firewall's memory is private", oct(os.stat("/var/lib/updraft/guard.json").st_mode)[-3:] if os.path.exists("/var/lib/updraft/guard.json") else "600", "600")

# ---------- a cable network, and an app nobody knows ----------
print("Firewall")
must("nmcli device set pc0 managed yes; nmcli connection delete Harbour 2>/dev/null || true; nmcli connection add type ethernet ifname pc0 con-name Harbour ipv4.method manual ipv4.addresses 10.77.0.2/24 ipv4.gateway 10.77.0.1 ipv4.dns 10.77.0.1 ipv6.method disabled; nmcli -w 30 connection up Harbour")
LIVE = "boot=live" in Path("/proc/cmdline").read_text()
q = until(lambda: next((a for a in state()["asks"] if a["kind"] == "net"), None), 3 if LIVE else 20)
same("tried from the drive, it does not ask and counts every network as public" if LIVE else "it asks about a new network", state()["place"] if LIVE else bool(q), "pub" if LIVE else True)
if q and os.environ.get("LOOK"):
    print("LOOK net", flush=True); time.sleep(float(os.environ["LOOK"]))
if q:
    protect.guard("answer", q["id"], "home")
else:
    protect.guard("set", "place", "home")
same("at home now", state()["place"], "home")
p = app(25, wait=False)
q = until(lambda: next((a for a in person("state")["asks"] if a["kind"] == "app"), None), 10)
same("it asks about the new app", q and q["name"], "Clip-Grabber")
same("not for others", state()["asks"], [])
same("the app waits meanwhile", p.poll(), None)
if os.environ.get("LOOK"):
    print("LOOK app", flush=True); time.sleep(float(os.environ["LOOK"]))
person("answer", q["id"], "all")
same("allowed, it goes on by itself", p.communicate()[0].strip(), "10.77.0.2")
me = next(a["id"] for a in state()["apps"] if a["name"] == "Clip-Grabber")
protect.guard("app", me, "none")
same("blocked", app(3), "no")
protect.guard("app", me, "home")
same("home only", app(3), "no")
protect.guard("app", me, "all")
same("allowed again", app(), "10.77.0.2")
# Firefox puts itself into boxes of its own. It is still the Firefox that came with Upario, so nobody is asked.
fox = shutil.which("firefox") or shutil.which("firefox-esr")
if fox:
    (D / "fox").mkdir()
    os.chown(D / "fox", 1000, 1000)
    b = subprocess.Popen([fox, "--headless", "--no-remote", "--profile", str(D / "fox"), "http://203.0.113.66/fox"], user=1000, group=1000, extra_groups=[], cwd="/", env={**os.environ, "HOME": str(D / "fox")}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    came = until(lambda: "/fox" in (D / "web").read_text().split(), 60)
    same("Firefox goes through without a question", (bool(came), [a["name"] for a in person("state")["asks"]]), (True, []))
    os.killpg(b.pid, 15)
    b.wait()
KNOCK = "import socket,sys;s=socket.socket();s.settimeout(1.5);print(s.connect_ex(('10.77.0.2',int(sys.argv[1]))))"
serve = subprocess.Popen([sys.executable, "-m", "http.server", "4321"], user=1000, group=1000, cwd="/", stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
until(lambda: sh("ss -ltn | grep -q :4321 && echo y").stdout, 10)
knock = lambda: sh(f"ip netns exec world {sys.executable} -c \"{KNOCK}\" 4321").stdout.strip()
same("a closed door", knock() != "0", True)
protect.guard("door", "add", 4321, "tcp", "Test")
same("an open door", knock(), "0")
protect.guard("set", "place", "pub")
same("closed in a public place", knock() != "0", True)
protect.guard("set", "place", "home")
protect.guard("door", "drop", 4321, "tcp")
same("closed again", knock() != "0", True)
same("the knocks were counted", state()["stopped"] > 0, True)

# ---------- VPNs ----------
print("WireGuard")
key = lambda: must("wg genkey")
pub = lambda k: must(f"echo '{k}' | wg pubkey")
A, B, X = key(), key(), key()
must(f"""ip -n world link add wgs type wireguard; echo '{X}' > {D}/x
ip netns exec world wg set wgs listen-port 51820 private-key {D}/x peer '{pub(A)}' allowed-ips 10.8.0.2/32 peer '{pub(B)}' allowed-ips 10.8.0.3/32
ip -n world addr add 10.8.0.1/24 dev wgs; ip -n world link set wgs up""")
FILE = lambda k, ip, extra="": f"[Interface]\nPrivateKey = {k}\nAddress = {ip}/32\nDNS = 203.0.113.10\n{extra}\n[Peer]\nPublicKey = {pub(X)}\nAllowedIPs = 0.0.0.0/0, ::/0\nEndpoint = 203.0.113.10:51820\nPersistentKeepalive = 5\n"
r = protect.vpn_file("home-router.conf", FILE(A, "10.8.0.2", f"PostUp = touch {D}/ran"))
same("added from a file", (r["name"], [v["kind"] for v in r["state"]["vpns"]]), ("home-router", ["WireGuard"]))
one = r["added"]
same("connects", protect.guard("vpn", one)["vpn"]["on"], True)
same("the website sees the VPN", until(lambda: (r := app(4)) != "no" and r, 15), "10.8.0.2")
same("commands in a file never run", (D / "ran").exists(), False)
(D / "dns").unlink(missing_ok=True)
same("names are looked up", app(8, "http://www.example.com/"), "10.8.0.2")
same("through the tunnel only", {l.split()[0] for l in (D / "dns").read_text().splitlines()} if (D / "dns").exists() else set(), {"203.0.113.10"})
if os.environ.get("LOOK"):
    print("LOOK vpn", flush=True); time.sleep(float(os.environ["LOOK"]))
# It drops: somebody else takes it down.
must("ip link del upvpn0")
s = until(lambda: (s := state()["vpn"])["dropped"] and s or None, 15)
same("it noticed the drop, or was already back", bool(s) or state()["vpn"]["on"], True)
if s:
    same("the internet is held back", s["held"], True)
same("nothing went out without the VPN", app(3) in ("no", "10.8.0.2"), True)
same("it comes back by itself", bool(until(lambda: state()["vpn"]["on"], 60)), True)
same("and works", until(lambda: (r := app(4)) != "no" and r, 15), "10.8.0.2")
same("disconnects", protect.guard("vpn", None)["vpn"]["on"], False)
same("back to the usual way", app(), "10.77.0.2")
for wait in (.05, .4, 1):
    t = threading.Thread(target=lambda: subprocess.run([sys.executable, "-B", "-c", "import sys;sys.path.insert(0,'/usr/lib/updraft');import protect;protect.guard('vpn',sys.argv[1])", one], capture_output=True))
    t.start()
    until(lambda: state()["vpn"]["busy"], 10)
    time.sleep(wait)
    protect.guard("vpn", None)
    t.join()
    time.sleep(4)
    v = state()["vpn"]
    same(f"switched off {wait} s after it began to connect, it stays off", (v["on"], v["dropped"], v["uuid"], app()), (False, False, "", "10.77.0.2"))

print("WireGuard, typed and scanned")
r = protect.vpn_type("wg", {"name": "home-router", "server": "203.0.113.10", "address": "10.8.0.3", "dns": "203.0.113.10", "key": B, "public": pub(X)})
same("typed, with a name of its own", r["name"], "home-router 2")
same("connects", protect.guard("vpn", r["added"])["vpn"]["on"], True)
same("the website sees it", until(lambda: (r := app(4)) != "no" and r, 15), "10.8.0.3")
protect.guard("vpn", None)
same("removed", [v["name"] for v in protect.vpn_drop(r["added"])["vpns"]], ["home-router"])
if shutil.which("qrencode"):
    must(f"cat > {D}/c.conf <<'Z'\n{FILE(B, '10.8.0.3')}\nZ\nqrencode -r {D}/c.conf -s 6 -o {D}/c.png")
    r = protect.vpn_code("data:image/png;base64," + base64.b64encode((D / "c.png").read_bytes()).decode())
    same("scanned from a picture", r["name"], "My VPN")
    protect.vpn_drop(r["added"])
for what, f in (("no key", lambda: protect.vpn_file("x.conf", FILE("abc", "10.8.0.2"))), ("not a VPN file", lambda: protect.vpn_file("x.conf", "hello")), ("no peer", lambda: protect.vpn_file("x.conf", "[Interface]\nPrivateKey=" + A)), ("other files", lambda: protect.vpn_file("x.ovpn", "client\nremote a.example 1194\nca ca.crt"))):
    try:
        f()
        same(what, "accepted", "refused")
    except Problem as e:
        same(what, "refused", "refused")

print("OpenVPN with a login")
must(f"""cd {D}; openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj /CN=ca -keyout ca.key -out ca.crt 2>/dev/null
openssl req -newkey rsa:2048 -nodes -subj /CN=server -keyout s.key -out s.csr 2>/dev/null
printf 'extendedKeyUsage=serverAuth\\nkeyUsage=digitalSignature,keyEncipherment\\n' > ext; openssl x509 -req -in s.csr -CA ca.crt -CAkey ca.key -days 30 -extfile ext -out s.crt 2>/dev/null
printf '#!/bin/sh\\n[ "$(cat $1)" = "$(printf "ada\\npass word:1")" ]\\n' > check; chmod 755 check
cat > s.conf <<Z
dev tuns
dev-type tun
proto udp
local 203.0.113.10
port 1194
server 10.9.0.0 255.255.255.0
topology subnet
ca ca.crt
cert s.crt
key s.key
dh none
verify-client-cert none
username-as-common-name
script-security 2
auth-user-pass-verify {D}/check via-file
push "redirect-gateway def1"
push "dhcp-option DNS 203.0.113.10"
keepalive 5 20
Z""")
ovpn = subprocess.Popen(["ip", "netns", "exec", "world", "openvpn", "--cd", str(D), "--config", "s.conf"], stdout=open(D / "ovpn.log", "w"), stderr=subprocess.STDOUT)
TEXT = f"client\ndev tun\nproto udp\nremote 203.0.113.10 1194\nnobind\nremote-cert-tls server\nauth-user-pass\nup /bin/false\n<ca>\n{(D / 'ca.crt').read_text()}</ca>\n"
r = protect.vpn_file("work.ovpn", TEXT)
same("asks for the login", (r.get("ask"), r.get("login"), r.get("locked")), (True, True, False))
r = protect.vpn_file("work.ovpn", TEXT, "ada", "wrong")
same("added", r["name"], "work")
try:
    x = protect.guard("vpn", r["added"])["vpn"]
    same("a wrong password", (x["on"], bool(x["error"])), (False, True))
    print("       it says:", x["error"])
except Problem as e:
    same("a wrong password", True, True)
    print("       it says:", e)
protect.guard("vpn", None)
protect.vpn_drop(r["added"])
r = protect.vpn_file("work.ovpn", TEXT, "ada", "pass word:1")
x = protect.guard("vpn", r["added"])["vpn"]
same("connects", (x["on"], x["error"]), (True, ""))
same("the website sees it", until(lambda: (r := app(4)) != "no" and r, 15), "10.9.0.2")
same("the login is not in the open", sh("grep -rl 'pass word:1' /etc/NetworkManager/system-connections | xargs -r stat -c %a").stdout.split(), ["600"])
protect.guard("vpn", None)
same("back to the usual way", app(), "10.77.0.2")

# ---------- left as it was ----------
for v in state()["vpns"]:
    protect.vpn_drop(v["uuid"])
for p in (serve, ovpn, web):
    p.terminate()
same("still nothing wrong in the log", sh("journalctl -b -u updraft-guard.service -p warning -o cat").stdout.strip(), "")
print(f"{done} checks, {len(bad)} wrong" + ("".join("\n  " + b for b in bad)), flush=True)
sys.exit(bool(bad))
