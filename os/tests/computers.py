"""Made-up computers for testing. `build(name, folder)` writes what Linux would show of that computer under folder/sys and
folder/udev, and stand-ins for the programs that read its screens, sound and pointers under folder/bin."""
import json, os, sys
from pathlib import Path


def edid(name, serial):
    b = bytearray(128)
    b[:8] = b"\0\xff\xff\xff\xff\xff\xff\0"
    b[8:16] = bytes([0x10, 0xac, serial, 0x40, serial, serial, 0, 0])
    b[72:90] = b"\0\0\0\xfc\0" + (name.encode() + b"\n").ljust(13, b" ")[:13]
    return b.hex()


def screen(out, mm, name, modes, at="+0+0", on=True, primary=False):
    """What xrandr prints for one connected screen."""
    h = edid(name, len(name))
    w = modes[0][0]
    return (f"{out} connected {'primary ' if primary else ''}{w + at + ' ' if on else ''}(normal left inverted right x axis y axis){f' {mm[0]}mm x {mm[1]}mm' if on else ''}\n\tEDID: \n" + "".join(f"\t\t{h[i:i + 32]}\n" for i in range(0, 256, 32))
            + "\tBroadcast RGB: Automatic \n\t\tsupported: Automatic, Full, Limited 16:235\n" + "".join(f"   {m}  " + " ".join(f"{r:.2f}{'*' if on and i == 0 and j == 0 else ' '}{'+' if j == 0 and i == 0 else ''}" for j, r in enumerate(l)) + "\n" for i, (m, l) in enumerate(modes)))


