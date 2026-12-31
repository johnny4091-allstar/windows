#!/usr/bin/python3
"""Checks licence keys from end to end: the website's own code, the update site's own code and the desktop's own code, with made-up computers.
Needs `npm install` in website/. Nothing here reaches the internet."""
import functools, http.server, importlib, json, os, subprocess, sys, tempfile, threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
OS, WEB = HERE.parent, HERE.parent.parent / "website"
sys.path.insert(0, str(OS / "shell"))
sys.dont_write_bytecode = True
bad, done, root = [], 0, Path(tempfile.mkdtemp())


def same(what, got, want):
    global done
    done += 1
    if got != want:
        bad.append(f"{what}: got {got!r}, expected {want!r}")


SITE = f"""
import {{start}} from {json.dumps(str(WEB / 'dev.mjs'))};
import {{createInterface}} from 'node:readline';
const s = await start({{folder: {json.dumps(str(root / 'blobs'))}, env: {{ADMIN_PASSWORD: ''}}}}), k = await import({json.dumps(str(WEB / 'netlify/lib/keys.mts'))}), l = await import({json.dumps(str(WEB / 'netlify/lib/lock.mts'))});
console.log(s.port);
for await (const line of createInterface({{input: process.stdin}})) {{const [f, ...a] = JSON.parse(line); console.log(JSON.stringify(await ({{make: k.make, change: k.change, free: l.free, places: l.places, list: k.list, trials: l.trials, more: l.more, early: async who => {{const [m] = await k.make(who, 1), id = k.id(m.replace(/-/g, '')); await k.store().setJSON('key/' + id, {{...await k.find(id), at: '2026-01-01T00:00:00Z'}}); return m}}}})[f](...a)) ?? 'null')}}
"""
web = subprocess.Popen(["node", "--input-type=module", "-e", SITE], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, cwd=WEB)
port = int(web.stdout.readline())


def owner(*a):
    web.stdin.write(json.dumps(a) + "\n")
    web.stdin.flush()
    return json.loads(web.stdout.readline())


# The update site, built by the same script as on Render.
up = root / "up"
up.mkdir()
(up / "releases.json").write_text("[]")
shop = {"keys": True, "from": f"http://localhost:{port}/api/keys"}
quiet = type("Quiet", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None})
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(quiet, directory=str(up / "public")))
threading.Thread(target=server.serve_forever, daemon=True).start()
ADDRESS = f"http://127.0.0.1:{server.server_port}"


def publish(script=OS / "updates/site.mjs"):
    (up / "shop.json").write_text(json.dumps(shop))
    subprocess.run(["node", str(script), ADDRESS], cwd=up, env={**os.environ, "SIGNING_SECRET": "s" * 32, "TEST_FROM": "1"}, check=True, capture_output=True)


publish()
(root / "channel.json").write_text(json.dumps({"url": ADDRESS, "key": (up / "public/key.txt").read_text().strip()}))


def pc(name, **has):
    """A computer with these parts. `has` changes some of them: a new disk is the same computer."""
    d = root / name
    dmi = d / "sys/class/dmi/id"
    dmi.mkdir(parents=True, exist_ok=True)
    v = {"board": f"BRD-{name}-7731", "chip": f"{sum(map(ord, name)):08x}-1111-2222-3333-444455556666", "net": "3c:52:82:%02x:%02x:%02x" % tuple((name * 3).encode()[:3]), "model": name.title() + " 14", **has}
    for f, x in (("sys_vendor", "Sample"), ("product_name", v["model"]), ("board_serial", v["board"]), ("product_uuid", v["chip"])):
        (dmi / f).write_text(x + "\n")
    card = d / "sys/devices/pci0000:00/0000:00:1f.6"
    (card / "net/eth0").mkdir(parents=True, exist_ok=True)
    (card / "net/eth0/address").write_text(v["net"] + "\n")
    (d / "sys/class/net").mkdir(exist_ok=True)
    if not (d / "sys/class/net/eth0").exists():
        (d / "sys/class/net/eth0").symlink_to(card / "net/eth0")
        (card / "net/eth0/device").symlink_to(card)
    env = {"UPDRAFT_SYS": str(d / "sys"), "UPDRAFT_RUN": str(d / "run"), "XDG_CONFIG_HOME": str(d / "config"), "UPDRAFT_CHANNEL": str(root / "channel.json")}
    # The disk comes from a stand-in for lsblk.
    (d / "bin").mkdir(exist_ok=True)
    code = (OS / "shell/computer").read_text().replace('"PATH": "/usr/sbin:', f'"PATH": "{d}/bin:/usr/sbin:')
    (d / "bin/findmnt").write_text("#!/bin/sh\necho /dev/mapper/root\n")
    (d / "bin/lsblk").write_text('#!/bin/sh\necho \'{"blockdevices":[{"name":"root","type":"crypt","serial":null,"children":[{"name":"sda3","type":"part","children":[{"name":"sda","type":"disk","serial":"%s"}]}]}]}\'\n' % v.get("disk", f"DSK-{name}-0427"))
    for f in ("findmnt", "lsblk"):
        (d / "bin" / f).chmod(0o755)
    subprocess.run([sys.executable, "-c", code], env={**os.environ, **env}, check=True)
    os.environ.update(env)
    sys.modules.pop("backend", None)
    return importlib.import_module("backend")


