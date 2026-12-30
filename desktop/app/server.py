"""本地工作台和公开分享页解析。只监听本机。"""

import cgi
import contextlib
import http.client
import codebox
import share_parser
import phone
import studio
import harvest
import hashlib
import io
import ipaddress
import json
import re
import logging
import math
import os
import secrets
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import traceback
from datetime import datetime, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from logging.handlers import RotatingFileHandler
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

ROOT = Path(__file__).resolve().parent
DATA_ROOT = Path(os.environ.get("WANWAN_DATA_DIR", str(ROOT / "data"))).resolve()
DB_PATH = DATA_ROOT / "app.db"
LOG_PATH = DATA_ROOT / "server.log"
def public_share(text):
    return share_parser.parse(text,OPENER,public_http_url)


HOST = "127.0.0.1"
PORT = int(os.environ.get("WANWAN_PORT", "8765"))
LOCAL_CODE_ENABLED = os.environ.get("WANWAN_TRUST_LOCAL_CODE") == "1"
PUBLIC_FILES = {"/hub.js", "/hub.css", "/locale.js", "/experience.js", "/experience.css", "/studio.css", "/studio.js", "/coast.svg", "/mark.svg", "/", "/index.html", "/admin.html", "/code.html", "/styles.css", "/app.js", "/dayu.png"}
SETUP_LOCK = threading.Lock()
PUBLIC_FILES.update({"/harvest.js","/harvest.css","/workbench.css"})
DB_LOCK = threading.Lock()
LOGIN_CODES = {}
SESSION_NAME = "wanwan_studio" if (ROOT.parent / "share-edition").is_file() else "session"


def log_safe(value):
    value = re.sub(r"(?i)\b(password|token|xsec_token|api_key|invite|cookie|authorization)\s*[:=]\s*[^\s,;]+", "[已隐藏]", value or "")
    return re.sub(r"(?i)(?:https?://|/api/|/setup\?|/share\?)\S+", "[链接已隐藏]", value or "")
DEFAULT_SETTINGS = {
    "daily_quota": "30",
    "announcement": "",
    "show_image": "1",
    "show_video": "1",
    "show_audio": "1",
    "show_link": "1",
    "show_couple": "1",
    "show_code": "1",
}


def setup_logging():
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("wanwan")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    logger.propagate = False
    formatter = logging.Formatter("%(asctime)s %(levelname)s %(message)s", "%Y-%m-%d %H:%M:%S")
    file_handler = RotatingFileHandler(LOG_PATH, maxBytes=2_000_000, backupCount=3, encoding="utf-8")
    file_handler.setFormatter(formatter)
    stream = logging.StreamHandler(sys.__stdout__)
    stream.setFormatter(formatter)
    logger.addHandler(file_handler)
    logger.addHandler(stream)
    return logger


LOG = setup_logging()


def log_crash(kind, exc_type, exc, tb):
    LOG.error("%s\n%s", kind, "".join(traceback.format_exception(exc_type, exc, tb)))


def _excepthook(exc_type, exc, tb):
    log_crash("未捕获异常", exc_type, exc, tb)


def _thread_excepthook(args):
    log_crash("线程异常", args.exc_type, args.exc_value, args.exc_traceback)


sys.excepthook = _excepthook
threading.excepthook = _thread_excepthook


def safe_name(name):
    cleaned = "".join(ch for ch in (name or "") if ch not in '\\/:*?"<>|\r\n\t')
    return (cleaned.strip() or "media")[:80]


SLIM_LIMIT = 7 * 1024 * 1024


def media_bucket(name, content_type):
    lower = (name or "").lower()
    kind = (content_type or "").split(";", 1)[0].lower()
    if kind.startswith("audio/") or lower.endswith((".mp3", ".wav", ".flac", ".ogg", ".m4a", ".aac", ".opus")):
        return "audio"
    if kind.startswith("image/") or lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif")):
        return "image"
    return "video"


def shrink_media(data, name, content_type):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("超过 8MB 的文件免费接口收不了，而这台电脑还没装压缩组件。")
    bucket = media_bucket(name, content_type)
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "in"
        if isinstance(data, tuple):
            stream, remaining = data
            with src.open("wb") as output:
                while remaining:
                    block = stream.read(min(remaining, 1024 * 1024))
                    if not block:
                        raise RuntimeError("文件上传不完整，请重试")
                    output.write(block)
                    remaining -= len(block)
        else:
            src.write_bytes(data)
        out = Path(folder) / {"audio": "out.mp3", "image": "out.jpg", "video": "out.mp4"}[bucket]
        encode_media(ffmpeg, src, out, bucket, aggressive=False)
        if out.exists() and out.stat().st_size > SLIM_LIMIT:
            encode_media(ffmpeg, src, out, bucket, aggressive=True)
        if not out.exists() or out.stat().st_size == 0:
            raise RuntimeError("压缩失败，换一个文件再试。")
        if out.stat().st_size > SLIM_LIMIT:
            raise RuntimeError("压完还是超过 8MB。请先把视频剪短一点。")
        mime = {"audio": "audio/mpeg", "image": "image/jpeg", "video": "video/mp4"}[bucket]
        return out.read_bytes(), mime


def encode_media(ffmpeg, src, out, bucket, aggressive):
    if bucket == "audio":
        plans = [["-c:a", "libmp3lame", "-b:a", "64k" if aggressive else "128k"]]
    elif bucket == "image":
        width = "960" if aggressive else "1600"
        quality = "10" if aggressive else "6"
        plans = [["-vf", f"scale='min({width},iw)':-2", "-q:v", quality]]
    else:
        width = "854" if aggressive else "1280"
        crf = "34" if aggressive else "28"
        audio = "64k" if aggressive else "96k"
        plans = [
            ["-vf", f"scale='min({width},iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", crf, "-c:a", "aac", "-b:a", audio, "-movflags", "+faststart"],
            ["-vf", f"scale='min({width},iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", crf, "-an", "-movflags", "+faststart"],
        ]
    last = None
    for args in plans:
        last = subprocess.run(
            [ffmpeg, "-nostdin", "-loglevel", "error", "-y", "-i", str(src), *args, str(out)],
            capture_output=True,
            timeout=180,
        )
        if last.returncode == 0 and out.exists() and out.stat().st_size > 0:
            return
    raise RuntimeError("压缩失败，换一个文件再试。")


def enhance_video(data, level):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，视频画质增强做不了。")
    plans = {
        "light": ("unsharp=5:5:0.45:3:3:0.0", "20", "veryfast", "128k", 180),
        "sharp": ("hqdn3d=1.5:1:2:1,unsharp=5:5:0.8:3:3:0.0", "18", "veryfast", "160k", 300),
        "medium": ("hqdn3d=2:1.5:3:2,cas=0.45,unsharp=5:5:0.55:3:3:0.0", "18", "veryfast", "160k", 300),
        "upscale": ("hqdn3d=1.5:1:2:1,scale='min(1920,iw*2)':-2:flags=lanczos,unsharp=5:5:0.7:3:3:0.0", "18", "veryfast", "160k", 300),
        "strong": ("hqdn3d=3:2:4:3,scale='min(1920,iw*2)':-2:flags=lanczos,cas=0.7,unsharp=5:5:0.7:3:3:0.0,eq=contrast=1.06:saturation=1.05", "16", "fast", "192k", 480),
        "max": ("hqdn3d=4:3:6:4,scale='max(2,2*trunc(iw*min(2,2560/max(iw,ih))/2))':'max(2,2*trunc(ih*min(2,2560/max(iw,ih))/2))':flags=lanczos,cas=0.9,unsharp=5:5:0.65:3:3:0.0,eq=contrast=1.12:saturation=1.1", "14", "medium", "192k", 600),
    }
    video_filter, crf, preset, audio_rate, timeout = plans.get(level, plans["max"])
    last = None
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "in.bin"
        out = Path(folder) / "out.mp4"
        src.write_bytes(data)
        for audio in (["-c:a", "aac", "-b:a", audio_rate], ["-an"]):
            last = subprocess.run(
                [
                    ffmpeg, "-y", "-i", str(src),
                    "-vf", video_filter,
                    "-c:v", "libx264", "-preset", preset, "-crf", crf,
                    *audio,
                    "-movflags", "+faststart",
                    str(out),
                ],
                capture_output=True,
                timeout=timeout,
            )
            if last.returncode == 0 and out.exists() and out.stat().st_size > 0:
                return out.read_bytes()
    detail = ""
    if last and last.stderr:
        detail = last.stderr.decode("utf-8", "replace")[-240:]
    LOG.warning("视频增强失败 %s", detail)
    raise RuntimeError("增强失败，换一个视频再试。")


def make_gif(data, name, fps, width, seconds):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，转 GIF 做不了。")
    image = media_bucket(name, "") == "image"
    fps = fps if fps in ("8", "12", "15") else "12"
    allowed = ("0", "320", "480", "640", "720", "960")
    width = width if width in allowed else ("0" if image else "480")
    if not image and width == "0":
        width = "480"
    try:
        seconds = int(seconds)
    except (TypeError, ValueError):
        seconds = 6
    use_source_length = seconds == 0
    seconds = 15 if use_source_length else min(max(seconds, 1), 15)
    if image:
        cap = "1280" if width == "0" else width
        scale = f"scale='min({cap},iw)':-2:flags=lanczos"
        vf = f"{scale},split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3"
        command = [ffmpeg, "-y", "-i"]
        timeout = 90
    else:
        scale = f"scale='min({width},iw)':-2:flags=lanczos"
        vf = (
            f"fps={fps},{scale},split[s0][s1];"
            "[s0]palettegen=stats_mode=diff:max_colors=128[p];"
            "[s1][p]paletteuse=dither=bayer:bayer_scale=3"
        )
        command = [ffmpeg, "-y", "-t", str(seconds), "-i"]
        timeout = 180
    last = None
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "in.bin"
        out = Path(folder) / "out.gif"
        src.write_bytes(data)
        if not image and not use_source_length:
            duration = probe_duration(src)
            if duration is not None and seconds > duration + 0.05:
                raise RuntimeError(f"截取时长超过了原片时长，这段只有 {length_text(duration)}。")
        last = subprocess.run(
            [*command, str(src), "-vf", vf, "-loop", "0", str(out)],
            capture_output=True,
            timeout=timeout,
        )
        if last.returncode == 0 and out.exists() and out.stat().st_size > 0:
            if out.stat().st_size > 40 * 1024 * 1024:
                raise RuntimeError("GIF 超过 40MB。请缩短时长，或把宽度和帧率调低。")
            return out.read_bytes()
    detail = ""
    if last and last.stderr:
        detail = last.stderr.decode("utf-8", "replace")[-240:]
    LOG.warning("转 GIF 失败 %s", detail)
    raise RuntimeError("转 GIF 失败，换一个文件再试。")


def extract_audio(data):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，提取音频做不了。")
    if not data:
        raise RuntimeError("没有拿到文件。")
    if len(data) > 80 * 1024 * 1024:
        raise RuntimeError("单条不超过 80MB。")
    last = None
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "in.bin"
        out = Path(folder) / "out.mp3"
        src.write_bytes(data)
        last = subprocess.run(
            [ffmpeg, "-y", "-i", str(src), "-vn", "-c:a", "libmp3lame", "-q:a", "2", str(out)],
            capture_output=True,
            timeout=180,
        )
        if last.returncode == 0 and out.exists() and out.stat().st_size > 0:
            return out.read_bytes()
    detail = ""
    if last and last.stderr:
        detail = last.stderr.decode("utf-8", "replace")
    if "does not contain any stream" in detail or "matches no streams" in detail:
        raise RuntimeError("这条没有声音。")
    LOG.warning("提取音频失败 %s", detail[-240:])
    raise RuntimeError("没有提取出声音。换一个文件再试。")


def parse_seconds(value):
    text = str(value or "").strip()
    if not text:
        raise RuntimeError("请填写开始和结束时间。")
    try:
        number = float(text)
    except ValueError:
        raise RuntimeError("时间请填秒数，比如 0 和 15。")
    if not math.isfinite(number) or number < 0 or number > 6 * 60 * 60:
        raise RuntimeError("时间要在 0 到 6 小时之间。")
    return number


def length_text(duration):
    rounded = round(float(duration) + 1e-9, 1)
    if abs(rounded - round(rounded)) < 0.05:
        return f"{int(round(rounded))} 秒"
    return f"{rounded:.1f} 秒"


def guard_span(start, end, duration):
    if duration is None:
        return end
    if start >= max(0, duration - 0.05):
        raise RuntimeError(f"开始时间超过了原片时长，这段只有 {length_text(duration)}。")
    if end > duration + 0.05:
        raise RuntimeError(f"结束时间超过了原片时长，这段只有 {length_text(duration)}。")
    return min(end, duration)


def probe_duration(src):
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return None
    last = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(src)],
        capture_output=True,
        text=True,
        timeout=30,
    )
    if last.returncode != 0:
        return None
    try:
        duration = float(last.stdout.strip())
    except ValueError:
        return None
    if not math.isfinite(duration) or duration < 0:
        return None
    return duration


def trim_audio(data, start, end):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，裁剪音频做不了。")
    if not data:
        raise RuntimeError("没有拿到文件。")
    if len(data) > 80 * 1024 * 1024:
        raise RuntimeError("单条不超过 80MB。")
    if end <= start:
        raise RuntimeError("结束时间要大于开始时间。")
    if end - start > 60 * 60:
        raise RuntimeError("一次最多裁 60 分钟。")
    last = None
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "in.bin"
        out = Path(folder) / "out.mp3"
        src.write_bytes(data)
        end = guard_span(start, end, probe_duration(src))
        last = subprocess.run(
            [
                ffmpeg, "-y", "-i", str(src),
                "-ss", f"{start:.3f}", "-t", f"{end - start:.3f}",
                "-vn", "-c:a", "libmp3lame", "-q:a", "2",
                str(out),
            ],
            capture_output=True,
            timeout=180,
        )
        if last.returncode == 0 and out.exists() and out.stat().st_size > 0:
            return out.read_bytes()
    detail = ""
    if last and last.stderr:
        detail = last.stderr.decode("utf-8", "replace")
    if "does not contain any stream" in detail or "matches no streams" in detail:
        raise RuntimeError("这条没有声音。")
    if "Output file is empty" in detail or "nothing was encoded" in detail:
        raise RuntimeError("开始时间超过了原片时长。")
    LOG.warning("裁剪音频失败 %s", detail[-240:])
    raise RuntimeError("没有裁出声音。换一个文件再试。")


def has_video_stream(src):
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return True
    last = subprocess.run(
        [ffprobe, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(src)],
        capture_output=True,
        text=True,
        timeout=30,
    )
    return "video" in (last.stdout or "")


