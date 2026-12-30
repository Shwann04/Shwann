"""Entrypoint used by the bundled Python runtime on Windows."""
import argparse
import contextlib
from datetime import datetime
import errno
import hashlib
import importlib.util
import msvcrt
import os
from pathlib import Path
import secrets
import shutil
import signal
import socket
import sqlite3
import subprocess
import sys
import uuid
import webbrowser


ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
BACKUPS = ROOT / "backups"
MEDIA = ("albums", "covers", "history", "queue", "harvest")
EXPECTED = ("users", "albums", "album_items", "history", "settings", "couples")


@contextlib.contextmanager
def locked():
    with (ROOT / ".wanwan.lock").open("a+b") as lock:
        lock.seek(0, os.SEEK_END)
        if not lock.tell():
            lock.write(b"\0")
            lock.flush()
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError as error:
            raise RuntimeError("程序正在使用这份资料。请从系统托盘退出 Shwann 后再试。") from error
        yield


def readonly(path):
    return contextlib.closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True))


def manifest(directory):
    result = {}
    for subdir in MEDIA:
        for path in (directory / subdir).rglob("*"):
            if path.is_file():
                with path.open("rb") as stream:
                    digest = hashlib.file_digest(stream, "sha256").hexdigest()
                result[path.relative_to(directory).as_posix()] = (path.stat().st_size, digest)
    return result


def inspect(directory):
    with readonly(directory / "app.db") as db:
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise RuntimeError("数据库完整性检查失败。请保留原件并使用一份有效备份。")
        counts = {table: db.execute(f"SELECT count(*) FROM {table}").fetchone()[0] for table in EXPECTED}
        missing = 0
        for user, stored, album_id in db.execute(
            "SELECT album_items.user_id, album_items.stored, albums.id FROM album_items "
            "LEFT JOIN albums ON albums.id = album_items.album_id"
        ):
            path = directory / "albums" / str(user) / stored
            if album_id is None or not path.is_file() or path.stat().st_size == 0:
                missing += 1
        return counts, missing


def timestamp():
    return datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]


def snapshot(source, target, clear_sessions=False):
    if target.exists() or not (source / "app.db").is_file():
        raise RuntimeError("找不到有效的源数据库，或目标资料已存在；未覆盖任何资料。")
    staged = target.with_name(".copy-" + uuid.uuid4().hex)
    staged.mkdir(parents=True)
    try:
        original = inspect(source)
        files = manifest(source)
        with readonly(source / "app.db") as old, contextlib.closing(sqlite3.connect(staged / "app.db")) as new:
            old.backup(new)
            new.execute("PRAGMA journal_mode=DELETE")
            if clear_sessions:
                new.execute("DELETE FROM sessions")
                new.commit()
        for subdir in MEDIA:
            if (source / subdir).is_dir():
                shutil.copytree(source / subdir, staged / subdir)
        if inspect(staged) != original or manifest(staged) != files:
            raise RuntimeError("数据库记录或文件哈希不一致，已中止复制。")
        staged.rename(target)
        print(f"核验成功：{original[0]['users']} 个账号、{original[0]['albums']} 本相册、"
              f"{original[0]['history']} 条历史、{len(files)} 个媒体文件；原有缺失相册文件 {original[1]} 个。")
    finally:
        if staged.exists():
            shutil.rmtree(staged)


def restore(source):
    candidate = ROOT / (".restore-" + timestamp())
    snapshot(source, candidate, clear_sessions=True)
    previous = BACKUPS / ("before-restore-" + timestamp())
    try:
        if DATA.exists():
            BACKUPS.mkdir(exist_ok=True)
            DATA.rename(previous)
        try:
            candidate.rename(DATA)
        except OSError:
            if previous.exists():
                previous.rename(DATA)
            raise
    finally:
        if candidate.exists():
            shutil.rmtree(candidate)
    print("恢复完成。原资料如存在，已保留在 backups。")


def before_upgrade():
    """Keep a consistent copy of pre-2.0 data before the first schema migration."""
    with readonly(DATA / "app.db") as db:
        if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='studio_jobs'").fetchone():
            return
        BACKUPS.mkdir(exist_ok=True)
        target = BACKUPS / ("before-2.0-" + timestamp() + ".sqlite3")
        with contextlib.closing(sqlite3.connect(target)) as copy:
            db.backup(copy)
            if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise RuntimeError("原资料库完整性检查失败，已停止升级。请从备份恢复。")