PC = {
    "laptop": {
        "chassis": 10, "model": ("LENOVO", "ThinkPad T14 Gen 3"), "lid": 1, "backlight": True, "glow": 2, "accel": False, "light": True, "battery": {"energy_full": 47000000, "energy_full_design": 52500000, "energy_now": 38000000, "power_now": 7600000, "capacity": 81, "status": "Discharging", "cycle_count": 118, "charge_control_end_threshold": 100, "charge_control_start_threshold": 0},
        "pci": [("0300", "8086", "46a6", "i915"), ("0280", "8086", "51f0", "iwlwifi"), ("0401", "8086", "51c8", "sof-audio-pci-intel-tgl"), ("0200", "8086", "1a1e", "e1000e"), ("0805", "10ec", "522a", "rtsx_pci")],
        "usb": [("04f2:b74f", "Integrated Camera", "camera", True), ("06cb:00fc", "", "ff", True), ("8087:0033", "", "e0", True)], "wifi": True, "lan": (False, 0), "bt": True,
        "input": [("AT Translated Set 2 keyboard", "0011", "KEYBOARD KEY", 0), ("SYNA8017:00 06CB:CEB2 Touchpad", "0018", "TOUCHPAD MOUSE", 0), ("SYNA8017:00 06CB:CEB2 Mouse", "0018", "MOUSE", 0), ("TPPS/2 Elan TrackPoint", "0011", "POINTINGSTICK MOUSE", 0), ("Lid Switch", "0019", "SWITCH", 1)],
        "disks": [("nvme0n1", "SAMSUNG MZVL2512HCJQ", 1000215216)], "temp": 46000, "fan": 0, "modes": ["power-saver", "balanced", "performance"],
        "xrandr": screen("eDP-1", (302, 189), "B140UAN02.1", [("1920x1200", [60, 48]), ("1680x1050", [60])], primary=True) + "HDMI-1 disconnected (normal left inverted right x axis y axis)\n",
        "sound": {"outs": ["alsa_output.pci-0000_00_1f.3.HiFi__Speaker__sink"], "ins": ["alsa_input.pci-0000_00_1f.3.HiFi__Mic1__source"], "jack": "no"}, "finger": {"saved": 0, "lock": False, "ask": False}},
    "fold": {
        "chassis": 31, "model": ("HP", "ENVY x360 13"), "lid": 1, "folds": True, "backlight": True, "glow": 1, "accel": True, "light": False, "battery": {"charge_full": 4000000, "charge_full_design": 4195000, "charge_now": 3900000, "current_now": 100, "capacity": 97, "status": "Charging", "cycle_count": 0},
        "pci": [("0300", "1002", "1638", "amdgpu"), ("0280", "10ec", "8852", ""), ("0403", "1022", "15e3", "snd_hda_intel")], "usb": [("04f3:0c00", "ELAN:Fingerprint", "ff", True), ("30c9:0013", "HP Wide Vision HD Camera", "camera", True)], "bt": True,
        "input": [("AT Translated Set 2 keyboard", "0011", "KEYBOARD KEY", 0), ("ELAN0718:00 04F3:30FD Touchpad", "0018", "TOUCHPAD MOUSE", 0), ("ELAN2514:00 04F3:2AE5", "0018", "TOUCHSCREEN", 0), ("ELAN2514:00 04F3:2AE5 Stylus", "0018", "TABLET", 0), ("HP WMI hotkeys", "0019", "SWITCH KEY", 2), ("Logitech M720 Triathlon Mouse", "0005", "MOUSE", 0)],
        "disks": [("nvme0n1", "WDC PC SN530", 500118192)], "temp": 52000, "modes": ["power-saver", "balanced"],
        "xrandr": screen("eDP", (286, 179), "LQ133M1", [("1920x1080", [60])], primary=True) + screen("HDMI-A-0", (597, 336), "DELL U2719D", [("2560x1440", [60, 75]), ("1920x1080", [60])], at="+1920+0"),
        "sound": {"outs": ["alsa_output.pci-0000_04_00.6.analog-stereo", "alsa_output.pci-0000_04_00.1.hdmi-stereo"], "ins": ["alsa_input.pci-0000_04_00.6.analog-stereo"], "jack": "yes"}, "finger": None},
    "tower": {
        "chassis": 3, "model": ("Micro-Star International Co., Ltd.", "MS-7C91"), "pci": [("0300", "10de", "2504", "nouveau"), ("0200", "10ec", "8125", "r8169"), ("0403", "1022", "1487", "snd_hda_intel")], "usb": [("046d:c08b", "G502 HERO Gaming Mouse", "03", False), ("0781:5581", "Ultra", "08", False)], "lan": (True, 1000),
        "input": [("Corsair K70 Keyboard", "0003", "KEYBOARD KEY", 0), ("Logitech G502 HERO Gaming Mouse", "0003", "MOUSE", 0), ("Logitech G502 HERO Gaming Mouse Keyboard", "0003", "KEYBOARD KEY", 0), ("Microsoft X-Box 360 pad", "0003", "JOYSTICK", 0)],
        "disks": [("nvme0n1", "Samsung SSD 980 PRO 1TB", 1953525168), ("sda", "ST2000DM008", 3907029168)], "temp": 41000, "fan": 900, "modes": ["power-saver", "balanced", "performance"],
        "xrandr": screen("DP-1", (597, 336), "LG ULTRAGEAR", [("2560x1440", [59.95, 120, 164.96]), ("1920x1080", [60])], primary=True), "sound": {"outs": ["alsa_output.pci-0000_2b_00.4.analog-stereo"], "ins": [], "jack": "no"}, "finger": None},
    "virtual": {
        "chassis": 1, "model": ("QEMU", "Standard PC (Q35 + ICH9, 2009)"), "pci": [("0300", "1234", "1111", "bochs-drm"), ("0200", "1af4", "1000", "virtio-pci")], "usb": [], "lan": (True, 0),
        "input": [("AT Translated Set 2 keyboard", "0011", "KEYBOARD KEY", 0), ("ImExPS/2 Generic Explorer Mouse", "0011", "MOUSE", 0)], "disks": [("vda", "", 41943040)], "modes": [],
        "xrandr": "Virtual-1 connected primary 1280x800+0+0 (normal left inverted right x axis y axis) 0mm x 0mm\n   1280x800      74.99*+\n   1024x768      75.03    60.00  \n", "sound": {"outs": [], "ins": [], "jack": ""}, "finger": None},
}