def trim_video(data, start, end):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，截取视频做不了。")
    if not data:
        raise RuntimeError("没有拿到文件。")
    if len(data) > 80 * 1024 * 1024:
        raise RuntimeError("单条不超过 80MB。")
    if end <= start:
        raise RuntimeError("结束时间要大于开始时间。")
    if end - start > 10 * 60:
        raise RuntimeError("一次最多截取 10 分钟。")
    last = None
    with tempfile.TemporaryDirectory() as folder:
        src = Path(folder) / "in.bin"
        out = Path(folder) / "out.mp4"
        src.write_bytes(data)
        if not has_video_stream(src):
            raise RuntimeError("请上传视频。")
        end = guard_span(start, end, probe_duration(src))
        plans = [
            ["-c:a", "aac", "-b:a", "128k"],
            ["-an"],
        ]
        try:
            for audio in plans:
                last = subprocess.run(
                    [
                        ffmpeg, "-y", "-i", str(src),
                        "-ss", f"{start:.3f}", "-t", f"{end - start:.3f}",
                        "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
                        *audio,
                        "-movflags", "+faststart",
                        str(out),
                    ],
                    capture_output=True,
                    timeout=300,
                )
                if last.returncode == 0 and out.exists() and out.stat().st_size > 0:
                    return out.read_bytes()
        except subprocess.TimeoutExpired:
            raise RuntimeError("截取超时。把区间缩短一点再试。")
    detail = ""
    if last and last.stderr:
        detail = last.stderr.decode("utf-8", "replace")
    if "does not contain any stream" in detail or "matches no streams" in detail:
        raise RuntimeError("请上传视频。")
    if "Output file is empty" in detail or "nothing was encoded" in detail:
        raise RuntimeError("开始时间超过了原片时长。")
    LOG.warning("截取视频失败 %s", detail[-240:])
    raise RuntimeError("没有截出片段。换一个文件再试。")


def collage_square(path, size):
    from PIL import Image, ImageOps
    with Image.open(path) as image:
        turned = ImageOps.exif_transpose(image) or image
        return ImageOps.fit(turned.convert("RGB"), (size, size), Image.Resampling.LANCZOS)


def render_collage_grid(paths, layout, gap):
    chosen = paths[: {"one": 1, "four": 4}.get(layout, 9)]
    if not chosen:
        raise RuntimeError("先从相册里选照片。")
    gap = max(0, min(int(gap), 48))
    cols = 1 if layout == "one" or len(chosen) == 1 else (2 if layout == "four" else 3)
    rows = (len(chosen) + cols - 1) // cols
    cell = 720 if cols == 1 else 480
    from PIL import Image
    canvas = Image.new("RGB", (cols * cell + gap * (cols + 1), rows * cell + gap * (rows + 1)), (213, 230, 242))
    for index, path in enumerate(chosen):
        try:
            fitted = collage_square(path, cell)
        except Exception as error:
            raise RuntimeError("有一张照片打不开。") from error
        canvas.paste(fitted, (gap + (index % cols) * (cell + gap), gap + (index // cols) * (cell + gap)))
    buffer = io.BytesIO()
    canvas.save(buffer, "JPEG", quality=86)
    return buffer.getvalue()


def render_collage_reel(media):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，短片做不了。")
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder)
        clips = []
        for index, (path, kind) in enumerate(media[:9]):
            clip = work / f"clip{index}.mp4"
            fit = "scale=720:720:force_original_aspect_ratio=increase,crop=720:720,fps=30,format=yuv420p"
            if kind == "image":
                command = [ffmpeg, "-y", "-loop", "1", "-t", "1.6", "-i", str(path), "-vf", fit, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", str(clip)]
            else:
                command = [ffmpeg, "-y", "-t", "3", "-i", str(path), "-vf", fit, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", str(clip)]
            last = subprocess.run(command, capture_output=True, timeout=120)
            if last.returncode != 0 or not clip.is_file() or clip.stat().st_size == 0:
                raise RuntimeError("短片没有做成")
            clips.append(clip)
        script = work / "list.txt"
        script.write_text("\n".join(f"file '{clip.as_posix()}'" for clip in clips), encoding="utf-8")
        out = work / "out.mp4"
        last = subprocess.run(
            [ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(script), "-c", "copy", "-movflags", "+faststart", str(out)],
            capture_output=True,
            timeout=60,
        )
        if last.returncode != 0 or not out.is_file() or out.stat().st_size == 0:
            raise RuntimeError("短片没有做成")
        data = out.read_bytes()
    if len(data) > 40 * 1024 * 1024:
        raise RuntimeError("短片超过 40MB。请少选几张。")
    return data


MEMORY_LOCK = threading.Lock()
MEMORY_THEMES = {
    "film": ("#151622", "#ffc98f", "#fff1de", "MEMORY FILM"),
    "letter": ("#f7e8e8", "#a24a6b", "#45283d", "LOVE LETTER"),
}


def memory_frame(path, title, theme, number, total):
    from PIL import Image, ImageDraw, ImageOps

    bg, accent, ink, label = MEMORY_THEMES[theme]
    with Image.open(path) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")
        # Contain the photo so portraits, group shots and landscape images stay intact.
        photo = ImageOps.contain(image, (628, 816), Image.Resampling.LANCZOS)
    frame = Image.new("RGB", (720, 1280), bg)
    draw = ImageDraw.Draw(frame)
    draw.rounded_rectangle((24, 24, 695, 1255), radius=25, outline=accent, width=2)
    draw.line((55, 135, 665, 135), fill=accent, width=2)
    draw.text((57, 78), label, font=couple_font(24), fill=accent, anchor="lm")
    draw.text((660, 78), f"{number:02d} / {total:02d}", font=couple_font(24), fill=accent, anchor="rm")
    x, y = (720 - photo.width) // 2, 575 - photo.height // 2
    draw.rectangle((x - 5, y - 5, x + photo.width + 4, y + photo.height + 4), fill=accent)
    frame.paste(photo, (x, y))
    font = couple_font(32)
    lines = [""]
    for character in title:
        if lines[-1] and draw.textlength(lines[-1] + character, font=font) > 607:
            lines.append("")
        lines[-1] += character
    for index, line in enumerate(lines):
        draw.text((360, 1074 + (index - (len(lines) - 1) / 2) * 40), line.strip(),
                  font=font, fill=ink, anchor="mm")
    draw.line((220, 1141, 500, 1141), fill=accent, width=2)
    draw.text((360, 1196), "WANWAN  /  MEMORIES", font=couple_font(22), fill=accent, anchor="mm")
    return frame


def render_memory_reel(media, title, theme):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("这台电脑还没装压缩组件，短片做不了。")
    if not MEMORY_LOCK.acquire(blocking=False):
        raise RuntimeError("有一条回忆短片正在生成，请稍后再试。")
    try:
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            for index, (path, _) in enumerate(media):
                try:
                    memory_frame(path, title, theme, index + 1, len(media)).save(work / f"photo{index:02}.png")
                except (OSError, ValueError) as error:
                    raise RuntimeError(f"第 {index + 1} 张照片打不开。") from error
            # Each still becomes a 2.4-second scene; the whole reel fades in.
            listing = [f"file 'photo{i:02}.png'\nduration 2.4" for i in range(len(media))]
            listing.append(f"file 'photo{len(media) - 1:02}.png'")
            (work / "photos.txt").write_text("\n".join(listing) + "\n", encoding="ascii")
            output = subprocess.run(
                [ffmpeg, "-y", "-nostdin", "-f", "concat", "-safe", "1", "-i", "photos.txt",
                 "-vf", "fps=25,fade=t=in:st=0:d=0.25,format=yuv420p",
                 "-t", f"{len(media) * 2.4:.3f}", "-an", "-c:v", "libx264",
                 "-preset", "veryfast", "-crf", "21", "-movflags", "+faststart", "memory.mp4"],
                cwd=work, capture_output=True, timeout=90,
            )
            video = work / "memory.mp4"
            if output.returncode or not video.is_file() or not video.stat().st_size:
                LOG.warning("回忆成片失败：%s", output.stderr.decode("utf-8", "replace")[-240:])
                raise RuntimeError("短片没有做成")
            if video.stat().st_size > 40 * 1024 * 1024:
                raise RuntimeError("短片超过 40MB。请少选几张。")
            return video.read_bytes()
    finally:
        MEMORY_LOCK.release()


def enhanced_name(name, ext):
    stem = Path(name or "media").stem
    stem = "".join(ch for ch in stem if ch not in '\\/:*?"<>|\r\n\t').strip() or "media"
    suffix = f"-增强{ext}"
    return f"{stem[: max(1, 80 - len(suffix))]}{suffix}"


def find_output_url(node):
    if isinstance(node, dict):
        for key in ("url", "download_url"):
            value = node.get(key)
            if isinstance(value, str) and "/output" in value:
                return value
        for value in node.values():
            found = find_output_url(value)
            if found:
                return found
    elif isinstance(node, list):
        for item in node:
            found = find_output_url(item)
            if found:
                return found
    return ""


def clever_json(url, data=None, headers=None, timeout=120):
    request = Request(
        url,
        data=data,
        headers=headers or {"User-Agent": "Mozilla/5.0", "Accept": "application/json"},
        method="POST" if data is not None else "GET",
    )
    try:
        with urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        raw = error.read().decode("utf-8", "replace")
        message = ""
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            payload = {}
        if isinstance(payload, dict):
            err = payload.get("error") or {}
            message = err.get("message") if isinstance(err, dict) else ""
            message = message or payload.get("message") or ""
        raise RuntimeError(message or "图片增强失败，过一会儿再试。") from error


def enhance_image(data, name, level):
    plans = {"quality": ("quality", "4"), "fast2": ("fast", "2"), "fast4": ("fast", "4")}
    model, scale = plans.get(level, plans["quality"])
    filename = "upload.jpg"
    content_type = "image/jpeg"
    lower = (name or "").lower()
    if len(data) > SLIM_LIMIT:
        data, _mime = shrink_media(data, name, "image/jpeg")
    elif lower.endswith(".png"):
        filename, content_type = "upload.png", "image/png"
    elif lower.endswith(".webp"):
        filename, content_type = "upload.webp", "image/webp"
    elif lower.endswith(".gif"):
        filename, content_type = "upload.gif", "image/gif"
    boundary = "----wanwan" + secrets.token_hex(8)
    body = b"".join([
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\nContent-Type: {content_type}\r\n\r\n".encode() + data + b"\r\n",
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\n{model}\r\n".encode(),
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"scale\"\r\n\r\n{scale}\r\n".encode(),
        f"--{boundary}--\r\n".encode(),
    ])
    payload = clever_json(
        "https://cleverutils.com/api/v1/tools/upscale-image",
        data=body,
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Accept": "application/json",
        },
        timeout=180,
    )
    current = payload.get("data") or payload
    started = time.time()
    while not find_output_url(current) and current.get("status") not in ("done", "completed", "success", "failed"):
        if not current.get("job_id") or time.time() - started > 360:
            break
        time.sleep(2)
        nxt = clever_json(
            f"https://cleverutils.com/api/v1/jobs/{current['job_id']}",
            timeout=60,
        )
        current = nxt.get("data") or nxt
    if current.get("status") == "failed":
        raise RuntimeError(str(current.get("error") or "图片增强失败，过一会儿再试。"))
    output = find_output_url(current)
    if not output:
        raise RuntimeError("图片增强没有返回成品。")
    request = Request(output, headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=120) as response:
        packed = response.read(ALBUM_FILE_LIMIT + 1)
        mime = response.headers.get("Content-Type") or ""
    if not packed or len(packed) > ALBUM_FILE_LIMIT:
        raise RuntimeError("增强后的文件超过 80MB")
    return packed, mime


def image_suffix(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n"):return ".png"
    if data.startswith(b"\xff\xd8\xff"):return ".jpg"
    if data.startswith(b"RIFF") and data[8:12]==b"WEBP":return ".webp"
    if data.startswith((b"GIF87a",b"GIF89a")):return ".gif"
    if data.startswith(b"BM"):return ".bmp"
    if data[4:12] in (b"ftypavif",b"ftypavis"):return ".avif"
    return ""


def image_extension(data, mime):
    if data.startswith(b"\x89PNG"):
        return ".png"
    if data.startswith(b"\xff\xd8"):
        return ".jpg"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return ".webp"
    if "png" in (mime or ""):
        return ".png"
    if "webp" in (mime or ""):
        return ".webp"
    return ".jpg"


def public_http_url(raw):
    parsed = urlparse(raw)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("只接受 http 或 https 地址")
    host = parsed.hostname.lower().rstrip(".")
    if host in {"localhost"} or host.endswith(".local"):
        raise ValueError("这个地址不能下载")
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror as exc:
        raise ValueError("这个地址解析不了") from exc
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
            or ip.is_unspecified
        ):
            raise ValueError("这个地址不能下载")
    return raw


def referer_for(url):
    host = (urlparse(url).hostname or "").lower()
    if any(part in host for part in ("douyin", "douyinvod", "snssdk", "bytecdn", "byteimg", "365yg", "ixigua")):
        return "https://www.douyin.com/"
    if any(part in host for part in ("xiaohongshu", "xhscdn", "rednote")):
        return "https://www.xiaohongshu.com/"
    if any(part in host for part in ("kuaishou", "gifshow", "kwai", "yximgs", "kwimgs")):
        return "https://www.kuaishou.com/"
    origin = urlparse(url)
    return f"{origin.scheme}://{origin.hostname}/"


def open_public(url, range_header=None):
    target = public_http_url(url)
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        "Referer": referer_for(target),
        "Accept": "*/*",
    }
    if range_header:
        headers["Range"] = range_header
    request = Request(target, headers=headers, method="GET")
    try:
        response = OPENER.open(request, timeout=60)
    except HTTPError as error:
        response = error
    status = getattr(response, "status", None) or response.code
    return response, status


class MediaError(RuntimeError):
    def __init__(self,message,status=502):
        super().__init__(message)
        self.status=status


def checked_media(url,range_header=None,head=False):
    """Verify a response before forwarding its status. Never retry access denials."""
    for attempt in range(2):
        response=None
        try:
            response,status=open_public(url,range_header)
            if status>=400:
                raise MediaError("媒体直链已失效或不可访问，请重新解析。",status)
            mime=(response.headers.get("Content-Type") or "application/octet-stream").split(";")[0].strip().lower()
            if mime.startswith("text/") or mime in ("application/json","application/xhtml+xml","image/svg+xml"):
                raise MediaError("平台返回了网页，未提供可用的媒体文件。")
            first=b"" if head else response.read(32)
            if not head and not first:
                raise EOFError("empty media")
            suffix=image_suffix(first) if status==200 else ""
            if suffix:
                mime="image/"+("jpeg" if suffix==".jpg" else suffix[1:])
            return response,status,mime,first,suffix
        except MediaError:
            if response is not None:response.close()
            raise
        except ValueError as exc:
            if response is not None:response.close()
            raise MediaError("媒体地址不可用。",400) from exc
        except (OSError,EOFError,http.client.HTTPException) as exc:
            if response is not None:response.close()
            if attempt or not isinstance(exc,(EOFError,http.client.IncompleteRead,ConnectionResetError)):
                raise MediaError("读取素材失败，请稍后重新解析。") from exc


def fetch_public_bytes(url,limit):
    response,status,mime,first,_=checked_media(url)
    with response:
        try:
            size=response.headers.get("Content-Length","")
            if size.isdigit() and int(size)>limit:
                raise MediaError("单条不超过 80MB")
            data=first+response.read(max(0,limit+1-len(first)))
        except (OSError,http.client.HTTPException) as exc:
            raise MediaError("读取素材失败，请检查网络后重试。") from exc
    if len(data)>limit:
        raise MediaError("单条不超过 80MB")
    if size.isdigit() and len(data)!=int(size):
        raise MediaError("素材未下载完整，请重新解析后再试。")
    return data


class GuardRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        public_http_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


OPENER = build_opener(GuardRedirect)


def now():
    return datetime.now().replace(microsecond=0).isoformat(sep=" ")


def today():
    return datetime.now().date().isoformat()


def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=5)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=3000")
    return conn


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000).hex()
    return f"{salt}${digest}"


