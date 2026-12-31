"""Lets Android phones send to this computer from their own Share menu, which calls it Quick Share.

Written from the public description of the protocol and Google's own message definitions: the phone finds this computer by its name
on the network at home, both agree on a secret (UKEY2: an elliptic-curve exchange with a promise made before it), both screens show
the same four digits, and from then on everything is encrypted and signed. Nothing arrives without a yes."""
import base64, os, secrets, socket, struct, sys, threading, time

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, hmac, padding, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

KIND = "_FC9F5ED42C8A._tcp"
FRAME, WORDS = 16 << 20, 1 << 20  # the largest message, and the largest one that is kept in memory whole
ACCEPT, REJECT, FULL, LATE = 1, 2, 3, 5
SHA = lambda b, kind=hashes.SHA256: (lambda h: (h.update(b), h.finalize())[1])(hashes.Hash(kind()))
D2D, SECURE = SHA(b"D2D"), SHA(b"SecureMessage")
hkdf = lambda key, salt, info: HKDF(hashes.SHA256(), 32, salt, info).derive(key)


class Bad(Exception):
    """The other side does not follow the rules, so the line is cut."""


# ---------- messages: a number for each field, then a number or bytes ----------
def varint(n):
    n &= (1 << 64) - 1
    out = bytearray()
    while n > 127:
        out.append(n & 127 | 128)
        n >>= 7
    return bytes(out) + bytes([n])


def pack(*fields):
    out = b""
    for k, v in fields:
        out += varint(k << 3) + varint(v) if isinstance(v, int) else varint(k << 3 | 2) + varint(len(v)) + v
    return out


def unpack(b):
    """Every field with all its values, in the order they came."""
    at, out, many = 0, {}, 0

    def number():
        nonlocal at
        n = shift = 0
        while True:
            if at >= len(b) or shift > 63:
                raise Bad("message")
            n |= (b[at] & 127) << shift
            at += 1
            if b[at - 1] < 128:
                return n
            shift += 7
    while at < len(b):
        many += 1
        if many > 10000:  # a real message has a few hundred at most, and each one takes far more room here than on the way
            raise Bad("message")
        key = number()
        kind, k = key & 7, key >> 3
        if kind == 0:
            v = number()
        elif kind in (1, 5, 2):
            n = number() if kind == 2 else 8 if kind == 1 else 4
            if at + n > len(b):
                raise Bad("message")
            v = b[at:at + n]
            at += n
        else:
            raise Bad("message")
        out.setdefault(k, []).append(v)
    return out


def one(m, k, kind=bytes):
    v = m.get(k, [kind()])[-1]
    if not isinstance(v, kind):
        raise Bad("message")
    return v


deep = lambda m, *path: unpack(one(m, path[0])) if len(path) == 1 else deep(unpack(one(m, path[0])), *path[1:])
signed = lambda n: n - (1 << 64) if n >> 63 else n


# ---------- the secret both sides agree on ----------
def point(key):
    n = key.public_key().public_numbers() if hasattr(key, "public_key") else key
    big = lambda x: x.to_bytes(33, "big").lstrip(b"\0") if x.bit_length() % 8 else b"\0" + x.to_bytes(32, "big").lstrip(b"\0")
    return pack((1, 1), (2, pack((1, big(n.x)), (2, big(n.y)))))


def unpoint(b):
    m = unpack(b)
    p = deep(m, 2)
    if one(m, 1, int) != 1:
        raise Bad("key")
    try:
        return ec.EllipticCurvePublicNumbers(int.from_bytes(one(p, 1), "big"), int.from_bytes(one(p, 2), "big"), ec.SECP256R1()).public_key()  # refuses a point that is not on the curve
    except ValueError:
        raise Bad("key")


def digits(auth):
    """The four digits on both screens."""
    n, by = 0, 1
    for b in auth:
        v = n + (b - 256 if b > 127 else b) * by
        n = abs(v) % 9973 * (1 if v >= 0 else -1)
        by = by * 31 % 9973
    return f"{abs(n):04d}"