def put(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(str(text) + "\n")


def build(name, folder):
    c, root = PC[name], Path(folder)
    s, udev, bin_ = root / "sys", root / "udev", root / "bin"
    for d in (s, udev, bin_):
        d.mkdir(parents=True, exist_ok=True)
    put(s / "class/dmi/id/chassis_type", c["chassis"])
    put(s / "class/dmi/id/sys_vendor", c["model"][0])
    put(s / "class/dmi/id/product_name", c["model"][1])
    for i, (kind, vendor, device, driver) in enumerate(c["pci"]):
        d = s / f"bus/pci/devices/0000:00:{i:02x}.0"
        put(d / "class", f"0x{kind}00")
        put(d / "vendor", "0x" + vendor)
        put(d / "device", "0x" + device)
        if driver:
            (s / "bus/pci/drivers" / driver).mkdir(parents=True, exist_ok=True)
            (d / "driver").symlink_to(s / "bus/pci/drivers" / driver)
        if kind in ("0280", "0200") and driver:
            n = "wlan0" if kind == "0280" else "eth0"
            up, speed = c.get("lan", (False, 0))
            put(d / "net" / n / "type", 1)
            (d / "net" / n / "device").symlink_to(d)
            put(d / "net" / n / "carrier", int(up) if n == "eth0" else 1)
            put(d / "net" / n / "speed", speed if up else -1)
            if n == "wlan0":
                (d / "net" / n / "wireless").mkdir()
            (s / "class/net").mkdir(parents=True, exist_ok=True)
            (s / "class/net" / n).symlink_to(d / "net" / n)
    for i, (id_, product, kind, fixed) in enumerate(c["usb"]):
        d = s / f"bus/usb/devices/1-{i + 1}"
        put(d / "idVendor", id_[:4])
        put(d / "idProduct", id_[5:])
        put(d / "product", product)
        put(d / "bDeviceClass", "ef" if kind == "camera" else "00")
        put(d / "removable", "fixed" if fixed else "removable")
        for n, (a, b) in enumerate([("0e", "01"), ("0e", "02")] if kind == "camera" else [(kind, "00")]):
            put(d / f"1-{i + 1}:1.{n}/bInterfaceClass", a)
            put(d / f"1-{i + 1}:1.{n}/bInterfaceSubClass", b)
        if kind == "camera":
            for n in (0, 1):
                put(d / f"1-{i + 1}:1.0/video4linux/video{n}/index", n)
                put(d / f"1-{i + 1}:1.0/video4linux/video{n}/name", f"{product}: {product[:12]}")
    for i, (title, bus, kinds, sw) in enumerate(c["input"]):
        d = s / f"class/input/event{i}"
        put(d / "dev", f"13:{64 + i}")
        put(d / "device/name", title)
        put(d / "device/id/bustype", bus)
        put(d / "device/capabilities/sw", f"{sw:x}")
        put(udev / f"c13:{64 + i}", "E:ID_INPUT=1\n" + "\n".join(f"E:ID_INPUT_{k}=1" for k in kinds.split()))
    if "battery" in c:
        put(s / "class/power_supply/BAT0/type", "Battery")
        for k, v in c["battery"].items():
            put(s / "class/power_supply/BAT0" / k, v)
    if c.get("backlight"):
        put(s / "class/backlight/intel_backlight/max_brightness", 400)
    if c.get("glow"):
        put(s / "class/leds/tpacpi::kbd_backlight/max_brightness", c["glow"])
        put(s / "class/leds/tpacpi::kbd_backlight/brightness", 1)
    for on, file in ((c.get("accel"), "in_accel_x_raw"), (c.get("light"), "in_illuminance_raw")):
        if on:
            put(s / "bus/iio/devices/iio:device0" / file, 1)
    if c.get("bt"):
        (s / "class/bluetooth/hci0").mkdir(parents=True)
    for n, model, sectors in c["disks"]:
        put(s / "block" / n / "size", sectors)
        put(s / "block" / n / "removable", 0)
        put(s / "block" / n / "device/model", model)
    if "temp" in c:
        put(s / "class/hwmon/hwmon0/name", "coretemp")
        put(s / "class/hwmon/hwmon0/temp1_input", c["temp"])
        put(s / "class/hwmon/hwmon1/name", "thinkpad")
        if "fan" in c:
            put(s / "class/hwmon/hwmon1/fan1_input", c["fan"])
    a, dump = c["sound"], []
    for i, (n, kind) in enumerate([(n, "Audio/Sink") for n in a["outs"]] + [(n, "Audio/Source") for n in a["ins"]]):
        dump.append({"id": 40 + i, "type": "PipeWire:Interface:Node", "info": {"state": "suspended", "props": {"media.class": kind, "node.name": n, "node.description": "HDMI" if "hdmi" in n else "Built-in Audio"}}})
    if a["jack"]:
        dump.append({"id": 30, "type": "PipeWire:Interface:Device", "info": {"props": {"media.class": "Audio/Device"}, "params": {"EnumRoute": [{"name": "analog-output-speaker", "direction": "Output", "available": "unknown"}, {"name": "analog-output-headphones", "direction": "Output", "available": a["jack"]}]}}})
    if a["outs"]:
        dump.append({"id": 20, "type": "PipeWire:Interface:Metadata", "props": {"metadata.name": "default"}, "metadata": [{"key": "default.audio.sink", "value": {"name": a["outs"][0]}}] + ([{"key": "default.audio.source", "value": {"name": a["ins"][0]}}] if a["ins"] else [])})
    profiles = 'aa{sv} %d %s\ns "balanced"' % (len(c["modes"]), " ".join(f'2 "Driver" s "platform_profile" "Profile" s "{m}"' for m in c["modes"]))
    # Each stand-in notes how it was called, so a test can see what the desktop asked for.
    for prog, answer in {"xrandr": c["xrandr"], "pw-dump": json.dumps(dump), "wpctl": "Volume: 0.70" if a["ins"] or a["outs"] else "", "busctl": profiles if c["modes"] else "", "xinput": "", "brightnessctl": "intel_backlight,backlight,500,60%,1000" if c.get("backlight") else "", "powerprofilesctl": "", "pkexec": ""}.items():
        put(bin_ / (prog + ".txt"), answer)
        put(bin_ / prog, f'#!/bin/sh\necho "{prog} $*" >> "{root}/calls"\n' + (f'if [ "$1" = list ]; then cat "{bin_}/xinput-list.txt"; elif [ "$1" = list-props ]; then cat "{bin_}/xinput-$2.txt"; fi' if prog == "xinput" else f'case "$*" in --monitor*) exec sleep 1000;; --user*) exec /usr/bin/{prog} "$@";; esac\ncat "{bin_}/{prog}.txt"'))
        (bin_ / prog).chmod(0o755)
    pads = [(n, i) for i, (n, _b, k, _s) in enumerate(c["input"]) if k.split()[0] in ("TOUCHPAD", "MOUSE", "TOUCHSCREEN", "POINTINGSTICK", "TABLET")]
    put(bin_ / "xinput-list.txt", "⎡ Virtual core pointer                    \tid=2\t[master pointer  (3)]\n" + "\n".join(f"⎜   ↳ {n:40}\tid={i + 10}\t[slave  pointer  (2)]" for n, i in pads))
    for n, i in pads:
        props = [("Device Enabled (177)", "1"), ("Device Node (285)", f'"/dev/input/event{i}"'), ("libinput Send Events Mode Enabled (289)", "0, 0")]
        if "Touchpad" in n:
            props += [("libinput Tapping Enabled (320)", "0"), ("libinput Tapping Enabled Default (321)", "0"), ("libinput Disable While Typing Enabled (330)", "1")]
        if "Stylus" not in n and "2AE5" not in n:
            props += [("libinput Natural Scrolling Enabled (300)", "0"), ("libinput Accel Speed (310)", "0.000000"), ("libinput Left Handed Enabled (315)", "0")]
        put(bin_ / f"xinput-{i + 10}.txt", f"Device '{n}':\n" + "\n".join(f"\t{a}:\t{b}" for a, b in props))
    return c


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