def check_password(password, stored):
    salt = stored.split("$", 1)[0]
    return secrets.compare_digest(hash_password(password, salt), stored)


def init_db(initial_admin_password=None):
    with DB_LOCK:
        conn = connect()
        conn.execute("PRAGMA journal_mode=" + ("DELETE" if os.environ.get("WANWAN_PORTABLE") == "1" else "WAL"))
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                disabled INTEGER NOT NULL DEFAULT 0,
                daily_limit INTEGER,
                created_at TEXT NOT NULL,
                last_login TEXT
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                expires_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS usage (
                user_id INTEGER NOT NULL,
                day TEXT NOT NULL,
                count INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (user_id, day)
            );
            CREATE TABLE IF NOT EXISTS logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                user_name TEXT,
                action TEXT NOT NULL,
                detail TEXT
            );
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                tool TEXT NOT NULL,
                source TEXT,
                text TEXT,
                expires_at TEXT,
                snapshot TEXT
            );
            CREATE TABLE IF NOT EXISTS albums (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                template TEXT NOT NULL DEFAULT 'grid',
                visibility TEXT NOT NULL DEFAULT 'private',
                share_code TEXT,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS couples (
                user_id INTEGER PRIMARY KEY,
                name_a TEXT NOT NULL DEFAULT '',
                name_b TEXT NOT NULL DEFAULT '',
                since TEXT NOT NULL DEFAULT '',
                birthday_a TEXT NOT NULL DEFAULT '',
                birthday_b TEXT NOT NULL DEFAULT '',
                plan_title TEXT NOT NULL DEFAULT '',
                plan_date TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS album_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                album_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                name TEXT NOT NULL,
                kind TEXT NOT NULL,
                stored TEXT NOT NULL
            );
            """
        )
        for key, value in DEFAULT_SETTINGS.items():
            conn.execute("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", (key, value))
        exists = conn.execute("SELECT id FROM users WHERE role = 'admin'").fetchone()
        if not exists:
            if not initial_admin_password:
                conn.close()
                raise RuntimeError("缺少管理员，请恢复完整备份或通过首次设置初始化。")
            conn.execute(
                "INSERT INTO users (name, password_hash, role, created_at) VALUES (?, ?, 'admin', ?)",
                ("管理员", hash_password(initial_admin_password), now()),
            )
        conn.commit()
        columns = {row[1] for row in conn.execute("PRAGMA table_info(history)")}
        if "expires_at" not in columns:
            conn.execute("ALTER TABLE history ADD COLUMN expires_at TEXT")
        if "snapshot" not in columns:
            conn.execute("ALTER TABLE history ADD COLUMN snapshot TEXT")
        album_columns = {row[1] for row in conn.execute("PRAGMA table_info(albums)")}
        if album_columns and "visibility" not in album_columns:
            conn.execute("ALTER TABLE albums ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private'")
        if album_columns and "share_code" not in album_columns:
            conn.execute("ALTER TABLE albums ADD COLUMN share_code TEXT")
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS albums_share_code ON albums(share_code) WHERE share_code IS NOT NULL"
        )
        studio.migrate(conn)
        conn.commit()
        conn.close()


HISTORY_ROOT = DATA_ROOT / "history"
HISTORY_KEEP = 30
ALBUM_ROOT = DATA_ROOT / "albums"
COVER_ROOT = DATA_ROOT / "covers"
ALBUM_FILE_LIMIT = 80 * 1024 * 1024
ALBUM_TEMPLATES = ("grid", "polaroid", "film", "timeline")
ALBUM_VISIBILITY = ("private", "public")
COUPLE_IMAGE_LIMIT = 20 * 1024 * 1024


def parse_day(value):
    try:
        return datetime.strptime(str(value or ""), "%Y-%m-%d").date()
    except ValueError:
        return None


def together_days(since, today=None):
    start = parse_day(since)
    today = today or datetime.now().date()
    if not start or start > today:
        return None
    return (today - start).days + 1


def couple_font(size):
    from PIL import ImageFont
    candidates = [
        Path(r"C:\Windows\Fonts\msyh.ttc"),
        Path(r"C:\Windows\Fonts\msyhbd.ttc"),
        Path(r"C:\Windows\Fonts\simhei.ttf"),
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
        Path("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc"),
    ]
    for path in candidates:
        if path.is_file():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def open_rgb(data):
    from io import BytesIO
    from PIL import Image, ImageOps
    try:
        image = Image.open(BytesIO(data))
        if image.width * image.height > 40000000 or max(image.size) > 20000:
            raise ValueError("Image too large")
        image = ImageOps.exif_transpose(image)
        image.load()
    except Exception as error:
        raise RuntimeError("这张图片打不开。") from error
    return image.convert("RGB")


def cover_box(image, size):
    from PIL import Image, ImageOps
    return ImageOps.fit(image, size, Image.Resampling.LANCZOS)


def paste_round(canvas, image, box, radius):
    from PIL import Image, ImageDraw
    photo = cover_box(image, (box[2] - box[0], box[3] - box[1]))
    mask = Image.new("L", photo.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, photo.size[0], photo.size[1]), radius=radius, fill=255)
    canvas.paste(photo, (box[0], box[1]), mask)


def text_width(draw, text, font):
    box = draw.textbbox((0, 0), text, font=font)
    return box[2] - box[0], box


def fit_line(draw, text, width, start):
    size = start
    while size > 16:
        font = couple_font(size)
        used, box = text_width(draw, text, font)
        if used <= width:
            return font, box
        size -= 2
    font = couple_font(16)
    return font, draw.textbbox((0, 0), text, font=font)


def draw_center(draw, text, y, font, fill, width, box):
    used = box[2] - box[0]
    draw.text(((width - used) / 2, y - box[1]), text, font=font, fill=fill)


def couple_jpeg(image):
    from io import BytesIO
    buffer = BytesIO()
    image.save(buffer, "JPEG", quality=90)
    return buffer.getvalue()


def render_couple(mode, layout, first, second, profile):
    from PIL import Image, ImageDraw
    days = together_days(profile["since"])
    if not days:
        raise RuntimeError("先记下两个人的名字，和在一起的日子。")
    names = f"{profile['name_a']}  ·  {profile['name_b']}"
    headline = f"在一起第 {days} 天"
    sub = profile["since"]
    ink = (26, 51, 68)
    blue = (61, 126, 166)
    muted = (90, 115, 134)
    paper = (228, 238, 245)
    if mode == "stamp":
        image = open_rgb(first)
        image.thumbnail((1920, 1920), Image.Resampling.LANCZOS)
        if image.width < 480 and image.height * 480 <= 1920 * image.width:
            scale = 480 / image.width
            image = image.resize((480, max(1, round(image.height * scale))), Image.Resampling.LANCZOS)
        draw = ImageDraw.Draw(image)
        font, box = fit_line(draw, headline, image.width - 80, max(22, image.width // 22))
        text_w = box[2] - box[0]
        text_h = box[3] - box[1]
        pad_x, pad_y = 22, 14
        left, top = 28, image.height - text_h - pad_y * 2 - 28
        draw.rounded_rectangle(
            (left, top, left + text_w + pad_x * 2, top + text_h + pad_y * 2),
            radius=text_h,
            fill=(255, 255, 255),
        )
        draw.text((left + pad_x, top + pad_y - box[1]), headline, font=font, fill=blue)
        return couple_jpeg(image)
    if mode == "pair":
        if not second:
            raise RuntimeError("再选一张，两张一起拼。")
        left_image = open_rgb(first)
        right_image = open_rgb(second)
        side = layout != "stack"
        canvas = Image.new("RGB", (1800, 1180) if side else (1080, 1860), paper)
        draw = ImageDraw.Draw(canvas)
        if side:
            paste_round(canvas, left_image, (48, 48, 868, 868), 36)
            paste_round(canvas, right_image, (932, 48, 1752, 868), 36)
            name_font, name_box = fit_line(draw, names, 1600, 54)
            day_font, day_box = fit_line(draw, headline, 1600, 42)
            draw_center(draw, names, 920, name_font, ink, 1800, name_box)
            draw_center(draw, headline, 1010, day_font, blue, 1800, day_box)
        else:
            paste_round(canvas, left_image, (64, 48, 1016, 760), 36)
            paste_round(canvas, right_image, (64, 800, 1016, 1512), 36)
            name_font, name_box = fit_line(draw, names, 920, 48)
            day_font, day_box = fit_line(draw, headline, 920, 36)
            draw_center(draw, names, 1570, name_font, ink, 1080, name_box)
            draw_center(draw, headline, 1660, day_font, blue, 1080, day_box)
        return couple_jpeg(canvas)
    wide = layout == "wide"
    canvas = Image.new("RGB", (1600, 1000) if wide else (1080, 1440), paper)
    draw = ImageDraw.Draw(canvas)
    if wide:
        paste_round(canvas, open_rgb(first), (48, 48, 952, 952), 40)
        name_font, name_box = fit_line(draw, names, 560, 48)
        day_font, day_box = fit_line(draw, headline, 560, 64)
        draw.text((1020, 280 - name_box[1]), names, font=name_font, fill=ink)
        draw.text((1020, 420 - day_box[1]), headline, font=day_font, fill=blue)
        sub_font = couple_font(28)
        draw.text((1020, 620), sub, font=sub_font, fill=muted)
    else:
        paste_round(canvas, open_rgb(first), (72, 72, 1008, 1008), 40)
        name_font, name_box = fit_line(draw, names, 900, 48)
        day_font, day_box = fit_line(draw, headline, 900, 72)
        sub_font = couple_font(28)
        draw_center(draw, names, 1060, name_font, ink, 1080, name_box)
        draw_center(draw, headline, 1160, day_font, blue, 1080, day_box)
        sub_box = draw.textbbox((0, 0), sub, font=sub_font)
        draw_center(draw, sub, 1288, sub_font, muted, 1080, sub_box)
    return couple_jpeg(canvas)


def couple_public(row):
    keys = ("name_a", "name_b", "since", "birthday_a", "birthday_b", "plan_title", "plan_date")
    if not row:
        return {key: "" for key in keys}
    return {key: row[key] or "" for key in keys}


def clean_couple(payload):
    name_a = str(payload.get("name_a") or "").strip()[:12]
    name_b = str(payload.get("name_b") or "").strip()[:12]
    since = str(payload.get("since") or "").strip()
    birthday_a = str(payload.get("birthday_a") or "").strip()
    birthday_b = str(payload.get("birthday_b") or "").strip()
    plan_title = str(payload.get("plan_title") or "").strip()[:40]
    plan_date = str(payload.get("plan_date") or "").strip()
    if not name_a or not name_b:
        raise RuntimeError("两个名字都要写。")
    start = parse_day(since)
    if not start:
        raise RuntimeError("在一起的日子要选一个日期。")
    if start > datetime.now().date():
        raise RuntimeError("这一天还没到。")
    for value in (birthday_a, birthday_b, plan_date):
        if value and not parse_day(value):
            raise RuntimeError("日期要按日历来选。")
    if plan_title and not plan_date:
        raise RuntimeError("写下这件事在哪一天。")
    return {
        "name_a": name_a,
        "name_b": name_b,
        "since": since,
        "birthday_a": birthday_a,
        "birthday_b": birthday_b,
        "plan_title": plan_title,
        "plan_date": plan_date,
    }


def history_folder(user_id, item_id=None):
    folder = HISTORY_ROOT / str(int(user_id))
    if item_id is not None:
        folder = folder / str(int(item_id))
    return folder


def history_files(folder):
    if not folder.is_dir():
        return []
    files = []
    for path in sorted(folder.iterdir()):
        if path.is_file():
            files.append({"name": path.name, "size": path.stat().st_size})
    return files


def remove_history_files(user_id, item_id=None):
    folder = history_folder(user_id, item_id)
    if folder.exists():
        shutil.rmtree(folder, ignore_errors=True)


def write_log(conn, name, action, detail=""):
    conn.execute(
        "INSERT INTO logs (created_at, user_name, action, detail) VALUES (?, ?, ?, ?)",
        (now(), (name or "")[:80], action, log_safe(detail)[:500]),
    )


def load_settings(conn):
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    data = dict(DEFAULT_SETTINGS)
    data.update({row["key"]: row["value"] for row in rows})
    return data


def quota_for(conn, user):
    settings = load_settings(conn)
    daily = user["daily_limit"] if user["daily_limit"] else int(settings["daily_quota"] or 30)
    row = conn.execute(
        "SELECT count FROM usage WHERE user_id = ? AND day = ?",
        (user["id"], today()),
    ).fetchone()
    used = row["count"] if row else 0
    return {"used": used, "daily": daily, "remaining": max(daily - used, 0)}


def spend(conn, user):
    quota = quota_for(conn, user)
    if quota["remaining"] <= 0:
        return False, quota
    conn.execute(
        """
        INSERT INTO usage (user_id, day, count) VALUES (?, ?, 1)
        ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1
        """,
        (user["id"], today()),
    )
    return True, quota_for(conn, user)


def refund(conn, user):
    conn.execute(
        "UPDATE usage SET count = MAX(count - 1, 0) WHERE user_id = ? AND day = ?",
        (user["id"], today()),
    )
    return quota_for(conn, user)


def public_user(user, quota):
    return {
        "id": user["id"],
        "name": user["name"],
        "role": user["role"],
        "quota": quota,
    }


def public_settings(settings):
    return {
        "announcement": settings.get("announcement") or "",
        "show_image": settings.get("show_image") != "0",
        "show_video": settings.get("show_video") != "0",
        "show_audio": settings.get("show_audio") != "0",
        "show_link": settings.get("show_link") != "0",
        "show_couple": settings.get("show_couple") != "0",
        "show_code": settings.get("show_code") != "0",
        "daily_quota": int(settings.get("daily_quota") or 30),
    }


def hidden_code_ids(settings):
    known = {item["id"] for item in codebox.EXAMPLES}
    raw = str(settings.get("code_hidden") or "")
    return {part.strip() for part in raw.split(",") if part.strip() in known}


def code_catalog(settings):
    hidden = hidden_code_ids(settings)
    return [
        {"id": item["id"], "title": item["title"], "shown": item["id"] not in hidden}
        for item in codebox.EXAMPLES
    ]


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        if urlparse(self.path).path not in PUBLIC_FILES:
            self.send_error(404)
            return None
        if urlparse(self.path).path == "/":
            self.path = "/index.html"
        return super().send_head()

    def allow_code_run(self, user):
        port = self.server.server_address[1]
        return (
            LOCAL_CODE_ENABLED and user["role"] == "admin"
            and self.client_address[0] == HOST
            and self.headers.get("Host") in (f"{HOST}:{port}", f"localhost:{port}")
            and not any(self.headers.get(name) for name in (
                "Forwarded", "X-Forwarded-For", "X-Forwarded-Host", "X-Forwarded-Proto", "CF-Connecting-IP", "CF-Ray",
            ))
        )

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        path = urlparse(self.path).path
        if path.startswith("/api/"):
            self.send_header("Vary", "Cookie")
        if path == "/api/v2/thumb":
            self.send_header("Cache-Control","private, max-age=180")
        elif path == "/api/cover/file":
            self.send_header("Cache-Control", "private, max-age=60")
        elif path in ("/api/file", "/api/albums/file", "/api/history/file", "/api/share/file"):
            self.send_header("Cache-Control", "private, max-age=300")
        elif path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_local_file(self, path, name=None):
        size = path.stat().st_size
        start, end = 0, max(size - 1, 0)
        status = 200
        range_header = self.headers.get("Range") or ""
        if size and range_header.startswith("bytes="):
            spec = range_header.split("=", 1)[1].split(",", 1)[0].strip()
            left, _, right = spec.partition("-")
            try:
                if left == "" and right:
                    length = int(right)
                    start = max(0, size - length)
                    end = size - 1
                elif left:
                    start = int(left)
                    end = int(right) if right else size - 1
                else:
                    start, end = 0, size - 1
            except ValueError:
                start, end = 0, size - 1
            if start >= size or start < 0 or end < start:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
            end = min(end, size - 1)
            if not (start == 0 and end == size - 1):
                status = 206
        length = 0 if size == 0 else end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", self.guess_type(str(path)))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        if name:
            self.send_header("Content-Disposition", f"inline; filename*=UTF-8''{quote(name)}")
        self.end_headers()
        if self.command == "HEAD" or length == 0:
            return
        try:
            with path.open("rb") as handle:
                handle.seek(start)
                remaining = length
                while remaining:
                    chunk = handle.read(min(64 * 1024, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    self.wfile.flush()
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            return

    def route_page(self):
        path = urlparse(self.path).path
        if path == "/admin.html":
            self.send_response(301)
            self.send_header("Location", "/admin")
            self.end_headers()
            return True
        if path in ("/admin", "/admin/"):
            self.path = "/admin.html"
        if path in ("/code", "/code/"):
            self.path = "/code.html"
        return False

    def do_POST(self):
        path = urlparse(self.path).path
        origin = self.headers.get("Origin")
        if origin and origin not in ("http://" + self.headers.get("Host", ""), "https://" + self.headers.get("Host", "")):
            self._json(403, {"message": "请在本站操作"})
            return
        if path == "/api/setup":
            self.complete_setup()
            return
        if getattr(self.server, "setup_token", None):
            self._json(403, {"message": "请先完成首次设置。"})
            return
        if path.startswith("/api/harvest/"):
            return harvest.handle(self, path.split("/")[-1], DATA_ROOT)
        if path=="/api/phone":
            if self.command=="POST" and (self.headers.get("Origin")!="http://"+self.headers.get("Host","") or self.headers.get_content_type()!="application/json"):
                return self._json(403,{"message":"请在本机管理手机入口"})
            return phone.control(self,sys.modules[__name__],self.command=="POST")
        if path.startswith("/api/v2/"):
            return studio.handle(self,path)
        if path == "/api/slim":
            self.slim_upload()
            return
        if path == "/api/dictate":
            self.dictate()
            return
        if path == "/api/enhance":
            self.enhance_upload()
            return
        if path == "/api/gif":
            self.gif_upload()
            return
        if path == "/api/extract-audio":
            self.extract_audio_upload()
            return
        if path == "/api/trim-audio":
            self.trim_audio_upload()
            return
        if path == "/api/trim-video":
            self.trim_video_upload()
            return
        if path == "/api/couple/make":
            self.make_couple()
            return
        if path == "/api/code/run":
            self.run_code_request()
            return
        if path == "/api/history":
            self.save_history()
            return
        if path == "/api/albums/upload":
            self.upload_album()
            return
        if path == "/api/albums/import":
            self.import_album()
            return
        routes = {
            "/api/register": self.register,
            "/api/login": self.login,
            "/api/login/code": self.issue_code,
            "/api/logout": self.logout,
            "/api/use": self.use_quota,
            "/api/use/undo": self.undo_quota,
            "/api/parse": self.parse_link,
            "/api/history/delete": self.delete_history,
            "/api/albums": self.create_album,
            "/api/albums/update": self.update_album,
            "/api/albums/delete": self.delete_album,
            "/api/albums/item/delete": self.delete_album_item,
            "/api/albums/enhance": self.enhance_album,
            "/api/albums/share": self.share_album_code,
            "/api/albums/share/clear": self.clear_album_code,
            "/api/cover": self.make_cover,
            "/api/collage": self.make_collage,
            "/api/couple": self.save_couple,
            "/api/admin/users": self.admin_create_user,
            "/api/admin/users/update": self.admin_update_user,
            "/api/admin/users/delete": self.admin_delete_user,
            "/api/admin/settings": self.admin_save_settings,
        }
        handler = routes.get(path)
        if not handler:
            self.send_error(404)
            return
        try:
            payload = self.read_json()
            if not isinstance(payload, dict):
                self._json(400, {"message": "需要 JSON 对象"})
                return
        except (json.JSONDecodeError, UnicodeDecodeError):
            self._json(400, {"message": "请求格式不对"})
            return
        except ValueError:
            self._json(413, {"message": "内容太长了"})
            return
        handler(payload)

    def dictate(self):
        if not self.require_user():
            return
        try:
            form = self.read_form(ALBUM_FILE_LIMIT + 1000000)
            part = form["file"]
            part.file.seek(0, 2)
            if not 0 < part.file.tell() <= ALBUM_FILE_LIMIT:
                raise ValueError
            part.file.seek(0)
        except (KeyError, ValueError, AttributeError):
            self._json(400, {"message": "请选择 80 MB 以内的音频或视频"})
            return
        try:
            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / "input.media"
                wav = path.with_suffix(".wav")
                with path.open("wb") as dst:
                    shutil.copyfileobj(part.file, dst, 1048576)
                subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-protocol_whitelist", "file,pipe",
                                "-i", str(path), "-vn", "-ar", "16000", "-ac", "1", "-t", "601", str(wav)],
                               creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), timeout=90, check=True, stderr=subprocess.DEVNULL)
                if wav.stat().st_size > 19201024:
                    self._json(400, {"message": "本地听写每次最多 10 分钟，请先裁剪"})
                    return
                result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
                    (ROOT / "transcribe.ps1").read_text("utf-8-sig")], env=dict(os.environ, WANWAN_WAV=str(wav)),
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), capture_output=True, check=True, timeout=300)
                transcript = json.loads(result.stdout.decode("utf-8-sig"))
                text = transcript.get("text", "").strip()
                segments = transcript.get("segments", []) if transcript.get("complete") else []
                if not text:
                    raise ValueError
        except (OSError, ValueError, subprocess.SubprocessError):
            self._json(400, {"message": "未识别到普通话，请检查录音与 Windows 中文语音识别组件"})
            return
        self._json(200, {"text": text, "segments": segments})

    def slim_upload(self):
        if not self.current_user():
            self._json(401, {"message": "请先登录"})
            return
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 200 * 1024 * 1024:
            self._json(400, {"message": "文件太大或是空的"})
            return
        name = (parse_qs(urlparse(self.path).query).get("name") or ["upload"])[0]
        try:
            packed, mime = shrink_media((self.rfile, length), name, self.headers.get("Content-Type") or "")
        except (OSError, subprocess.TimeoutExpired):
            self._json(503, {"message": "压缩未完成，请检查磁盘空间或先裁剪文件"})
            return
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(packed)))
        self.end_headers()
        self.wfile.write(packed)

    def enhance_upload(self):
        if not self.current_user():
            self._json(401, {"message": "请先登录"})
            return
        try:
            form = self.read_form(80 * 1024 * 1024 + 1_000_000)
        except ValueError:
            self._json(413, {"message": "视频增强单条不超过 80MB"})
            return
        level = str(form.getfirst("level") or "sharp")
        if "file" not in form:
            self._json(400, {"message": "请上传视频"})
            return
        part = form["file"]
        if isinstance(part, list):
            part = part[0]
        filename = (getattr(part, "filename", "") or "").lower()
        if not filename.endswith((".mp4", ".webm", ".mov", ".m4v", ".mkv", ".avi", ".flv", ".ts")):
            self._json(400, {"message": "请上传视频"})
            return
        data = part.file.read(80 * 1024 * 1024 + 1)
        if not data or len(data) > 80 * 1024 * 1024:
            self._json(413, {"message": "视频增强单条不超过 80MB"})
            return
        try:
            packed = enhance_video(data, level)
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        self.send_response(200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Content-Length", str(len(packed)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(packed)

    def gif_upload(self):
        if not self.current_user():
            self._json(401, {"message": "请先登录"})
            return
        try:
            form = self.read_form(80 * 1024 * 1024 + 1_000_000)
        except ValueError:
            self._json(413, {"message": "转 GIF 单条不超过 80MB。"})
            return
        if "file" not in form:
            self._json(400, {"message": "请上传图片或视频"})
            return
        part = form["file"]
        if isinstance(part, list):
            part = part[0]
        filename = getattr(part, "filename", "") or ""
        lower = filename.lower()
        image = lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif"))
        video = lower.endswith((".mp4", ".webm", ".mov", ".m4v", ".mkv", ".avi", ".flv", ".ts"))
        if not image and not video:
            self._json(400, {"message": "请上传图片或视频"})
            return
        data = part.file.read(80 * 1024 * 1024 + 1)
        if not data or len(data) > 80 * 1024 * 1024:
            self._json(413, {"message": "转 GIF 单条不超过 80MB。"})
            return
        try:
            packed = make_gif(
                data,
                filename,
                str(form.getfirst("fps") or "12"),
                str(form.getfirst("width") or "0"),
                str(form.getfirst("seconds") or "6"),
            )
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        self.send_response(200)
        self.send_header("Content-Type", "image/gif")
        self.send_header("Content-Length", str(len(packed)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(packed)

    def extract_audio_upload(self):
        user = self.require_user()
        if not user:
            return
        ctype = self.headers.get("Content-Type") or ""
        name = "audio.mp3"
        try:
            if ctype.startswith("application/json"):
                length = int(self.headers.get("Content-Length") or 0)
                if length > 20_000:
                    self._json(413, {"message": "内容太长了"})
                    return
                raw = self.rfile.read(length) if length else b""
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                url = str(payload.get("url") or "").strip()
                name = safe_name(str(payload.get("name") or "audio.mp3"))
                if not url:
                    self._json(400, {"message": "没有可提取的视频。"})
                    return
                data = fetch_public_bytes(url, 80 * 1024 * 1024)
            else:
                form = self.read_form(80 * 1024 * 1024 + 1_000_000)
                if "file" not in form:
                    self._json(400, {"message": "请上传视频"})
                    return
                part = form["file"]
                if isinstance(part, list):
                    part = part[0]
                filename = getattr(part, "filename", "") or "video"
                name = safe_name(f"{Path(filename).stem}.mp3")
                data = part.file.read(80 * 1024 * 1024 + 1)
                if not data or len(data) > 80 * 1024 * 1024:
                    self._json(413, {"message": "单条不超过 80MB。"})
                    return
            if not name.lower().endswith(".mp3"):
                name = f"{name}.mp3"
            packed = extract_audio(data)
        except json.JSONDecodeError:
            self._json(400, {"message": "请求格式不对"})
            return
        except ValueError:
            self._json(413, {"message": "单条不超过 80MB。"})
            return
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        with DB_LOCK:
            conn = connect()
            write_log(conn, user["name"], "提取音频", name[:40])
            conn.commit()
            conn.close()
        self.send_response(200)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Content-Length", str(len(packed)))
        self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{quote(name)}")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(packed)

    def trim_audio_upload(self):
        user = self.require_user()
        if not user:
            return
        name = "audio.mp3"
        try:
            form = self.read_form(80 * 1024 * 1024 + 1_000_000)
            if "file" not in form:
                self._json(400, {"message": "请上传音频或带声音的视频。"})
                return
            part = form["file"]
            if isinstance(part, list):
                part = part[0]
            filename = getattr(part, "filename", "") or "audio"
            name = safe_name(f"{Path(filename).stem}.mp3")
            if not name.lower().endswith(".mp3"):
                name = f"{name}.mp3"
            data = part.file.read(80 * 1024 * 1024 + 1)
            if not data or len(data) > 80 * 1024 * 1024:
                self._json(413, {"message": "单条不超过 80MB。"})
                return
            packed = trim_audio(data, parse_seconds(form.getfirst("start_time")), parse_seconds(form.getfirst("end_time")))
        except ValueError:
            self._json(413, {"message": "单条不超过 80MB。"})
            return
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        with DB_LOCK:
            conn = connect()
            write_log(conn, user["name"], "裁剪音频", name[:40])
            conn.commit()
            conn.close()
        self.send_response(200)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Content-Length", str(len(packed)))
        self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{quote(name)}")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(packed)

    def trim_video_upload(self):
        user = self.require_user()
        if not user:
            return
        name = "clip.mp4"
        try:
            form = self.read_form(80 * 1024 * 1024 + 1_000_000)
            if "file" not in form:
                self._json(400, {"message": "请上传视频。"})
                return
            part = form["file"]
            if isinstance(part, list):
                part = part[0]
            filename = getattr(part, "filename", "") or "video"
            name = safe_name(f"{Path(filename).stem}.mp4")
            if not name.lower().endswith(".mp4"):
                name = f"{name}.mp4"
            data = part.file.read(80 * 1024 * 1024 + 1)
            if not data or len(data) > 80 * 1024 * 1024:
                self._json(413, {"message": "单条不超过 80MB。"})
                return
            packed = trim_video(data, parse_seconds(form.getfirst("start_time")), parse_seconds(form.getfirst("end_time")))
        except ValueError:
            self._json(413, {"message": "单条不超过 80MB。"})
            return
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        with DB_LOCK:
            conn = connect()
            write_log(conn, user["name"], "截取片段", name[:40])
            conn.commit()
            conn.close()
        self.send_response(200)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Content-Length", str(len(packed)))
        self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{quote(name)}")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(packed)

    def code_examples(self):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            conn = connect()
            settings = load_settings(conn)
            conn.close()
        hidden = hidden_code_ids(settings)
        examples = [
            {
                "id": item["id"],
                "title": item["title"],
                "title_en": item["title_en"],
                "hint": item["hint"],
                "hint_en": item["hint_en"],
                "accent": item.get("accent", "#cc9aff"),
                "source": item["source"],
            }
            for item in codebox.EXAMPLES
            if item["id"] not in hidden
        ]
        self._json(200, {"examples": examples, "can_run_custom": self.allow_code_run(user)})

    def run_code_request(self):
        user = self.require_user()
        if not user:
            return
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 <= length <= 40_000:
            self._json(413, {"message": "内容太长了"})
            return
        raw = self.rfile.read(length) if length else b""
        try:
            payload = json.loads(raw.decode("utf-8")) if raw else {}
        except (ValueError, UnicodeError):
            self._json(400, {"message": "请求格式不对"})
            return
        if not isinstance(payload, dict):
            self._json(400, {"message": "请求格式不对"})
            return
        if "example_id" in payload:
            with DB_LOCK:
                conn = connect()
                settings = load_settings(conn)
                conn.close()
            hidden = hidden_code_ids(settings)
            item = next((item for item in codebox.EXAMPLES if
                         item["id"] == payload["example_id"] and item["id"] not in hidden), None)
            if not item or settings.get("show_code") == "0":
                self._json(404, {"message": "这件作品暂未开放。"})
                return
            source = item["source"]
        else:
            if not self.allow_code_run(user):
                self._json(403, {"message": "自写 Python 仅允许在明确启用后的本机管理员模式下运行；可以先体验内置作品。"})
                return
            source = str(payload.get("source") or "")
        try:
            result = codebox.run_code(source)
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        first = ""
        for line in source.splitlines():
            if line.strip():
                first = line.strip()[:40]
                break
        with DB_LOCK:
            conn = connect()
            write_log(conn, user["name"], "代码心动", first)
            conn.commit()
            conn.close()
        self._json(200, result)

    def get_couple(self):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            conn = connect()
            row = conn.execute("SELECT * FROM couples WHERE user_id = ?", (user["id"],)).fetchone()
            conn.close()
        self._json(200, {"profile": couple_public(row)})

    def save_couple(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            fields = clean_couple(payload)
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        with DB_LOCK:
            conn = connect()
            conn.execute(
                """
                INSERT INTO couples (user_id, name_a, name_b, since, birthday_a, birthday_b, plan_title, plan_date, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    name_a = excluded.name_a,
                    name_b = excluded.name_b,
                    since = excluded.since,
                    birthday_a = excluded.birthday_a,
                    birthday_b = excluded.birthday_b,
                    plan_title = excluded.plan_title,
                    plan_date = excluded.plan_date,
                    updated_at = excluded.updated_at
                """,
                (
                    user["id"], fields["name_a"], fields["name_b"], fields["since"],
                    fields["birthday_a"], fields["birthday_b"], fields["plan_title"], fields["plan_date"], now(),
                ),
            )
            write_log(conn, user["name"], "记下情侣", f"{fields['name_a']} · {fields['name_b']}")
            conn.commit()
            conn.close()
        self._json(200, {"profile": fields})

    def make_couple(self):
        user = self.require_user()
        if not user:
            return
        try:
            form = self.read_form(COUPLE_IMAGE_LIMIT * 2 + 1_000_000)
        except ValueError:
            self._json(413, {"message": "一张照片不超过 20MB"})
            return
        mode = str(form.getfirst("mode") or "card")
        if mode not in ("card", "stamp", "pair"):
            self._json(400, {"message": "这个做法还没有"})
            return
        layout = str(form.getfirst("layout") or "")

        def read_part(key):
            if key not in form:
                return b""
            part = form[key]
            if isinstance(part, list):
                part = part[0]
            if not getattr(part, "filename", ""):
                return b""
            data = part.file.read(COUPLE_IMAGE_LIMIT + 1)
            if len(data) > COUPLE_IMAGE_LIMIT:
                raise RuntimeError("一张照片不超过 20MB")
            return data

        try:
            first = read_part("file")
            second = read_part("file_b")
        except RuntimeError as error:
            self._json(413, {"message": str(error)})
            return
        if not first:
            self._json(400, {"message": "先选择一张照片。"})
            return
        with DB_LOCK:
            conn = connect()
            row = conn.execute("SELECT * FROM couples WHERE user_id = ?", (user["id"],)).fetchone()
            conn.close()
        if not row or not row["since"]:
            self._json(400, {"message": "先记下两个人的名字，和在一起的日子。"})
            return
        try:
            packed = render_couple(mode, layout, first, second, row)
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        except Exception:
            LOG.exception("情侣图片")
            self._json(400, {"message": "这张图片没有做成。"})
            return
        with DB_LOCK:
            conn = connect()
            write_log(conn, user["name"], "情侣图片", mode)
            conn.commit()
            conn.close()
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(len(packed)))
        self.end_headers()
        self.wfile.write(packed)

    def do_GET(self):
        if urlparse(self.path).path == "/setup":
            if not getattr(self.server, "setup_token", None):
                self.send_error(404)
                return
            page = (ROOT / "setup.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(page)
            return
        if getattr(self.server, "setup_token", None) and urlparse(self.path).path not in ("/locale.js", "/experience.css", "/styles.css", "/dayu.png", "/studio.css", "/mark.svg", "/coast.svg"):
            self._json(403, {"message": "请打开启动窗口显示的首次设置地址。"})
            return
        if self.route_page():
            return
        path = urlparse(self.path).path
        if path=="/api/phone":
            if self.command=="POST" and (self.headers.get("Origin")!="http://"+self.headers.get("Host","") or self.headers.get_content_type()!="application/json"):
                return self._json(403,{"message":"请在本机管理手机入口"})
            return phone.control(self,sys.modules[__name__],self.command=="POST")
        if path.startswith("/api/v2/"):
            return studio.handle(self,path)
        if path == "/api/file":
            if not self.current_user():
                self._json(401, {"message": "请先登录"})
                return
            self._proxy(download=True)
            return
        if path == "/api/me":
            self.me()
            return
        if path == "/api/admin/users":
            self.admin_users()
            return
        if path == "/api/admin/logs":
            self.admin_logs()
            return
        if path == "/api/admin/output":
            self.admin_output()
            return
        if path == "/data" or path.startswith("/data/"):
            self.send_error(404)
            return
        if path == "/api/admin/settings":
            self.admin_get_settings()
            return
        if path == "/api/history":
            self.list_history()
            return
        if path == "/api/history/file":
            self.history_file()
            return
        if path == "/api/albums":
            self.list_albums()
            return
        if path == "/api/albums/items":
            self.list_album_items()
            return
        if path == "/api/albums/file":
            self.album_file()
            return
        if path == "/api/cover":
            self.cover_status()
            return
        if path == "/api/collage":
            self.collage_recent()
            return
        if path == "/api/couple":
            self.get_couple()
            return
        if path == "/api/code/examples":
            self.code_examples()
            return
        if path == "/api/cover/file":
            self.cover_file()
            return
        if path == "/api/share":
            self.share_album()
            return
        if path == "/api/share/file":
            self.share_file()
            return
        if path.startswith("/s/"):
            self.serve_share_page()
            return
        super().do_GET()

    def complete_setup(self):
        expected_origin = f"http://127.0.0.1:{self.server.server_port}"
        if not getattr(self.server, "setup_token", None) or self.headers.get("Origin") != expected_origin:
            self._json(403, {"message": "首次设置不可用。"})
            return
        try:
            payload = self.read_json()
            token = payload.get("token")
            password = payload.get("password")
            if not isinstance(token, str) or not token.isascii():
                raise ValueError
            if not isinstance(password, str) or not password.strip() or not 8 <= len(password) <= 64:
                raise ValueError
        except (ValueError, AttributeError):
            self._json(400, {"message": "请设置 8～64 个字符的密码。"})
            return
        with SETUP_LOCK:
            current = getattr(self.server, "setup_token", None)
            if not current or not secrets.compare_digest(current, token):
                self._json(403, {"message": "设置链接无效或已使用。"})
                return
            init_db(initial_admin_password=password)
            self.server.setup_token = None
            studio.start()
        self.login({"name": "管理员", "password": password})

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length < 0 or length > 20_000:
            raise ValueError("too big")
        raw = self.rfile.read(length) if length else b""
        if not raw:
            return {}
        return json.loads(raw.decode("utf-8"))

    def session_token(self):
        raw = self.headers.get("Cookie") or ""
        for part in raw.split(";"):
            piece = part.strip()
            if piece.startswith(SESSION_NAME + "="):
                return piece.split("=", 1)[1]
        return ""

    def current_user(self):
        token = self.session_token()
        if not token:
            return None
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                """
                SELECT users.* FROM sessions
                JOIN users ON users.id = sessions.user_id
                WHERE sessions.token = ? AND sessions.expires_at > ? AND users.disabled = 0
                """,
                (token, now()),
            ).fetchone()
            conn.close()
        return row

    def require_user(self):
        user = self.current_user()
        if not user:
            self._json(401, {"message": "请先登录"})
        return user

    def require_admin(self):
        user = self.require_user()
        if user and user["role"] != "admin":
            self._json(403, {"message": "需要管理员"})
            return None
        return user

    def session_cookie_flags(self):
        secure = self.headers.get("X-Forwarded-Proto", "").strip().lower() == "https"
        return "; HttpOnly; Path=/; SameSite=Lax" + ("; Secure" if secure else "")

    def set_session(self, token, remember):
        lifetime = "; Max-Age=1209600" if remember else ""
        self.send_header("Set-Cookie", f"{SESSION_NAME}={token}{self.session_cookie_flags()}{lifetime}")

    def clear_session(self):
        self.send_header("Set-Cookie", f"{SESSION_NAME}={self.session_cookie_flags()}; Max-Age=0")

    def account_payload(self, conn, user):
        return {
            "user": {"id": user["id"], "name": user["name"], "role": user["role"]},
            "quota": quota_for(conn, user),
            "settings": public_settings(load_settings(conn)),
        }

    def register(self, payload):
        name = str(payload.get("name") or "").strip()
        password = str(payload.get("password") or "")
        if not name or len(name) > 20:
            self._json(400, {"message": "请填写名字，最多 20 个字"})
            return
        if not password or len(password) > 64:
            self._json(400, {"message": "请填写密码"})
            return
        with DB_LOCK:
            conn = connect()
            try:
                conn.execute(
                    "INSERT INTO users (name, password_hash, role, created_at) VALUES (?, ?, 'user', ?)",
                    (name, hash_password(password), now()),
                )
                write_log(conn, name, "注册", "")
                conn.commit()
            except sqlite3.IntegrityError:
                conn.close()
                self._json(400, {"message": "这个名字已经有人用了"})
                return
            conn.close()
        self.login({"name": name, "password": password, "remember": payload.get("remember")})

    def issue_code(self, payload):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            for key, (uid, _, expiry) in list(LOGIN_CODES.items()):
                cancel = payload.get("cancel")
                if expiry <= time.monotonic() or (uid == user["id"] and (not cancel or cancel is True or cancel == key)):
                    del LOGIN_CODES[key]
            code = ""
            if not payload.get("cancel"):
                code = "".join(secrets.choice("23456789ABCDEFGHJKLMNPQRSTUVWXYZ") for _ in range(12))
                LOGIN_CODES[code] = (user["id"], self.session_token(), time.monotonic() + 120)
            conn = connect()
            write_log(conn, user["name"], "生成登录码" if code else "撤销登录码")
            conn.commit()
            conn.close()
        self._json(200, {"code": code})

    def login(self, payload):
        name = str(payload.get("name") or "").strip()
        password = str(payload.get("password") or "")
        remember = payload.get("remember") is True
        with DB_LOCK:
            conn = connect()
            if "code" in payload:
                code = re.sub(r"[\s-]", "", str(payload["code"])).upper()
                ticket = LOGIN_CODES.pop(code, None)
                user = None
                if ticket and ticket[2] > time.monotonic():
                    user = conn.execute("SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token=? AND users.id=? AND sessions.expires_at>?", (ticket[1], ticket[0], now())).fetchone()
                if not user:
                    write_log(conn, "", "登录码失败")
                    conn.commit()
                    conn.close()
                    self._json(400, {"message": "登录码无效或已过期，请重新生成"})
                    return
            else:
                user = conn.execute("SELECT * FROM users WHERE name = ?", (name,)).fetchone()
            if not user or ("code" not in payload and not check_password(password, user["password_hash"])):
                write_log(conn, name, "登录失败", "")
                conn.commit()
                conn.close()
                self._json(400, {"message": "名字或密码不对"})
                return
            if user["disabled"]:
                write_log(conn, name, "登录失败", "账号已停用")
                conn.commit()
                conn.close()
                self._json(403, {"message": "这个账号已停用"})
                return
            token = secrets.token_urlsafe(24)
            conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (now(),))
            expires = (datetime.now() + (timedelta(days=14) if remember else timedelta(hours=12))).replace(microsecond=0).isoformat(sep=" ")
            conn.execute("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", (token, user["id"], expires))
            conn.execute("UPDATE users SET last_login = ? WHERE id = ?", (now(), user["id"]))
            write_log(conn, user["name"], "登录码登录" if "code" in payload else "登录", "")
            body = self.account_payload(conn, user)
            conn.commit()
            conn.close()
        raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.set_session(token, remember)
        self.end_headers()
        self.wfile.write(raw)

    def logout(self, _payload):
        token = self.session_token()
        user = self.current_user()
        with DB_LOCK:
            conn = connect()
            if token:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            if user:
                write_log(conn, user["name"], "退出", "")
            conn.commit()
            conn.close()
        raw = b'{"ok":true}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.clear_session()
        self.end_headers()
        self.wfile.write(raw)

    def me(self):
        user = self.current_user()
        if not user:
            self._json(200, {"user": None})
            return
        with DB_LOCK:
            conn = connect()
            body = self.account_payload(conn, user)
            conn.close()
        self._json(200, body)

    def use_quota(self, payload):
        user = self.require_user()
        if not user:
            return
        action = str(payload.get("action") or "处理").strip()[:40]
        detail = str(payload.get("detail") or "").strip()[:200]
        with DB_LOCK:
            conn = connect()
            ok, quota = spend(conn, user)
            if not ok:
                conn.close()
                self._json(429, {"message": "今天的额度用完了", "quota": quota})
                return
            write_log(conn, user["name"], action, detail)
            conn.commit()
            conn.close()
        self._json(200, {"quota": quota})

    def undo_quota(self, _payload):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            conn = connect()
            quota = refund(conn, user)
            write_log(conn, user["name"], "退回额度", "")
            conn.commit()
            conn.close()
        self._json(200, {"quota": quota})

    def read_form(self, limit):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > limit:
            raise ValueError("too big")
        environ = {
            "REQUEST_METHOD": "POST",
            "CONTENT_TYPE": self.headers.get("Content-Type", ""),
            "CONTENT_LENGTH": str(length),
        }
        return cgi.FieldStorage(fp=self.rfile, headers=self.headers, environ=environ, keep_blank_values=True)

    def save_history(self):
        user = self.require_user()
        if not user:
            return
        try:
            form = self.read_form(80_000_000)
        except ValueError:
            self._json(413, {"message": "内容太长了"})
            return
        tool = str(form.getfirst("tool") or "处理").strip()[:40] or "处理"
        source = str(form.getfirst("source") or "").strip()[:200]
        text = str(form.getfirst("text") or "")[:20000]
        expires_at = str(form.getfirst("expires_at") or "").strip()[:40]
        snapshot = str(form.getfirst("snapshot") or "")
        if len(snapshot)>160000:
            snapshot=""
        parts = form["file"] if "file" in form else []
        if not isinstance(parts, list):
            parts = [parts]
        folder = None
        with DB_LOCK:
            conn = connect()
            try:
                cursor = conn.execute(
                    "INSERT INTO history (user_id, created_at, tool, source, text, expires_at, snapshot) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (user["id"], now(), tool, source, text, expires_at, snapshot),
                )
                item_id = cursor.lastrowid
                dest = history_folder(user["id"], item_id)
                dest.mkdir(parents=True, exist_ok=False)
                folder = dest
                for index, part in enumerate(parts, 1):
                    if not getattr(part, "filename", ""):
                        raise ValueError("Invalid history file")
                    data = part.file.read(40 * 1024 * 1024 + 1)
                    if not data or len(data) > 40 * 1024 * 1024:
                        raise ValueError("Invalid history size")
                    name = safe_name(part.filename).strip(". ") or "result"
                    if (folder / name).exists():
                        name = f"{index}-{name}"
                    with (folder / name).open("xb") as stream:
                        stream.write(data)
                conn.commit()
            except (OSError, sqlite3.Error, ValueError):
                conn.rollback()
                if folder is not None:
                    shutil.rmtree(folder, ignore_errors=True)
                LOG.exception("保存历史失败")
                self._json(500, {"message": "记录未保存，请现在下载成品。"})
                return
            finally:
                conn.close()
        self.prune_history(user["id"])
        self._json(200, {"id": item_id})

    def prune_history(self, user_id):
        with DB_LOCK:
            conn = connect()
            rows = conn.execute(
                "SELECT id FROM history WHERE user_id = ? ORDER BY id DESC",
                (user_id,),
            ).fetchall()
            for row in rows[HISTORY_KEEP:]:
                conn.execute("DELETE FROM history WHERE id = ?", (row["id"],))
                remove_history_files(user_id, row["id"])
            conn.commit()
            conn.close()

    def list_history(self):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            conn = connect()
            rows = conn.execute(
                "SELECT * FROM history WHERE user_id = ? ORDER BY id DESC LIMIT ?",
                (user["id"], HISTORY_KEEP),
            ).fetchall()
            conn.close()
        items = []
        for row in rows:
            files = []
            for item in history_files(history_folder(user["id"], row["id"])):
                files.append({
                    "name": item["name"],
                    "size": item["size"],
                    "url": f"/api/history/file?id={row['id']}&name={quote(item['name'])}",
                })
            items.append({
                "id": row["id"],
                "created_at": row["created_at"],
                "tool": row["tool"],
                "source": row["source"] or "",
                "text": row["text"] or "",
                "expires_at": row["expires_at"] or "",
                "snapshot": row["snapshot"] or "",
                "files": files,
            })
        self._json(200, {"items": items})

    def history_file(self):
        user = self.require_user()
        if not user:
            return
        query = parse_qs(urlparse(self.path).query)
        try:
            item_id = int((query.get("id") or ["0"])[0])
        except ValueError:
            self._json(400, {"message": "记录不存在"})
            return
        name = safe_name((query.get("name") or [""])[0])
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                "SELECT id FROM history WHERE id = ? AND user_id = ?",
                (item_id, user["id"]),
            ).fetchone()
            conn.close()
        folder = history_folder(user["id"], item_id).resolve()
        path = (folder / name).resolve()
        if not row or path.parent != folder or not path.is_file():
            self._json(404, {"message": "记录不存在"})
            return
        self.send_local_file(path, name)

    def delete_history(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            item_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "记录不存在"})
            return
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                "SELECT id FROM history WHERE id = ? AND user_id = ?",
                (item_id, user["id"]),
            ).fetchone()
            if not row:
                conn.close()
                self._json(404, {"message": "记录不存在"})
                return
            conn.execute("DELETE FROM history WHERE id = ?", (item_id,))
            conn.commit()
            conn.close()
        remove_history_files(user["id"], item_id)
        self._json(200, {"ok": True})

    def album_kind(self, name):
        lower = (name or "").lower()
        if lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif")):
            return "image"
        if lower.endswith((".mp4", ".webm", ".mov", ".m4v")):
            return "video"
        if lower.endswith((".mp3", ".wav", ".flac", ".ogg", ".m4a", ".aac")):
            return "audio"
        return ""

    def album_template(self, value):
        template = str(value or "grid").strip()
        return template if template in ALBUM_TEMPLATES else "grid"

    def album_visibility(self, value):
        visibility = str(value or "private").strip()
        return visibility if visibility in ALBUM_VISIBILITY else "private"

    def album_visible(self, user, album):
        if not album:
            return False
        if album["user_id"] == user["id"] or user["role"] == "admin":
            return True
        return (album["visibility"] or "private") == "public"

    def album_payload(self, conn, row, user):
        cover = conn.execute(
            "SELECT id FROM album_items WHERE album_id = ? ORDER BY id DESC LIMIT 1",
            (row["id"],),
        ).fetchone()
        count = conn.execute(
            "SELECT COUNT(*) AS n FROM album_items WHERE album_id = ?",
            (row["id"],),
        ).fetchone()["n"]
        return {
            "id": row["id"],
            "name": row["name"],
            "template": row["template"],
            "visibility": row["visibility"] or "private",
            "share_code": (row["share_code"] or "") if row["user_id"] == user["id"] or user["role"] == "admin" else "",
            "owner": row["owner_name"] if "owner_name" in row.keys() else "",
            "mine": row["user_id"] == user["id"],
            "created_at": row["created_at"],
            "count": count,
            "cover": f"/api/albums/file?id={cover['id']}" if cover else "",
        }

    def list_albums(self):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            conn = connect()
            rows = conn.execute(
                """
                SELECT albums.*, users.name AS owner_name
                FROM albums JOIN users ON users.id = albums.user_id
                WHERE albums.user_id = ? OR albums.visibility = 'public' OR ? = 'admin'
                ORDER BY albums.id DESC
                """,
                (user["id"], user["role"]),
            ).fetchall()
            albums = [self.album_payload(conn, row, user) for row in rows]
            conn.close()
        self._json(200, {"albums": albums})

    def create_album(self, payload):
        user = self.require_user()
        if not user:
            return
        name = str(payload.get("name") or "").strip()[:40]
        if not name:
            self._json(400, {"message": "先写相册名字"})
            return
        template = self.album_template(payload.get("template"))
        visibility = self.album_visibility(payload.get("visibility"))
        with DB_LOCK:
            conn = connect()
            count = conn.execute("SELECT COUNT(*) AS n FROM albums WHERE user_id = ?", (user["id"],)).fetchone()["n"]
            if count >= 40:
                conn.close()
                self._json(400, {"message": "相册最多 40 个"})
                return
            cursor = conn.execute(
                "INSERT INTO albums (user_id, name, template, visibility, created_at) VALUES (?, ?, ?, ?, ?)",
                (user["id"], name, template, visibility, now()),
            )
            album_id = cursor.lastrowid
            write_log(conn, user["name"], "建相册", name)
            conn.commit()
            conn.close()
        self._json(200, {"id": album_id})

    def update_album(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            album_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "相册不存在"})
            return
        name = str(payload.get("name") or "").strip()[:40]
        template = self.album_template(payload.get("template"))
        visibility = self.album_visibility(payload.get("visibility") or None)
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                "SELECT * FROM albums WHERE id = ? AND user_id = ?",
                (album_id, user["id"]),
            ).fetchone()
            if not row:
                conn.close()
                self._json(404, {"message": "相册不存在"})
                return
            if "visibility" not in payload:
                visibility = row["visibility"] or "private"
            share_sql = ", share_code = NULL" if visibility != "public" else ""
            conn.execute(
                f"UPDATE albums SET name = ?, template = ?, visibility = ?{share_sql} WHERE id = ?",
                (name or row["name"], template, visibility, album_id),
            )
            conn.commit()
            conn.close()
        self._json(200, {"ok": True})

    def delete_album(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            album_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "相册不存在"})
            return
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                "SELECT id FROM albums WHERE id = ? AND user_id = ?",
                (album_id, user["id"]),
            ).fetchone()
            if not row:
                conn.close()
                self._json(404, {"message": "相册不存在"})
                return
            items = conn.execute(
                "SELECT stored FROM album_items WHERE album_id = ? AND user_id = ?",
                (album_id, user["id"]),
            ).fetchall()
            conn.execute("DELETE FROM album_items WHERE album_id = ?", (album_id,))
            conn.execute("DELETE FROM albums WHERE id = ?", (album_id,))
            write_log(conn, user["name"], "删除相册", str(album_id))
            conn.commit()
            conn.close()
        folder = ALBUM_ROOT / str(int(user["id"]))
        for item in items:
            path = folder / item["stored"]
            if path.is_file():
                path.unlink()
        self._json(200, {"ok": True})

    def list_album_items(self):
        user = self.require_user()
        if not user:
            return
        query = parse_qs(urlparse(self.path).query)
        try:
            album_id = int((query.get("id") or ["0"])[0])
        except ValueError:
            self._json(400, {"message": "相册不存在"})
            return
        with DB_LOCK:
            conn = connect()
            album = conn.execute(
                """
                SELECT albums.*, users.name AS owner_name
                FROM albums JOIN users ON users.id = albums.user_id
                WHERE albums.id = ?
                """,
                (album_id,),
            ).fetchone()
            if not self.album_visible(user, album):
                conn.close()
                self._json(404, {"message": "相册不存在"})
                return
            rows = conn.execute(
                "SELECT * FROM album_items WHERE album_id = ? ORDER BY id ASC",
                (album_id,),
            ).fetchall()
            conn.close()
        items = []
        for row in rows:
            items.append({
                "id": row["id"],
                "name": row["name"],
                "kind": row["kind"],
                "created_at": row["created_at"],
                "url": f"/api/albums/file?id={row['id']}",
            })
        self._json(200, {
            "album": {
                "id": album["id"],
                "name": album["name"],
                "template": album["template"],
                "visibility": album["visibility"] or "private",
                "share_code": (album["share_code"] or "") if album["user_id"] == user["id"] or user["role"] == "admin" else "",
                "owner": album["owner_name"],
                "mine": album["user_id"] == user["id"],
                "created_at": album["created_at"],
            },
            "items": items,
        })

    def upload_album(self):
        user = self.require_user()
        if not user:
            return
        try:
            form = self.read_form(ALBUM_FILE_LIMIT + 1_000_000)
        except ValueError:
            self._json(413, {"message": "单条不超过 80MB"})
            return
        try:
            album_id = int(form.getfirst("album_id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "相册不存在"})
            return
        with DB_LOCK:
            conn = connect()
            album = conn.execute(
                "SELECT id FROM albums WHERE id = ? AND user_id = ?",
                (album_id, user["id"]),
            ).fetchone()
            conn.close()
        if not album:
            self._json(404, {"message": "相册不存在"})
            return
        parts = form["file"] if "file" in form else []
        if not isinstance(parts, list):
            parts = [parts]
        saved = 0
        for part in parts:
            filename = safe_name(getattr(part, "filename", "") or "")
            kind = self.album_kind(filename)
            if not kind:
                continue
            if not part.filename:
                continue
            part.file.seek(0, 2)
            if not 0 < part.file.tell() <= ALBUM_FILE_LIMIT:
                self._json(413, {"message": "单条不超过 80MB"})
                return
            part.file.seek(0)
            data = part.file
            try:
                self.save_album_bytes(user["id"], album_id, filename, kind, data)
            except (OSError, sqlite3.Error):
                self._json(500, {"message": "相册写入失败，请检查磁盘空间和相册状态", "saved": saved})
                return
            saved += 1
        if not saved:
            self._json(400, {"message": "请上传照片或视频"})
            return
        self._json(200, {"ok": True, "saved": saved})

    def import_album(self):
        user = self.require_user()
        if not user:
            return
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 <= length <= 200_000:
            self._json(413, {"message": "内容太长了"})
            return
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
            album_id = int(payload.get("album_id") or 0)
        except (json.JSONDecodeError, TypeError, ValueError, AttributeError):
            self._json(400, {"message": "相册不存在"})
            return
        with DB_LOCK:
            conn = connect()
            album = conn.execute(
                "SELECT id FROM albums WHERE id = ? AND user_id = ?",
                (album_id, user["id"]),
            ).fetchone()
            conn.close()
        if not album:
            self._json(404, {"message": "相册不存在"})
            return
        items = payload.get("items") or []
        if not isinstance(items, list) or not items:
            self._json(400, {"message": "没有拿到可下载的文件"})
            return
        saved = 0
        first_error = ""
        if len(items)>100:
            self._json(400, {"message": "一次最多导入 100 个文件，请分批添加。"})
            return
        for item in items:
            if not isinstance(item, dict):
                continue
            filename = safe_name(str(item.get("name") or "media.bin"))
            kind = self.album_kind(filename)
            if not kind:
                continue
            try:
                data = fetch_public_bytes(str(item.get("url") or ""), ALBUM_FILE_LIMIT)
            except RuntimeError as error:
                first_error = first_error or str(error)
                continue
            try:
                if kind=="image":
                    suffix=image_suffix(data)
                    if not suffix:
                        first_error=first_error or "文件并非可用的图片，请重新解析。"
                        continue
                    filename=Path(filename).stem+suffix
                self.save_album_bytes(user["id"], album_id, filename, kind, data)
            except (OSError, sqlite3.Error):
                self._json(500, {"message": "相册写入失败，请检查磁盘空间和相册状态", "saved": saved})
                return
            saved += 1
        if not saved:
            self._json(400, {"message": first_error or "没有拿到可下载的文件"})
            return
        self._json(200, {"ok": True, "saved": saved, "total":len(items), "message":first_error})

    def delete_album_item(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            item_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "这条不存在"})
            return
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                "SELECT stored FROM album_items WHERE id = ? AND user_id = ?",
                (item_id, user["id"]),
            ).fetchone()
            if not row:
                conn.close()
                self._json(404, {"message": "这条不存在"})
                return
            conn.execute("DELETE FROM album_items WHERE id = ?", (item_id,))
            conn.commit()
            conn.close()
        path = ALBUM_ROOT / str(int(user["id"])) / row["stored"]
        if path.is_file():
            path.unlink()
        self._json(200, {"ok": True})

    def save_album_bytes(self, user_id, album_id, filename, kind, data):
        folder = ALBUM_ROOT / str(int(user_id))
        folder.mkdir(parents=True, exist_ok=True)
        filename = safe_name(filename).rstrip(". ")
        stored = secrets.token_hex(12) + Path(filename).suffix.lower()
        target = folder / stored
        with tempfile.NamedTemporaryFile(dir=folder, delete=False) as out:
            stage = Path(out.name)
        try:
            with stage.open("wb") as out:
                if isinstance(data, bytes):
                    out.write(data)
                else:
                    shutil.copyfileobj(data, out, 1024 * 1024)
            with DB_LOCK:
                conn = connect()
                try:
                    if not self.own_album(conn, {"id": user_id}, album_id):
                        raise OSError("Album no longer available")
                    stage.rename(target)
                    cursor = conn.execute(
                        "INSERT INTO album_items (album_id, user_id, created_at, name, kind, stored) VALUES (?, ?, ?, ?, ?, ?)",
                        (album_id, user_id, now(), filename, kind, stored),
                    )
                    item_id = cursor.lastrowid
                    conn.commit()
                except (OSError, sqlite3.Error):
                    conn.rollback()
                    target.unlink(missing_ok=True)
                    raise
                finally:
                    conn.close()
        finally:
            stage.unlink(missing_ok=True)
        return {
            "id": item_id,
            "name": filename,
            "kind": kind,
            "url": f"/api/albums/file?id={item_id}",
        }

    def enhance_album(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            item_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "这条不存在"})
            return
        level = str(payload.get("level") or "").strip()
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                """
                SELECT album_items.*, albums.user_id AS owner_id
                FROM album_items JOIN albums ON albums.id = album_items.album_id
                WHERE album_items.id = ?
                """,
                (item_id,),
            ).fetchone()
            if not row or row["owner_id"] != user["id"]:
                conn.close()
                self._json(404, {"message": "这条不存在"})
                return
            if row["kind"] not in ("image", "video"):
                conn.close()
                self._json(400, {"message": "这条不能增强画质"})
                return
            ok, quota = spend(conn, user)
            if not ok:
                conn.close()
                self._json(429, {"message": "今天的额度用完了", "quota": quota})
                return
            write_log(conn, user["name"], "增强画质", row["name"])
            conn.commit()
            conn.close()
        path = (ALBUM_ROOT / str(int(user["id"])) / row["stored"]).resolve()
        folder = (ALBUM_ROOT / str(int(user["id"]))).resolve()
        if path.parent != folder or not path.is_file():
            self.refund_user(user, "退回额度", row["name"])
            self._json(404, {"message": "这条不存在"})
            return
        if path.stat().st_size > ALBUM_FILE_LIMIT:
            self.refund_user(user, "退回额度", row["name"])
            self._json(413, {"message": "单条不超过 80MB"})
            return
        data = path.read_bytes()
        try:
            if row["kind"] == "video":
                if level not in {"light", "medium", "strong", "max", "sharp", "upscale"}:
                    level = "max"
                packed = enhance_video(data, level)
                filename = enhanced_name(row["name"], ".mp4")
                kind = "video"
            else:
                if level not in {"quality", "fast2", "fast4"}:
                    level = "quality"
                packed, mime = enhance_image(data, row["name"], level)
                filename = enhanced_name(row["name"], image_extension(packed, mime))
                kind = "image"
        except RuntimeError as error:
            self.refund_user(user, "退回额度", row["name"])
            self._json(400, {"message": str(error)})
            return
        except Exception:
            LOG.exception("相册增强失败")
            self.refund_user(user, "退回额度", row["name"])
            self._json(400, {"message": "增强失败，换一条再试。"})
            return
        if not packed or len(packed) > ALBUM_FILE_LIMIT:
            self.refund_user(user, "退回额度", row["name"])
            self._json(413, {"message": "增强后的文件超过 80MB"})
            return
        try:
            result = self.save_album_bytes(user["id"], row["album_id"], filename, kind, packed)
        except (OSError, sqlite3.Error):
            self.refund_user(user, "退回额度", row["name"])
            self._json(500, {"message": "相册无法写入，已退回额度"})
            return
        self._json(200, {
            "ok": True,
            "original": {
                "id": row["id"],
                "name": row["name"],
                "kind": row["kind"],
                "url": f"/api/albums/file?id={row['id']}",
            },
            "result": result,
        })

    def album_file(self):
        user = self.require_user()
        if not user:
            return
        query = parse_qs(urlparse(self.path).query)
        try:
            item_id = int((query.get("id") or ["0"])[0])
        except ValueError:
            self._json(400, {"message": "这条不存在"})
            return
        with DB_LOCK:
            conn = connect()
            row = conn.execute(
                """
                SELECT album_items.stored, album_items.user_id, albums.user_id AS owner_id, albums.visibility
                FROM album_items JOIN albums ON albums.id = album_items.album_id
                WHERE album_items.id = ?
                """,
                (item_id,),
            ).fetchone()
            conn.close()
        if not row or not self.album_visible(user, {"user_id": row["owner_id"], "visibility": row["visibility"]}):
            self._json(404, {"message": "这条不存在"})
            return
        folder = (ALBUM_ROOT / str(int(row["user_id"]))).resolve()
        path = (folder / row["stored"]).resolve()
        if path.parent != folder or not path.is_file():
            self._json(404, {"message": "这条不存在"})
            return
        self.send_local_file(path)

    def fresh_share_code(self, conn):
        alphabet = "23456789abcdefghjkmnpqrstuvwxyz"
        for _ in range(12):
            code = "".join(secrets.choice(alphabet) for _ in range(6))
            taken = conn.execute("SELECT 1 FROM albums WHERE share_code = ?", (code,)).fetchone()
            if not taken:
                return code
        raise RuntimeError("短码没有生成成功")

    def own_album(self, conn, user, album_id):
        return conn.execute(
            "SELECT * FROM albums WHERE id = ? AND user_id = ?",
            (album_id, user["id"]),
        ).fetchone()

    def share_album_code(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            album_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "相册不存在"})
            return
        with DB_LOCK:
            conn = connect()
            row = self.own_album(conn, user, album_id)
            if not row:
                conn.close()
                self._json(404, {"message": "相册不存在"})
                return
            if (row["visibility"] or "private") != "public":
                conn.close()
                self._json(400, {"message": "先把相册设为公开"})
                return
            code = row["share_code"] or self.fresh_share_code(conn)
            if not row["share_code"]:
                conn.execute("UPDATE albums SET share_code = ? WHERE id = ?", (code, album_id))
                conn.commit()
            conn.close()
        self._json(200, {"code": code, "path": f"/s/{code}"})

    def clear_album_code(self, payload):
        user = self.require_user()
        if not user:
            return
        try:
            album_id = int(payload.get("id") or 0)
        except (TypeError, ValueError):
            self._json(400, {"message": "相册不存在"})
            return
        with DB_LOCK:
            conn = connect()
            row = self.own_album(conn, user, album_id)
            if not row:
                conn.close()
                self._json(404, {"message": "相册不存在"})
                return
            conn.execute("UPDATE albums SET share_code = NULL WHERE id = ?", (album_id,))
            conn.commit()
            conn.close()
        self._json(200, {"ok": True})

    def public_by_code(self, code):
        code = (code or "").strip().lower()
        if len(code) != 6 or any(ch not in "23456789abcdefghjkmnpqrstuvwxyz" for ch in code):
            return None, []
        with DB_LOCK:
            conn = connect()
            album = conn.execute(
                """
                SELECT albums.*, users.name AS owner_name
                FROM albums JOIN users ON users.id = albums.user_id
                WHERE albums.share_code = ? AND albums.visibility = 'public'
                """,
                (code,),
            ).fetchone()
            rows = []
            if album:
                rows = conn.execute(
                    "SELECT * FROM album_items WHERE album_id = ? ORDER BY id ASC",
                    (album["id"],),
                ).fetchall()
            conn.close()
        return album, rows

    def share_album(self):
        query = parse_qs(urlparse(self.path).query)
        album, rows = self.public_by_code((query.get("code") or [""])[0])
        if not album:
            self._json(404, {"message": "这个短码打不开"})
            return
        code = album["share_code"]
        self._json(200, {
            "album": {
                "name": album["name"],
                "template": album["template"],
                "owner": album["owner_name"],
            },
            "items": [{
                "id": row["id"],
                "name": row["name"],
                "kind": row["kind"],
                "created_at": row["created_at"],
                "url": f"/api/share/file?code={code}&id={row['id']}",
            } for row in rows],
        })

    def share_file(self):
        query = parse_qs(urlparse(self.path).query)
        album, rows = self.public_by_code((query.get("code") or [""])[0])
        try:
            item_id = int((query.get("id") or ["0"])[0])
        except ValueError:
            item_id = 0
        row = next((item for item in rows if item["id"] == item_id), None)
        if not album or not row:
            self._json(404, {"message": "这个短码打不开"})
            return
        folder = (ALBUM_ROOT / str(int(row["user_id"]))).resolve()
        path = (folder / row["stored"]).resolve()
        if path.parent != folder or not path.is_file():
            self._json(404, {"message": "这个短码打不开"})
            return
        self.send_local_file(path)

    def serve_share_page(self):
        page = ROOT / "share.html"
        if not page.is_file():
            self.send_error(404)
            return
        data = page.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def cover_paths(self, user_id):
        folder = COVER_ROOT / str(int(user_id))
        day = today()
        return folder / f"{day}-grid.jpg", folder / f"{day}-reel.mp4"

    def recent_album_images(self, user_id):
        with DB_LOCK:
            conn = connect()
            latest = conn.execute(
                "SELECT album_id FROM album_items WHERE user_id = ? AND kind = 'image' ORDER BY id DESC LIMIT 1",
                (user_id,),
            ).fetchone()
            rows = []
            if latest:
                rows = conn.execute(
                    """
                    SELECT stored FROM album_items
                    WHERE album_id = ? AND user_id = ? AND kind = 'image'
                    ORDER BY id DESC LIMIT 9
                    """,
                    (latest["album_id"], user_id),
                ).fetchall()
            conn.close()
        folder = (ALBUM_ROOT / str(int(user_id))).resolve()
        paths = []
        for row in reversed(rows):
            path = (folder / row["stored"]).resolve()
            if path.parent == folder and path.is_file():
                paths.append(path)
        return paths

    def write_grid(self, paths, dest):
        from PIL import Image, ImageOps
        count = len(paths)
        cell = 720 if count == 1 else 360
        cols = 1 if count == 1 else 3
        rows = 1 if count == 1 else (count + 2) // 3
        canvas = Image.new("RGB", (cols * cell, rows * cell), (213, 230, 242))
        for index, path in enumerate(paths):
            with Image.open(path) as image:
                fitted = ImageOps.fit(image.convert("RGB"), (cell, cell), Image.Resampling.LANCZOS)
            canvas.paste(fitted, ((index % cols) * cell, (index // cols) * cell))
        dest.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(dest, "JPEG", quality=86)

    def write_reel(self, paths, dest):
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            raise RuntimeError("这台电脑还没装压缩组件，短片做不了。")
        from PIL import Image, ImageOps
        with tempfile.TemporaryDirectory() as folder:
            work = Path(folder)
            names = []
            for index, path in enumerate(paths):
                jpg = work / f"{index}.jpg"
                with Image.open(path) as image:
                    fitted = ImageOps.fit(image.convert("RGB"), (720, 720), Image.Resampling.LANCZOS)
                fitted.save(jpg, "JPEG", quality=85)
                names.append(jpg)
            lines = []
            for jpg in names:
                lines.append(f"file '{jpg.as_posix()}'")
                lines.append("duration 1.6")
            lines.append(f"file '{names[-1].as_posix()}'")
            script = work / "list.txt"
            script.write_text("\n".join(lines), encoding="utf-8")
            dest.parent.mkdir(parents=True, exist_ok=True)
            try:
                subprocess.run(
                    [
                        ffmpeg, "-y", "-f", "concat", "-safe", "0", "-i", str(script),
                        "-vf", "fps=30,format=yuv420p", "-an", "-c:v", "libx264",
                        "-movflags", "+faststart", str(dest),
                    ],
                    check=True,
                    capture_output=True,
                )
            except subprocess.CalledProcessError:
                raise RuntimeError("短片没有做成")

    def cover_status(self):
        user = self.require_user()
        if not user:
            return
        grid, reel = self.cover_paths(user["id"])
        self._json(200, {
            "day": today(),
            "photos": bool(self.recent_album_images(user["id"])),
            "grid": "/api/cover/file?kind=grid" if grid.is_file() else "",
            "reel": "/api/cover/file?kind=reel" if reel.is_file() else "",
        })

    def make_cover(self, payload):
        user = self.require_user()
        if not user:
            return
        kind = "reel" if payload.get("kind") == "reel" else "grid"
        paths = self.recent_album_images(user["id"])
        if not paths:
            self._json(400, {"message": "相册里还没有照片"})
            return
        grid, reel = self.cover_paths(user["id"])
        try:
            if kind == "reel":
                self.write_reel(paths, reel)
            else:
                self.write_grid(paths, grid)
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        self.cover_status()

    def collage_rows(self, user, ids):
        clean = []
        for raw in ids[:9]:
            try:
                item_id = int(raw)
            except (TypeError, ValueError):
                continue
            if item_id not in clean:
                clean.append(item_id)
        if not clean:
            raise RuntimeError("先从相册里选照片。")
        with DB_LOCK:
            conn = connect()
            rows = []
            for item_id in clean:
                row = conn.execute(
                    """
                    SELECT album_items.*, albums.user_id AS owner_id
                    FROM album_items JOIN albums ON albums.id = album_items.album_id
                    WHERE album_items.id = ?
                    """,
                    (item_id,),
                ).fetchone()
                if not row or row["owner_id"] != user["id"]:
                    conn.close()
                    raise RuntimeError("只能用自己相册里的照片。")
                if row["kind"] in ("image", "video"):
                    rows.append(row)
            conn.close()
        folder = (ALBUM_ROOT / str(int(user["id"]))).resolve()
        ready = []
        for row in rows:
            path = (folder / row["stored"]).resolve()
            if path.parent == folder and path.is_file():
                ready.append((path, row["kind"]))
        if not ready:
            raise RuntimeError("这些文件找不到了。")
        return ready

    def collage_recent(self):
        user = self.require_user()
        if not user:
            return
        with DB_LOCK:
            conn = connect()
            rows = conn.execute(
                """
                SELECT album_items.id, album_items.name, album_items.kind, albums.id AS album_id, albums.name AS album_name
                FROM album_items JOIN albums ON albums.id = album_items.album_id
                WHERE album_items.user_id = ? AND album_items.kind = 'image'
                ORDER BY album_items.id DESC LIMIT 9
                """,
                (user["id"],),
            ).fetchall()
            conn.close()
        items = [{
            "id": row["id"],
            "name": row["name"],
            "kind": row["kind"],
            "album_id": row["album_id"],
            "album": row["album_name"],
            "url": f"/api/albums/file?id={row['id']}",
        } for row in reversed(rows)]
        self._json(200, {"items": items})

    def make_collage(self, payload):
        user = self.require_user()
        if not user:
            return
        mode = payload.get("mode") if payload.get("mode") in ("reel", "memory") else "grid"
        ids = payload.get("ids")
        if not isinstance(ids, list):
            self._json(400, {"message": "先从相册里选照片。"})
            return
        if mode == "memory" and not (
            3 <= len(ids) <= 9 and all(type(item) is int for item in ids) and len(set(ids)) == len(ids)
        ):
            self._json(400, {"message": "回忆成片需要 3～9 张不同的照片。"})
            return
        layout = payload.get("layout") if payload.get("layout") in ("one", "four", "nine") else "nine"
        try:
            gap = int(payload.get("gap") if payload.get("gap") is not None else 8)
        except (TypeError, ValueError):
            gap = 8
        try:
            media = self.collage_rows(user, ids)
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        try:
            if mode == "grid":
                images = [path for path, kind in media if kind == "image"]
                if not images:
                    raise RuntimeError("九宫格要用照片。视频请做成短片。")
                packed = render_collage_grid(images, layout, gap)
                filename, mime, kind = "拼图.jpg", "image/jpeg", "image"
            elif mode == "memory":
                if len(media) != len(ids) or any(kind != "image" for _, kind in media):
                    raise RuntimeError("回忆成片只支持照片，请移除视频或已失效的素材。")
                title = " ".join(str(payload.get("caption") or "").split())[:36] or "把今天收藏起来"
                theme = payload.get("theme")
                theme = theme if isinstance(theme, str) and theme in MEMORY_THEMES else "film"
                packed = render_memory_reel(media, title, theme)
                filename, mime, kind = "回忆成片.mp4", "video/mp4", "video"
            else:
                packed = render_collage_reel(media)
                filename, mime, kind = "短片.mp4", "video/mp4", "video"
        except RuntimeError as error:
            self._json(400, {"message": str(error)})
            return
        except subprocess.TimeoutExpired:
            self._json(400, {"message": "短片做得太久，少选几条再试。"})
            return
        saved = ""
        try:
            album_id = int(payload.get("album_id") or 0)
        except (TypeError, ValueError):
            album_id = 0
        if album_id and len(packed) <= ALBUM_FILE_LIMIT:
            with DB_LOCK:
                conn = connect()
                owned = conn.execute(
                    "SELECT id FROM albums WHERE id = ? AND user_id = ?",
                    (album_id, user["id"]),
                ).fetchone()
                if owned:
                    write_log(conn, user["name"], "拼一下", filename)
                    conn.commit()
                conn.close()
            if owned:
                try:
                    item = self.save_album_bytes(user["id"], album_id, filename, kind, packed)
                    saved = str(item["id"])
                except (OSError, sqlite3.Error):
                    LOG.warning("拼图未保存到相册")
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(packed)))
        self.send_header("Content-Disposition", f"inline; filename*=UTF-8''{quote(filename)}")
        if saved:
            self.send_header("X-Album-Item", saved)
        self.end_headers()
        self.wfile.write(packed)

    def cover_file(self):
        user = self.require_user()
        if not user:
            return
        kind = (parse_qs(urlparse(self.path).query).get("kind") or ["grid"])[0]
        grid, reel = self.cover_paths(user["id"])
        path = reel if kind == "reel" else grid
        if not path.is_file():
            self._json(404, {"message": "今天的封面还没有"})
            return
        self.send_local_file(path)

    def parse_link(self, payload):
        user = self.require_user()
        if not user:
            return
        text = str(payload.get("text") or "").strip()
        if not text:
            self._json(400, {"code": 400, "message": "先粘贴分享链接", "succ": False})
            return
        try:
            platform,_=share_parser.link(text)
        except share_parser.ShareError as exc:
            self._json(400,{"code":400,"message":str(exc),"succ":False})
            return
        with DB_LOCK, contextlib.closing(connect()) as conn, conn:
            ok,quota=spend(conn,user)
        if not ok:
            self._json(429,{"message":"今天的额度用完了","quota":quota,"succ":False})
            return
        try:
            data=public_share(text)
            if not data or not (data.get("video_url") or data.get("image_list")):
                raise share_parser.ShareError(platform+"未返回视频或图集。")
        except Exception as exc:
            self.refund_user(user,"解析失败",platform)
            if isinstance(exc,share_parser.ShareError):
                message=str(exc)
            else:
                LOG.warning("解析失败 %s %s",platform,type(exc).__name__)
                message=platform+"分享页格式暂不支持，请使用完整的公开作品链接。"
            self._json(502,{"code":502,"message":message,"succ":False})
            return
        with DB_LOCK, contextlib.closing(connect()) as conn, conn:
            detail="视频" if data.get("video_url") else "图集 %d 张"%len(data["image_list"])
            write_log(conn,user["name"],"解析链接",platform+" · "+detail)
        self._json(200,{"code":200,"succ":True,"data":data})

    def refund_user(self, user, action, detail):
        with DB_LOCK:
            conn = connect()
            refund(conn, user)
            write_log(conn, user["name"], action, detail)
            conn.commit()
            conn.close()

    def admin_users(self):
        admin = self.require_admin()
        if not admin:
            return
        with DB_LOCK:
            conn = connect()
            rows = conn.execute("SELECT * FROM users ORDER BY id").fetchall()
            users = []
            for row in rows:
                quota = quota_for(conn, row)
                users.append({
                    "id": row["id"],
                    "name": row["name"],
                    "role": row["role"],
                    "disabled": bool(row["disabled"]),
                    "daily_limit": row["daily_limit"],
                    "created_at": row["created_at"],
                    "last_login": row["last_login"],
                    "used": quota["used"],
                    "daily": quota["daily"],
                })
            conn.close()
        self._json(200, {"users": users})

    def admin_create_user(self, payload):
        admin = self.require_admin()
        if not admin:
            return
        name = str(payload.get("name") or "").strip()
        password = str(payload.get("password") or "")
        role = "admin" if payload.get("role") == "admin" else "user"
        if not name or not password:
            self._json(400, {"message": "名字和密码都要填"})
            return
        with DB_LOCK:
            conn = connect()
            try:
                conn.execute(
                    "INSERT INTO users (name, password_hash, role, created_at) VALUES (?, ?, ?, ?)",
                    (name, hash_password(password), role, now()),
                )
                write_log(conn, admin["name"], "新建用户", name)
                conn.commit()
            except sqlite3.IntegrityError:
                conn.close()
                self._json(400, {"message": "这个名字已经有人用了"})
                return
            conn.close()
        self._json(200, {"ok": True})

    def admin_update_user(self, payload):
        admin = self.require_admin()
        if not admin:
            return
        user_id = int(payload.get("id") or 0)
        with DB_LOCK:
            conn = connect()
            target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if not target:
                conn.close()
                self._json(404, {"message": "没有这个用户"})
                return
            role = payload.get("role", target["role"])
            if role not in ("admin", "user"):
                role = target["role"]
            disabled = 1 if payload.get("disabled") else 0
            if target["role"] == "admin" and (disabled or role != "admin"):
                admins = conn.execute("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND disabled = 0").fetchone()["n"]
                if admins <= 1:
                    conn.close()
                    self._json(400, {"message": "至少留一个可用的管理员"})
                    return
            daily_limit = payload.get("daily_limit")
            if daily_limit in ("", None):
                limit_value = None
            else:
                limit_value = max(int(daily_limit), 0)
            password = str(payload.get("password") or "")
            if password:
                conn.execute(
                    "UPDATE users SET role = ?, disabled = ?, daily_limit = ?, password_hash = ? WHERE id = ?",
                    (role, disabled, limit_value, hash_password(password), user_id),
                )
            else:
                conn.execute(
                    "UPDATE users SET role = ?, disabled = ?, daily_limit = ? WHERE id = ?",
                    (role, disabled, limit_value, user_id),
                )
            if disabled or password or role != target["role"]:
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            write_log(conn, admin["name"], "修改用户", target["name"])
            conn.commit()
            conn.close()
        self._json(200, {"ok": True})

    def admin_delete_user(self, payload):
        admin = self.require_admin()
        if not admin:
            return
        user_id = int(payload.get("id") or 0)
        if user_id == admin["id"]:
            self._json(400, {"message": "不能删除自己"})
            return
        with DB_LOCK:
            conn = connect()
            target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if not target:
                conn.close()
                self._json(404, {"message": "没有这个用户"})
                return
            if target["role"] == "admin":
                admins = conn.execute("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").fetchone()["n"]
                if admins <= 1:
                    conn.close()
                    self._json(400, {"message": "至少留一个管理员"})
                    return
            queue_files=[studio.spool()/r[0] for r in conn.execute("SELECT source FROM studio_jobs WHERE uid=?",(user_id,))]
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM usage WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM history WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM album_items WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM albums WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
            write_log(conn, admin["name"], "删除用户", target["name"])
            for f in queue_files:
                try:
                    f.unlink(missing_ok=True)
                except OSError:
                    LOG.warning("任务缓存将在稍后清理")
            conn.commit()
            conn.close()
        remove_history_files(user_id)
        folder = ALBUM_ROOT / str(int(user_id))
        if folder.is_dir():
            shutil.rmtree(folder, ignore_errors=True)
        self._json(200, {"ok": True})

    def admin_logs(self):
        admin = self.require_admin()
        if not admin:
            return
        with DB_LOCK:
            conn = connect()
            params = parse_qs(urlparse(self.path).query)
            query = params.get("q", [""])[0].strip()[:80]
            before = params.get("before", [""])[0]
            limit = int(before) if re.fullmatch("[0-9]{1,18}", before) else 2**63-1
            rows = conn.execute("""SELECT * FROM logs WHERE id < ?
                AND (?='' OR instr(user_name,?) OR instr(action,?) OR instr(created_at,?))
                ORDER BY id DESC LIMIT 51""", (limit, query, query, query, query)).fetchall()
            conn.close()
        self._json(200, {"logs": [dict(row, detail=log_safe(row["detail"])) for row in rows[:50]], "more": len(rows)>50})

    def admin_output(self):
        admin = self.require_admin()
        if not admin:
            return
        try:
            with LOG_PATH.open("rb") as stream:
                stream.seek(max(0, stream.seek(0, 2) - 256000))
                text = re.sub(r"\?\S+", "?…", stream.read().decode("utf-8", errors="replace"))
        except FileNotFoundError:
            text = ""
        self._json(200, {"path": "data/server.log", "text": "\n".join(text.splitlines()[-400:])})

    def admin_get_settings(self):
        admin = self.require_admin()
        if not admin:
            return
        with DB_LOCK:
            conn = connect()
            raw = load_settings(conn)
            conn.close()
        self._json(200, {"settings": public_settings(raw), "codes": code_catalog(raw)})

    def admin_save_settings(self, payload):
        admin = self.require_admin()
        if not admin:
            return
        incoming = payload.get("settings") or {}
        with DB_LOCK:
            conn = connect()
            mapping = {
                "announcement": str(incoming.get("announcement") or "")[:200],
                "show_image": "0" if incoming.get("show_image") is False else "1",
                "show_video": "0" if incoming.get("show_video") is False else "1",
                "show_audio": "0" if incoming.get("show_audio") is False else "1",
                "show_link": "0" if incoming.get("show_link") is False else "1",
                "show_couple": "0" if incoming.get("show_couple") is False else "1",
                "show_code": "0" if incoming.get("show_code") is False else "1",
                "daily_quota": str(max(int(incoming.get("daily_quota") or 30), 1)),
            }
            shown = incoming.get("code_shown")
            if isinstance(shown, list):
                shown_ids = {str(item) for item in shown}
                hidden = [item["id"] for item in codebox.EXAMPLES if item["id"] not in shown_ids]
                mapping["code_hidden"] = ",".join(hidden)
            for key, value in mapping.items():
                conn.execute(
                    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                    (key, value),
                )
            write_log(conn, admin["name"], "修改前台", "")
            conn.commit()
            conn.close()
        self._json(200, {"ok": True})

    def do_HEAD(self):
        if self.route_page():
            return
        if urlparse(self.path).path == "/api/file":
            if not self.current_user():
                self._json(401, {"message": "请先登录"})
                return
            self._proxy(download=False, head=True)
            return
        super().do_HEAD()

    def _proxy(self, download=False, head=False):
        query = parse_qs(urlparse(self.path).query)
        raw_url = (query.get("url") or [""])[0].strip()
        try:
            response,status,content_type,first,suffix=checked_media(raw_url,self.headers.get("Range"),head)
        except MediaError as exc:
            self._json(exc.status,{"message":str(exc),"succ":False})
            return
        self.send_response(status)
        self.send_header("Content-Security-Policy","default-src 'none'; sandbox")

        self.send_header("Content-Type", content_type)
        for key in ("Content-Length", "Content-Range", "Accept-Ranges"):
            value = response.headers.get(key)
            if value:
                self.send_header(key, value)
        if download and (query.get("download") or ["0"])[0] == "1":
            filename=safe_name((query.get("name") or ["media"])[0])
            name=quote(Path(filename).stem+suffix if suffix else filename)
            self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{name}")
        self.end_headers()
        if head:
            response.close()
            return
        try:
            if first:
                self.wfile.write(first)
            while True:
                chunk = response.read(64 * 1024)
                if not chunk:
                    break
                self.wfile.write(chunk)
        except (OSError,http.client.HTTPException):
            pass
        finally:
            response.close()

    def _json(self, status, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, fmt, *args):
        LOG.info("%s - %s", self.address_string(), re.sub(r"\?\S+", "?…", fmt % args))

    def handle_error(self, request, client_address):
        LOG.exception("请求失败 %s %s", getattr(self, "command", "?"), getattr(self, "path", ""))


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    if DB_PATH.exists():
        init_db()
    else:
        server.setup_token = secrets.token_urlsafe(32)
        print(f"首次设置 http://{HOST}:{PORT}/setup#{server.setup_token}", flush=True)
    LOG.info("Shwann/小帅子已打开 http://%s:%s/", HOST, PORT)
    LOG.info("后台 http://%s:%s/admin", HOST, PORT)
    LOG.info("输出日志 %s", LOG_PATH)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOG.info("已停止")
    except Exception:
        LOG.exception("服务退出")
        raise
