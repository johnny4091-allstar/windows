"""The desktop's side of the firewall, and adding a VPN from what people get: a file, a code to scan, or a few words to type."""
import base64, binascii, ipaddress, json, os, re, shutil, socket, subprocess, tempfile, threading, time, uuid
from pathlib import Path

import backend
import netfilter
from backend import RUN, Problem

SOCKET = RUN + "/guard.sock"


# ---------- talking to /usr/lib/updraft/guard ----------
def line_to(timeout):
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    s.settimeout(timeout)
    s.connect(SOCKET)
    return s


def guard(op, *args):
    """One question, one answer. Waits long, because a password may be asked for in between."""
    try:
        with line_to(200) as s:
            s.sendall((json.dumps({"id": 1, "op": op, "args": args}) + "\n").encode())
            m = json.loads(s.makefile().readline() or "{}")
    except (OSError, ValueError):
        raise Problem("The firewall is not running. Restart the computer, and if that does not help, look for updates.")
    if "ok" not in m:
        raise Problem(m.get("error") or "That did not work. Try again.")
    return m["ok"]


class Watch(threading.Thread):
    """Hands on what the firewall says by itself: questions, somebody at the door, a VPN that dropped."""

    def __init__(self, tell):
        super().__init__(daemon=True)
        self.tell = tell

    def run(self):
        while True:
            try:
                with line_to(10) as s:
                    s.sendall(b'{"id": 1, "op": "watch"}\n')
                    s.settimeout(None)
                    for l in s.makefile():
                        m = json.loads(l)
                        self.tell({"ev": "changed"} if m.get("id") == 1 else m)
            except (OSError, ValueError):
                pass
            time.sleep(5)


# ---------- VPNs ----------
HOST = r"(?=.{1,253}$)[A-Za-z0-9_](?:[A-Za-z0-9_.-]*[A-Za-z0-9])?"


def host(text):
    t = text.strip().strip("[]")
    try:
        return str(ipaddress.ip_address(t))
    except ValueError:
        if not re.fullmatch(HOST, t):
            raise Problem("That server address does not look right. It is a name such as vpn.example.com, or a number.")
        return t


def key(text, what):
    try:
        if len(base64.b64decode(text.strip(), validate=True)) == 32:
            return text.strip()
    except (binascii.Error, ValueError):
        pass
    raise Problem(f"The {what} is not complete. It has 44 characters and ends with =.")


def wireguard(text):
    """A WireGuard file as NetworkManager wants it. Commands inside such a file are never run."""
    part, me, peers = None, {}, []
    for l in text.splitlines():
        l = l.split("#")[0].strip()
        if m := re.fullmatch(r"\[(\w+)\]", l):
            part = me if m[1].lower() == "interface" else {}
            if part is not me:
                peers.append(part)
        elif "=" in l and part is not None:
            k, v = (x.strip() for x in l.split("=", 1))
            k = k.lower()
            part[k] = part[k] + "," + v if k in ("address", "dns", "allowedips") and k in part else v
    if "privatekey" not in me or not peers:
        raise Problem("This is not a complete WireGuard file. It needs a part called Interface and one called Peer.")
    split = lambda v: [x.strip() for x in v.split(",") if x.strip()]
    out = {"key": key(me["privatekey"], "private key"), "peers": [], "addresses": [], "dns": [], "search": [], "servers": []}
    try:
        out["addresses"] = [ipaddress.ip_interface(a) for a in split(me.get("address", ""))]
        out["port"], out["mtu"] = int(me.get("listenport", 0)), int(me.get("mtu", 0))
        for d in split(me.get("dns", "")):
            try:
                out["dns"].append(str(ipaddress.ip_address(d)))
            except ValueError:
                out["search"].append(host(d))
        for p in peers:
            q = {"public-key": key(p.get("publickey", ""), "public key of the server"), "allowed-ips": [str(ipaddress.ip_network(a, strict=False)) for a in split(p.get("allowedips", ""))]}
            if p.get("presharedkey"):
                q |= {"preshared-key": key(p["presharedkey"], "shared key"), "preshared-key-flags": 0}
            if p.get("persistentkeepalive", "off").lower() not in ("off", "0"):
                q["persistent-keepalive"] = int(p["persistentkeepalive"])
            if p.get("endpoint"):
                h, _, port = p["endpoint"].rpartition(":")
                if not 0 < int(port) < 65536:
                    raise ValueError
                h = host(h)
                q["endpoint"] = f"[{h}]:{port}" if ":" in h else f"{h}:{port}"
                out["servers"].append(h)
            out["peers"].append(q)
    except ValueError:
        raise Problem("There is a mistake in this WireGuard file. Get it again from your VPN.")
    if not out["addresses"] or not out["servers"]:
        raise Problem("This WireGuard file is missing " + ("the address of this computer." if not out["addresses"] else "the server."))
    return out