def serve(args):
    import ctypes
    ctypes.windll.kernel32.SetConsoleTitleW("Shwann/小帅子")
    signal.signal(signal.SIGBREAK, signal.default_int_handler)
    for app in ("ffmpeg.exe", "ffprobe.exe"):
        path = ROOT / "media" / app
        if not path.is_file():
            raise RuntimeError(f"缺少 {app}，请完整解压优盘包。")
        subprocess.run([str(path), "-version"], stdout=subprocess.DEVNULL, check=True, timeout=15)
    import PIL
    if importlib.util.find_spec("pygame") is None:
        raise RuntimeError("缺少 pygame，请完整解压优盘包。")
    first_run = not (DATA / "app.db").is_file()
    if first_run and not (ROOT / "share-edition").is_file():
        raise RuntimeError("未找到 data/app.db。请恢复资料备份，再启动程序。")

    os.environ["WANWAN_DATA_DIR"] = str(DATA)
    os.environ["WANWAN_PORTABLE"] = "1"
    os.environ["WANWAN_TRUST_LOCAL_CODE"] = "1" if args.trusted_code else "0"
    os.environ["PATH"] = str(ROOT / "media") + os.pathsep + os.environ.get("PATH", "")
    sys.path.insert(0, str(ROOT / "app"))
    import server
    from http.server import ThreadingHTTPServer

    class PortableHTTPServer(ThreadingHTTPServer):
        allow_reuse_address = False

        def server_bind(self):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            super().server_bind()

    try:
        httpd = PortableHTTPServer(("127.0.0.1", args.port), server.Handler)
    except OSError as error:
        # Windows can report access denied for a port held exclusively or reserved.
        if not args.port or (error.errno != errno.EADDRINUSE and
                            getattr(error, "winerror", None) not in (10013, 10048)):
            raise
        httpd = PortableHTTPServer(("127.0.0.1", 0), server.Handler)
    with httpd:
        httpd.daemon_threads = False
        if first_run:
            httpd.setup_token = secrets.token_urlsafe(32)
        else:
            before_upgrade()
            server.init_db()
            server.studio.start()
            server.harvest.startup(DATA)
        url = f"http://127.0.0.1:{httpd.server_port}/"
        opening = f"{url}setup#{httpd.setup_token}" if first_run else url
        print(f"{'首次设置' if first_run else 'Shwann/小帅子已打开'}：{opening}\n管理后台：{url}admin（先用管理员账号登录）\n"
              "请从系统托盘退出，或在启动窗口按 Ctrl+C。", flush=True)
        try:
            if os.environ.get("SHWANN_DESKTOP") == "1":
                import threading
                def watch_parent():
                    sys.stdin.readline()
                    httpd.shutdown()
                threading.Thread(target=watch_parent,daemon=True).start()
            if not args.no_browser:
                webbrowser.open(opening)
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("正在等待当前请求结束并关闭站点。", flush=True)
        finally:
            server.harvest.shutdown()
            with server.phone.lock:
                server.phone.stop()
            server.studio.shutdown()
    print("站点已关闭。", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("start", "backup", "restore", "migrate"), default="start", nargs="?")
    parser.add_argument("source", nargs="?", type=Path)
    parser.add_argument("--port", type=int, default=8767)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--trusted-code", action="store_true")
    args = parser.parse_args()
    with locked():
        if args.command == "start":
            serve(args)
        elif args.command == "backup":
            target = BACKUPS / ("backup-" + timestamp())
            snapshot(DATA, target)
            print(f"备份位置：{target}。请另外复制一份到其他磁盘。")
        elif args.source is None:
            parser.error("需要指定含 app.db 的源资料目录")
        elif args.command == "restore":
            restore(args.source)
        else:
            snapshot(args.source, DATA, clear_sessions=True)


if __name__ == "__main__":
    try:
        main()
    except (OSError, sqlite3.Error, RuntimeError, subprocess.SubprocessError) as error:
        print(f"未完成：{error}", file=sys.stderr)
        sys.exit(1)
