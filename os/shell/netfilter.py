"""Talks to the part of Linux that filters packets: it hands us the first packet of a new connection and waits for our answer
(Queue), and tells us what it stopped (Log). Everything after the first packet stays inside Linux, so this costs no speed."""
import ipaddress, os, socket, struct

NETFILTER, QUEUE, LOG = 12, 3, 4
DROP, REPEAT = 0, 4


def attr(kind, data):
    return struct.pack("=HH", 4 + len(data), kind) + data + b"\0" * (-len(data) % 4)


def attrs(data):
    out = {}
    while len(data) >= 4:
        size, kind = struct.unpack_from("=HH", data)
        if size < 4:
            break
        out[kind & 0x3fff] = data[4:size]
        data = data[size + 3 & ~3:]
    return out


class Channel:
    def __init__(self, system, number):
        self.system, self.number, self.seq = system, number, 0
        self.sock = socket.socket(socket.AF_NETLINK, socket.SOCK_RAW | socket.SOCK_CLOEXEC, NETFILTER)
        self.sock.bind((0, 0))
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 1 << 20)
        # When too much comes at once, lose some rather than stop with an error.
        self.sock.setsockopt(270, 5, 1)

    def send(self, kind, body, family=0, sure=False):
        self.seq += 1
        body = struct.pack("!BBH", family, 0, self.number) + body
        self.sock.send(struct.pack("=IHHII", 16 + len(body), self.system << 8 | kind, 5 if sure else 1, self.seq, 0) + body)
        if sure:
            for size, what, data in self.messages(self.sock.recv(65536)):
                if what == 2 and (error := struct.unpack_from("=i", data)[0]):
                    raise OSError(-error, os.strerror(-error))

    @staticmethod
    def messages(data):
        while len(data) >= 16:
            size, what = struct.unpack_from("=IH", data)
            if size < 16:
                break
            yield size, what, data[16:size]
            data = data[size + 3 & ~3:]

    def read(self):
        """Every packet that is waiting, as its attributes."""
        try:
            data = self.sock.recv(1 << 17, socket.MSG_DONTWAIT)
        except (BlockingIOError, InterruptedError):
            return
        for _, what, body in self.messages(data):
            if what == self.system << 8:
                yield attrs(body[4:])


class Queue(Channel):
    def __init__(self, number):
        super().__init__(QUEUE, number)
        self.send(2, attr(1, struct.pack("!BBH", 1, 0, 0)), sure=True)
        self.send(2, attr(2, struct.pack("!IB", 512, 2)), sure=True)
        # When we are too slow the connection goes through, and Linux tells us whose it is.
        self.send(2, attr(4, struct.pack("!I", 9)) + attr(5, struct.pack("!I", 9)), sure=True)

    def packets(self):
        for a in self.read():
            yield struct.unpack_from("!I", a[1])[0], parse(a.get(10, b"")), struct.unpack("!I", a[16])[0] if 16 in a else None

    def answer(self, number, verdict, mark=None):
        self.send(1, attr(2, struct.pack("!II", verdict, number)) + (attr(3, struct.pack("!I", mark)) if mark is not None else b""))


class Log(Channel):
    def __init__(self, number):
        super().__init__(LOG, number)
        self.send(1, attr(1, b"\x01"), sure=True)
        self.send(1, attr(2, struct.pack("!IBB", 96, 2, 0)) + attr(5, struct.pack("!I", 1)), sure=True)

    def packets(self):
        for a in self.read():
            yield parse(a.get(9, b"")), struct.unpack("!I", a[4])[0] if 4 in a else 0


def parse(p):
    """From, to, and what kind: {'proto': 'tcp', 'src': …, 'sport': …, 'dst': …, 'dport': …, 'name': the website asked for}."""
    if len(p) < 20:
        return None
    if p[0] >> 4 == 4:
        n, kind = (p[0] & 15) * 4, p[9]
        src, dst = p[12:16], p[16:20]
    elif p[0] >> 4 == 6 and len(p) >= 40:
        n, kind = 40, p[6]
        src, dst = p[8:24], p[24:40]
        while kind in (0, 43, 60) and len(p) >= n + 8:  # extra headers in between
            kind, n = p[n], n + 8 + p[n + 1] * 8
    else:
        return None
    out = {"proto": {6: "tcp", 17: "udp", 1: "icmp", 58: "icmp"}.get(kind, str(kind)), "src": ipaddress.ip_address(src), "dst": ipaddress.ip_address(dst), "sport": 0, "dport": 0, "name": ""}
    if kind in (6, 17) and len(p) >= n + 4:
        out["sport"], out["dport"] = struct.unpack_from("!HH", p, n)
        if kind == 17 and out["dport"] == 53:
            out["name"] = question(p[n + 8:])
    return out


def most(nets):
    """Do these networks together cover the internet? Some VPNs list all of it in thirty pieces, with the home networks left out."""
    v4 = [n for n in (ipaddress.ip_network(x, strict=False) for x in nets) if n.version == 4]
    return sum(n.num_addresses for n in ipaddress.collapse_addresses(v4)) >= 1 << 31


def question(d):
    """The name a computer asks the address book of the internet for."""
    if len(d) < 13 or d[2] & 128:
        return ""
    words, i = [], 12
    while i < len(d) and 0 < d[i] < 64:
        words.append(d[i + 1:i + 1 + d[i]])
        i += 1 + d[i]
    name = b".".join(words).decode("ascii", "replace")
    return name if i < len(d) and all(c.isalnum() or c in ".-_" for c in name) else ""
