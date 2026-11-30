"""Local browser that simulates a remote encrypted file store."""

from __future__ import annotations

import asyncio
import mimetypes
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse, Response

from cloudview.directories import process_directory
from cloudview.encryption import Key
from cloudview.files import EncryptedImageFile, File, ImageFile, process_file

PASSWORD = ""
VIDEO_SUFFIXES = frozenset({".mp4", ".mov", ".mkv", ".avi", ".webm"})
VIDEO_PREVIEW_DELAY = 0
DOWNLOAD_BYTES_PER_SECOND = 2 * 1024 * 1024
INDEX_HTML = (Path(__file__).parent / "client/index.html").read_text()


@dataclass
class Download:
    status: str = "queued"
    progress: int = 0
    task: asyncio.Task[None] | None = None
    error: str | None = None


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

    def __init__(self, remote: Path, cache: Path, workspace: Path, key: Key) -> None:
        self.remote = remote.resolve()
        self.cache = cache
        self.workspace = workspace
        self.key = key
        self.downloads: dict[str, Download] = {}

    def source(self, relative: str) -> Path:
        path = (self.remote / relative).resolve()
        if not path.is_relative_to(self.remote):
            raise HTTPException(status_code=403, detail="Path is outside the remote directory")
        return path

    def local_paths(self, source: Path) -> tuple[Path, Path]:
        relative = source.relative_to(self.remote)
        decrypted_parts = []
        prefix = self.remote
        for component in relative.parts:
            prefix = prefix / component
            try:
                decrypted_parts.append(process_directory(prefix, self.key).decrypted_path.name
                                       if prefix.is_dir() else process_file(prefix, self.key).decrypted_path.name)
            except (OSError, ValueError):
                decrypted_parts.append(component)
        return self.cache / relative, self.workspace.joinpath(*decrypted_parts)

    def local_directory_path(self, source: Path) -> Path:
        relative = source.relative_to(self.remote)
        decrypted_parts = []
        prefix = self.remote
        for component in relative.parts:
            prefix = prefix / component
            try:
                decrypted_parts.append(process_directory(prefix, self.key).decrypted_path.name)
            except (OSError, ValueError):
                decrypted_parts.append(component)
        return self.workspace.joinpath(*decrypted_parts)

    def state(self, source: Path) -> Download:
        cache_path, workspace_path = self.local_paths(source)
        if workspace_path.is_file():
            return Download("ready", 100)
        rel = source.relative_to(self.remote).as_posix()
        item = self.downloads.get(rel)
        if item is None:
            item = Download()
            self.downloads[rel] = item
            item.task = asyncio.create_task(self._download(source, cache_path, workspace_path, item))
        return item

    async def _download(self, source: Path, cached: Path, local: Path, item: Download) -> None:
        try:
            item.status = "downloading"
            cached.parent.mkdir(parents=True, exist_ok=True)
            local.parent.mkdir(parents=True, exist_ok=True)
            size = source.stat().st_size
            if not cached.is_file():
                await asyncio.to_thread(shutil.copyfile, source, cached)
                delay = size / DOWNLOAD_BYTES_PER_SECOND
                started = time.monotonic()
                while time.monotonic() - started < delay:
                    elapsed = time.monotonic() - started
                    item.progress = min(99, int(100 * elapsed / max(delay, 0.001)))
                    await asyncio.sleep(min(0.1, delay - elapsed))
            item.status = "decrypting"
            file = process_file(cached, self.key)
            file.decrypted_path = local
            if file.encrypted:
                await asyncio.to_thread(file.decrypt_content)
            else:
                await asyncio.to_thread(shutil.copyfile, cached, local)
            item.status = "ready"
            item.progress = 100
        except Exception as exc:
            item.status = "failed"
            item.error = str(exc) or "Could not download file"


