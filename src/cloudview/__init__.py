"""Command-line entry point."""
import logging
import os
import sys

SERVICE = "cloudview"

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
if not logger.handlers:
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s"))
    logger.addHandler(handler)
logger.propagate = False


def main() -> None:
    """Run service with the selected source and its path."""
    import argparse

    import uvicorn

    parser = argparse.ArgumentParser(prog=SERVICE)
    parser.add_argument("--no-cache", action="store_false", dest="use_cache", help=(
        "Disable caching."
    ))
    parser.add_argument("--secret", default=None, help=(
        "Encryption secret which defaults to service name."
    ))
    parser.add_argument("source_path", type=str, help=(
        'Path or location for the selected source. For local source simply ' + \
        'use absolute path "/home/test/source" or "local:/home/test/source". ' + \
        'For remote rclone and specific service use "{service}:{path}" like ' + \
        '"yandex:/test".'
    ))
    args = parser.parse_args()

    os.environ['CLOUDVIEW_SECRET'] = args.secret or SERVICE
    source_path = args.source_path
    if ":" not in source_path:
        source_path = f"local:{source_path}"

    from cloudview.app import create_app

    uvicorn.run(
        create_app(source_path, args.use_cache),
        host="127.0.0.1",
        port=8765,
        use_colors=True,
        log_level=logging.INFO,
        access_log=False,
    )