class Line:
    """One connection, first in the open and then encrypted."""

    def __init__(self, sock):
        self.sock, self.keys, self.out, self.inn, self.talk = sock, None, 0, 0, threading.Lock()

    def exactly(self, n):
        out = bytearray()
        while len(out) < n:
            d = self.sock.recv(min(n - len(out), 1 << 18))
            if not d:
                raise ConnectionError("closed")
            out += d
        return bytes(out)

    def read(self, most=FRAME):
        n = struct.unpack(">I", self.exactly(4))[0]
        if n > most:
            raise Bad("size")
        return self.exactly(n)

    def write(self, b):
        self.sock.sendall(struct.pack(">I", len(b)) + b)

    def agree(self, shared, first, second, server=True):
        """From the common secret and the two first messages: the digits, and four keys."""
        secret = SHA(shared)
        auth, nxt = (hkdf(secret, b"UKEY2 v1 " + w, first + second) for w in (b"auth", b"next"))
        client, serve = (hkdf(nxt, D2D, w) for w in (b"client", b"server"))
        theirs, ours = (client, serve) if server else (serve, client)
        self.keys = [hkdf(k, SECURE, w) for k in (theirs, ours) for w in (b"ENC:2", b"SIG:1")]
        return digits(auth)

    def send(self, frame):
        """An offline frame, encrypted and signed."""
        with self.talk:
            self.out += 1
            pad, iv = padding.PKCS7(128).padder(), secrets.token_bytes(16)
            e = Cipher(algorithms.AES(self.keys[2]), modes.CBC(iv)).encryptor()
            body = e.update(pad.update(pack((1, frame), (2, self.out))) + pad.finalize()) + e.finalize()
            hb = pack((1, pack((1, 1), (2, 2), (5, iv), (6, pack((1, 13), (2, 1))))), (2, body))
            h = hmac.HMAC(self.keys[3], hashes.SHA256())
            h.update(hb)
            self.write(pack((1, hb), (2, h.finalize())))

    def hear(self):
        m = unpack(self.read())
        hb = one(m, 1)
        h = hmac.HMAC(self.keys[1], hashes.SHA256())
        h.update(hb)
        try:
            h.verify(one(m, 2))
        except InvalidSignature:
            raise Bad("signature")
        x = unpack(hb)
        head = deep(x, 1)
        if one(head, 1, int) != 1 or one(head, 2, int) != 2 or len(one(head, 5)) != 16:
            raise Bad("cipher")
        d, un = Cipher(algorithms.AES(self.keys[0]), modes.CBC(one(head, 5))).decryptor(), padding.PKCS7(128).unpadder()
        try:
            plain = unpack(un.update(d.update(one(x, 2)) + d.finalize()) + un.finalize())
        except ValueError:
            raise Bad("cipher")
        self.inn += 1
        if one(plain, 2, int) != self.inn:  # nothing left out, nothing said twice
            raise Bad("order")
        return deep(unpack(one(plain, 1)), 2)

    # ---------- small messages travel as a payload of their own ----------
    def tell(self, kind, field=0, inside=b""):
        body, i = pack((1, 1), (2, pack((1, kind), *([(field, inside)] if field else [])))), secrets.randbits(62)
        head = pack((1, i), (2, 1), (3, len(body)))
        self.send(offline(3, 4, pack((1, 1), (2, head), (3, pack((1, 0), (2, 0), (3, body))))))
        self.send(offline(3, 4, pack((1, 1), (2, head), (3, pack((1, 1), (2, len(body)))))))


def offline(kind, field, inside):
    return pack((1, 1), (2, pack((1, kind), (field, inside))))


