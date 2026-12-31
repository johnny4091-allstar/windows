#!/usr/bin/python3
"""Checks os/shell/guard with real packets: a small network inside this computer with a router, a neighbour and a stranger on the
internet. Run it as root. NetworkManager and the password question are stand-ins, and nothing outside the small network is touched."""
import json, os, shlex, shutil, signal, socket, subprocess, sys, tempfile, threading, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
PARTS = ("apps", "doors", "places", "vpn", "vpn2", "vpn3", "vpn4", "around", "boxes", "people", "crowd", "speed")
if os.environ.get("UPDRAFT_GUARD_TEST") != "1":
    if os.geteuid():
        sys.exit("Run it as root: sudo python3 os/tests/guard.py")
    os.environ["UPDRAFT_GUARD_TEST"] = "1"
    run = lambda part: subprocess.Popen(["unshare", "-n", "-m", sys.executable, __file__, part], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    # Side by side, each part in a small network of its own. The one that measures speed waits until the others are done.
    want = sys.argv[1:] or PARTS
    jobs = [(p, run(p)) for p in want if p != "speed"]
    texts = [(p, j.communicate()[0], j.returncode) for p, j in jobs]
    texts += [(p, j.communicate()[0], j.returncode) for p, j in [(p, run(p)) for p in want if p == "speed"]]
    for p, text, _ in texts:
        print(f"{p}: {text.strip()}")
    sys.exit(any(code for *_, code in texts))
PART = sys.argv[1]

bad, done = [], 0
root = Path(tempfile.mkdtemp(prefix="guard"))
root.chmod(0o755)


def same(what, got, want):
    global done
    done += 1
    if got != want:
        bad.append(f"{what}: got {got!r}, expected {want!r}")


def sh(text, **kw):
    return subprocess.run(["bash", "-c", text], capture_output=True, text=True, **kw)


def must(text):
    r = sh("set -e\n" + text)
    if r.returncode:
        sys.exit(f"The small network could not be made: {r.stderr}")


# ---------- the small network ----------
# pc0: this computer, 192.168.50.2. Behind the router are the home network, the internet (203.0.113.x) and a VPN server.
NS = f"up{os.getpid()}"
must(f"""ip link set lo up; ip netns add {NS}
ip link add name pc0 type veth peer name rt0; ip link set rt0 netns {NS}
ip link add name upvpn0 type dummy 2>/dev/null || ip tuntap add dev upvpn0 mode tun
ip addr add 192.168.50.2/24 dev pc0; ip link set pc0 up; ip route add default via 192.168.50.1
ip -n {NS} link set lo up; ip -n {NS} addr add 192.168.50.1/24 dev rt0; ip -n {NS} addr add 192.168.50.9/24 dev rt0; ip -n {NS} link set rt0 up
for a in 203.0.113.10 203.0.113.66 198.51.100.7; do ip -n {NS} addr add $a/32 dev lo; done
iptables-nft -A OUTPUT ! -o lo -m owner --uid-owner 1000-59999 -m conntrack --ctstate NEW -m mark --mark 0/0xfc000000 -m connmark --mark 0/0xfc000000 -p tcp -j NFQUEUE --queue-num 77 --queue-bypass
iptables-nft -A OUTPUT ! -o lo -m owner --uid-owner 1000-59999 -m conntrack --ctstate NEW -m mark --mark 0/0xfc000000 -m connmark --mark 0/0xfc000000 -p udp -j NFQUEUE --queue-num 77 --queue-bypass""")
WEB = """import http.server, socketserver, socket, threading
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        n = int(s.path.strip('/') or 5); s.send_response(200); s.send_header('content-length', n); s.end_headers()
        try:
            while n > 0: s.wfile.write(b'x' * min(n, 65536)); n -= 65536; s.path == '/9000000' and __import__('time').sleep(.02)
        except OSError: pass
    def log_message(*a): pass
u = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); u.bind(('0.0.0.0', 53))
def dns():
    while 1:
        d, a = u.recvfrom(600); u.sendto(d, a)
threading.Thread(target=dns, daemon=True).start()
print('ready', flush=True)
http.server.ThreadingHTTPServer(('0.0.0.0', 80), H).serve_forever()"""
web = subprocess.Popen(["ip", "netns", "exec", NS, sys.executable, "-c", WEB], stdout=subprocess.PIPE, text=True)
web.stdout.readline()

# ---------- stand-ins ----------
fake = root / "bin"
fake.mkdir()
nm = root / "nm.json"
NM = f"""#!{sys.executable}
import json, sys, time, os
a, f = sys.argv[1:], {str(nm)!r}
s = json.load(open(f))
if s.get('away') and a != ['monitor']: sys.exit(8)
esc = lambda t: t.replace(':', '\\\\:')
if a == ['monitor']:
    last = None
    while True:
        now = os.stat(f).st_mtime_ns
        if now != last: print('changed', flush=True); last = now
        time.sleep(.05)
if '--active' in a and a[0] != '-g':
    for c in s['active']: print(':'.join(map(esc, [c['uuid'], c['type'], c.get('dev', ''), 'activated', c['name']])))
elif a[:4] == ['-t', '-f', 'UUID,TYPE,DBUS-PATH,NAME', 'connection']:
    for c in s['saved']: print(':'.join(map(esc, [c['uuid'], c['type'], '/c/' + c['uuid'], c['name']])))
elif a[:2] == ['-g', 'IP4.DNS,IP6.DNS']: print(next((c.get('dns', '10.64.0.1') for c in s['active'] if c['uuid'] == a[-1]), ''))
elif a[:2] == ['-g', '802-11-wireless.mode']: print(next((c.get('mode', 'infrastructure') for c in s['active'] if c['uuid'] == a[-1]), ''))
elif a[0] == '-g': print(next((c.get('safe', '') for c in s['active'] if c['uuid'] == a[-1]), ''))
elif 'connectivity' in a: print(s['online'])
elif 'up' in a or 'down' in a:
    u = a[-1]; time.sleep(.3); c = next(c for c in s['saved'] if c['uuid'] == u)
    if 'up' in a and s.get('fail'): sys.exit(sys.stderr.write(s['fail']) and 4)
    s = json.load(open(f)); s['active'] = [x for x in s['active'] if x['uuid'] != u] + ([{{**c, 'dev': 'upvpn0'}}] if 'up' in a else [])
    json.dump(s, open(f + '.new', 'w')); os.replace(f + '.new', f)
"""
BUS = f"""#!{sys.executable}
import json, sys
s = json.load(open({str(nm)!r})); u = next(x for x in sys.argv if x.startswith('/c/'))[3:]; c = next(c for c in s['saved'] if c['uuid'] == u)
d = lambda t, v: {{'type': t, 'data': v}}
print(json.dumps({{'type': 'a{{sa{{sv}}}}', 'data': [{{'connection': {{'id': d('s', c['name']), 'uuid': d('s', u), 'type': d('s', c['type']), 'interface-name': d('s', 'upvpn0')}}, 'ipv4': {{}},
  'wireguard': {{'peers': d('aa{{sv}}', [{{'endpoint': d('s', c.get('server', '')), 'allowed-ips': d('as', c.get('nets', []))}}])}}, 'vpn': {{'service-type': d('s', 'org.freedesktop.NetworkManager.openvpn'), 'data': d('a{{ss}}', {{'remote': c.get('server', '')}})}}}}]}}))
"""
for n, t in (("nmcli", NM), ("busctl", BUS), ("pkcheck", f"#!/bin/sh\necho \"$@\" >> {root}/asked\n[ -e {root}/yes ]\n")):
    (fake / n).write_text(t)
    (fake / n).chmod(0o755)
FAR = "203.0.113.66"
HOMENET, CAFE, WG, OV, WORK = "11111111-home", "22222222-cafe", "33333333-wg", "44444444-ov", "55555555-work"
wifi = lambda u, n, safe: {"uuid": u, "name": n, "type": "802-11-wireless", "dev": "pc0", "safe": "wpa-psk" if safe else ""}
VPNS = [{"uuid": WG, "name": "My tunnel", "type": "wireguard", "server": "203.0.113.10:51820", "nets": ["0.0.0.0/0", "::/0"]}, {"uuid": OV, "name": "Company: A", "type": "vpn", "server": "198.51.100.7:1194:udp"}, {"uuid": WORK, "name": "Lab", "type": "wireguard", "server": "203.0.113.10:51821", "nets": ["10.9.0.0/24"]}]
world = {"active": [wifi(HOMENET, "Harbour", True)], "saved": [wifi(HOMENET, "Harbour", True)] + VPNS, "online": "full"}


def settled(desk, place):
    """The firewall looks at the networks by itself. On a busy computer that takes a moment longer."""
    end = time.time() + 10
    while (s := desk.ask("state"))["place"] != place and time.time() < end:
        time.sleep(.1)
    return s


def networks(**new):
    now = json.loads(nm.read_text()) if nm.exists() else world
    now.update(new)
    nm.with_suffix(".tmp").write_text(json.dumps(now))
    nm.with_suffix(".tmp").replace(nm)


networks(**world)
env = {**os.environ, "PATH": f"{fake}:{os.environ['PATH']}", "UPDRAFT_STATE": str(root / "state"), "UPDRAFT_RUN": str(root / "run"), "UPDRAFT_SHARE": str(root / "share"), "UPDRAFT_SESSIONS": str(root / "sessions")}
(root / "sessions").mkdir()
(root / "share").mkdir()
(root / "share/depot.json").write_text("[]")


def start():
    global guard
    guard = subprocess.Popen([sys.executable, str(HERE.parent / "shell/guard")], env=env, stderr=open(root / "log", "a"))
    for _ in range(100):
        if (root / "run/guard.sock").exists():
            break
        time.sleep(.05)
    time.sleep(.5)


class Desktop:
    """A desktop of the person with number `uid`. A helper process with that number holds the line to the firewall."""
    CODE = f"import socket,sys,threading\ns=socket.socket(socket.AF_UNIX);s.connect({str(root / 'run/guard.sock')!r})\ndef r():\n  for l in s.makefile():print(l,end='',flush=True)\n  print('END',flush=True)\nthreading.Thread(target=r,daemon=True).start()\nfor l in sys.stdin:s.sendall(l.encode())"

    def __init__(self, uid=1000, watch=True):
        self.p = subprocess.Popen([sys.executable, "-c", self.CODE], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, user=uid, group=uid, extra_groups=[], cwd="/")
        self.events, self.answers, self.n, self.ended = [], {}, 0, False
        threading.Thread(target=self.hear, daemon=True).start()
        if watch:
            self.asks = self.ask("watch")["asks"]

    def hear(self):
        for l in self.p.stdout:
            if l == "END\n":
                self.ended = True
                break
            m = json.loads(l)
            self.answers.__setitem__(m["id"], m) if "id" in m else self.events.append(m)

    def ask(self, op, *args):
        self.n += 1
        self.p.stdin.write(json.dumps({"id": self.n, "op": op, "args": args}) + "\n")
        self.p.stdin.flush()
        until = time.time() + 8
        while self.n not in self.answers and time.time() < until:
            time.sleep(.01)
        m = self.answers.get(self.n, {"error": "no answer"})
        return m["ok"] if "ok" in m else m["error"]

    def wait(self, event, seconds=4, **has):
        until = time.time() + seconds
        while time.time() < until:
            for e in self.events:
                x = e.get("ask", e)
                if e["ev"] == event and all(x.get(k) == v for k, v in has.items()):
                    self.events.remove(e)
                    return x
            time.sleep(.02)
        return None


# ---------- apps ----------
apps = root / "apps"
apps.mkdir()
for n in ("Clipper", "Paint-1.2.AppImage", "wine64-preloader", "Other"):
    shutil.copy("/usr/bin/curl", apps / n)


def go(app="curl", to="203.0.113.10", size=5, uid=1000, wait=3, name=None, **kw):
    """Fetch something with an app, as a person. Gives '200', or why not."""
    p = subprocess.Popen(["setpriv", f"--reuid={uid}", f"--regid={uid}", "--clear-groups", "bash", "-c", f'exec -a {shlex.quote(name or str(app))} {"/usr/bin/curl" if app == "curl" else apps / app} -s -o /dev/null -m {wait} -w "%{{http_code}}" http://{to}/{size}'],
                         stdout=subprocess.PIPE, text=True, env={"PATH": os.environ["PATH"], **kw}, cwd="/")
    return p


def got(p):
    t = time.time()
    o = p.communicate()[0]
    return {"200": "yes", "000": "no"}.get(o, o) if time.time() - t < 2.5 else "late"


def outside(script):
    return subprocess.run(["ip", "netns", "exec", NS, sys.executable, "-c", script], capture_output=True, text=True).stdout.strip()


def knock(port, src="192.168.50.9", proto="tcp"):
    if proto == "udp":
        return outside(f"import socket;s=socket.socket(2,2);s.bind(('{src}',0));s.sendto(b'x',('192.168.50.2',{port}));s.settimeout(.4)\ntry:print(s.recv(9).decode())\nexcept OSError:print('no')")
    return outside(f"import socket;s=socket.socket();s.settimeout(.4);s.bind(('{src}',0))\ntry:s.connect(('192.168.50.2',{port}));print('in')\nexcept OSError as e:print('refused' if e.errno==111 else 'no')")


def ping(src):
    """Asks this computer whether it is there, as every router does."""
    return outside(f"import socket,struct;s=socket.socket(2,3,1);s.bind(('{src}',0));s.settimeout(.6);p=struct.pack('!BBHHH',8,0,0,7,1);s.sendto(struct.pack('!BBHHH',8,0,0xffff-sum(struct.unpack('!4H',p)),7,1),('192.168.50.2',0))\ntry:s.recv(99);print('yes')\nexcept OSError:print('no')")


SERVE = "import socket,threading,time\nfor p in (3000,3001,53317,53318):\n s=socket.create_server(('0.0.0.0',p));threading.Thread(target=lambda s=s:[s.accept() for _ in iter(int,1)],daemon=True).start()\nu=socket.socket(2,2);u.bind(('0.0.0.0',3002))\nwhile 1:\n d,a=u.recvfrom(9);u.sendto(b'in',a)"
(apps / "myserver.py").write_text(SERVE)
server = subprocess.Popen([sys.executable, str(apps / "myserver.py")], user=1000, group=1000, extra_groups=[], cwd="/")
time.sleep(1)


def begin():
    global d
    start()
    d = Desktop()
    until = time.time() + 15
    while not (s := d.ask("state"))["net"] and time.time() < until:  # it looks for the network by itself, just after it starts
        time.sleep(.1)
    same("starts", (s["error"], s["on"], s["place"], s["net"]["name"], s["asks"]), ("", True, "home", "Harbour", []))
    same("sees the VPNs", [(v["name"], v["kind"], v["server"], v["full"]) for v in s["vpns"]], [("Company: A", "OpenVPN", "198.51.100.7", True), ("Lab", "WireGuard", "203.0.113.10", False), ("My tunnel", "WireGuard", "203.0.113.10", True)])


def apps_going_out():
    # Out: programs of the system go through and are listed; the rest is asked about.
    same("a program of the system", got(go()), "yes")
    time.sleep(.3)
    same("is listed", [(a["name"], a["may"]) for a in d.ask("state")["apps"]], [("curl", "all")])
    same("services of the system are never asked about", (got(go(uid=0)), got(go("Other", uid=33)), d.wait("ask", .2)), ("yes", "yes", None))
    p = go("Clipper")
    a = d.wait("ask")
    same("a new app is asked about", a and (a["kind"], a["name"], a["to"], a["where"]), ("app", "Clipper", "203.0.113.10", str(apps / "Clipper")))
    same("and waits", p.poll(), None)
    same("answer: yes", (d.ask("answer", a["id"], "all"), got(p)), (True, "yes"))
    same("and is not asked again", (got(go("Clipper")), d.wait("ask", .3)), ("yes", None))
    p = go("Paint-1.2.AppImage")
    a = d.wait("ask")
    same("answer: no", (a and a["name"], a and d.ask("answer", a["id"], "none"), got(p), got(go("Paint-1.2.AppImage"))), ("Paint-1.2", True, "no", "no"))
    p = go("wine64-preloader", name="C:\\Games\\Pinball Deluxe.exe")
    a = d.wait("ask")
    same("a Windows program has its own name", a and (a["name"], a["id"]), ("Pinball Deluxe", "app:win:c:\\games\\pinball deluxe.exe"))
    same("answer: only at home", (d.ask("answer", a["id"], "home"), got(p), got(go("wine64-preloader", to="192.168.50.1", name="C:\\Games\\Pinball Deluxe.exe"))), (True, "no", "yes"))
    (apps / "Sync tool.py").write_text("import urllib.request;print(urllib.request.urlopen('http://203.0.113.10/5',timeout=3).status,end='')")
    p = subprocess.Popen([sys.executable, str(apps / "Sync tool.py")], user=1000, group=1000, extra_groups=[], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd="/")
    a = d.wait("ask")
    same("a script is not just Python", (a and a["name"], a and d.ask("answer", a["id"], "all"), got(p)), ("Sync tool", True, "yes"))
    dns = f"import socket;s=socket.socket(2,2);s.settimeout(2);s.sendto(b'\\x01\\x02\\x01\\x00\\x00\\x01'+bytes(6)+b'\\x03api\\x07example\\x03com\\x00\\x00\\x01\\x00\\x01',('192.168.50.1',53));print(len(s.recv(99)),end='')"
    (apps / "asker.py").write_text(dns)
    p = subprocess.Popen([sys.executable, str(apps / "asker.py")], user=1000, group=1000, extra_groups=[], stdout=subprocess.PIPE, text=True, cwd="/")
    a = d.wait("ask")
    same("says which website", (a and a["to"], a and d.ask("answer", a["id"], "all"), p.communicate()[0]), ("api.example.com", True, "33"))
    same("an unknown question", d.ask("answer", "app:/nowhere", "all"), "That question is gone.")

    # Nobody at the desktop: no question that nobody sees.
    same("another person's desktop is not asked", (got(go("Other", uid=1001)), d.wait("ask", .2)), ("yes", None))
    for n in ("Afar", "Early"):
        shutil.copy("/usr/bin/curl", apps / n)
    same("nobody at the screen: it goes on", got(go("Afar", uid=1001)), "yes")
    (root / "sessions/7").write_text("UID=1002\nSTATE=active\nTYPE=x11\nCLASS=user\n")
    (root / "sessions/8").write_text("UID=1001\nSTATE=online\nTYPE=tty\nCLASS=user\n")
    p, q = go("Early", uid=1002, wait=8), go("Afar", uid=1001)
    time.sleep(.6)
    same("signed in, but no desktop yet: the app waits", (p.poll(), got(q)), (None, "yes"))
    late, other = Desktop(1002), Desktop(1001)
    same("the desktop brings the question along", ([a["name"] for a in late.asks], late.ask("answer", late.asks[0]["id"], "all"), p.communicate()[0]), (["Early"], True, "200"))
    p = go("Afar", uid=1001, wait=8)
    a = other.wait("ask")
    same("what was never asked is asked now", (a and a["name"], a and other.ask("answer", a["id"], "none"), got(p)), ("Afar", True, "no"))
    same("and only once", (got(go("Afar", uid=1001)), other.wait("ask", .2)), ("no", None))
    for x in (late, other):
        x.p.kill()

    # Changing an answer, also for connections that are open now.
    cl = str(apps / "Clipper")
    p = go("Clipper", size=9000000, wait=9)
    time.sleep(.4)
    same("a running download", p.poll(), None)
    t = time.time()
    (root / "yes").touch()
    r = d.ask("app", cl, "none")
    same("is cut", (p.wait() != 0, time.time() - t < 2, got(go("Clipper"))), (True, True, "no"))
    same("allowed again", (d.ask("app", cl, "all") and got(go("Clipper"))), "yes")
    got(go(size=3000000))
    used = {a["name"]: a["used"] for a in d.ask("state")["apps"]}
    same("counts what an app uses", (3_000_000 < used["curl"] < 3_400_000, used["Clipper"] > 100_000), (True, True))
    same("a list without nonsense", (d.ask("app", "/nowhere", "all"), d.ask("app", cl, "sometimes")), ("That app is not in the list.", "Unknown answer."))
    d.ask("set", "ask", False)
    shutil.copy(apps / "Other", apps / "Third")
    same("questions switched off", (got(go("Third")), d.wait("ask", .2)), ("yes", None))
    d.ask("set", "ask", True)


def doors():
    same("open before", knock(3000), "in")
    begin()
    # In.
    same("closed", (knock(3000), knock(3999), knock(3002, proto="udp")), ("no", "no", "no"))
    a = d.wait("ask", kind="door", port=3000)
    same("asks when a program waits behind the door", a and (a["name"], a["to"]), ("myserver", "192.168.50.9"))
    same("opening needs a password", (d.ask("answer", a["id"], "open"), knock(3000)), ("You need to enter the password of an administrator for that.", "no"))
    same("the question went to the password window", "os.updraft.guard" in (root / "asked").read_text(), True)
    (root / "yes").touch()
    same("opened", (d.ask("answer", a["id"], "open"), knock(3000), knock(3001), knock(3000, src="203.0.113.66")), (True, "in", "no", "no"))
    same("a door by hand", (d.ask("door", "add", 3002, "udp", "  Game <b>\n server ")["doors"][-1], knock(3002, proto="udp")), ({"n": "Game <b> server", "p": 3002, "proto": "udp", "on": True}, "in"))
    same("bad doors", [d.ask("door", "add", x) for x in (0, 70000, "22; drop", True, 3000)], ["A door has a number from 1 to 65535."] * 4 + ["That door is open already."])
    d.ask("door", "off", 3002, "udp")
    same("closed again", knock(3002, proto="udp"), "no")
    s = d.ask("state")
    same("what was stopped", (s["stopped"] >= 4, {x["port"] for x in s["log"]} >= {3000, 3999, 3002}, [x["near"] for x in s["log"] if x["from"] == "203.0.113.66"]), (True, True, [False]))
    same("a stranger is reported", (d.wait("stopped") or {}).get("from"), "203.0.113.66")
    same("known names", (knock(3389, src="203.0.113.66"), d.ask("state")["log"][0]["what"]), ("no", "Remote desktop"))
    same("a neighbour may ask if we are there, a stranger not", (ping("192.168.50.9"), ping(FAR)), ("yes", "no"))


def places():
    (root / "yes").touch()
    d.ask("door", "add", 3000, "tcp", "My server")
    # In a public place.
    s = d.ask("set", "place", "pub")
    same("a public place closes every door", (s["place"], knock(3000), ping("192.168.50.9"), got(go())), ("pub", "no", "no", "yes"))
    d.ask("set", "place", "home")
    same("home again", knock(3000), "in")
    s = d.ask("set", "place", "cut")
    same("everything blocked", (s["cut"], got(go(uid=0)), got(go()), knock(3000)), (True, "no", "no", "no"))
    d.ask("set", "place", "home")
    same("and back", (got(go()), knock(3000)), ("yes", "in"))

    # Joining other networks.
    networks(active=[wifi(CAFE, "Free Coffee", False)], online="portal")
    e = d.wait("open")
    same("open Wi-Fi is a public place without a question", (e and e["name"], d.ask("state")["place"], knock(3000)), ("Free Coffee", "pub", "no"))
    networks(active=[wifi("66-new", "Grandma", True)])
    a = d.wait("ask", kind="net")
    same("a new network with a password is asked about", (a and a["name"], knock(3000)), ("Grandma", "no"))
    same("it is home", (d.ask("answer", a["id"], "home"), knock(3000), d.ask("state")["place"]), (True, "in", "home"))
    networks(active=[wifi(CAFE, "Free Coffee", False)])
    settled(d, "pub")
    same("open Wi-Fi cannot be called home", ("no password" in str(d.ask("set", "place", "home")), d.ask("state")["place"], knock(3000)), (True, "pub", "no"))

    # A cable looks the same in every building, so the router behind it counts.
    cable = {"uuid": "88-cable", "name": "Wired connection 1", "type": "802-3-ethernet", "dev": "pc0"}
    networks(active=[cable])
    a = d.wait("ask", 6, kind="net")
    same("a cable at home", (a and a["name"], a and d.ask("answer", a["id"], "home"), knock(3000), d.ask("state")["place"]), ("Wired connection 1", True, "in", "home"))
    networks(active=[])
    settled(d, "none")
    must(f"ip -n {NS} link set rt0 address 02:00:00:00:77:01; ip neigh flush dev pc0")
    networks(active=[cable])
    a = d.wait("ask", 6, kind="net")
    same("the same cable in another building is asked about", (a and a["name"], d.ask("state")["place"], knock(3000)), ("Wired connection 1", "pub", "no"))
    d.ask("answer", a["id"], "pub")
    networks(active=[wifi("66-new", "Grandma", True)])
    settled(d, "home")

    # Sharing with a phone: a door that is open at home only, and on the Wi-Fi this computer makes for a phone.
    names = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    names.bind(("192.168.50.2", 53))
    threading.Thread(target=lambda: [names.sendto(b"in", names.recvfrom(9)[1]) for _ in iter(int, 1)], daemon=True).start()
    phones = lambda: (knock(53317), knock(53318), knock(53317, src=FAR))
    same("sharing is closed until it is used", phones(), ("no", "no", "no"))
    same("sharing at home", (d.ask("set", "share", True)["share"], phones()), (True, ("in", "in", "no")))
    d.ask("set", "place", "pub")
    same("sharing in a public place", phones(), ("no", "no", "no"))
    asked = d.ask("state")["asks"]
    networks(active=[{**wifi("77-own", "Upario own Wi-Fi", True), "mode": "ap"}])
    s = settled(d, "none")
    same("its own Wi-Fi is no place and no question", (s["place"], s["asks"] == asked, phones()[:2], knock(3000), knock(53, proto="udp")), ("none", True, ("in", "in"), "no", "in"))
    d.ask("set", "share", False)
    same("sharing switched off", (phones(), knock(53, proto="udp")), (("no", "no", "no"), "no"))


def vpn():
    (root / "yes").touch()
    # VPN. The way through the tunnel leads nowhere here, so a "no" at once means held back, and "late" means sent into the tunnel.
    names = lambda: subprocess.run(["/usr/bin/python3", "-c", "import socket;s=socket.socket(2,2);s.settimeout(1);s.sendto(b'x'*20,('192.168.50.1',53));s.recv(99);print('sent')"], user=1000, group=1000, extra_groups=[], cwd="/", capture_output=True, text=True).stdout
    same("names are found without a VPN", "sent" in names(), True)
    r = d.ask("vpn", WG)
    same("connects", isinstance(r, dict) and (r["vpn"]["on"], r["vpn"]["held"]), (True, True))
    same("nothing goes around it", (got(go(to=FAR)), got(go(uid=0, to=FAR))), ("no", "no"))
    same("not even for names", "sent" in names(), False)
    same("the VPN server and the home network stay in reach", (got(go(uid=0, to="203.0.113.10")), got(go(to="192.168.50.1"))), ("yes", "yes"))
    sh("ip link set upvpn0 up; ip route add 192.0.2.0/24 dev upvpn0")
    p = go(to="192.0.2.5", wait=1)
    same("what goes through it is not held back", (time.sleep(.5), p.poll())[1], None)
    p.kill()
    now = json.loads(nm.read_text())
    networks(active=[{**c, "dns": "" if c["uuid"] == WG else "x"} for c in now["active"]])
    until = time.time() + 5
    while not d.ask("state")["vpn"]["nodns"] and time.time() < until:
        time.sleep(.1)
    same("a VPN that cannot look up names leaves that to the network here", ("sent" in names(), d.ask("state")["vpn"]["nodns"]), (True, True))
    networks(active=[c for c in now["active"] if c["uuid"] != WG], fail="Error: Connection activation failed: timeout")
    e = d.wait("vpn", what="dropped")
    same("it drops", (e and e["name"], e and e["held"], got(go(to=FAR))), ("My tunnel", True, "no"))
    networks(fail="")
    same("and comes back by itself", bool(d.wait("vpn", 20, what="back")), True)
    r = d.ask("vpn", None)
    same("switched off", (r["vpn"]["on"], r["vpn"]["dropped"], got(go())), (False, False, "yes"))


def vpn4():
    """Switched off while it is still connecting, or at the moment it comes back: off is off."""
    (root / "yes").touch()
    gone = lambda: networks(active=[c for c in json.loads(nm.read_text())["active"] if c["uuid"] != WG])
    seen = []
    for i in range(3):
        d.ask("vpn", WG)
        d.wait("vpn", .1, what="dropped"), gone()
        d.wait("vpn", what="dropped"), d.wait("vpn", 20, what="back")
        r = d.ask("vpn", None)["vpn"]
        seen.append((r["on"], r["dropped"], r["uuid"]))
    same("off right after it came back", seen, [(False, False, "")] * 3)
    seen = []
    for wait in (0, .05, .15, .25, .35, .5):
        # A second desktop of the same person: the first one still waits for its answer.
        t = threading.Thread(target=lambda: d.ask("vpn", WG))
        t.start()
        time.sleep(wait)
        e = Desktop()
        r = e.ask("vpn", None)["vpn"]
        t.join()
        seen.append((r["on"], r["dropped"], r["uuid"]))
        time.sleep(.6)
        r = e.ask("state")["vpn"]
        seen.append((r["on"], r["dropped"], r["uuid"]))
        e.p.kill()
    same("off while it is connecting", seen, [(False, False, "")] * 12)
    same("and the internet is there", got(go()), "yes")


def vpn3():
    global d
    (root / "yes").touch()
    d.ask("vpn", WG)
    # NetworkManager starts again, or is stuck. No answer does not mean that the VPN was removed.
    networks(away=True)
    time.sleep(1.5)
    same("no answer from NetworkManager: still held", (got(go(to=FAR)), d.ask("state")["vpn"]["held"]), ("no", True))
    now = json.loads(nm.read_text())
    networks(away=False, active=[c for c in now["active"] if c["uuid"] != WG], saved=[c for c in now["saved"] if c["uuid"] != WG])
    time.sleep(1.5)
    same("it does not know the VPN yet: still held", (got(go(to=FAR)), d.ask("state")["vpn"]["uuid"]), ("no", WG))
    networks(saved=now["saved"])
    until = time.time() + 20
    while not d.ask("state")["vpn"]["on"] and time.time() < until:
        time.sleep(.2)
    same("and it comes back", d.ask("state")["vpn"]["on"], True)
    now = json.loads(nm.read_text())
    networks(active=[c for c in now["active"] if c["uuid"] != WG], saved=[c for c in now["saved"] if c["uuid"] != WG])
    until = time.time() + 20
    while d.ask("state")["vpn"]["uuid"] and time.time() < until:
        time.sleep(.2)
    same("a VPN that was really removed holds nothing", (d.ask("state")["vpn"]["held"], got(go(to=FAR))), (False, "yes"))
    # The computer starts, and NetworkManager is there only after the firewall.
    pieces = [str(x) for x in most_of_it()]
    networks(saved=now["saved"][:1] + [{**VPNS[0], "nets": pieces}])
    time.sleep(.6)
    r = d.ask("vpn", WG)
    same("a VPN that lists the internet in pieces counts as all of it", (len(pieces) > 20, r["vpn"]["held"], got(go(to=FAR))), (True, True, "no"))
    d.ask("set", "vboot", True)
    guard.send_signal(signal.SIGTERM)
    guard.wait()
    f = root / "state/guard.json"
    f.write_text(json.dumps({**json.loads(f.read_text()), "boot": "before"}))
    networks(away=True, active=[c for c in now["active"] if c["uuid"] != WG])
    start()
    d = Desktop()
    same("at the start: held until the VPN is there", (got(go(to=FAR)), d.ask("state")["vpn"]["held"]), ("no", True))
    networks(away=False)
    until = time.time() + 20
    while not d.ask("state")["vpn"]["on"] and time.time() < until:
        time.sleep(.2)
    same("and the VPN turns on by itself", d.ask("state")["vpn"]["on"], True)
    d.ask("vpn", None)
    # On strange Wi-Fi, and its server is away.
    d.events.clear()
    networks(active=[wifi("cafe2", "Bistro", True)], online="full", fail="Error: Connection activation failed: timeout")
    a = d.wait("ask", kind="net")
    d.ask("answer", a["id"], "pub")
    same("says that the VPN could not start", (d.wait("vpn", 8, what="failed") or {}).get("name"), "My tunnel")
    networks(fail="")
    same("and tries again", ((d.wait("vpn", 20, what="by itself") or {}).get("name"), d.wait("vpn", .1, what="failed")), ("My tunnel", None))
    d.ask("vpn", None)


def most_of_it():
    """The internet without home networks, as the WireGuard app writes it."""
    import ipaddress
    l = [ipaddress.ip_network("0.0.0.0/0")]
    for x in map(ipaddress.ip_network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")):
        l = [z for n in l for z in (n.address_exclude(x) if x.subnet_of(n) else [n])]
    return l


def around():
    """Ways around "Block everything" and around the VPN."""
    (root / "yes").touch()
    from67 = lambda src, sport: outside(f"import socket;s=socket.socket(2,2);s.bind(('{src}',{sport}));s.sendto(b'x',('192.168.50.2',3002));s.settimeout(.5)\ntry:print(s.recv(9).decode())\nexcept OSError:print('no')")
    pong = subprocess.Popen(["ip", "netns", "exec", NS, sys.executable, "-c", f"import socket\ns=socket.socket(2,2);s.bind(('{FAR}',67))\nwhile 1:\n d,a=s.recvfrom(99);s.sendto(b'pong',a)"])
    time.sleep(.4)
    to67 = lambda: subprocess.run([sys.executable, "-c", f"import socket;s=socket.socket(2,2);s.settimeout(1);s.sendto(b'hi',('{FAR}',67));print(s.recv(99))"], cwd="/", capture_output=True, text=True).stdout.strip()
    # A virtual computer behind this one.
    must(f"""ip netns add vm{NS}
ip link add virbr0 type veth peer name v0; ip link set v0 netns vm{NS}
ip addr add 10.55.0.1/24 dev virbr0; ip link set virbr0 up
ip -n vm{NS} link set lo up; ip -n vm{NS} addr add 10.55.0.2/24 dev v0; ip -n vm{NS} link set v0 up; ip -n vm{NS} route add default via 10.55.0.1
sysctl -qw net.ipv4.ip_forward=1; iptables-nft -t nat -A POSTROUTING -s 10.55.0.0/24 -o pc0 -j MASQUERADE""")
    vm = lambda to=FAR: {"200": "yes"}.get(sh(f"ip netns exec vm{NS} curl -s -o /dev/null -m 2 -w '%{{http_code}}' http://{to}/5").stdout, "no")
    try:
        same("a virtual computer is online", vm(), "yes")
        d.ask("set", "place", "cut")
        same("everything blocked: nobody comes in from the door of address servers", (from67("198.51.100.7", 67), from67("192.168.50.9", 67), from67("198.51.100.7", 547)), ("no", "no", "no"))
        same("and nothing goes out to it", to67(), "")
        same("a virtual computer is blocked too", vm(), "no")
        d.ask("set", "place", "home")
        same("and back", vm(), "yes")
        r = d.ask("vpn", WG)
        same("a virtual computer does not go around the VPN, and still reaches the home network", (r["vpn"]["held"], vm(), vm("192.168.50.1"), to67()), (True, "no", "yes", ""))
        d.ask("vpn", None)
        # A line over DSL is called ppp0, like the way through some VPNs.
        must("ip link set pc0 down; ip link set pc0 name ppp0; ip link set ppp0 up; ip route replace default via 192.168.50.1")
        networks(active=[{"uuid": "99-dsl", "name": "DSL", "type": "pppoe", "dev": "ppp0"}])
        time.sleep(1)
        same("online over DSL", got(go(to=FAR)), "yes")
        r = d.ask("vpn", WG)
        same("nothing goes around the VPN there either", (r["vpn"]["held"], got(go(to=FAR))), (True, "no"))
        d.ask("vpn", None)
    finally:
        pong.kill()
        sh(f"ip netns del vm{NS}")


def boxes():
    """Apps with a disk of their own, such as Flatpaks, and apps that are gone before anybody can look."""
    def box(exe, info="[Application]\nname=org.example.Clip\n", copy="Other"):
        """The way bwrap starts one: a new root, the runtime at /usr and the app at /app."""
        j = root / f"box{time.time_ns()}"
        j.mkdir()
        j.chmod(0o777)
        code = f"""
import os, ctypes, shutil
c = ctypes.CDLL(None, use_errno=True); j = {str(j)!r}; u, g = os.getuid(), os.getgid()
os.unshare(os.CLONE_NEWUSER | os.CLONE_NEWNS)
open('/proc/self/setgroups', 'w').write('deny'); open('/proc/self/uid_map', 'w').write(f'{{u}} {{u}} 1'); open('/proc/self/gid_map', 'w').write(f'{{g}} {{g}} 1')
m = lambda a, b, t, f: c.mount(a.encode(), b.encode(), t.encode() if t else None, f, None)
m('none', '/', None, 0x44000); m('tmpfs', j, 'tmpfs', 0)
for d in ('usr', 'usr/bin', 'lib', 'lib64', 'etc', 'app', 'old', 'dev'): os.mkdir(j + '/' + d)
for d in ('lib', 'lib64', 'etc', 'dev'): m('/' + d, j + '/' + d, None, 0x5000)
os.mkdir(j + '/usr/lib'); m('/usr/lib', j + '/usr/lib', None, 0x5000)
for f in ('usr/bin/curl', 'app/clip'): shutil.copy({str(apps / copy)!r}, j + '/' + f)
if {info!r} == 'pipe': os.mkfifo(j + '/.flatpak-info')
elif {info!r} == 'zero': os.symlink('/dev/zero', j + '/.flatpak-info')
elif {info!r}: open(j + '/.flatpak-info', 'w').write({info!r})
assert c.syscall({155 if os.uname().machine == 'x86_64' else 41}, j.encode(), (j + '/old').encode()) == 0; os.chdir('/'); c.umount2(b'/old', 2)
os.execv({exe!r}, [{exe!r}, '-s', '-o', '/dev/null', '-m', '4', '-w', '%{{http_code}}', 'http://{FAR}/5'])
"""
        return subprocess.Popen([sys.executable, "-c", code], user=1000, group=1000, extra_groups=[], cwd="/", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    p = box("/app/clip")
    a = d.wait("ask")
    same("a Flatpak is known by its own name", (a and a["id"], a and d.ask("answer", a["id"], "none"), p.communicate()[0]), ("app:flat:org.example.Clip", True, "000"))
    p = box("/usr/bin/curl", "[Application]\nname=org.example.Other\n")
    a = d.wait("ask")
    same("also when it runs a program of its own /usr", (a and a["id"], a and d.ask("answer", a["id"], "all"), p.communicate()[0]), ("app:flat:org.example.Other", True, "200"))
    p = box("/usr/bin/curl", "")
    a = d.wait("ask")
    same("another box is not the program of the system", (a and a["id"], a and d.ask("answer", a["id"], "all"), p.communicate()[0]), ("app:box:/usr/bin/curl", True, "200"))
    for n, info in enumerate(("pipe", "zero")):
        t = time.time()
        p = box("/app/clip", info)
        a = n or d.wait("ask")
        a and n == 0 and d.ask("answer", a["id"], "all")
        same("a trap in place of its name: " + info, (p.communicate()[0], time.time() - t < 4, got(go())), ("200", True, "yes"))
    size = int(next(l for l in Path(f"/proc/{guard.pid}/status").read_text().splitlines() if l.startswith("VmHWM")).split()[1])
    same("and no memory is wasted", size < 100_000, True)

    # Sends something and is gone at once.
    heard = subprocess.Popen(["ip", "netns", "exec", NS, sys.executable, "-c", f"import socket\ns=socket.socket(2,2);s.bind(('{FAR}',9999));s.settimeout(2);n=0\ntry:\n while 1:s.recv(99);n+=1\nexcept OSError:print(n)"], stdout=subprocess.PIPE, text=True)
    time.sleep(.4)
    (apps / "hasty.py").write_text(f"import socket\nfor i in range(40):\n s=socket.socket(2,2);s.sendto(b'x',('{FAR}',9999));s.close()")
    subprocess.run([sys.executable, str(apps / "hasty.py")], user=1000, group=1000, extra_groups=[], cwd="/")
    n = int(heard.communicate()[0])
    same("what is gone before anybody can look does not get out", n, 0)
    # A program that hides its memory seems to belong to the administrator.
    (apps / "shy.py").write_text(f"import ctypes,urllib.request\nctypes.CDLL(None).prctl(4,0)\nprint(urllib.request.urlopen('http://{FAR}/5',timeout=4).status,end='')")
    p = subprocess.Popen([sys.executable, str(apps / "shy.py")], user=1000, group=1000, extra_groups=[], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, cwd="/")
    a = d.wait("ask", name="shy")  # the hasty one may have been seen after all, and then there is a question about it too
    same("a shy program is asked about", (a and a["name"], a and d.ask("answer", a["id"], "all"), p.communicate()[0]), ("shy", True, "200"))


def crowd():
    """Another account opens as many lines to the firewall as it can."""
    p = subprocess.Popen([sys.executable, "-c", f"import socket,time,resource\nresource.setrlimit(7,(4000,4000))\nl=[]\nfor i in range(1500):\n s=socket.socket(socket.AF_UNIX);s.settimeout(1)\n try:s.connect({str(root / 'run/guard.sock')!r});s.sendall(b'{{\"id\":1,\"op\":\"watch\"}}\\n');l.append(s)\n except OSError:pass\nprint('full',flush=True);time.sleep(60)"], user=1001, group=1001, extra_groups=[], stdout=subprocess.PIPE, text=True, cwd="/")
    p.stdout.readline()
    t = time.time()
    two = Desktop()
    same("the desktop still gets an answer", (isinstance(two.ask("state"), dict), time.time() - t < 3), (True, True))
    q = go("Clipper")
    a = two.wait("ask")
    same("and apps are still asked about", (a and a["name"], a and d.ask("answer", a["id"], "none"), got(q)), ("Clipper", True, "no"))
    same("the crowd has few lines", len(os.listdir(f"/proc/{guard.pid}/fd")) < 80, True)
    p.kill()


def vpn2():
    (root / "yes").touch()
    networks(fail="Error: Connection activation failed: No valid secrets")
    same("a wrong password", (d.ask("vpn", OV), got(go())), ("The name or password was not accepted.", "yes"))
    networks(fail="")
    r = d.ask("vpn", WORK)
    same("one that leads only to the office holds nothing back", (isinstance(r, dict) and r["vpn"]["held"], got(go(to=FAR))), (False, "yes"))
    d.ask("vpn", None)
    d.ask("set", "kill", False)
    d.ask("vpn", WG)
    same("without the lock", got(go(to=FAR)), "yes")
    d.ask("vpn", None)
    d.ask("set", "kill", True)
    networks(active=[wifi(CAFE, "Free Coffee", False)], online="portal")
    time.sleep(.6)
    same("not before the sign-in page of the cafe is done", d.ask("state")["vpn"]["uuid"], "")
    networks(online="full")
    same("then by itself", ((d.wait("vpn", 6, what="by itself") or {}).get("name"), got(go(to=FAR))), ("My tunnel", "no"))
    d.ask("vpn", None)
    time.sleep(.8)
    same("but not again after it was switched off", d.ask("state")["vpn"]["uuid"], "")


def people():
    # Who may change what.
    global d
    for n in ("Paint-1.2.AppImage", "Clipper"):
        p = go(n)
        d.ask("answer", d.wait("ask")["id"], "none" if n[0] == "P" else "all")
        got(p)
    cl = str(apps / "Clipper")
    (root / "yes").touch()
    d.ask("door", "add", 3000, "tcp", "My server")
    (root / "yes").unlink()
    mine, d = d, Desktop(54321)  # a number without an account, so surely nobody who manages this computer
    same("a person who does not manage the computer needs the password for everything", [d.ask("set", "place", "pub"), d.ask("set", "on", False), d.ask("vpn", WG), d.ask("app", cl, "none"), d.ask("door", "drop", 3000)], ["You need to enter the password of an administrator for that."] * 5)
    same("and gets no answer to nonsense", (d.ask("set", "on", "yes"), d.ask("set", "wanted", True), d.ask("rules")), ("Unknown setting.", "Unknown setting.", "no answer"))
    e, d = d, mine
    shutil.copy(apps / "Other", apps / "Fourth")
    p = go("Fourth")
    a = d.wait("ask", kind="app")
    same("questions about one person's apps are not for another", (e.wait("ask", .3), a and e.ask("answer", a["id"], "all")), (None, "That question is gone."))
    d.ask("answer", a["id"], "none")

    # The program stops: what Linux holds stays.
    (root / "yes").touch()
    guard.send_signal(signal.SIGKILL)
    guard.wait()
    same("still closed after a crash, and apps still work", (knock(3001), knock(3000), got(go())), ("no", "in", "yes"))
    start()
    d = Desktop()
    s = settled(d, "home")
    same("remembers", ({a["name"]: a["may"] for a in s["apps"]}.get("Fourth"), [x["p"] for x in s["doors"]], s["place"], got(go("Paint-1.2.AppImage"))), ("none", [3000], "home", "no"))
    same("off", (d.ask("set", "on", False)["on"], knock(3001), got(go("Paint-1.2.AppImage"))), (False, "in", "yes"))
    d.ask("set", "on", True)
    same("and on", (knock(3001), oct((root / "state/guard.json").stat().st_mode)[-3:]), ("no", "600"))


def speed():
    # Speed: what a question costs, and a flood of new connections.
    t = time.time()
    for _ in range(20):
        got(go(uid=0))
    base = time.time() - t
    t = time.time()
    for _ in range(20):
        got(go())
    cost = (time.time() - t - base) / 20 * 1000
    same(f"a new connection costs under 15 ms (it was {cost:.1f})", cost < 15, True)
    t = time.time()
    many = [go(wait=5) for _ in range(120)]
    same("120 at once", ([p.communicate()[0] for p in many].count("200"), time.time() - t < 5), (120, True))
    print(f"a new connection costs {cost:.1f} ms")


try:
    if PART != "doors":
        begin()
    {"apps": apps_going_out, "doors": doors, "places": places, "vpn": vpn, "vpn2": vpn2, "vpn3": vpn3, "vpn4": vpn4, "around": around, "boxes": boxes, "crowd": crowd, "people": people, "speed": speed}[PART]()
    log = (root / "log").read_text()
    same("no faults in its log", [l for l in log.splitlines() if "Traceback" in l or "rules:" in l], [])
except Exception:
    import traceback
    traceback.print_exc()
    bad.append("it stopped early")
finally:
    for p in (server, web, guard):
        p.kill()
    sh(f"ip netns del {NS}")
print(f"{done} checks, {len(bad)} wrong" + "".join("\n  " + x for x in bad))
if bad and os.environ.get("SHOW"):
    print((root / "log").read_text()[-3000:])
shutil.rmtree(root)
sys.exit(bool(bad))