@asynccontextmanager
async def lifespan(app: FastAPI):
    workspace = Path(tempfile.mkdtemp(prefix="cloudview-session-"))
    app.state.workspace = workspace
    app.state.store = None
    try:
        yield
    finally:
        if app.state.store is not None:
            for item in app.state.store.downloads.values():
                if item.task and not item.task.done():
                    item.task.cancel()
        shutil.rmtree(workspace, ignore_errors=True)


def create_app(source_path: str | Path | None) -> FastAPI:
    """Create the app for a source specification such as ``local:/path``."""
    if not (source_path or "").startswith("local:"):
        raise ValueError(f"Unsupported source: {source_path.split(':')[0]}")
    app = FastAPI(title="Cloudview", lifespan=lifespan)
    source_type, source_path = source_path.split(':')

    configured_path = Path(source_path).expanduser()
    app.state.source_type = source_type
    app.state.source_path = configured_path.resolve()
    app.state.remote = app.state.source_path
    app.state.key = None
    video_jobs: dict[str, VideoJob] = {}
    video_expiry_tasks: dict[str, asyncio.Task[None]] = {}

    def store() -> RemoteStore:
        if app.state.store is None:
            raise HTTPException(status_code=401, detail="Enter the password to unlock Cloudview")
        return app.state.store

    def has_source_access() -> bool:
        remote_root = store().remote
        return remote_root.is_dir() and remote_root.name == app.state.key.encrypt_text(PASSWORD)

    def cache_directory(key: Key) -> Path:
        base = Path.home() / ".cache/cloudview" / app.state.source_type
        for part in app.state.source_path.parts:
            if part != app.state.source_path.anchor:
                base /= part
        return base / app.state.remote.name

    def schedule_video_cleanup(job: VideoJob) -> None:
        previous = video_expiry_tasks.pop(job.id, None)
        if previous is not None:
            previous.cancel()
        video_expiry_tasks[job.id] = asyncio.create_task(_expire_video_job(job, video_jobs, video_expiry_tasks))

    @app.get("/", response_class=HTMLResponse)
    def index() -> str:
        return INDEX_HTML

    @app.get("/api/session")
    def session_status() -> dict[str, bool]:
        return {"unlocked": app.state.store is not None}

    @app.post("/api/unlock")
    async def unlock(request: Request) -> dict[str, bool]:
        global PASSWORD
        try:
            payload = await request.json()
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Некорректное тело запроса") from exc
        password = payload.get("password") if isinstance(payload, dict) else None
        if not isinstance(password, str) or not password:
            raise HTTPException(status_code=400, detail="Введите пароль")
        key = await asyncio.to_thread(Key, password)
        if not app.state.source_path.is_dir():
            raise HTTPException(status_code=404, detail="Удалённая директория не найдена")
        PASSWORD = password
        app.state.key = key
        app.state.remote = app.state.source_path / key.encrypt_text(password)
        cache_root = cache_directory(key)
        cache_root.mkdir(parents=True, exist_ok=True)
        app.state.store = RemoteStore(
            app.state.remote, cache_root, app.state.workspace, key
        )
        return {"unlocked": True}

    @app.get("/api/list")
    async def list_directory(path: str = Query(default="")) -> dict[str, object]:
        if not has_source_access():
            return {"display_path": "/", "entries": [], "inaccessible": True}
        remote = store().source(path)
        if not remote.is_dir():
            raise HTTPException(status_code=404, detail="Directory not found")
        try:
            relative = remote.relative_to(store().remote)
            display_parts = []
            prefix = store().remote
            for part in relative.parts:
                prefix /= part
                display_parts.append(process_directory(prefix, app.state.key).decrypted_path.name)
            result = []
            for child in remote.iterdir():
                if child.name.startswith("."):
                    continue
                child_path = child.relative_to(store().remote).as_posix()
                if child.is_dir():
                    directory = process_directory(child, app.state.key)
                    if directory.decrypted_path.name.startswith('.'):
                        continue
                    result.append({"name": child.name, "label": directory.decrypted_path.name,
                                   "path": child_path, "is_dir": True, "preview_path": None})
                    continue
                file = process_file(child, app.state.key)
                is_image = isinstance(file, (ImageFile, EncryptedImageFile))
                thumbnail = getattr(file, "thumbnail", None)
                preview = child if is_image else (thumbnail.path if thumbnail else None)
                is_video = file.decrypted_path.suffix.lower() in VIDEO_SUFFIXES
                status = {"status": "deferred", "progress": 0}
                if not is_video:
                    state = store().state(child)
                    status = {"status": state.status, "progress": state.progress, "error": state.error}
                preview_status = {"preview_status": "deferred", "preview_progress": 0}
                if preview is not None:
                    preview_state = store().state(preview)
                    preview_status = {"preview_status": preview_state.status,
                                      "preview_progress": preview_state.progress}
                preview_rel = preview.relative_to(store().remote).as_posix() if preview and preview.is_relative_to(store().remote) else None
                result.append({"name": child.name, "label": file.decrypted_path.name, "path": child_path,
                               "is_dir": False, "is_image": is_image,
                               "is_video": is_video, "preview_path": preview_rel,
                               **status, **preview_status})
            result.sort(key=lambda item: (not item["is_dir"], str(item["label"]).casefold()))
        except OSError as exc:
            raise HTTPException(status_code=403, detail="Directory cannot be read") from exc
        return {"display_path": "/" + "/".join(display_parts), "entries": result}

    @app.post("/api/open-in-finder")
    async def open_in_finder(path: str = Query(default="")) -> dict[str, bool]:
        remote = store().source(path)
        if not remote.is_dir():
            raise HTTPException(status_code=404, detail="Directory not found")
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Directory not found")
        if sys.platform != "darwin":
            raise HTTPException(status_code=501, detail="Finder is available only on macOS")
        local = store().local_directory_path(remote)
        local.mkdir(parents=True, exist_ok=True)
        try:
            subprocess.Popen(
                ["open", str(local)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
        except OSError as exc:
            raise HTTPException(status_code=500, detail="Не удалось открыть папку в Finder") from exc
        return {"opened": True}

    @app.get("/api/image")
    async def get_image(path: str = Query(...)) -> Response:
        source = store().source(path)
        if not source.is_file():
            raise HTTPException(status_code=404, detail="Image not found")
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Image not found")
        state = store().state(source)
        if state.status == "failed":
            raise HTTPException(status_code=422, detail=state.error or "Could not download image")
        if state.status != "ready":
            return Response(status_code=202, headers={"Retry-After": "1"})
        _, local = store().local_paths(source)
        return Response(local.read_bytes(), media_type=mimetypes.guess_type(local.name)[0] or "application/octet-stream")

    @app.post("/api/video/jobs")
    async def start_video_job(path: str = Query(...)) -> dict[str, str]:
        source = store().source(path)
        if not source.is_file():
            raise HTTPException(status_code=404, detail="Video not found")
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Video not found")
        cache_path, local = store().local_paths(source)
        job_file = process_file(source, app.state.key)
        job_file.encrypted_path = cache_path
        job_file.path = cache_path
        job_file.decrypted_path = local
        job = VideoJob(uuid.uuid4().hex, job_file,
                       mimetypes.guess_type(local.name)[0] or "application/octet-stream")
        video_jobs[job.id] = job
        asyncio.create_task(_prepare_video(job, video_jobs, video_expiry_tasks, store(), source))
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

    @app.get("/{path:path}", response_class=HTMLResponse)
    def client_route(path: str) -> str:
        return INDEX_HTML

    return app


async def _prepare_video(job: VideoJob, jobs: dict[str, VideoJob], expiry_tasks: dict[str, asyncio.Task[None]],
                         store: RemoteStore, source: Path) -> None:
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
    except Exception as exc:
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
