"""The sky of the sign-in screen: the same sunrise as the start-up screen, with the sun where it stands at this hour.
WALL is Upario's own wallpaper. The sign-in begins there, because that is what the start-up screen ends with."""
import math

import cairo

SEA = (((0, 700), (300, 560, 560, 620, 800, 700), (1090, 796, 1340, 740, 1600, 560)), ((0, 830), (260, 730, 560, 720, 860, 810), (1140, 892, 1390, 850, 1600, 720)), ((0, 940), (330, 840, 640, 850, 940, 910), (1200, 960, 1420, 930, 1600, 860)))
TOP = (561, 720, 860)  # the highest point of each wave
hexa = lambda s, a=1: tuple(int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)) + (a,)


def state(sky, sun, y, sea, ring, stars=0):
    return {"sky": [hexa(c) for c in sky], "to": (.5, 1), "sun": [hexa(c) for c in sun], "at": (870, y), "r": 140, "rings": [(540, (1, 1, 1, 0))] + [(r, (1, 1, 1, ring)) for r in (430, 320, 230)], "sea": [[hexa(c) for c in p] for p in sea], "stars": stars, "right": .78}  # on a narrow screen the sun moves to the left, away from the names


NIGHT = state(("#040820", "#111d5e"), ("#c3cff8", "#f3f6ff"), 350, (("#0e1a5a", "#1a2f86"), ("#0a1450", "#143a86"), ("#070e3a", "#0f4a86")), .05, 1)
DAWN = state(("#33228a", "#f0796f"), ("#ff4f55", "#ffc06a"), 640, (("#4a35b0", "#d1567e"), ("#3430ab", "#5a4fe0"), ("#1f2f9e", "#2f7dff")), .13)
DAY = state(("#1238c4", "#2f7dff"), ("#ff5d4f", "#ffc05a"), 330, (("#1a4be0", "#3a8fff"), ("#153cd0", "#1c9cff"), ("#1130b0", "#16c2ff")), .16)
DUSK = state(("#1b1650", "#b0407c"), ("#ff3f5e", "#ff9a4a"), 560, (("#4a2590", "#a83a86"), ("#2c2290", "#5a35b8"), ("#1b1f78", "#2c4fd0")), .11)
WALL = {"sky": [hexa("#0b1a6a"), hexa("#1d3fd8")], "to": (1, 1), "sun": [hexa("#ff4f55"), hexa("#ffb057")], "at": (1275, 360), "r": 160, "rings": [(r, hexa(c)) for r, c in ((640, "#2450ea"), (500, "#3167f4"), (370, "#4a86fb"), (255, "#74a8ff"))],
        "sea": [[hexa(a), hexa(b)] for a, b in (("#1a36d6", "#2f7dff"), ("#142bbd", "#1c9cff"), ("#0f2099", "#16c2ff"))], "stars": 0, "right": 1}
HOURS = ((0, NIGHT), (5, NIGHT), (6.5, DAWN), (9.5, DAY), (15.5, DAY), (18.5, DUSK), (21, NIGHT), (24, NIGHT))


def mix(a, b, t):
    """Anything halfway between two skies: numbers, colours and lists of them."""
    if isinstance(a, dict):
        return {k: mix(a[k], b[k], t) for k in a}
    if isinstance(a, (list, tuple)):
        return type(a)(mix(x, y, t) for x, y in zip(a, b))
    return a + (b - a) * t


def at(hour):
    for (h0, a), (h1, b) in zip(HOURS, HOURS[1:]):
        if h0 <= hour <= h1:
            t = (hour - h0) / (h1 - h0)
            return mix(a, b, t * t * (3 - 2 * t))
    return NIGHT


def greeting(hour):
    return "Good night" if hour < 5 or hour >= 22 else "Good morning" if hour < 12 else "Good afternoon" if hour < 18 else "Good evening"


def ramp(box, way, colours):
    """A colour ramp the way SVG has it: its direction is a part of the box around the shape."""
    x, y, w, h = box
    g = cairo.LinearGradient(*way)
    g.set_matrix(cairo.Matrix(1 / w, 0, 0, 1 / h, -x / w, -y / h))
    g.add_color_stop_rgba(0, *colours[0])
    g.add_color_stop_rgba(1, *colours[1])
    return g


def paint(cr, w, h, s):
    """Fills the whole screen, whatever its shape."""
    k = max(w / 1600, h / 1000)
    cr.save()
    cr.translate((w - 1600 * k) * s["right"], (h - 1000 * k) / 2)
    cr.scale(k, k)
    cr.set_source(ramp((0, 0, 1600, 1000), (0, 0, *s["to"]), s["sky"]))
    cr.paint()
    if s["stars"] > .01:
        for i in range(60):
            cr.set_source_rgba(1, 1, 1, (.35 + (i % 5) * .13) * s["stars"])
            cr.arc((i * 397) % 1600, (i * 211) % 560, 1 + (i % 3) * .8, 0, 2 * math.pi)
            cr.fill()
    x, y = s["at"]
    for r, c in s["rings"]:
        cr.set_source_rgba(*c)
        cr.arc(x, y, r, 0, 2 * math.pi)
        cr.fill()
    r = s["r"]
    cr.set_source(ramp((x - r, y - r, 2 * r, 2 * r), (0, 1, 1, 0), s["sun"]))
    cr.arc(x, y, r, 0, 2 * math.pi)
    cr.fill()
    for (first, *curves), top, colours in zip(SEA, TOP, s["sea"]):
        cr.move_to(*first)
        for c in curves:
            cr.curve_to(*c)
        cr.line_to(1600, 1001)
        cr.line_to(0, 1001)
        cr.close_path()
        cr.set_source(ramp((0, top, 1600, 1000 - top), (0, .5, 1, .3), colours))
        cr.fill()
    cr.restore()
