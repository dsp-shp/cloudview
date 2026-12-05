"""Encrypted file browser backed by rclone remotes."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import logging
import mimetypes
import os
import secrets
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse, Response
from PIL import Image, ImageOps
from starlette.types import ASGIApp, Receive, Scope, Send

from cloudview import SERVICE
from cloudview.server.encryption import Key
from cloudview.server.files import IMAGE_SUFFIXES, File, process_file

logger = logging.getLogger(__name__)

VIDEO_SUFFIXES = frozenset({".mp4", ".mov", ".mkv", ".avi", ".webm"})
REMOTE_LIST_TTL = 2.0
REMOTE_TYPE_TTL = 10.0
VIDEO_PREVIEW_DELAY = 0
CLIENT_DIR = Path(__file__).parents[1] / "client"
print(CLIENT_DIR)
INDEX_HTML = (CLIENT_DIR / "index.html").read_text()


class LogoutPriorityMiddleware:
    """Cancel active HTTP requests as soon as a logout request reaches ASGI."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self._requests: set[asyncio.Task[object]] = set()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        task = asyncio.current_task()
        if task is None:
            await self.app(scope, receive, send)
            return
        if scope["type"] == "http" and scope.get("path") in {"/logout", "/api/logout"}:
            for active in tuple(self._requests):
                if active is not task and not active.done():
                    active.cancel()
        else:
            self._requests.add(task)
        try:
            await self.app(scope, receive, send)
        finally:
            self._requests.discard(task)


@dataclass
class Download:
    status: str = "queued"
    progress: int = 0
    task: asyncio.Task[None] | None = None
    error: str | None = None
    cancel_event: threading.Event = field(default_factory=threading.Event)
    process: subprocess.Popen[str] | None = None


class DownloadCancelled(Exception):
    """Raised when a download is no longer needed by the active directory."""


def create_image_thumbnail(source: Path, target: Path) -> None:
    """Write a cached WebP cover whose shorter edge is 256 pixels."""
    if target.is_file():
        return

    target.parent.mkdir(parents=True, exist_ok=True)
    temporary: Path | None = None
    try:
        with Image.open(source) as opened:
            opened.seek(0)
            image = ImageOps.exif_transpose(opened)
            width, height = image.size
            if not width or not height:
                raise ValueError("image has invalid dimensions")
            scale = 256 / min(width, height)
            size = (max(1, round(width * scale)), max(1, round(height * scale)))
            if image.mode not in {"RGB", "RGBA"}:
                image = image.convert("RGBA" if "transparency" in image.info else "RGB")
            image = image.resize(size, Image.Resampling.LANCZOS)

            with tempfile.NamedTemporaryFile(
                dir=target.parent, suffix=".webp", delete=False
            ) as output:
                temporary = Path(output.name)
            image.save(temporary, format="WEBP", quality=82, method=4)
        os.replace(temporary, target)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


@dataclass
class VideoJob:
    id: str
    file: File
    media_type: str
    status: str = "queued"
    progress: int = 0
    video_path: Path | None = None
    temp_dir: Path | None = None
    error: str | None = None


