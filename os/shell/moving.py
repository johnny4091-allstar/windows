"""The desktop's side of Move in: it asks windisk to open the old disk, and runs mover, which looks and copies."""
import json, os, re, shutil, signal, subprocess, threading
from pathlib import Path

import backend
from backend import Problem

HERE = os.path.dirname(os.path.realpath(__file__))
WINDISK, MOVER = "/usr/lib/updraft/windisk", os.path.join(HERE, "mover")
STATE = Path(os.environ.get("XDG_STATE_HOME") or Path.home() / ".local/state") / "updraft"


class Move:
    def __init__(self, tell):
        self.tell, self.p, self.busy, self.lock = tell, None, False, threading.Lock()

    def ask(self, op, *args):
        if op not in ("find", "unlock", "close", "look", "copy", "stop", "marks", "paper", "offer"):
            raise Problem("Unknown request.")
        return getattr(self, op)(*args)

    # ---------- the old disk ----------
    def find(self):
        return backend.helper("find", path=WINDISK)["disks"]

    def unlock(self, disk, key):
        return backend.helper("unlock", str(disk), stdin=str(key)[:200] or " ", path=WINDISK)["disks"]

    def close(self):
        if not self.busy and Path("/run/updraft/windows", str(os.getuid())).is_dir():
            backend.helper("close", path=WINDISK)

    def offer(self):
        """Is there a Windows on a disk that is built in? This only reads what the system knows already."""
        def walk(l, away=False):
            for d in l:
                a = away or bool(d.get("hotplug"))
                big = int(d.get("size") or 0) > 20 << 30
                if not a and big and d.get("fstype") in ("ntfs", "BitLocker"):
                    return True
                if walk(d.get("children") or [], a):
                    return True
            return False
        try:
            return walk(json.loads(backend.run("lsblk", "-J", "-b", "-o", "NAME,FSTYPE,SIZE,HOTPLUG") or "{}").get("blockdevices") or [])
        except ValueError:
            return False

    # ---------- looking and copying ----------
    def start(self, *args, give=None, awake=False):
        with self.lock:
            if self.p and self.p.poll() is None:
                raise Problem("One moment, the last step is still finishing.")
            cmd = [MOVER, *args]
            # The computer must not fall asleep in the middle. Where that cannot be asked for, it copies all the same.
            hold = ["systemd-inhibit", "--what=sleep:idle", "--who=Upario", "--why=Moving in", "--mode=block"]
            if awake and shutil.which(hold[0]) and subprocess.run([*hold, "true"], capture_output=True).returncode == 0:
                cmd = hold + cmd
            self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, start_new_session=True)
        if give is not None:
            self.p.stdin.write(json.dumps(give))
        self.p.stdin.close()
        return self.p

    def hear(self, p):
        """Passes on how far it is, and gives back its last word."""
        last = {"ev": "broke"}
        for line in p.stdout:
            try:
                m = json.loads(line)
            except ValueError:
                continue
            if m["ev"] in ("count", "go"):
                self.tell(m)
            else:
                last = m
        p.wait()
        return last

    @staticmethod
    def allowed(path):
        """Only what windisk opened for this person."""
        base = f"/run/updraft/windows/{os.getuid()}/"
        if not isinstance(path, str) or not path.startswith(base) or ".." in path.split("/"):
            raise Problem("That disk is gone. Look for it again.")
        return path

    def look(self, path):
        m = self.hear(self.start("look", self.allowed(path)))
        if m["ev"] != "look":
            raise Problem("Stopped." if m["ev"] == "stopped" else "The disk could not be read. Plug it in again and look once more.")
        return m

    def copy(self, path, things):
        p = self.start("copy", give={"from": self.allowed(path), "things": [str(t) for t in things]}, awake=True)
        self.busy = True

        def work():
            m = self.hear(p)
            self.busy = False
            self.tell(m if m["ev"] != "broke" else {"ev": "stopped"})
        threading.Thread(target=work, daemon=True).start()
        return True

    def stop(self):
        with self.lock:
            if self.p and self.p.poll() is None:
                try:
                    os.killpg(self.p.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
        return True

    # ---------- afterwards ----------
    def marks(self):
        return self.hear(self.start("marks"))

    def paper(self):
        """The old wallpaper, small enough to keep, as a picture the page can show."""
        import base64
        from gi.repository import GdkPixbuf, GLib
        f = next((f for d in (Path(backend.run("xdg-user-dir", "PICTURES").strip() or Path.home() / "Pictures"),) for f in sorted(d.glob("Old wallpaper.*")) if re.fullmatch(r"\.(jpg|png)", f.suffix)), None)
        try:
            p = GdkPixbuf.Pixbuf.new_from_file_at_scale(str(f), 2560, 1600, True) if f else None
        except GLib.Error:
            p = None
        if not p:
            raise Problem("That picture could not be opened.")
        return "data:image/jpeg;base64," + base64.b64encode(p.save_to_bufferv("jpeg", ["quality"], ["82"])[1]).decode()
