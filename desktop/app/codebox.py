"""在这台电脑上跑一小段动画代码，手机和别的电脑只看结果。"""

import base64
import io
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import traceback
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

WIDTH = 540
HEIGHT = 960
MAX_SOURCE = 12_000
MAX_FRAMES = 48
RUN_LOCK = threading.Lock()
HERE = Path(__file__).resolve()

NAMES = {
    "red": (226, 75, 75),
    "green": (47, 157, 98),
    "blue": (47, 134, 198),
    "yellow": (242, 193, 78),
    "gold": (242, 193, 78),
    "orange": (240, 138, 36),
    "pink": (232, 120, 154),
    "purple": (138, 77, 224),
    "white": (247, 251, 254),
    "black": (14, 28, 40),
    "cyan": (126, 200, 227),
    "navy": (7, 16, 24),
}


def parse_color(value, default=(226, 75, 75)):
    if value is None:
        return None
    if isinstance(value, (tuple, list)) and len(value) >= 3:
        return tuple(max(0, min(255, int(part))) for part in value[:3])
    text = str(value).strip().lower()
    if text in NAMES:
        return NAMES[text]
    if text.startswith("#") and len(text) == 7:
        try:
            return tuple(int(text[index:index + 2], 16) for index in (1, 3, 5))
        except ValueError:
            return default
    return default