def says(f, *a):
    try:
        return f(*a)["lic"]["status"]
    except Exception as e:
        return str(e)


try:
    # What each computer finds in itself.
    b = pc("laptop")
    lap = b.computer()
    same("four parts", [bool(p) for p in lap["parts"]], [True] * 4)
    same("the numbers stay inside", "7731" in json.dumps(lap) or "3c:52" in json.dumps(lap), False)
    code = pc("laptop", disk="DSK-new-1").computer()["code"]
    same("a new disk keeps the ID", code, lap["code"])
    junk = pc("cheap", board="To be filled by O.E.M.", chip="03000200-0400-0500-0006-000700080009", disk="0000000000").computer()
    same("numbers the maker forgot do not count", [bool(p) for p in junk["parts"]], [True, False, False, True])  # the first is the installation's own number
    same("a serial that ends in NA counts", bool(pc("na", board="PF3K9XNA").computer()["parts"][0]), True)
    same("nameless", pc("noname", model="Default string").model_name(), "Sample")

    # A key locks to the first computer.
    key, key2, key3 = (k.replace("-", "") for k in owner("make", "Order 1", 3))
    b = pc("laptop")
    same("activated", (says(b.activate, key), b.licence()["lic"]["locked"]), ("active", True))
    same("the owner sees where", [p["pc"] for p in owner("places").values()], ["Sample Laptop 14"])
    same("a wrong key", says(b.activate, "0" * 25), "That key was not issued for Upario. Check each group and try again.")
    same("which changes nothing", says(b.licence), "active")
    d = pc("desktop")
    same("refused elsewhere", says(d.activate, key), "This key is already used on another computer (Sample Laptop 14). One key works on one computer. Free it there first, or buy one more key.")
    same("and nothing is saved", d.licence()["lic"], None)

    # Somebody copies the files of the licence to another computer.
    d.CONF.mkdir(parents=True, exist_ok=True)
    for f in ("licence.json", "lock.json"):
        (d.CONF / f).write_text((root / "laptop/config/updraft" / f).read_text())
    same("a copy does not count, even offline", says(d.licence), "other")
    same("nor after a look at the service", (says(d.recheck), says(d.licence)), ("other", "other"))
    l = json.loads((d.CONF / "licence.json").read_text())
    l["ticket"]["body"] = l["ticket"]["body"].replace(json.loads(l["ticket"]["body"])["parts"][0], d.marks(d.computer(), l["id"])[0])
    (d.CONF / "licence.json").write_text(json.dumps({**l, "status": "active"}))
    same("nor a changed one", says(d.licence), "check")
    (d.CONF / "licence.json").unlink()

    # Parts change over time.
    b = pc("laptop", disk="DSK-new-1")
    same("a new disk, offline", says(b.licence), "active")
    same("and online", says(b.recheck), "active")
    b = pc("laptop", disk="DSK-new-1", net="aa:bb:cc:dd:ee:01")
    same("later a new network card", (says(b.licence), says(b.recheck)), ("active", "active"))
    b = pc("laptop", disk="DSK-3", net="aa:bb:cc:dd:ee:02", board="BRD-other")
    same("three new parts at once are another computer", says(b.licence), "other")
    b = pc("laptop", disk="DSK-new-1", net="aa:bb:cc:dd:ee:01")

    # No internet, or a service that lies.
    real, b.channel = b.channel, lambda: {**real(), "url": "http://127.0.0.1:9"}
    same("offline it stays on", (says(b.recheck), says(b.licence)), ("The service did not answer. Check your internet connection and try again.", "active"))
    same("offline it cannot be freed", says(b.deactivate), "The service did not answer. Check your internet connection and try again.")
    b.channel = real
    fake = b.lock_service
    b.lock_service = lambda: {**fake(), "key": "A" * 43 + "="}
    same("an answer with another signature is ignored", (says(b.recheck), says(b.licence)), ("The answer from the licence service was not signed by the maker, so it was ignored.", "active"))
    b.lock_service = fake
    real, b.ask_lock = b.ask_lock, lambda *a, **k: ({"state": "again"}, None)  # what "that could not be read" (400) comes down to
    same("a refusal without a signature turns nothing off", (says(b.recheck), says(b.licence)), ("active", "active"))
    b.ask_lock = real

    # Moving, turning off, and the owner's button.
    same("freed", b.deactivate()["lic"], None)
    d = pc("desktop")
    same("then it works on the other one", says(d.activate, key), "active")
    owner("change", b.key_id(key), {"on": False})
    same("turned off", (says(d.recheck), says(d.licence)), ("off", "off"))
    owner("change", b.key_id(key), {"on": True})
    same("and on again", (says(d.recheck), says(d.licence)), ("active", "active"))
    owner("free", b.key_id(key))
    b = pc("laptop", disk="DSK-new-1", net="aa:bb:cc:dd:ee:01")
    same("freed by the owner", (says(b.activate, key), says(pc("desktop").recheck)), ("active", "moved"))
    same("a lost computer can let go", pc("desktop").deactivate()["lic"], None)
    same("without freeing the key of the new one", says(pc("laptop", disk="DSK-new-1", net="aa:bb:cc:dd:ee:01").recheck), "active")

    # Computers that were activated before keys had a lock.
    old, new = owner("early", "Before").replace("-", ""), key2

    def before(b, k):
        b.put_away("licence.json", json.dumps({"id": b.key_id(k), "tail": k[-5:], "status": "active", "at": "2026-12-01T00:00:00Z"}))
    o = pc("older")
    before(o, old)
    same("still active before the first look", says(o.licence), "active")
    same("then locked by itself", (says(o.recheck), o.licence()["lic"]["locked"]), ("active", True))
    o = pc("second")
    before(o, old)
    same("the same key on a second one stops", (says(o.recheck), says(o.licence)), ("other", "other"))
    before(o, new)
    same("a newer key has to be typed once more", (says(o.recheck), says(o.activate, new), says(o.recheck)), ("again", "active", "active"))

    # One free trial for each computer.
    import time
    DAY, now = 864e5, time.time() * 1000
    days = lambda b: b.trial() and round((b.trial()["ends"] - now) / DAY)
    t = pc("tryer")
    same("no trial before anyone asked", t.licence()["trial"], None)
    same("a trial starts", (t.begin_trial()["trial"] == t.trial(), days(t)), (True, 14))
    first = t.trial()["start"]
    (t.CONF / "trial.json").rename(root / "trial.json")
    t = pc("tryer", disk="DSK-after-reinstall")
    same("installed again on a new disk, it goes on", (t.trial(), t.begin_trial()["trial"]["start"], days(t)), (None, first, 14))
    same("the owner sees one", [(x["name"], x["code"]) for x in owner("trials")], [("Sample Tryer 14", t.computer()["code"])])
    owner("more", owner("trials")[0]["id"], 14)
    same("14 more days arrive", (days(t), t.recheck(now)["trial"] is not None, days(t)), (14, True, 28))
    real, t.channel = t.channel, lambda: {**real(), "url": "http://127.0.0.1:9"}
    same("without internet it still counts", (says(lambda: t.recheck(now)), days(t)), ("The service did not answer. Check your internet connection and try again.", 28))
    t.channel = real
    u = pc("copier")
    u.CONF.mkdir(parents=True, exist_ok=True)
    for f in ("trial.json", "lock.json"):
        (u.CONF / f).write_text((root / "tryer/config/updraft" / f).read_text())
    same("a copied trial does not count", (u.trial(), u.recheck(now - 10 * DAY)["trial"] is not None, days(u)), (None, True, 4))
    said = json.loads((u.CONF / "trial.json").read_text())
    (u.CONF / "trial.json").write_text(json.dumps({**said, "body": said["body"].replace("202", "203")}))
    same("nor a changed one", u.trial(), None)
    v = pc("veteran")
    same("one that ended before 0.8 stays ended", (v.recheck(now - 60 * DAY)["trial"]["ends"] < now, days(v)), (True, -46))
    same("keys that are off ask for no trial", (pc("quiet").recheck(0)["trial"], len(owner("trials"))), (None, 3))
    same("a buyer has no trial", (pc("laptop", disk="DSK-new-1", net="aa:bb:cc:dd:ee:01").recheck(now)["trial"], len(owner("trials"))), (None, 3))
    w = pc("early-site")
    ask = w.ask_lock
    w.ask_lock = lambda *a, **k: ({"state": "again"}, None)  # what a website from before 0.8 comes down to
    same("a website that does not know trials yet", w.recheck(now)["trial"], None)

    # A maker whose site does not lock keys, such as the older update site or os/maker.
    publish()  # so that the public list has the new keys
    keep = (up / "public/lock.json").rename(up / "lock.json")
    n = pc("plain")
    same("without a lock service a key works as before", (says(n.activate, key3), n.licence()["lic"]["locked"], says(n.recheck)), ("active", False, "active"))
    same("and can be taken off", n.deactivate()["lic"], None)
    keep.rename(up / "public/lock.json")
    (root / "plain/run/computer.json").unlink()
    same("before the first restart", says(n.activate, key3), "Restart the computer once, then try again.")
finally:
    web.terminate()
    server.shutdown()
print(f"{done} checks, {len(bad)} wrong" + "".join("\n  " + x for x in bad))
sys.exit(bool(bad))
