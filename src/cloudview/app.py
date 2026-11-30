"""Encrypted file browser backed by rclone remotes."""

from __future__ import annotations

import asyncio
import json
import logging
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

from cloudview.encryption import Key
from cloudview.files import File, process_file

PASSWORD = ""
VIDEO_SUFFIXES = frozenset({".mp4", ".mov", ".mkv", ".avi", ".webm"})
VIDEO_PREVIEW_DELAY = 0
INDEX_HTML = (Path(__file__).parent / "client/index.html").read_text()
logger = logging.getLogger(__name__)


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

    def __init__(self, remote: str, cache: Path, workspace: Path, source_type: str, key: Key) -> None:
        self.source_type = source_type
        self.remote = remote.rstrip("/")
        self.cache = cache
        self.workspace = workspace
        self.key = key
        self.downloads: dict[str, Download] = {}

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
        return subprocess.run(["rclone", *args], capture_output=True, text=True, check=True)

    def list_dir(self, source: str) -> list[dict[str, object]]:
        output = self._run("lsjson", source, "--no-modtime").stdout
        return json.loads(output)

    def exists_dir(self, source: str) -> bool:
        try:
            info = json.loads(self._run("lsjson", source, "--stat").stdout)
            return bool(info.get("IsDir", False))
        except (subprocess.CalledProcessError, FileNotFoundError):
            return False

    def is_file(self, source: str) -> bool:
        try:
            info = json.loads(self._run("lsjson", source, "--stat").stdout)
            return not info.get("IsDir", False)
        except (subprocess.CalledProcessError, FileNotFoundError):
            return False

    def local_paths(self, source: str) -> tuple[Path, Path]:
        relative = self.relative(source)
        decrypted_parts = [self._plain_name(part) for part in Path(relative).parts]
        return self.cache / relative, self.workspace.joinpath(*decrypted_parts)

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
        if item is None:
            item = Download()
            self.downloads[rel] = item
            item.task = asyncio.create_task(self._download(source, cache_path, workspace_path, item))
        return item

    async def _download(self, source: str, cached: Path, local: Path, item: Download) -> None:
        try:
            item.status = "downloading"
            cached.parent.mkdir(parents=True, exist_ok=True)
            local.parent.mkdir(parents=True, exist_ok=True)
            if not cached.is_file():
                await asyncio.to_thread(self._run, "copyto", source, str(cached))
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
        except Exception as exc:
            logger.exception("Could not download/decrypt remote object %s", source)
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


def create_app(source_root: str | Path | None) -> FastAPI:
    """Create the app for a local path or an rclone remote specification."""
    app = FastAPI(title="Cloudview", lifespan=lifespan)
    source_type, source_path = source_root.split(':')
    source_path = Path(source_path)
    if source_type.strip() == 'local':
        source_path = source_path.expanduser().resolve()
    # if source_spec.startswith(":local:"):
    #     source_type = "local"
    #     source_root = source_spec
    # else:
    #     source_type, source_path = source_spec.split(':', 1)
    #     if source_type == "local":
    #         source_path = str(Path(source_path).expanduser())
    #         source_root = f":local:{source_path}"
    #     else:
    #         source_root = f"{source_type}:{source_path.rstrip('/')}"
    app.state.source_type = source_type
    app.state.source_path = source_path
    app.state.remote = source_root
    app.state.key = None
    video_jobs: dict[str, VideoJob] = {}
    video_expiry_tasks: dict[str, asyncio.Task[None]] = {}

    def store() -> RemoteStore:
        if app.state.store is None:
            raise HTTPException(status_code=401, detail="Enter the password to unlock Cloudview")
        return app.state.store

    def has_source_access() -> bool:
        return store().exists_dir(store().remote) and store().remote.rstrip("/").split("/")[-1] == app.state.key.encrypt_text(PASSWORD)

    def cache_directory(key: Key) -> Path:
        base = Path.home() / ".cache/cloudview" / app.state.source_type
        safe_name = str(app.state.source_path).replace(":", "_").strip("/_")
        return base / safe_name / key.encrypt_text(PASSWORD)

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
        PASSWORD = password
        app.state.key = key
        app.state.remote = str(app.state.remote).rstrip("/") + "/" + key.encrypt_text(password)
        cache_root = cache_directory(key)
        cache_root.mkdir(parents=True, exist_ok=True)
        app.state.store = RemoteStore(
            app.state.remote, cache_root, app.state.workspace, app.state.source_type, key
        )
        return {"unlocked": True}

    @app.get("/api/list")
    async def list_directory(path: str = Query(default="")) -> dict[str, object]:
        if not has_source_access():
            return {"display_path": "/", "entries": [], "inaccessible": True}
        remote = store().source(path)
        if not store().exists_dir(remote):
            raise HTTPException(status_code=404, detail="Directory not found")
        try:
            relative = store().relative(remote)
            display_parts = [store()._plain_name(part) for part in Path(relative).parts]
            result = []
            for child in store().list_dir(remote):
                name = str(child["Name"])
                if name.startswith("."):
                    continue
                child_source = remote.rstrip("/") + "/" + name
                child_path = store().relative(child_source)
                try:
                    label = app.state.key.decrypt_text(name)
                except ValueError:
                    label = name
                if child.get("IsDir"):
                    if label.startswith('.'):
                        continue
                    result.append({"name": name, "label": label,
                                   "path": child_path, "is_dir": True, "preview_path": None})
                    continue
                suffix = Path(label).suffix.lower()
                is_image = suffix in {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".tif", ".tiff", ".heic"}
                is_video = suffix in VIDEO_SUFFIXES
                thumb_name = app.state.key.encrypt_text(label + ".jpg")
                thumb_dir = app.state.key.encrypt_text(".thumbnails")
                preview_source = remote.rstrip("/") + "/" + thumb_dir + "/" + thumb_name
                preview = child_source if is_image else (preview_source if store().is_file(preview_source) else None)
                status = {"status": "deferred", "progress": 0}
                if not is_video:
                    state = store().state(child_source)
                    status = {"status": state.status, "progress": state.progress, "error": state.error}
                preview_status = {"preview_status": "deferred", "preview_progress": 0}
                if preview is not None:
                    preview_state = store().state(preview)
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
        return {"display_path": "/" + "/".join(display_parts), "entries": result}

    @app.post("/api/open-in-finder")
    async def open_in_finder(path: str = Query(default="")) -> dict[str, bool]:
        remote = store().source(path)
        if not store().exists_dir(remote):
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
        if not store().is_file(source):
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
        if not store().is_file(source):
            raise HTTPException(status_code=404, detail="Video not found")
        if not has_source_access():
            raise HTTPException(status_code=404, detail="Video not found")
        cache_path, local = store().local_paths(source)
        job_file = File.__new__(File)
        job_file.path = cache_path
        job_file.key = app.state.key
        job_file.encrypted_path = cache_path
        job_file.decrypted_path = local
        job_file._encrypted = True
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