# ---------- a phone that wants to send something ----------
class Guest:
    def __init__(self, quick, sock):
        self.q, self.hub, self.line, self.job, self.files, self.words, self.unasked, self.parts = quick, quick.hub, Line(sock), None, {}, {}, set(), {}
        self.open, self.got = True, {}

    def greet(self):
        l = self.line
        ask = deep(unpack(l.read(1 << 16)), 2)
        info = one(deep(ask, 2), 6)
        who = info[18:18 + info[17]].decode("utf-8", "replace") if len(info) > 18 and not info[0] & 16 else ""
        self.name = "".join(c for c in who if c.isprintable() and not "\u202a" <= c <= "\u202e" and not "\u2066" <= c <= "\u2069").strip()[:40] or "Android phone"
        first = l.read(1 << 16)
        m = unpack(first)
        init = deep(m, 2)
        promise = next((one(c, 2) for c in map(unpack, init.get(3, [])) if one(c, 1, int) == 100), None)
        if one(m, 1, int) != 2 or one(init, 1, int) != 1 or len(one(init, 2)) != 32 or not promise or one(init, 4) != b"AES_256_CBC-HMAC_SHA256":
            raise Bad("start")
        key = ec.generate_private_key(ec.SECP256R1())
        second = pack((1, 3), (2, pack((1, 1), (2, secrets.token_bytes(32)), (3, 100), (4, point(key)))))
        l.write(second)
        last = l.read(1 << 16)
        if not secrets.compare_digest(SHA(last, hashes.SHA512), promise):
            raise Bad("promise")  # somebody in between changed the key
        m = unpack(last)
        if one(m, 1, int) != 4:
            raise Bad("start")
        self.pin = l.agree(key.exchange(ec.ECDH(), unpoint(one(deep(m, 2), 1))), first, second)
        l.write(offline(2, 3, pack((1, 0), (3, 1), (4, pack((1, 100))))))
        answer = deep(unpack(l.read(1 << 16)), 2)
        if one(answer, 1, int) != 2 or one(deep(answer, 3), 3, int) not in (0, 1):
            raise Bad("no")
        l.tell(3, 4, pack((1, secrets.token_bytes(72)), (2, secrets.token_bytes(6))))

    def run(self):
        sock = self.line.sock
        sock.settimeout(30)
        self.greet()
        threading.Thread(target=self.awake, daemon=True).start()
        while self.open:
            f = self.line.hear()
            kind = one(f, 1, int)
            if kind == 3:
                self.payload(deep(f, 4))
            elif kind == 6:
                break
            if self.job:
                sock.settimeout(60)

    def awake(self):
        """Both sides say every ten seconds that they are still there."""
        try:
            while self.open:
                time.sleep(10)
                self.line.send(offline(5, 6, b""))
        except OSError:
            pass

    def payload(self, m):
        head = deep(m, 2)
        i, kind, total = one(head, 1, int), one(head, 2, int), signed(one(head, 3, int))
        if one(m, 1, int) == 2:  # stopped on the phone
            if one(deep(m, 4), 1, int) in (1, 2):
                raise ConnectionError("stopped")
            return
        c = deep(m, 3)
        at, body, last = signed(one(c, 2, int)), one(c, 3), one(c, 1, int) & 1
        if kind == 2:
            return self.piece(i, at, body, last)
        if kind != 1 or not 0 <= total <= WORDS:
            raise Bad("payload")
        have = self.got.setdefault(i, bytearray())
        if at != len(have) or len(have) + len(body) > WORDS or len(self.got) > 50:
            raise Bad("payload")
        have += body
        if last:
            del self.got[i]
            if i in self.words:
                self.read(i, bytes(have))
            elif i not in self.unasked:
                self.message(deep(unpack(bytes(have)), 2))

    def message(self, m):
        kind = one(m, 1, int)
        if kind == 3:
            self.line.tell(4, 5, pack((1, 3)))
        elif kind == 1 and not self.job:
            self.offer(deep(m, 2))
        elif kind == 6:
            raise ConnectionError("stopped")

    def no(self, why):
        self.line.tell(2, 3, pack((1, why)))
        time.sleep(.5)
        self.open = False

    def offer(self, m):
        files, hub = [], self.hub
        for f in map(unpack, m.get(1, [])):
            files.append({"name": one(f, 1).decode("utf-8", "replace"), "size": signed(one(f, 4, int)), "type": one(f, 5).decode("ascii", "replace")})
            self.files[one(f, 3, int)] = len(files) - 1
        for t in map(unpack, m.get(2, [])):
            self.words[one(t, 4, int)] = one(t, 2).decode("utf-8", "replace")
        if files:
            self.unasked, self.words = set(self.words), {}  # the question names the files only, so words that come along with them are dropped
        if m.get(4) or not files and not self.words or len(self.files) != len(files) or self.files.keys() & self.words.keys():
            return self.no(4)
        try:
            with self.q.lock:
                p = {"id": "quick", "name": self.name}
                self.job = hub.offer(p, files, pin=self.pin) if files else hub.job(p, "up", [{"name": "Text", "size": 0, "type": "text/plain", "done": 0, "path": None}], 0)
                self.job.update(pin=self.pin, words=not files)
                if not files:
                    hub.ask(self.job)
        except self.q.No as e:
            return self.no(FULL if "space" in str(e) else REJECT)
        threading.Thread(target=self.wait, daemon=True).start()

    def wait(self):
        """The person answers in the meantime; keep listening, because the phone can give up."""
        j = self.job
        try:
            while self.open and j["state"] == "ask":
                time.sleep(.1)
            if j["state"] == "go":
                self.line.tell(2, 3, pack((1, ACCEPT)))
                while self.open and j["state"] == "go":
                    time.sleep(.2)
                if j["state"] != "done" and self.open:
                    self.line.tell(6)
                    self.open = False
                    self.line.sock.shutdown(socket.SHUT_RDWR)
            elif self.open:
                self.no(LATE if j["state"] == "late" else REJECT)
                self.line.sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass

    def piece(self, i, at, body, last):
        j, n = self.job, self.files.get(i)
        if n is None or j["state"] != "go":
            raise Bad("not asked for")
        f = j["files"][n]
        if at != f["done"] or at + len(body) > f["size"] or f["path"]:
            raise Bad("place")
        o = self.parts.get(n)
        if not o:
            o = self.parts[n] = open(self.q.parts / f"{j['id']}-{n}", "wb")
        o.write(body)
        with self.q.lock:
            f["done"] += len(body)
            j["done"] += len(body)
            j["moved"] = time.time()
        if last:
            o.close()
            if f["done"] != f["size"]:
                raise Bad("size")
            self.hub.arrived(j, f, o.name)
            self.finish()
        else:
            self.hub.changed(slow=True)

    def read(self, i, text):
        if self.job["state"] != "go":
            raise Bad("not asked for")
        self.words.pop(i)
        self.hub.said(self.name, text.decode("utf-8", "replace"))
        if self.job["words"] and not self.words:
            with self.q.lock:
                self.job["state"] = "done"
            self.hub.tell()
        self.finish()

    def finish(self):
        """All is here: say goodbye, so the phone shows that it worked."""
        if self.job["state"] == "done" and not self.words:
            self.line.send(offline(6, 7, b""))
            self.open = False

    def end(self):
        self.open = False
        for o in self.parts.values():
            o.close()
        if self.job:
            with self.q.lock:
                self.hub.stop(self.job["id"], "failed" if self.job["state"] == "go" else "stopped")