def nm(path, interface, method, *args):
    """Ask NetworkManager over the system's own line, so no key or password is ever part of a command others can see."""
    from gi.repository import Gio, GLib
    try:
        return Gio.bus_get_sync(Gio.BusType.SYSTEM).call_sync("org.freedesktop.NetworkManager", path, "org.freedesktop.NetworkManager.Settings" + interface, method, *(args or (None,)), None, Gio.DBusCallFlags.ALLOW_INTERACTIVE_AUTHORIZATION, 60000, None)
    except GLib.Error as e:
        raise Problem("This VPN could not be saved: " + re.sub(r"^GDBus\.Error:\S+ ", "", e.message))


def packed(settings):
    """{part: {name: (type, value)}}, or a finished value in place of the pair."""
    from gi.repository import GLib
    return GLib.Variant("(a{sa{sv}})", ({p: {k: v if isinstance(v, GLib.Variant) else GLib.Variant(*v) for k, v in s.items()} for p, s in settings.items()},))


def saved(path):
    """What NetworkManager has for a connection, each value still in its own type."""
    pairs = lambda v: ((x.get_child_value(0).get_string(), x.get_child_value(1)) for x in (v.get_child_value(i) for i in range(v.n_children())))
    return {part: {k: v.get_variant() for k, v in pairs(inner)} for part, inner in pairs(nm(path, ".Connection", "GetSettings").get_child_value(0))}


def save(settings):
    nm("/org/freedesktop/NetworkManager/Settings", "", "AddConnection", packed(settings))
    return settings["connection"]["uuid"][1]


def names():
    return {l[0]: l[1:] for l in ([re.sub(r"\\(.)", r"\1", x) for x in re.split(r"(?<!\\):", l)] for l in backend.run("nmcli", "-t", "-f", "UUID,TYPE,DBUS-PATH,NAME", "connection", "show").splitlines()) if len(l) == 4}


def free_name(name):
    """A name no other VPN has, so the list stays clear."""
    name = re.sub(r"[\x00-\x1f\s]+", " ", str(name)).strip()[:40] or "My VPN"
    taken = {n[2].lower() for n in names().values()}
    return next(n for n in [name] + [f"{name} {i}" for i in range(2, 99)] if n.lower() not in taken)


def about(kind, name, **more):
    return {"id": ("s", free_name(name)), "uuid": ("s", str(uuid.uuid4())), "type": ("s", kind), "autoconnect": ("b", False), **more}