def load_font(size):
    for path in (r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf"):
        if Path(path).is_file():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


class Stage:
    def __init__(self, bg="#120814", bottom=None):
        self.top = parse_color(bg, (18, 8, 20))
        self.bottom = parse_color(bottom) if bottom else None
        self.frames = []
        self._sheet()
        STAGES.append(self)

    def sky(self, top, bottom=None):
        self.top = parse_color(top, self.top)
        self.bottom = parse_color(bottom) if bottom else None
        self._sheet()

    def clear(self, bg=None, bottom=None):
        if bg is not None:
            self.top = parse_color(bg, self.top)
            self.bottom = parse_color(bottom) if bottom else None
        self._sheet()

    def _sheet(self):
        if self.bottom is None:
            self.image = Image.new("RGBA", (WIDTH, HEIGHT), self.top + (255,))
        else:
            image = Image.new("RGBA", (WIDTH, HEIGHT))
            pen = ImageDraw.Draw(image)
            span = max(HEIGHT - 1, 1)
            for y in range(0, HEIGHT, 2):
                blend = y / span
                color = tuple(int(self.top[i] * (1 - blend) + self.bottom[i] * blend) for i in range(3)) + (255,)
                pen.rectangle((0, y, WIDTH - 1, min(HEIGHT - 1, y + 1)), fill=color)
            self.image = image
        self.draw = ImageDraw.Draw(self.image)

    def glow(self, x, y, radius, fill="#ffffff"):
        color = parse_color(fill, (255, 255, 255))
        overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
        pen = ImageDraw.Draw(overlay)
        for scale, alpha in ((1, 26), (0.68, 46), (0.4, 78)):
            reach = radius * scale
            pen.ellipse((x - reach, y - reach, x + reach, y + reach), fill=color + (alpha,))
        self.image.alpha_composite(overlay)
        self.draw = ImageDraw.Draw(self.image)

    def haze(self, x, y, radius, fill="#ffffff"):
        size = min(640, max(2, round(float(radius) * 2)))
        color = parse_color(fill, (255, 255, 255))
        key = (size, color)
        if not hasattr(self, "_haze_cache"):
            self._haze_cache = {}
        patch = self._haze_cache.get(key)
        if patch is None:
            mask = Image.radial_gradient("L").point([
                int(90 * max(0, 1 - value / 175) ** 2) for value in range(256)
            ]).resize((size, size), Image.Resampling.BILINEAR)
            patch = Image.new("RGBA", (size, size), color + (255,))
            patch.putalpha(mask)
            if len(self._haze_cache) < 12:
                self._haze_cache[key] = patch
        self.image.alpha_composite(patch, (round(x - size / 2), round(y - size / 2)))

    def circle(self, x, y, radius, fill=None, outline=None, width=2):
        radius = abs(float(radius))
        box = (x - radius, y - radius, x + radius, y + radius)
        kwargs = {}
        fill_color = parse_color(fill)
        outline_color = parse_color(outline)
        if fill_color is not None:
            kwargs["fill"] = fill_color
        if outline_color is not None:
            kwargs["outline"] = outline_color
            kwargs["width"] = int(width or 1)
        if kwargs:
            self.draw.ellipse(box, **kwargs)

    def rect(self, x, y, w, h, fill=None, outline=None, width=2):
        self.draw.rectangle((x, y, x + w, y + h), fill=parse_color(fill), outline=parse_color(outline), width=int(width or 1))

    def line(self, x1, y1, x2, y2, fill="#f7fbfe", width=2):
        self.draw.line((x1, y1, x2, y2), fill=parse_color(fill, (247, 251, 254)), width=int(width or 1))

    def line_strip(self, points, fill="#f7fbfe", width=2):
        if len(points) < 2:
            return
        self.draw.line(points, fill=parse_color(fill, (247, 251, 254)), width=int(width or 1))

    def polygon(self, points, fill=None, outline=None):
        if len(points) < 3:
            return
        self.draw.polygon(points, fill=parse_color(fill), outline=parse_color(outline))

    def heart(self, x, y, scale=6, fill="#e24b4b"):
        points = []
        for deg in range(0, 360, 6):
            turn = math.radians(deg)
            px = 16 * math.sin(turn) ** 3
            py = 13 * math.cos(turn) - 5 * math.cos(2 * turn) - 2 * math.cos(3 * turn) - math.cos(4 * turn)
            points.append((x + px * scale, y - py * scale))
        self.polygon(points, fill)

    def star(self, x, y, radius, fill="#f2c14e"):
        points = []
        for index in range(10):
            ang = -math.pi / 2 + index * math.pi / 5
            length = radius if index % 2 == 0 else radius * 0.42
            points.append((x + length * math.cos(ang), y + length * math.sin(ang)))
        self.polygon(points, fill)

    def text(self, x, y, words, fill="#f7fbfe", size=28, center=False):
        pen = parse_color(fill, (247, 251, 254))
        face = load_font(int(size or 28))
        content = str(words)
        if center:
            box = self.draw.textbbox((0, 0), content, font=face)
            x -= (box[2] - box[0]) / 2
        self.draw.text((x, y), content, fill=pen, font=face)

    def next(self):
        if len(self.frames) < MAX_FRAMES:
            self.frames.append(self.image.copy())


STAGES = []


class Screen:
    def __init__(self):
        self.bg = (14, 28, 40)
        self.image = Image.new("RGB", (WIDTH, HEIGHT), self.bg)
        self.draw = ImageDraw.Draw(self.image)
        self.frames = []
        self.dirty = False

    def bgcolor(self, color):
        self.bg = parse_color(color, self.bg) or self.bg
        if not self.dirty and not self.frames:
            self.image = Image.new("RGB", (WIDTH, HEIGHT), self.bg)
            self.draw = ImageDraw.Draw(self.image)

    def mark(self):
        self.dirty = True

    def snapshot(self):
        if self.dirty and len(self.frames) < MAX_FRAMES:
            self.frames.append(self.image.copy())
        self.dirty = False

    def reset_canvas(self):
        self.image = Image.new("RGB", (WIDTH, HEIGHT), self.bg)
        self.draw = ImageDraw.Draw(self.image)
        self.dirty = False


class RawTurtle:
    def __init__(self, screen=None):
        self.screen = screen or getscreen()
        self.x = 0.0
        self.y = 0.0
        self.heading = 0.0
        self.pen_down = True
        self.pen_width = 2
        self.pen = (226, 75, 75)
        self.fill = (226, 75, 75)
        self.filling = False
        self.fill_points = []

    def _pixel(self, x=None, y=None):
        px = WIDTH / 2 + (self.x if x is None else x)
        py = HEIGHT / 2 - (self.y if y is None else y)
        return px, py

    def _move(self, nx, ny):
        start = self._pixel()
        self.x, self.y = nx, ny
        end = self._pixel()
        if self.pen_down:
            self.screen.draw.line((*start, *end), fill=self.pen, width=self.pen_width)
            self.screen.mark()
        if self.filling:
            self.fill_points.append(end)

    def forward(self, distance):
        rad = math.radians(self.heading)
        self._move(self.x + math.cos(rad) * distance, self.y + math.sin(rad) * distance)

    def backward(self, distance):
        self.forward(-distance)

    fd = forward
    bk = backward
    back = backward

    def right(self, angle):
        self.heading -= angle

    def left(self, angle):
        self.heading += angle

    rt = right
    lt = left

    def setheading(self, angle):
        self.heading = angle

    seth = setheading

    def goto(self, x, y=None):
        if y is None:
            x, y = x
        self._move(x, y)

    setpos = goto
    setposition = goto

    def penup(self):
        self.pen_down = False

    def pendown(self):
        self.pen_down = True

    up = penup
    down = pendown
    pu = penup
    pd = pendown

    def pensize(self, width):
        self.pen_width = max(1, int(width))

    width = pensize

    def color(self, pen, fill=None):
        self.pen = parse_color(pen, self.pen)
        self.fill = parse_color(fill if fill is not None else pen, self.pen)

    def pencolor(self, color):
        self.pen = parse_color(color, self.pen)

    def fillcolor(self, color):
        self.fill = parse_color(color, self.fill)

    def begin_fill(self):
        self.filling = True
        self.fill_points = [self._pixel()]

    def end_fill(self):
        self.filling = False
        if len(self.fill_points) >= 3:
            self.screen.draw.polygon(self.fill_points, fill=self.fill)
            self.screen.mark()
        self.fill_points = []

    def circle(self, radius, extent=None):
        if extent is None:
            extent = 360
        steps = max(8, int(abs(extent) / 8))
        turn = extent / steps
        if radius < 0:
            turn = -turn
        chord = 2 * abs(radius) * math.sin(math.radians(abs(turn) / 2))
        for _ in range(steps):
            self.left(turn / 2)
            self.forward(chord)
            self.left(turn / 2)

    def dot(self, radius=6, color=None):
        if color is not None:
            self.fillcolor(color)
        px, py = self._pixel()
        self.screen.draw.ellipse((px - radius, py - radius, px + radius, py + radius), fill=self.fill)
        self.screen.mark()

    def write(self, text, align="left", font=None):
        size = 18
        if isinstance(font, tuple) and len(font) >= 2 and str(font[1]).isdigit():
            size = int(font[1])
        px, py = self._pixel()
        face = load_font(size)
        content = str(text)
        if align == "center":
            box = self.screen.draw.textbbox((0, 0), content, font=face)
            px -= (box[2] - box[0]) / 2
        self.screen.draw.text((px, py), content, fill=self.pen, font=face)
        self.screen.mark()

    def hideturtle(self):
        return None

    def showturtle(self):
        return None

    ht = hideturtle
    st = showturtle

    def speed(self, _value=0):
        return None

    def clear(self):
        self.screen.snapshot()
        self.screen.reset_canvas()


SCREEN = None


def getscreen():
    global SCREEN
    if SCREEN is None:
        SCREEN = Screen()
    return SCREEN


def _turtle():
    screen = getscreen()
    if not hasattr(screen, "default_turtle"):
        screen.default_turtle = RawTurtle(screen)
    return screen.default_turtle


def _bind(name):
    def wrapped(*args, **kwargs):
        return getattr(_turtle(), name)(*args, **kwargs)
    return wrapped


def bgcolor(color):
    getscreen().bgcolor(color)


def done():
    getscreen().snapshot()


def update():
    screen = getscreen()
    screen.snapshot()
    screen.reset_canvas()


exitonclick = done
mainloop = done
Turtle = RawTurtle
ScreenFactory = Screen


PY_FRAMES = []


def safe_windows_fonts():
    from os.path import dirname, join, splitext

    from pygame.sysfont import OpenType_extensions, _parse_font_entry_win, _winreg

    fontdir = join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts")

    fonts = {}
    folders = [
        "SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts",
        "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Fonts",
    ]
    for domain in (_winreg.HKEY_LOCAL_MACHINE, _winreg.HKEY_CURRENT_USER):
        for folder in folders:
            try:
                key = _winreg.OpenKey(domain, folder)
            except FileNotFoundError:
                continue
            for index in range(_winreg.QueryInfoKey(key)[1]):
                try:
                    name, font, _kind = _winreg.EnumValue(key, index)
                except OSError:
                    break
                if not isinstance(font, str):
                    continue
                if splitext(font)[1].lower() not in OpenType_extensions:
                    continue
                if not dirname(font):
                    font = join(fontdir, font)
                for piece in str(name).split("&"):
                    _parse_font_entry_win(piece, font, fonts)
    return fonts


def install_pygame():
    global PY_FRAMES
    PY_FRAMES = []
    os.environ["SDL_VIDEODRIVER"] = "dummy"
    os.environ["SDL_AUDIODRIVER"] = "dummy"
    os.environ["PYGAME_HIDE_SUPPORT_PROMPT"] = "1"
    try:
        import pygame
    except ImportError:
        return
    holder = {"surface": None}
    original_set_mode = pygame.display.set_mode
    original_flip = pygame.display.flip
    original_update = pygame.display.update

    def remember(surface):
        if len(PY_FRAMES) >= MAX_FRAMES:
            raise SystemExit
        raw = pygame.image.tobytes(surface, "RGB")
        PY_FRAMES.append(Image.frombytes("RGB", surface.get_size(), raw).convert("RGB"))

    def set_mode(size=(540, 960), *args, **kwargs):
        try:
            width = int(size[0])
            height = int(size[1])
        except (TypeError, ValueError, IndexError) as error:
            raise RuntimeError("窗口尺寸不对。") from error
        if width > 960 or height > 1280 or width < 16 or height < 16:
            raise RuntimeError("窗口请写在 16 到 960 宽、1280 高以内。")
        surface = original_set_mode((width, height))
        holder["surface"] = surface
        return surface

    def grab():
        surface = holder["surface"] or pygame.display.get_surface()
        if surface is not None:
            remember(surface)

    def safe_flip():
        original_flip()
        grab()

    def safe_update(*args):
        original_update(*args)
        grab()

    pygame.display.set_mode = set_mode
    pygame.display.flip = safe_flip
    pygame.display.update = safe_update

    def blocked_file(*_args, **_kwargs):
        raise RuntimeError("这里不能读文件。用 pygame.draw 来画。")

    pygame.image.load = blocked_file
    pygame.image.save = blocked_file
    pygame.sysfont.initsysfonts_win32 = safe_windows_fonts
    pygame.event.get = lambda *args, **kwargs: []
    pygame.event.poll = lambda *args, **kwargs: pygame.event.Event(pygame.NOEVENT)
    pygame.event.wait = lambda *args, **kwargs: pygame.event.Event(pygame.NOEVENT)


def install_turtle():
    import types
    module = types.ModuleType("turtle")
    for name in (
        "forward", "fd", "backward", "bk", "back", "right", "rt", "left", "lt",
        "setheading", "seth", "goto", "setpos", "setposition", "penup", "pendown",
        "up", "down", "pu", "pd", "color", "pencolor", "fillcolor", "begin_fill",
        "end_fill", "circle", "dot", "write", "hideturtle", "showturtle", "ht", "st",
        "speed", "clear",
    ):
        setattr(module, name, _bind(name))
    module.bgcolor = bgcolor
    module.done = done
    module.update = update
    module.exitonclick = done
    module.mainloop = done
    module.Turtle = RawTurtle
    module.Screen = getscreen
    module.getscreen = getscreen
    sys.modules["turtle"] = module
    stage = types.ModuleType("stage")
    stage.Stage = Stage
    stage.WIDTH = WIDTH
    stage.HEIGHT = HEIGHT
    sys.modules["stage"] = stage


def gif_bytes(frames):
    if not frames:
        return b""
    rgb = [frame.convert("RGB") for frame in frames]
    sheet = rgb[0].quantize(colors=64, method=Image.Quantize.MEDIANCUT)
    packed = [sheet]
    for frame in rgb[1:]:
        packed.append(frame.quantize(palette=sheet, dither=Image.Dither.NONE))
    buffer = io.BytesIO()
    packed[0].save(
        buffer,
        format="GIF",
        save_all=True,
        append_images=packed[1:],
        duration=83,
        loop=0,
        optimize=False,
    )
    return buffer.getvalue()


def video_scale(size):
    long_side = max(size) or 1
    scale = min(1080 / long_side, 3)
    wide = max(2, int(size[0] * scale) // 2 * 2)
    high = max(2, int(size[1] * scale) // 2 * 2)
    return f"scale={wide}:{high}:flags=lanczos,format=yuv420p"


def mp4_bytes(frames):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg or not frames:
        return b""
    try:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for index, frame in enumerate(frames):
                frame.convert("RGB").save(root / f"f{index:03d}.png")
            target = root / "out.mp4"
            subprocess.run(
                [
                    ffmpeg, "-y", "-framerate", "12",
                    "-i", str(root / "f%03d.png"),
                    "-vf", video_scale(frames[0].size),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
                    "-movflags", "+faststart", "-an", str(target),
                ],
                check=False,
                capture_output=True,
                timeout=14,
            )
            if target.is_file() and target.stat().st_size:
                return target.read_bytes()
    except (OSError, subprocess.TimeoutExpired):
        return b""
    return b""


def execute(source):
    global SCREEN, STAGES
    SCREEN = None
    STAGES = []
    install_pygame()
    install_turtle()
    import builtins
    allowed = {"math", "random", "colorsys", "turtle", "stage", "time", "pygame"}
    real_import = builtins.__import__

    def guarded_import(name, globals=None, locals=None, fromlist=(), level=0):
        if name.split(".")[0] not in allowed:
            raise ImportError(f"这里不能用 {name.split('.')[0]}")
        return real_import(name, globals, locals, fromlist, level)

    safe_names = [
        "abs", "all", "any", "bin", "bool", "callable", "chr", "classmethod", "dict",
        "divmod", "enumerate", "filter", "float", "format", "hasattr", "hex", "id",
        "int", "isinstance", "issubclass", "iter", "len", "list", "map", "max", "min",
        "next", "object", "oct", "ord", "pow", "print", "property", "range", "repr",
        "reversed", "round", "set", "slice", "sorted", "staticmethod", "str", "sum",
        "super", "tuple", "type", "zip", "__build_class__",
        "Exception", "StopIteration", "ValueError", "TypeError", "RuntimeError",
        "IndexError", "KeyError", "AttributeError", "ZeroDivisionError",
        "NotImplementedError", "AssertionError", "NameError", "OverflowError",
        "True", "False", "None",
    ]
    safe = {}
    for name in safe_names:
        if name in ("True", "False", "None"):
            safe[name] = {"True": True, "False": False, "None": None}[name]
        else:
            safe[name] = getattr(builtins, name)
    safe["__import__"] = guarded_import
    stdout = io.StringIO()
    old_stdout = sys.stdout
    sys.stdout = stdout
    try:
        exec(compile(source, "<代码心动>", "exec"), {"__builtins__": safe, "__name__": "__main__"})
    except SystemExit:
        pass
    finally:
        sys.stdout = old_stdout
    text = stdout.getvalue()[:4000]
    frames = list(PY_FRAMES)
    if not frames:
        for stage in STAGES:
            frames = stage.frames or [stage.image]
    if not frames and SCREEN is not None and (SCREEN.frames or SCREEN.dirty):
        SCREEN.snapshot()
        frames = SCREEN.frames or [SCREEN.image]
    gif = gif_bytes(frames)
    film = mp4_bytes(frames)
    return {
        "ok": True,
        "text": text,
        "gif": base64.b64encode(gif).decode("ascii") if gif else "",
        "mp4": base64.b64encode(film).decode("ascii") if film else "",
    }


FORBIDDEN = (
    "__subclasses__", "__globals__", "__builtins__", "__import__", "__mro__",
    "import os", "import sys", "import subprocess", "import socket", "import shutil",
    "import pathlib", "import ctypes", "from os", "from sys", "from subprocess",
    "from pathlib", "from socket", "open(", "exec(", "eval(", "compile(",
)


def reject_source(source):
    if not source.strip():
        raise RuntimeError("先写一点代码。")
    if len(source) > MAX_SOURCE:
        raise RuntimeError("代码太长了。")
    lowered = source.lower()
    for word in FORBIDDEN:
        if word.lower() in lowered:
            raise RuntimeError("这段代码不能读写文件，也不能调用系统。")


def run_code(source):
    reject_source(source)
    if not RUN_LOCK.acquire(blocking=False):
        raise RuntimeError("有人正在运行，等几秒再试。")
    try:
        with tempfile.TemporaryDirectory() as folder:
            env = os.environ.copy()
            env["SDL_VIDEODRIVER"] = "dummy"
            env["SDL_AUDIODRIVER"] = "dummy"
            env["PYGAME_HIDE_SUPPORT_PROMPT"] = "1"
            proc = subprocess.Popen(
                [sys.executable, "-B", "-X", "utf8", str(HERE), "--run"],
                creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0),
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                cwd=folder,
                env=env,
            )
            try:
                out, err = proc.communicate(source.encode("utf-8"), timeout=22)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.communicate()
                raise RuntimeError("这段跑得太久，已经停掉。")
        if proc.returncode != 0:
            detail = err.decode("utf-8", "replace").strip().splitlines()
            raise RuntimeError(detail[-1] if detail else "这段没有跑起来。")
        try:
            payload = json.loads(out.decode("utf-8"))
        except (json.JSONDecodeError,UnicodeDecodeError) as error:
            raise RuntimeError("这段没有跑起来。") from error
        if not payload.get("ok"):
            raise RuntimeError(payload.get("message") or "这段没有跑起来。")
        return {
            "text": payload.get("text") or "",
            "gif": payload.get("gif") or "",
            "mp4": payload.get("mp4") or "",
        }
    finally:
        RUN_LOCK.release()


def child_main():
    try:
        source = sys.stdin.buffer.read(MAX_SOURCE * 4 + 1).decode("utf-8")
        if len(source) > MAX_SOURCE:
            raise RuntimeError("代码太长了。")
        result = execute(source)
    except SyntaxError as error:
        result = {"ok": False, "message": f"这行写错了：{error.lineno}"}
    except Exception as error:
        message = str(error).strip() or "这段没有跑起来。"
        if message.startswith("Traceback"):
            message = "这段没有跑起来。"
        result = {"ok": False, "message": message[:180]}
        traceback.print_exc(file=sys.stderr)
    sys.stdout.buffer.write(json.dumps(result, ensure_ascii=False).encode("utf-8"))


EXAMPLES = [
    {
        "id": "code-romance",
        "title": "代码浪漫",
        "title_en": "Code romance",
        "hint": "抖音那种粒子爱心，懂的人懂",
        "hint_en": "The particle heart from those short videos",
        "source": """import math
import random
from stage import Stage

random.seed(11)

def heart_point(turn):
    x = 16 * math.sin(turn) ** 3
    y = 13 * math.cos(turn) - 5 * math.cos(2 * turn) - 2 * math.cos(3 * turn) - math.cos(4 * turn)
    return x, y

edge = []
fill = []
halo = []
for deg in range(0, 360):
    turn = math.radians(deg)
    x, y = heart_point(turn)
    edge.append((x, y, deg))
    for layer in range(4):
        shrink = random.uniform(0.08, 0.92)
        fill.append((x * shrink, y * shrink, deg + layer))
for index in range(80):
    turn = random.random() * math.tau
    x, y = heart_point(turn)
    halo.append((x * random.uniform(1.05, 1.35), y * random.uniform(1.05, 1.35), index))

stage = Stage("#050308")
for frame in range(36):
    stage.clear("#050308")
    beat = 1 + 0.09 * math.sin(frame / 2.3)
    stage.glow(270, 560, int(150 * beat), "#ff2d6a")
    for x, y, index in halo:
        sway = 0.35 * math.sin(frame / 3 + index)
        stage.circle(270 + (x + sway) * 12 * beat, 560 - (y + sway) * 12 * beat, 1.3, "#ff8ab3")
    for x, y, index in fill:
        twinkle = 0.15 * math.sin(frame + index)
        stage.circle(270 + (x + twinkle) * 11.2 * beat, 560 - y * 11.2 * beat, 1.5, "#ff4d86")
    for x, y, index in edge:
        spark = 0.12 * math.sin(frame * 1.4 + index)
        stage.circle(270 + x * 11.6 * beat, 560 - (y + spark) * 11.6 * beat, 2.2, "#ffe4ef")
    stage.text(270, 148, "代码敲出来的浪漫", "#ffd6e6", 34, center=True)
    stage.text(270, 520, "懂的人懂", "#fff8fb", 40, center=True)
    stage.next()
""",
    },
    {
        "id": "beat",
        "title": "跳动的爱心",
        "title_en": "Beating heart",
        "hint": "竖屏爱心，适合发抖音",
        "hint_en": "A vertical heart for a short video",
        "source": """import math
from stage import Stage

stage = Stage("#2a1024", "#120814")
for frame in range(36):
    stage.sky("#2a1024", "#120814")
    pulse = 1 + 0.07 * math.sin(frame / 2.2)
    stage.glow(270, 520, int(190 * pulse), "#e24b4b")
    stage.heart(270, 540, 13 * pulse, "#e24b4b")
    stage.heart(270, 540, 8 * pulse, "#ff8aa8")
    stage.text(270, 150, "心动", "#fff4f6", 72, center=True)
    stage.text(270, 240, "遇见你的那天", "#f2c1cc", 28, center=True)
    stage.next()
""",
    },
    {
        "id": "pygame-heart",
        "title": "pygame 爱心",
        "title_en": "pygame heart",
        "hint": "用 pygame 画一颗跳动的心",
        "hint_en": "A beating heart drawn with pygame",
        "source": """import math
import pygame

pygame.init()
screen = pygame.display.set_mode((540, 960))
font = pygame.font.SysFont("microsoftyahei", 64)
for frame in range(36):
    screen.fill((26, 16, 36))
    pulse = 1 + 0.08 * math.sin(frame / 2.2)
    points = []
    for deg in range(0, 360, 6):
        turn = math.radians(deg)
        px = 16 * math.sin(turn) ** 3
        py = 13 * math.cos(turn) - 5 * math.cos(2 * turn) - 2 * math.cos(3 * turn) - math.cos(4 * turn)
        points.append((270 + px * 12 * pulse, 540 - py * 12 * pulse))
    pygame.draw.polygon(screen, (226, 75, 75), points)
    words = font.render("pygame", True, (255, 244, 246))
    screen.blit(words, words.get_rect(center=(270, 180)))
    pygame.display.flip()
pygame.quit()
""",
    },
    {
        "id": "turtle-heart",
        "title": "海龟爱心",
        "title_en": "Turtle heart",
        "hint": "海龟画笔填出一个大爱心",
        "hint_en": "A filled heart drawn with turtle",
        "source": """import turtle

turtle.bgcolor("#1a1020")
pen = turtle.Turtle()
pen.speed(0)
pen.hideturtle()
pen.penup()
pen.goto(0, 300)
pen.color("#fff4f6")
pen.write("爱心", align="center", font=("msyh", 54, "normal"))
pen.goto(0, -180)
pen.pendown()
pen.color("#e24b4b", "#e24b4b")
pen.begin_fill()
pen.left(140)
pen.forward(190)
pen.circle(-100, 200)
pen.setheading(60)
pen.circle(-100, 200)
pen.forward(190)
pen.end_fill()
turtle.done()
""",
    },
    {
        "id": "ascii-heart",
        "title": "字符爱心",
        "title_en": "Heart in text",
        "hint": "用字符打印一颗心",
        "hint_en": "Print a heart with characters",
        "source": """rows = []
for y in range(14, -15, -1):
    line = []
    for x in range(-30, 30):
        a = x * 0.045
        b = y * 0.1
        if (a * a + b * b - 1) ** 3 - a * a * b ** 3 <= 0:
            line.append("♥")
        else:
            line.append(" ")
    rows.append("".join(line))
print("\\n".join(rows))
""",
    },
    {
        "id": "tree",
        "title": "圣诞树",
        "title_en": "Christmas tree",
        "hint": "竖屏圣诞树，灯会轮流亮",
        "hint_en": "A tall tree with blinking lights",
        "source": """from stage import Stage

stage = Stage("#071820", "#123044")
lights = [(210, 300), (330, 320), (180, 430), (360, 450), (250, 520), (310, 560), (200, 640), (340, 660), (270, 720)]
colors = ["#e24b4b", "#f2c14e", "#7ec8e3", "#fff4f6"]
for frame in range(36):
    stage.sky("#071820", "#123044")
    stage.text(270, 70, "圣诞快乐", "#fff4f6", 42, center=True)
    stage.polygon([(270, 210), (150, 400), (390, 400)], "#1f8a4c")
    stage.polygon([(270, 340), (120, 560), (420, 560)], "#187a40")
    stage.polygon([(270, 480), (90, 760), (450, 760)], "#146838")
    stage.rect(244, 760, 52, 90, "#8a5a2b")
    stage.glow(270, 188, 36, "#f2c14e")
    stage.star(270, 176, 22, "#f2c14e")
    for index, (x, y) in enumerate(lights):
        if (index + frame) % 3:
            stage.glow(x, y, 16, colors[(index + frame) % 4])
            stage.circle(x, y, 7, colors[(index + frame) % 4])
    stage.next()
""",
    },
    {
        "id": "snow",
        "title": "落雪",
        "title_en": "Snow",
        "hint": "夜空里飘着大雪",
        "hint_en": "Snow falling through a tall night",
        "source": """import random
from stage import Stage, HEIGHT, WIDTH

stage = Stage("#102838", "#071018")
flakes = [[random.randint(0, WIDTH), random.randint(0, HEIGHT), random.choice((2, 3, 4, 6))] for _ in range(70)]
for _ in range(36):
    stage.sky("#163044", "#071018")
    stage.glow(400, 150, 70, "#f7fbfe")
    stage.circle(400, 150, 28, "#f7fbfe")
    for flake in flakes:
        flake[1] += flake[2] + 1
        flake[0] += 0.4
        if flake[1] > HEIGHT:
            flake[1] = -8
            flake[0] = random.randint(0, WIDTH)
        stage.circle(flake[0], flake[1], flake[2], "#f7fbfe")
    stage.next()
""",
    },
    {
        "id": "fireworks",
        "title": "烟花",
        "title_en": "Fireworks",
        "hint": "竖屏夜空里炸开烟花",
        "hint_en": "Bursts in a vertical night sky",
        "source": """import math
import random
from stage import Stage

stage = Stage("#120818", "#071018")
bursts = []
palette = ["#e24b4b", "#f2c14e", "#7ec8e3", "#fff4f6", "#f08a24", "#e25b8c"]
for frame in range(36):
    if frame % 9 == 0:
        color = palette[frame // 9 % len(palette)]
        origin = (random.randint(120, 420), random.randint(180, 520))
        sparks = []
        for index in range(20):
            ang = index * math.pi * 2 / 20
            speed = 4.2
            sparks.append([origin[0], origin[1], math.cos(ang) * speed, math.sin(ang) * speed, color, 12])
        bursts.append(sparks)
    stage.sky("#120818", "#071018")
    stage.text(270, 70, "一起看烟花", "#fff4f6", 36, center=True)
    alive = []
    for sparks in bursts:
        left = []
        for spark in sparks:
            spark[0] += spark[2]
            spark[1] += spark[3]
            spark[3] += 0.08
            spark[5] -= 1
            if spark[5] > 0:
                stage.glow(spark[0], spark[1], 14, spark[4])
                stage.circle(spark[0], spark[1], 3, spark[4])
                left.append(spark)
        if left:
            alive.append(left)
    bursts = alive
    stage.next()
""",
    },
    {
        "id": "meteors",
        "title": "流星",
        "title_en": "Meteors",
        "hint": "几道流星划过竖屏",
        "hint_en": "Meteors crossing a tall sky",
        "source": """import random
from stage import Stage, HEIGHT

stage = Stage("#071018", "#14283a")
drops = [[random.randint(80, 700), random.randint(-200, 200)] for _ in range(12)]
for frame in range(36):
    stage.sky("#071018", "#14283a")
    stage.text(270, 80, "许个愿", "#fff4f6", 40, center=True)
    for drop in drops:
        drop[0] -= 10
        drop[1] += 16
        if drop[1] > HEIGHT + 40:
            drop[0] = random.randint(200, 760)
            drop[1] = random.randint(-180, 0)
        stage.line(drop[0], drop[1], drop[0] + 46, drop[1] - 72, "#d5e6f2", 3)
        stage.circle(drop[0], drop[1], 3, "#fff4f6")
    stage.next()
""",
    },
    {
        "id": "rose",
        "title": "玫瑰线",
        "title_en": "Rose curve",
        "hint": "一朵慢慢转开的玫瑰线",
        "hint_en": "A spinning rose curve",
        "source": """import math
from stage import Stage

stage = Stage("#2a1024", "#120814")
for frame in range(36):
    stage.sky("#2a1024", "#120814")
    stage.text(270, 90, "送你一朵", "#fff4f6", 40, center=True)
    points = []
    turn = frame * 0.08
    for deg in range(0, 361, 2):
        t = math.radians(deg)
        radius = 180 * math.cos(4 * t + turn)
        points.append((270 + radius * math.cos(t), 520 + radius * math.sin(t)))
    stage.glow(270, 520, 40, "#e24b4b")
    stage.line_strip(points, "#ff8aa8", 3)
    stage.next()
""",
    },
    {
        "id": "solar",
        "title": "太阳系",
        "title_en": "Solar system",
        "hint": "星球绕着太阳转",
        "hint_en": "Planets around a sun",
        "source": """import math
from stage import Stage

stage = Stage("#071018", "#142033")
planets = [(70, 8, "#7ec8e3", 0.28), (120, 12, "#e2b15a", 0.18), (180, 10, "#e24b4b", 0.12), (230, 7, "#fff4f6", 0.09)]
for frame in range(36):
    stage.sky("#071018", "#142033")
    stage.glow(270, 500, 70, "#f2c14e")
    stage.circle(270, 500, 28, "#f2c14e")
    for index, (orbit, radius, color, speed) in enumerate(planets):
        ang = frame * speed + index
        x = 270 + math.cos(ang) * orbit
        y = 500 + math.sin(ang) * orbit * 0.55
        stage.circle(x, y, radius, color)
    stage.next()
""",
    },
    {
        "id": "bounce",
        "title": "弹跳球",
        "title_en": "Bouncing balls",
        "hint": "三个球在竖屏里弹",
        "hint_en": "Three balls in a tall frame",
        "source": """from stage import Stage, HEIGHT, WIDTH

stage = Stage("#102838", "#071018")
balls = [[120, 180, 7, 9, "#e24b4b"], [280, 640, -8, 7, "#f2c14e"], [400, 300, 6, -8, "#7ec8e3"]]
for _ in range(36):
    stage.sky("#102838", "#071018")
    for ball in balls:
        ball[0] += ball[2]
        ball[1] += ball[3]
        if ball[0] < 36 or ball[0] > WIDTH - 36:
            ball[2] *= -1
        if ball[1] < 36 or ball[1] > HEIGHT - 36:
            ball[3] *= -1
        stage.glow(ball[0], ball[1], 36, ball[4])
        stage.circle(ball[0], ball[1], 22, ball[4])
    stage.next()
""",
    },
    {
        "id": "stars",
        "title": "闪烁星空",
        "title_en": "Twinkling stars",
        "hint": "星星一明一暗",
        "hint_en": "Stars fading in and out",
        "source": """import math
import random
from stage import Stage, HEIGHT, WIDTH

stage = Stage("#071018", "#14283a")
stars = [(random.randint(16, WIDTH - 16), random.randint(16, HEIGHT - 16), random.random()) for _ in range(80)]
for frame in range(36):
    stage.sky("#071018", "#14283a")
    stage.text(270, 80, "星空", "#fff4f6", 48, center=True)
    for x, y, phase in stars:
        bright = 0.35 + 0.65 * abs(math.sin(frame * 0.4 + phase * 6))
        color = (int(210 * bright), int(224 * bright), int(242 * bright))
        stage.circle(x, y, 2 if bright < 0.7 else 4, color)
    stage.next()
""",
    },
    {
        "id": "clock",
        "title": "时钟",
        "title_en": "Clock",
        "hint": "秒针转一圈",
        "hint_en": "A second hand going around",
        "source": """import math
from stage import Stage

stage = Stage("#102838", "#071018")
for frame in range(36):
    stage.sky("#102838", "#071018")
    stage.text(270, 120, "这一秒", "#fff4f6", 42, center=True)
    stage.circle(270, 520, 150, None, "#fff4f6", 6)
    stage.circle(270, 520, 8, "#e24b4b")
    ang = math.radians(-90 + frame * 10)
    stage.line(270, 520, 270 + math.cos(ang) * 118, 520 + math.sin(ang) * 118, "#f2c14e", 6)
    stage.next()
""",
    },
    {
        "id": "dna",
        "title": "双螺旋",
        "title_en": "Double helix",
        "hint": "两条链从上面转到下面",
        "hint_en": "Two strands twisting down the frame",
        "source": """import math
from stage import Stage

stage = Stage("#0e1c28", "#142033")
for frame in range(36):
    stage.sky("#0e1c28", "#142033")
    stage.text(270, 60, "在一起", "#fff4f6", 40, center=True)
    for index in range(22):
        y = 150 + index * 34
        shift = math.sin(index * 0.45 + frame * 0.25)
        x1 = 270 + shift * 90
        x2 = 270 - shift * 90
        stage.line(x1, y, x2, y, "#5a7386", 3)
        stage.circle(x1, y, 8, "#e24b4b")
        stage.circle(x2, y, 8, "#7ec8e3")
    stage.next()
""",
    },
    {
        "id": "rainbow",
        "title": "彩虹圈",
        "title_en": "Rainbow rings",
        "hint": "七色圈一圈圈扩开",
        "hint_en": "Seven colors expanding",
        "source": """from stage import Stage

stage = Stage("#0e1c28", "#142033")
colors = ["#e24b4b", "#f08a24", "#f2c14e", "#2f9d62", "#2f86c6", "#4b57c8", "#8a4de0"]
for frame in range(36):
    stage.sky("#0e1c28", "#142033")
    for index, color in enumerate(colors):
        radius = 30 + ((frame * 10 + index * 28) % 220)
        stage.circle(270, 500, radius, None, color, 8)
    stage.next()
""",
    },
    {
        "id": "note",
        "title": "告白",
        "title_en": "A note",
        "hint": "字一个一个出现",
        "hint_en": "The words appear one by one",
        "source": """import math
from stage import Stage

stage = Stage("#2a1024", "#120814")
words = ["我", "喜", "欢", "你"]
for frame in range(36):
    stage.sky("#2a1024", "#120814")
    stage.glow(270, 620, 160, "#e24b4b")
    stage.heart(270, 640, 10 + math.sin(frame / 3) * 0.4, "#e24b4b")
    shown = "".join(words[: frame // 8 + 1])
    stage.text(270, 160, shown, "#fff4f6", 72, center=True)
    stage.next()
""",
    },
]

if __name__ != "__main__":
    from code_scenes import refresh_examples

    refresh_examples(EXAMPLES)

if __name__ == "__main__":
    if "--run" in sys.argv:
        child_main()