# ---------- being found ----------
class Quick:
    def __init__(self, hub, lock, No, name, port, parts):
        self.hub, self.lock, self.No, self.name, self.port, self.parts = hub, lock, No, name, port, parts
        self.on, self.server, self.group, self.id = False, None, None, "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(4))
        self.places = threading.BoundedSemaphore(6)
        self.random = secrets.token_bytes(16)

    def set(self, on):
        if on and not self.server:
            try:
                self.server = socket.create_server(("", self.port), backlog=8)
            except OSError as e:
                return print(f"share: Quick Share, {e}", file=sys.stderr, flush=True)
            threading.Thread(target=self.listen, args=(self.server,), daemon=True).start()
            threading.Thread(target=self.show, daemon=True).start()
        elif not on and self.server:
            s, self.server, self.on = self.server, None, False
            try:
                s.shutdown(socket.SHUT_RDWR)  # wakes the thread that waits for the next phone
            except OSError:
                pass
            s.close()
            threading.Thread(target=self.hide, daemon=True).start()

    def listen(self, server):
        while self.server is server:
            try:
                c, address = server.accept()
            except OSError:
                return
            if self.server is not server or not self.hub.near(address[0]) or not self.places.acquire(blocking=False):
                c.close()
                continue
            threading.Thread(target=self.serve, args=(c,), daemon=True).start()

    def serve(self, c):
        g = Guest(self, c)
        try:
            with c:
                g.run()
        except (Bad, OSError, IndexError, UnicodeError) as e:
            if isinstance(e, Bad):
                print(f"share: Quick Share, {e!r}", file=sys.stderr, flush=True)
        finally:
            g.end()
            self.places.release()

    def record(self):
        name = self.name().encode()
        while len(name) > 60:
            name = name.decode()[:-1].encode()
        b64 = lambda b: base64.urlsafe_b64encode(b).decode().rstrip("=")
        return b64(b"\x23" + self.id.encode() + b"\xfc\x9f\x5e\0\0"), "n=" + b64(bytes([3 << 1]) + self.random + bytes([len(name)]) + name)

    def show(self):
        """The name this computer has in the Share menu of a phone."""
        try:
            from gi.repository import Gio, GLib
            bus, call = Gio.bus_get_sync(Gio.BusType.SYSTEM), lambda path, face, what, args=None: bus.call_sync("org.freedesktop.Avahi", path, "org.freedesktop.Avahi." + face, what, args, None, 0, 5000).unpack()
            path = call("/", "Server", "EntryGroupNew")[0]
            name, text = self.record()
            call(path, "EntryGroup", "AddService", GLib.Variant("(iiussssqaay)", (-1, -1, 0, name, KIND, "", "", self.port, [text.encode()])))
            call(path, "EntryGroup", "Commit")
            self.group, self.on = (call, path), True
        except Exception as e:
            print(f"share: not in the Share menu, {e!r}", file=sys.stderr, flush=True)
        with self.lock:
            self.hub.tell()

    def hide(self):
        g, self.group = self.group, None
        try:
            if g:
                g[0](g[1], "EntryGroup", "Free")
        except Exception:
            pass

    def refresh(self):
        """The network changed. The program behind the names may have started again, so ask once more to be shown."""
        def again():
            self.hide()
            if self.server:
                self.show()
        threading.Thread(target=again, daemon=True).start()