def add_wireguard(name, text):
    from gi.repository import GLib
    w = wireguard(text)
    taken = set(re.findall(r"upvpn(\d+)", " ".join(os.listdir("/sys/class/net")) + backend.run("nmcli", "-t", "-f", "DEVICE", "device") + " ".join(connection_devices())))
    device = "upvpn" + next(str(i) for i in range(1000) if str(i) not in taken)
    types = {"allowed-ips": "as", "persistent-keepalive": "u", "preshared-key-flags": "u"}
    peers = [{k: GLib.Variant(types.get(k, "s"), v) for k, v in p.items()} for p in w["peers"]]
    full = netfilter.most(a for p in w["peers"] for a in p["allowed-ips"]) or any("::/0" in p["allowed-ips"] for p in w["peers"])
    s = {"connection": about("wireguard", name, **{"interface-name": ("s", device)}),
         "wireguard": {"private-key": ("s", w["key"]), "peers": ("aa{sv}", peers), **({"listen-port": ("u", w["port"])} if w["port"] else {}), **({"mtu": ("u", w["mtu"])} if w["mtu"] else {})}}
    for v in (4, 6):
        mine = [a for a in w["addresses"] if a.version == v]
        dns = [d for d in w["dns"] if ipaddress.ip_address(d).version == v]
        s[f"ipv{v}"] = {"method": ("s", "manual" if mine else "disabled")}
        if mine:
            s[f"ipv{v}"] |= {"address-data": ("aa{sv}", [{"address": GLib.Variant("s", str(a.ip)), "prefix": GLib.Variant("u", a.network.prefixlen)} for a in mine]),
                             **({"dns-data": ("as", dns)} if dns else {}), **({"dns-search": ("as", w["search"])} if w["search"] else {}), **({"dns-priority": ("i", -50)} if full and w["dns"] else {})}
    return save(s)


def connection_devices():
    return [backend.run("nmcli", "-g", "connection.interface-name", "connection", "show", u) for u, n in names().items() if n[0] == "wireguard"]


def add_ike(name, server, user, password):
    if not user.strip() or not password:
        raise Problem("Fill in the name and the password you use for this VPN.")
    need("/usr/lib/NetworkManager/VPN/nm-strongswan-service.name", "network-manager-strongswan")
    kind = "org.freedesktop.NetworkManager.strongswan"
    # NetworkManager keeps the password with its other settings, where only the system can read it.
    return save({"connection": about("vpn", name), "ipv4": {"method": ("s", "auto"), "dns-priority": ("i", -50)}, "ipv6": {"method": ("s", "auto"), "dns-priority": ("i", -50)},
                 "vpn": {"service-type": ("s", kind), "data": ("a{ss}", {"address": host(server), "method": "eap", "user": user.strip(), "virtual": "yes", "encap": "no", "ipcomp": "no", "proposal": "no", "password-flags": "0"}), "secrets": ("a{ss}", {"password": password})}})


def need(path, package):
    if not os.path.exists(path):
        raise Problem("This kind of VPN is still being added to Upario. It arrives by itself when you are online. Try again in a few minutes.")


def add_openvpn(name, text, user="", password="", unlock=""):
    need("/usr/lib/NetworkManager/VPN/nm-openvpn-service.name", "network-manager-openvpn")
    plain = re.sub(r"<([\w-]+)>.*?</\1>", "", text, flags=re.S)
    lost = [m[2] for m in re.finditer(r"^\s*(ca|cert|key|pkcs12|tls-auth|tls-crypt|tls-crypt-v2)\s+(?!\[inline\])[\"']?([^\"'\r\n]+?)[\"']?(?:\s+[01])?\s*$", plain, re.M)]
    if lost:
        raise Problem(f"This file needs other files beside it, such as {lost[0].strip()[:40]}. Ask your VPN for one file that has everything inside.")
    if not re.search(r"^\s*remote\s+\S+", plain, re.M):
        raise Problem("This file does not say which server to connect to. Get it again from your VPN.")
    login, locked = bool(re.search(r"^\s*auth-user-pass\b", plain, re.M)), "ENCRYPTED" in text
    if login and not (user.strip() and password) or locked and not unlock:
        return {"ask": True, "login": login, "locked": locked, "server": re.search(r"^\s*remote\s+(\S+)", plain, re.M)[1]}
    before = names()
    with tempfile.TemporaryDirectory() as d:
        f = Path(d, "vpn.ovpn")
        f.write_text(re.sub(r"^(\s*auth-user-pass)\b.*$", r"\1", text, flags=re.M))
        backend.run("nmcli", "connection", "import", "type", "openvpn", "file", str(f), check=True, timeout=60)
    now = names()
    new = next((u for u in now if u not in before), None)
    if not new:
        raise Problem("This OpenVPN file could not be read. Get it again from your VPN.")
    s = saved(now[new][1])
    data = {**s["vpn"]["data"].unpack(), **({"username": user.strip(), "password-flags": "0"} if login else {}), **({"cert-pass-flags": "0"} if locked else {})}
    s["connection"] |= {"id": ("s", free_name(name)), "autoconnect": ("b", False)}
    s["vpn"] |= {"data": ("a{ss}", data), "secrets": ("a{ss}", {**({"password": password} if login else {}), **({"cert-pass": unlock} if locked else {})})}
    for v in ("ipv4", "ipv6"):  # names are looked up through the tunnel only
        s.setdefault(v, {"method": ("s", "auto")})["dns-priority"] = ("i", -50)
    nm(now[new][1], ".Connection", "Update", packed(s))
    return new