class RemoteStore:
    """Maps remote encrypted objects into the local cache and session workspace."""

    def __init__(self, remote: str, cache: Path, workspace: Path, source_type: str, key: Key,
                 local_source: Path | None = None) -> None:
        self.source_type = source_type
        self.remote = remote.rstrip("/")
        self.cache = cache
        self.workspace = workspace
        self.key = key
        self.local_source = local_source
        try:
            self._loop = asyncio.get_running_loop()
        except RuntimeError:
            self._loop = None
        self.downloads: dict[str, Download] = {}
        self._processes: set[subprocess.Popen[str]] = set()
        self._processes_lock = threading.Lock()
        self._background_tasks: set[asyncio.Task[None]] = set()
        self._lists: dict[str, tuple[float, list[dict[str, object]]]] = {}
        self._types: dict[str, tuple[float, bool]] = {}
        self._listing_cache_root = cache.parent / f"{cache.name}-listings"
        self._fresh_lists: set[str] = set()
        self._refreshing_lists: set[str] = set()
        self._list_errors: dict[str, str] = {}
        self._last_list_refresh: dict[str, float] = {}
        self._active_directory: str | None = None

    def source(self, relative: str) -> str:
        if relative.startswith("/"):
            raise HTTPException(status_code=403, detail="Path is outside the remote directory")
        parts = Path(relative).parts
        if any(part in {"..", "."} for part in parts):
            raise HTTPException(status_code=403, detail="Path is outside the remote directory")
        return "/".join([self.remote, *parts]) if parts else self.remote

    def relative(self, source: str) -> str:
        return source[len(self.remote):].lstrip("/")

    def _run(self, *args: str) -> subprocess.CompletedProcess[str]:
        command = ["rclone", *args]
        started = time.monotonic()
        logger.info("rclone request started: %s", shlex.join(command))
        process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        with self._processes_lock:
            self._processes.add(process)
        try:
            try:
                stdout, stderr = process.communicate(timeout=30)
            except subprocess.TimeoutExpired:
                process.kill()
                stdout, stderr = process.communicate()
                raise subprocess.TimeoutExpired(command, 30, output=stdout, stderr=stderr)
            result = subprocess.CompletedProcess(command, process.returncode, stdout, stderr)
            if process.returncode:
                raise subprocess.CalledProcessError(process.returncode, command, stdout, stderr)
        except subprocess.CalledProcessError as exc:
            elapsed = time.monotonic() - started
            logger.error(
                "rclone request failed after %.3fs (exit=%s): %s; stderr=%s",
                elapsed,
                exc.returncode,
                shlex.join(command),
                (exc.stderr or "").strip(),
            )
            raise
        finally:
            with self._processes_lock:
                self._processes.discard(process)
        elapsed = time.monotonic() - started
        logger.info(
            "rclone request finished in %.3fs (stdout=%d bytes, stderr=%d bytes): %s",
            elapsed,
            len(result.stdout or ""),
            len(result.stderr or ""),
            shlex.join(command),
        )
        return result

    def terminate_processes(self) -> None:
        with self._processes_lock:
            processes = list(self._processes)
        for process in processes:
            if process.poll() is None:
                process.kill()

    def _copy_to(self, source: str, destination: Path, item: Download) -> None:
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            rc_port = probe.getsockname()[1]
        rc_password = secrets.token_urlsafe(24)
        command = [
            "rclone", "copyto", source, str(destination),
            "--rc", "--rc-addr", f"127.0.0.1:{rc_port}",
            "--rc-user", SERVICE, "--rc-pass", rc_password,
        ]
        display_command = [*command[:-1], "<redacted>"]
        started = time.monotonic()
        logger.info("rclone request started: %s", shlex.join(display_command))
        process = subprocess.Popen(
            command,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )
        item.process = process
        if item.cancel_event.is_set() and process.poll() is None:
            process.terminate()
        error_lines: list[str] = []
        assert process.stderr is not None

        def collect_output() -> None:
            for line in process.stderr:
                line = line.strip()
                if line:
                    error_lines.append(line)
                    if len(error_lines) > 30:
                        error_lines.pop(0)

        output_thread = threading.Thread(target=collect_output, daemon=True)
        output_thread.start()
        authorization = base64.b64encode(f"{SERVICE}:{rc_password}".encode()).decode("ascii")
        stats_url = f"http://127.0.0.1:{rc_port}/core/stats"
        last_logged_progress = -5
        while process.poll() is None:
            if item.cancel_event.is_set():
                process.terminate()
                break
            request = urllib.request.Request(
                stats_url,
                data=b"{}",
                headers={
                    "Authorization": f"Basic {authorization}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(request, timeout=1) as response:
                    stats = json.loads(response.read())
            except (OSError, ValueError, urllib.error.URLError):
                time.sleep(0.1)
                continue
            transfers = stats.get("transferring") or []
            percentages = [
                float(transfer["percentage"])
                for transfer in transfers
                if transfer.get("percentage") is not None
            ]
            if percentages:
                item.progress = min(99, max(item.progress, int(max(percentages))))
                if item.progress >= last_logged_progress + 5:
                    logger.info("rclone transfer progress: %d%% (%s)", item.progress, source)
                    last_logged_progress = item.progress
            time.sleep(0.25)
        try:
            return_code = process.wait(timeout=2)
        except subprocess.TimeoutExpired:
            logger.warning("rclone did not stop after termination; killing it: %s", shlex.join(display_command))
            process.kill()
            return_code = process.wait()
        item.process = None
        output_thread.join(timeout=1)
        elapsed = time.monotonic() - started
        if item.cancel_event.is_set():
            destination.unlink(missing_ok=True)
            logger.info("Cancelled obsolete rclone download after %.3fs: %s", elapsed, shlex.join(display_command))
            raise DownloadCancelled(source)
        if return_code:
            stderr = "\n".join(error_lines)
            logger.error(
                "rclone request failed after %.3fs (exit=%s): %s; stderr=%s",
                elapsed, return_code, shlex.join(display_command), stderr,
            )
            raise subprocess.CalledProcessError(return_code, display_command, stderr=stderr)
        logger.info("rclone request finished in %.3fs: %s", elapsed, shlex.join(display_command))

    def list_dir(self, source: str) -> list[dict[str, object]]:
        return self._load_remote_list(source, force=False)

    def _listing_path(self, source: str) -> Path:
        relative = Path(self.relative(source))
        if not relative.parts:
            return self._listing_cache_root / "_root.json"
        return self._listing_cache_root / relative / "_listing.json"

    def _visible_entries(self, source: str, entries: list[dict[str, object]]) -> list[dict[str, object]]:
        if self.local_source is None:
            return entries
        relative = Path(self.relative(source))
        excluded = (self.cache, self._listing_cache_root)
        return [
            entry for entry in entries
            if not any(
                _is_relative_to(
                    (self.local_source / relative / str(entry["Name"])).resolve(),
                    path.resolve(),
                )
                for path in excluded
            )
        ]

    def cached_list(self, source: str) -> list[dict[str, object]] | None:
        cached = self._lists.get(source)
        if cached is not None:
            return cached[1]
        path = self._listing_path(source)
        try:
            entries = json.loads(path.read_text())
            entries = self._visible_entries(source, entries)
        except (OSError, ValueError):
            relative = Path(self.relative(source))
            cached_directory = self.cache / relative
            if not cached_directory.is_dir():
                return None
            entries = []
            try:
                for item in cached_directory.iterdir():
                    if item.name.startswith("."):
                        continue
                    entries.append({
                        "Name": item.name,
                        "Path": item.name,
                        "Size": item.stat().st_size if item.is_file() else -1,
                        "IsDir": item.is_dir(),
                    })
            except OSError:
                return None
            if not entries:
                return None
        self._remember_list(source, entries)
        return entries

    def _remember_list(self, source: str, entries: list[dict[str, object]]) -> None:
        expires = time.monotonic()
        self._lists[source] = (expires, entries)
        self._types[source] = (expires, True)
        for entry in entries:
            child = source.rstrip("/") + "/" + str(entry["Name"])
            self._types[child] = (expires, bool(entry.get("IsDir", False)))

    def _save_list(self, source: str, entries: list[dict[str, object]]) -> None:
        self._remember_list(source, entries)
        self._fresh_lists.add(source)
        path = self._listing_path(source)
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary = path.with_suffix(path.suffix + ".tmp")
            temporary.write_text(json.dumps(entries, ensure_ascii=False))
            temporary.replace(path)
        except OSError:
            logger.exception("Could not persist cached directory listing for %s", source)

    def start_list_refresh(self, source: str) -> None:
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None
        if loop is not self._loop and self._loop is not None:
            self._loop.call_soon_threadsafe(self._start_list_refresh, source)
            return
        self._start_list_refresh(source)

    def _start_list_refresh(self, source: str) -> None:
        now = time.monotonic()
        last_refresh = self._last_list_refresh.get(source, 0)
        if source not in self._fresh_lists and now - last_refresh < 5:
            return
        self._fresh_lists.discard(source)
        if source in self._refreshing_lists:
            return
        self._list_errors.pop(source, None)
        self._last_list_refresh[source] = now
        self._refreshing_lists.add(source)
        task = asyncio.create_task(self._refresh_list(source))
        self._background_tasks.add(task)
        task.add_done_callback(self._background_tasks.discard)

    async def stop_background_tasks(self) -> None:
        tasks = list(self._background_tasks)
        for task in tasks:
            task.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)

    async def _refresh_list(self, source: str) -> None:
        try:
            await asyncio.to_thread(self._load_remote_list, source, True)
            self._list_errors.pop(source, None)
        except Exception:
            self._list_errors[source] = "Directory cannot be read"
            logger.exception("Could not refresh directory listing for %s", source)
        finally:
            self._refreshing_lists.discard(source)

    def _load_remote_list(self, source: str, force: bool) -> list[dict[str, object]]:
        cached = self._lists.get(source)
        if not force and cached is not None and time.monotonic() - cached[0] < REMOTE_LIST_TTL:
            return cached[1]
        output = self._run("lsjson", source, "--no-modtime").stdout
        entries = self._visible_entries(source, json.loads(output))
        self._save_list(source, entries)
        return entries

    def exists_dir(self, source: str) -> bool:
        cached = self._types.get(source)
        if cached is not None and time.monotonic() - cached[0] < REMOTE_TYPE_TTL:
            return cached[1]
        # The cache directory is scoped by the entered password (see
        # cache_directory), so a cached root is sufficient to unlock while
        # the remote is offline. Directory listings are refreshed in the
        # background after the UI opens and will pick up connectivity later.
        if source == self.remote and self._has_cached_root():
            self.cached_list(source)
            return True
        try:
            info = json.loads(self._run("lsjson", source, "--stat").stdout)
            is_dir = bool(info.get("IsDir", False))
            self._types[source] = (time.monotonic(), is_dir)
            return is_dir
        except (subprocess.CalledProcessError, FileNotFoundError):
            return False

    def _has_cached_root(self) -> bool:
        listing = self._listing_path(self.remote)
        try:
            json.loads(listing.read_text())
            return True
        except (OSError, ValueError):
            try:
                return self.cache.is_dir() and any(self.cache.iterdir())
            except OSError:
                return False

    def is_file(self, source: str) -> bool:
        cached = self._types.get(source)
        if cached is not None and time.monotonic() - cached[0] < REMOTE_TYPE_TTL:
            return not cached[1]
        try:
            info = json.loads(self._run("lsjson", source, "--stat").stdout)
            is_file = not info.get("IsDir", False)
            self._types[source] = (time.monotonic(), not is_file)
            return is_file
        except (subprocess.CalledProcessError, FileNotFoundError):
            return False

    def local_paths(self, source: str) -> tuple[Path, Path]:
        relative = self.relative(source)
        decrypted_parts = [self._plain_name(part) for part in Path(relative).parts]
        return self.cache / relative, self.workspace.joinpath(*decrypted_parts)

    def thumbnail_path(self, source: str) -> Path:
        relative = self.relative(source)
        cache_key = hashlib.sha256(relative.encode("utf-8")).hexdigest()
        _, local = self.local_paths(source)
        return local.parent / ".thumbnails" / f"{cache_key}.webp"

    def _plain_name(self, name: str) -> str:
        try:
            return self.key.decrypt_text(name)
        except ValueError:
            return name

    def local_directory_path(self, source: str) -> Path:
        relative = Path(self.relative(source))
        decrypted_parts = [self._plain_name(part) for part in relative.parts]
        return self.workspace.joinpath(*decrypted_parts)

    def state(self, source: str) -> Download:
        cache_path, workspace_path = self.local_paths(source)
        if workspace_path.is_file():
            return Download("ready", 100)
        rel = self.relative(source)
        item = self.downloads.get(rel)
        if item is not None and item.status == "cancelled" and item.task and item.task.done():
            self.downloads.pop(rel, None)
            item = None
        if item is None:
            item = Download()
            self.downloads[rel] = item
            item.task = asyncio.create_task(self._download(source, cache_path, workspace_path, item))
        return item

    def activate_directory(self, source: str) -> None:
        relative = self.relative(source)
        if relative == self._active_directory:
            return
        self._active_directory = relative
        for rel, item in list(self.downloads.items()):
            if rel.rpartition("/")[0] == relative:
                continue
            if item.status in {"ready", "failed", "cancelled"}:
                continue
            item.status = "cancelled"
            item.cancel_event.set()
            process = item.process
            if process is not None and process.poll() is None:
                process.terminate()
            logger.info("Cancelling download outside active directory %s: %s", relative, rel)

    def peek_state(self, source: str) -> Download:
        """Return the known download state without starting a download."""
        if self.local_paths(source)[1].is_file():
            return Download("ready", 100)
        return self.downloads.get(self.relative(source), Download("deferred"))

    async def _download(self, source: str, cached: Path, local: Path, item: Download) -> None:
        temporary_cache = cached.with_name(f".{cached.name}.{uuid.uuid4().hex}.part")
        try:
            if item.cancel_event.is_set():
                raise DownloadCancelled(source)
            item.status = "downloading"
            cached.parent.mkdir(parents=True, exist_ok=True)
            local.parent.mkdir(parents=True, exist_ok=True)
            if not cached.is_file():
                try:
                    await asyncio.to_thread(self._copy_to, source, temporary_cache, item)
                    # Publish only complete downloads. A directory switch can
                    # cancel another transfer, but must not discard a file that
                    # rclone finished just before the cancellation was observed.
                    temporary_cache.replace(cached)
                finally:
                    temporary_cache.unlink(missing_ok=True)
            if item.cancel_event.is_set():
                raise DownloadCancelled(source)
            item.progress = 100
            item.status = "decrypting"
            file = process_file(cached, self.key)
            file.decrypted_path = local
            if file.encrypted:
                await asyncio.to_thread(file.decrypt_content)
            else:
                await asyncio.to_thread(shutil.copyfile, cached, local)
            item.status = "ready"
            item.progress = 100
        except DownloadCancelled:
            item.status = "cancelled"
            if self.downloads.get(self.relative(source)) is item:
                self.downloads.pop(self.relative(source), None)
        except asyncio.CancelledError:
            item.status = "cancelled"
            raise
        except Exception as exc:
            logger.exception("Could not download/decrypt remote object %s", source)
            item.status = "failed"
            item.error = str(exc) or "Could not download file"
        finally:
            temporary_cache.unlink(missing_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    workspace = Path(tempfile.mkdtemp(prefix=f"{SERVICE}-session-"))
    app.state.workspace = workspace
    app.state.store = None
    try:
        yield
    finally:
        if app.state.store is not None:
            app.state.store.terminate_processes()
            await app.state.store.stop_background_tasks()
            downloads = list(app.state.store.downloads.values())
            for item in downloads:
                if item.task and not item.task.done():
                    item.cancel_event.set()
                    process = item.process
                    if process is not None and process.poll() is None:
                        process.terminate()
            tasks = [item.task for item in downloads if item.task is not None]
            if tasks:
                try:
                    await asyncio.wait_for(asyncio.gather(*tasks, return_exceptions=True), timeout=5)
                except TimeoutError:
                    logger.warning("Timed out waiting for downloads to stop during shutdown")
                    for item in downloads:
                        process = item.process
                        if process is not None and process.poll() is None:
                            process.kill()
        shutil.rmtree(workspace, ignore_errors=True)

        if not app.state.use_cache:
            shutil.rmtree(cache_directory(app), ignore_errors=True)
            shutil.rmtree(f"{cache_directory(app)}-listings", ignore_errors=True)


async def _finish_logout(
    store: RemoteStore | None,
    workspace: Path,
    tasks: set[asyncio.Task[None]],
) -> None:
    """Stop session work and remove decrypted files after logout has returned."""
    for task in tasks:
        task.cancel()
    processes: list[subprocess.Popen[str]] = []
    if store is not None:
        for task in list(store._background_tasks):
            task.cancel()
        for item in store.downloads.values():
            item.cancel_event.set()
            if item.task is not None:
                item.task.cancel()
            if item.process is not None:
                processes.append(item.process)
        store.downloads.clear()

    def cleanup() -> None:
        if store is not None:
            store.terminate_processes()
        for process in processes:
            if process.poll() is None:
                try:
                    process.kill()
                except OSError:
                    pass
        shutil.rmtree(workspace, ignore_errors=True)

    await asyncio.to_thread(cleanup)


def create_app(
    source_root: str | Path | None,
    use_cache: bool = True
) -> FastAPI:
    """Create the app for a local path or an rclone remote specification."""
    app = FastAPI(title=SERVICE.capitalize(), lifespan=lifespan)
    app.add_middleware(LogoutPriorityMiddleware)
    source_type, source_path = source_root.split(':')
    source_path = Path(source_path)
    if source_type.strip() == 'local':
        source_root = str(Path(source_root.split(':')[1]).expanduser().resolve())
        source_path = source_path.expanduser().resolve()
    app.state.source_type = source_type
    app.state.source_path = source_path
    app.state.remote_root = source_root.rstrip("/")
    app.state.remote = app.state.remote_root
    app.state.key = None
    app.state.password = ""
    app.state.use_cache = use_cache
    video_jobs: dict[str, VideoJob] = {}
    video_expiry_tasks: dict[str, asyncio.Task[None]] = {}
    video_prepare_tasks: set[asyncio.Task[None]] = set()

    def store() -> RemoteStore:
        if app.state.store is None:
            raise HTTPException(status_code=401, detail="Enter the password to unlock files")
        return app.state.store

    def has_source_access() -> bool:
        return app.state.store is not None

    def schedule_video_cleanup(job: VideoJob) -> None:
        previous = video_expiry_tasks.pop(job.id, None)
        if previous is not None:
            previous.cancel()
        video_expiry_tasks[job.id] = asyncio.create_task(_expire_video_job(job, video_jobs, video_expiry_tasks))

    @app.get("/", response_class=HTMLResponse)
    def index() -> str:
        return INDEX_HTML

    @app.get("/api/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/service-worker.js")
    def service_worker() -> FileResponse:
        return FileResponse(
            CLIENT_DIR / "service-worker.js",
            media_type="application/javascript",
            headers={"Service-Worker-Allowed": "/", "Cache-Control": "no-cache"},
        )

    @app.get("/api/session")
    def session_status() -> dict[str, bool]:
        return {"unlocked": app.state.store is not None}

    @app.get("/logout", response_model=None)
    @app.post("/logout", response_model=None)
    async def logout(request: Request) -> dict[str, bool | str] | RedirectResponse:
        current_store = app.state.store
        old_workspace = app.state.workspace
        app.state.store = None
        app.state.key = None
        app.state.password = ""
        app.state.remote = app.state.remote_root
        app.state.workspace = Path(tempfile.mkdtemp(prefix=f"{SERVICE}-session-"))
        background_tasks = set(video_prepare_tasks) | set(video_expiry_tasks.values())
        video_prepare_tasks.clear()
        video_expiry_tasks.clear()
        video_jobs.clear()
        asyncio.create_task(_finish_logout(current_store, old_workspace, background_tasks))
        if request.method == "GET":
            return RedirectResponse("/", status_code=303)
        return {"unlocked": False, "event": "logout"}

    @app.post("/api/unlock")
    async def unlock(request: Request) -> dict[str, bool]:
        try:
            payload = await request.json()
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid request body") from exc
        password = payload.get("password") if isinstance(payload, dict) else None
        if not isinstance(password, str) or not password:
            raise HTTPException(status_code=400, detail="Enter your password")
        key = await asyncio.to_thread(Key, password)
        app.state.password = password
        app.state.key = key
        app.state.remote = app.state.remote_root + "/" + key.encrypt_text(password)
        cache_root = cache_directory(app)
        cache_root.mkdir(parents=True, exist_ok=True)
        new_store = RemoteStore(
            app.state.remote, cache_root, app.state.workspace, app.state.source_type, key,
            local_source=app.state.source_path if app.state.source_type.strip() == "local" else None,
        )
        if not await asyncio.to_thread(new_store.exists_dir, new_store.remote):
            raise HTTPException(status_code=404, detail="Remote directory not found")
        app.state.store = new_store
        return {"unlocked": True}

    @app.get("/api/list")
    def list_directory(
        path: str = Query(default=""),
        cached: bool = Query(default=False),
    ) -> dict[str, object]:
        if not has_source_access():
            return {"display_path": "/", "entries": [], "inaccessible": True}
        remote = store().source(path)
        store().activate_directory(remote)
        cached_children = store().cached_list(remote)
        if cached_children is not None:
            if not cached or remote not in store()._fresh_lists:
                store().start_list_refresh(remote)
            children = cached_children
            stale = remote not in store()._fresh_lists
        else:
            if remote in store()._list_errors:
                store()._list_errors.pop(remote, None)
                raise HTTPException(status_code=404, detail="Directory not found")
            store().start_list_refresh(remote)
            relative = store().relative(remote)
            display_parts = [store()._plain_name(part) for part in Path(relative).parts]
            return {
                "display_path": "/" + "/".join(display_parts),
                "entries": [],
                "stale": True,
                "loading": True,
            }
        try:
            relative = store().relative(remote)
            display_parts = [store()._plain_name(part) for part in Path(relative).parts]
            result = []
            labels: dict[str, str] = {}
            for child in children:
                if child.get("IsDir"):
                    continue
                name = str(child["Name"])
                try:
                    labels[name] = app.state.key.decrypt_text(name)
                except ValueError:
                    labels[name] = name
            has_other_files = any(
                not child.get("IsDir")
                and Path(labels[str(child["Name"])]).suffix.lower() not in IMAGE_SUFFIXES
                for child in children
            )
            thumbnail_names: set[str] = set()
            if has_other_files:
                thumbnail_dir = remote.rstrip("/") + "/" + app.state.key.encrypt_text(".thumbnails")
                thumbnails = store().cached_list(thumbnail_dir)
                if thumbnails is not None:
                    if thumbnail_dir not in store()._fresh_lists:
                        store().start_list_refresh(thumbnail_dir)
                    thumbnail_names = {
                        str(item["Name"]) for item in thumbnails if not item.get("IsDir")
                    }
                else:
                    store().start_list_refresh(thumbnail_dir)
            for child in children:
                name = str(child["Name"])
                if name.startswith("."):
                    continue
                child_source = remote.rstrip("/") + "/" + name
                child_path = store().relative(child_source)
                label = labels.get(name)
                if child.get("IsDir"):
                    try:
                        label = app.state.key.decrypt_text(name)
                    except ValueError:
                        label = name
                    if label.startswith('.'):
                        continue
                    result.append({"name": name, "label": label,
                                   "path": child_path, "is_dir": True, "preview_path": None})
                    continue
                suffix = Path(label).suffix.lower()
                is_image = suffix in IMAGE_SUFFIXES
                is_video = suffix in VIDEO_SUFFIXES
                thumb_name = app.state.key.encrypt_text(label + ".jpg")
                preview_dir = remote.rstrip("/") + "/" + app.state.key.encrypt_text(".thumbnails")
                preview_source = preview_dir + "/" + thumb_name
                preview = child_source if is_image else (preview_source if thumb_name in thumbnail_names else None)
                status = {"status": "deferred", "progress": 0}
                if is_image:
                    state = store().peek_state(child_source)
                    status = {"status": state.status, "progress": state.progress, "error": state.error}
                elif is_video and store().local_paths(child_source)[1].is_file():
                    status = {"status": "ready", "progress": 100}
                preview_status = {"preview_status": "deferred", "preview_progress": 0}
                if preview is not None:
                    preview_state = store().peek_state(preview)
                    preview_status = {"preview_status": preview_state.status,
                                      "preview_progress": preview_state.progress,
                                      "preview_error": preview_state.error}
                preview_rel = store().relative(preview) if preview else None
                result.append({"name": name, "label": label, "path": child_path,
                               "is_dir": False, "is_image": is_image,
                               "is_video": is_video, "preview_path": preview_rel,
                               **status, **preview_status})
            result.sort(key=lambda item: (not item["is_dir"], str(item["label"]).casefold()))
        except (OSError, subprocess.CalledProcessError, ValueError) as exc:
            raise HTTPException(status_code=403, detail="Directory cannot be read") from exc
        thumbnail_dir = remote.rstrip("/") + "/" + app.state.key.encrypt_text(".thumbnails")
        loading = remote in store()._refreshing_lists or thumbnail_dir in store()._refreshing_lists
        return {"display_path": "/" + "/".join(display_parts), "entries": result,
                "stale": stale or loading, "loading": loading}

    @app.get("/api/status")
    async def download_status(path: str = Query(default="")) -> dict[str, object]:
        current = store()
        relative = current.relative(current.source(path))
        prefix = f"{relative.rstrip('/')}/" if relative else ""
        downloads = {
            rel: {"status": item.status, "progress": item.progress, "error": item.error}
            for rel, item in current.downloads.items()
            if rel.startswith(prefix)
        }
        return {"downloads": downloads}

    @app.post("/api/open-in-finder")
    async def open_in_finder(path: str = Query(default="")) -> dict[str, bool]:
        remote = store().source(path)
        if not await asyncio.to_thread(store().exists_dir, remote):
            raise HTTPException(status_code=404, detail="Directory not found")
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Directory not found")
        if sys.platform != "darwin":
            raise HTTPException(status_code=501, detail="Finder is available only on macOS")
        local = store().local_directory_path(remote)
        local.mkdir(parents=True, exist_ok=True)
        try:
            process = await asyncio.create_subprocess_exec(
                "open", str(local),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            asyncio.create_task(process.wait())
        except OSError as exc:
            raise HTTPException(status_code=500, detail="Could not open folder in Finder") from exc
        return {"opened": True}

    @app.get("/api/image")
    async def get_image(
        path: str = Query(...), size: str = Query(default="original")
    ) -> Response:
        if size not in {"original", "thumbnail"}:
            raise HTTPException(status_code=422, detail="Unsupported image size")
        source = store().source(path)
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Image not found")
        state = store().state(source)
        if state.status == "failed":
            raise HTTPException(status_code=422, detail=state.error or "Could not download image")
        if state.status != "ready":
            return Response(status_code=202, headers={"Retry-After": "1"})
        _, local = store().local_paths(source)
        if size == "thumbnail":
            thumbnail = store().thumbnail_path(source)
            try:
                await asyncio.to_thread(create_image_thumbnail, local, thumbnail)
                return FileResponse(thumbnail, media_type="image/webp")
            except Exception:
                logger.warning("Could not create image thumbnail for %s", source, exc_info=True)
        return FileResponse(local, media_type=mimetypes.guess_type(local.name)[0] or "application/octet-stream")

    @app.post("/api/video/jobs")
    async def start_video_job(path: str = Query(...)) -> dict[str, str]:
        source = store().source(path)
        cache_path, local = store().local_paths(source)
        if not local.is_file() and not await asyncio.to_thread(store().is_file, source):
            raise HTTPException(status_code=404, detail="Video not found")
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Video not found")
        job_file = File.__new__(File)
        job_file.path = cache_path
        job_file.key = app.state.key
        job_file.encrypted_path = cache_path
        job_file.decrypted_path = local
        job_file._encrypted = True
        job = VideoJob(uuid.uuid4().hex, job_file,
                       mimetypes.guess_type(local.name)[0] or "application/octet-stream")
        # A previously downloaded and decrypted video is already browser-ready.
        # Return its playable endpoint immediately instead of scheduling a job
        # and making the client poll for a result that is already available.
        if local.is_file():
            job.video_path = local
            job.progress = 100
            job.status = "ready"
            video_jobs[job.id] = job
            schedule_video_cleanup(job)
            return {"job_id": job.id, "video_url": f"/api/video/jobs/{job.id}/file"}
        video_jobs[job.id] = job
        task = asyncio.create_task(_prepare_video(job, video_jobs, video_expiry_tasks, store(), source))
        video_prepare_tasks.add(task)
        task.add_done_callback(video_prepare_tasks.discard)
        return {"job_id": job.id}

    @app.get("/api/video/jobs/{job_id}")
    async def get_video_job(job_id: str) -> dict[str, object]:
        job = video_jobs.get(job_id)
        if job is None:
            raise HTTPException(status_code=404, detail="Video job not found")
        if job.status in {"ready", "failed"}:
            schedule_video_cleanup(job)
        return {"status": job.status, "progress": job.progress, "error": job.error,
                "video_url": f"/api/video/jobs/{job.id}/file" if job.status == "ready" else None}

    @app.get("/api/video/jobs/{job_id}/file")
    async def get_prepared_video(job_id: str) -> FileResponse:
        job = video_jobs.get(job_id)
        if job is None or job.status != "ready" or job.video_path is None:
            raise HTTPException(status_code=409, detail="Video is not ready")
        schedule_video_cleanup(job)
        return FileResponse(job.video_path, media_type=job.media_type)

    @app.get("/client/{asset:path}")
    def client_asset(asset: str) -> FileResponse:
        asset_path = (CLIENT_DIR / asset).resolve()
        if CLIENT_DIR.resolve() not in asset_path.parents or not asset_path.is_file():
            raise HTTPException(status_code=404, detail="Client asset not found")
        return FileResponse(asset_path, headers={"Cache-Control": "no-cache"})

    @app.get("/{path:path}", response_class=HTMLResponse)
    def client_route(path: str) -> str:
        if path.strip("/ ") == "favicon.ico":
            return INDEX_HTML
        if not app.state.key or path.strip("/ ") == "logout":
            return RedirectResponse("/")
        parts = []
        for x in str(path).split("/"):
            print(x)
            try:
                app.state.key.decrypt_text(x)
                parts.append(x)
            except ValueError:
                parts.append(app.state.key.encrypt_text(x))
        print(parts)
        new_path = '/'.join(parts).strip("/ ")
        print(new_path)
        return INDEX_HTML if new_path == path.strip("/ ") else RedirectResponse("/" + new_path)



    return app


def cache_directory(app: FastAPI) -> Path:
    base = Path.home() / f".cache/{SERVICE}" / app.state.source_type
    safe_name = str(app.state.source_path).replace(":", "_").strip("/_")
    return base / safe_name / app.state.key.encrypt_text(app.state.password)


def _is_relative_to(path: Path, parent: Path) -> bool:
    try:
        path.relative_to(parent)
        return True
    except ValueError:
        return False


async def _prepare_video(job: VideoJob, jobs: dict[str, VideoJob], expiry_tasks: dict[str, asyncio.Task[None]],
                         store: RemoteStore, source: str) -> None:
    """Download encrypted video on demand, then decrypt to a temporary file."""
    try:
        download = store.state(source)
        started = time.monotonic()
        while download.status not in {"ready", "failed"}:
            job.status = "downloading" if download.status == "downloading" else download.status
            job.progress = download.progress
            await asyncio.sleep(0.1)
        if download.status == "failed":
            raise ValueError(download.error or "Could not download video")
        job.status = "processing"
        await asyncio.sleep(max(0, VIDEO_PREVIEW_DELAY - (time.monotonic() - started)))
        job.video_path = store.local_paths(source)[1]
        job.progress = 100
        job.status = "ready"
        expiry_tasks[job.id] = asyncio.create_task(_expire_video_job(job, jobs, expiry_tasks))
    except Exception as exc: # noqa: BLE001
        job.status = "failed"
        job.error = str(exc) or "Could not prepare video"
        expiry_tasks[job.id] = asyncio.create_task(_expire_video_job(job, jobs, expiry_tasks))


async def _expire_video_job(job: VideoJob, jobs: dict[str, VideoJob], expiry_tasks: dict[str, asyncio.Task[None]]) -> None:
    try:
        await asyncio.sleep(30 * 60)
    except asyncio.CancelledError:
        return
    jobs.pop(job.id, None)
    expiry_tasks.pop(job.id, None)
