"""Command-line entry point."""
import logging
import sys

SERVICE = "cloudview"

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
if not logger.handlers:
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    logger.addHandler(handler)
logger.propagate = False


def update_client() -> None:
    """Update client-side code."""
    from pathlib import Path
    from subprocess import DEVNULL, run

    run([ # noqa: PLW1510
        "esbuild",
        str(Path(__file__).resolve().parent / "client/src/app.jsx"),
        "--bundle",
        "--format=esm",
        "--target=es2020",
        "--jsx-factory=h",
        "--external:https://esm.sh/preact@10.26.4",
        "--external:https://esm.sh/preact@10.26.4/hooks",
        "--outfile=" + str(Path(__file__).resolve().parent / "client/app.js")
    ], stdout=DEVNULL, stderr=DEVNULL)


def main() -> None:
    """Run service with the selected source and its path."""
    import argparse

    import uvicorn

    parser = argparse.ArgumentParser(prog=SERVICE)
    parser.add_argument("-i", "--host", default="0.0.0.0", help=(
        "host to run service with, defaults to localhost"
    ))
    parser.add_argument("-p", "--port", default=8765, type=int, help=(
        "port to run service with, defaults to 8765"
    ))
    parser.add_argument("--no-cache", action="store_false", dest="use_cache", help=(
        "disable caching, defaults to false (use cache)"
    ))
    parser.add_argument("source_path", type=str, help=(
        'path or location for the selected source; for local source simply ' + \
        'use absolute path "/home/test/source" or "local:/home/test/source"; ' + \
        'for remote rclone and specific service use "{service}:{path}" like ' + \
        '"yandex:/test"'
    ))
    args = parser.parse_args()

    source_path = args.source_path
    if ":" not in source_path:
        source_path = f"local:{source_path}"

    from cloudview.server.app import create_app

    update_client() or uvicorn.run(
        create_app(source_path, args.use_cache),
        host=args.host,
        port=args.port,
        use_colors=True,
        log_level=logging.INFO,
        access_log=False,
        timeout_graceful_shutdown=5,
    )