# ---------- what the page asks for ----------
def vpn_file(name, text, user="", password="", unlock=""):
    """A file somebody chose. Says {"ask": …} when it needs a login first."""
    if len(text) > 200_000 or "\0" in text:
        raise Problem("That is not a VPN file. It ends with .conf or .ovpn.")
    name = re.sub(r"\.(conf|ovpn|txt)$", "", str(name), flags=re.I)
    if re.search(r"^\s*\[Interface\]", text, re.M | re.I):
        return done(add_wireguard(name, text))
    if re.search(r"^\s*(client|remote\s|dev\s+tun)", text, re.M):
        r = add_openvpn(name, text, user, password, unlock)
        return r if isinstance(r, dict) else done(r)
    raise Problem("That is not a VPN file. It ends with .conf or .ovpn, and your VPN company has it on its website.")


def vpn_type(kind, f):
    """The same from a form."""
    if kind == "ike":
        return done(add_ike(f.get("name") or f.get("server", ""), f.get("server", ""), f.get("user", ""), f.get("password", "")))
    server = f.get("server", "").strip()
    if not re.search(r":\d+$", server) or server.count(":") > 1 and "]" not in server:
        server += ":51820"
    mine = f.get("address", "").strip()
    if not mine:
        raise Problem("Fill in the address your VPN gave this computer, such as 10.2.0.2.")
    clean = lambda v: re.sub(r"[\r\n\[\]]", "", str(v)) if "]:" not in str(v) else re.sub(r"[\r\n]", "", str(v))
    return done(add_wireguard(f.get("name") or "My VPN", "\n".join(["[Interface]", "PrivateKey=" + clean(f.get("key", "")), "Address=" + clean(mine), "DNS=" + clean(f.get("dns", "")), "[Peer]", "PublicKey=" + clean(f.get("public", "")), "Endpoint=" + clean(server), "AllowedIPs=0.0.0.0/0, ::/0"])))


def vpn_code(picture=None):
    """The square code a VPN shows. From a picture, or from what the camera sees now. Says None when there is no code in it yet."""
    if not shutil.which("zbarimg"):
        raise Problem("Reading codes is still being added to Upario. It arrives by itself when you are online. Try again in a few minutes.")
    if picture:
        try:
            data = base64.b64decode(picture.split(",", 1)[-1])
        except (binascii.Error, ValueError):
            raise Problem("That picture could not be opened.")
    else:
        import hardware
        data = hardware.Camera.frame()
    p = subprocess.run(["zbarimg", "-q", "--raw", "-Sdisable", "-Sqrcode.enable", "-"], input=data, capture_output=True, timeout=20)
    text = p.stdout.decode("utf-8", "replace").strip()
    if not text:
        if picture:
            raise Problem("There is no code in that picture. Try one that is sharper and shows the whole square.")
        return None
    return vpn_file("My VPN", text)


def vpn_drop(which):
    v = names().get(which)
    if not v or v[0] not in ("vpn", "wireguard"):
        raise Problem("That VPN is not here any more.")
    nm(v[1], ".Connection", "Delete")
    return guard("refresh")


def done(new):
    state = guard("refresh")
    return {"added": new, "name": next((v["name"] for v in state["vpns"] if v["uuid"] == new), ""), "state": state}
