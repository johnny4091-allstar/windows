#!/usr/bin/python3
"""Checks where os/shell/windisk puts the disks of Windows: sudo python3 os/tests/windisk.py
Everything happens in a corner of its own that nobody else sees. A small disk in memory stands in for the one with Windows."""
import importlib.machinery, importlib.util, json, os, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if os.environ.get("UPDRAFT_WINDISK_TEST") != "1":
    if os.geteuid():
        sys.exit("Run it as root: sudo python3 os/tests/windisk.py")
    sys.exit(subprocess.run(["unshare", "-m", sys.executable, "-B", __file__], env={**os.environ, "UPDRAFT_WINDISK_TEST": "1"}).returncode)
sys.dont_write_bytecode = True
done, bad = 0, []


def same(what, got, want=True):
    global done
    done += 1
    if got != want:
        bad.append(what)
        print(f"WRONG {what}: {got!r}, not {want!r}")


loader = importlib.machinery.SourceFileLoader("windisk", str(HERE.parent / "shell/windisk"))
w = importlib.util.module_from_spec(importlib.util.spec_from_loader("windisk", loader))
loader.exec_module(w)
subprocess.run(["mount", "-t", "tmpfs", "-o", "mode=755", "here", "/run"], check=True)
UID, OTHER = "12345", "12346"
w.pwd = type("pwd", (), {"getpwuid": staticmethod(lambda u: type("one", (), {"pw_gid": u}))})
real, closed = w.run, []


def run(*a, **k):
    if a[0] == "mount":
        who = dict(x.split("=", 1) for x in a[4].split(",") if "=" in x)
        r = subprocess.run(["mount", "-t", "tmpfs", "-o", f"nosuid,nodev,noexec,mode=700,uid={who['uid']},gid={who['gid']}", "stick", a[-1]], capture_output=True, text=True)
        (Path(a[-1]) / "from the stick").write_text("x")
        os.chown(Path(a[-1]) / "from the stick", int(who["uid"]), int(who["gid"]))
        return r
    if a[0] == "cryptsetup":
        return closed.append(a[-1])
    return real(*a, **k)


w.run = run
person = lambda uid, text: subprocess.run(["setpriv", "--reuid", uid, "--regid", uid, "--clear-groups", "sh", "-c", text], capture_output=True, text=True)
system = Path("/run/rules")  # a folder of the system, where a file from a stick would be believed
system.mkdir()
(system / "ours").write_text("ours")

d = w.mount("/dev/x1", "ntfs", "sdb1", UID)
same("the person can read the disk", person(UID, f"cat '{d}/from the stick'").stdout, "x")
same("nobody else can", person(OTHER, f"ls '{d}'").returncode != 0)
w.close(UID)
same("put away", (os.path.exists(d), d.parent.stat().st_uid, d.parent.stat().st_mode & 0o777), (False, 0, 0o711))
r = person(UID, f"chmod 700 {d.parent}; rm -rf {d}; ln -s {system} {d}")
same("the person cannot put a link there", (r.returncode != 0, os.path.lexists(d)), (True, False))

# The folders of a version before this one belonged to the person, so a link can be there already.
os.chown(d.parent, int(UID), int(UID))
person(UID, f"chmod 700 {d.parent}; ln -s {system} {d}; ln -s {system} {d.parent}/other")
same("a link from before", (d.is_symlink(), d.parent.stat().st_uid), (True, int(UID)))
same("does not lead the disk away", (w.mount("/dev/x1", "ntfs", "sdb1", UID), os.listdir(system), os.path.ismount(d), d.is_symlink()), (d, ["ours"], True, False))
w.close(UID)
same("and goes away with the rest", (os.listdir(d.parent), os.listdir(system)), ([], ["ours"]))

# Closing touches only what this person opened.
subprocess.run(["mount", "-t", "tmpfs", "mapper", "/dev/mapper"], check=True) if os.path.isdir("/dev/mapper") else None
if os.path.isdir("/dev/mapper"):
    for n in (f"windows-{UID}-sda2", f"windows-{OTHER}-sdb1", "root"):
        Path("/dev/mapper", n).touch()
    w.close(UID)
    same("the locked disk of somebody else stays open", closed, [f"windows-{UID}-sda2"])
print(f"{done} checks, {len(bad)} wrong" if bad else f"All {done} checks passed")
sys.exit(bool(bad))
