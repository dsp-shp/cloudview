"""Cloudview command-line entry point."""


def main() -> None:
    """Run Cloudview with the selected source and its path."""
    import argparse

    import uvicorn

    parser = argparse.ArgumentParser(prog="cloudview")
    parser.add_argument("source_path", type=str, help=(
        'Path or location for the selected source. For local source simply ' + \
        'use absolute path "/home/test/source" or "local:/home/test/source". ' + \
        'For remote rclone and specific service use "{service}:{path}" like ' + \
        '"yandex:/test".'
    ))
    args = parser.parse_args()

    source_path = args.source_path
    if ":" not in source_path:
        source_path = f"local:{source_path}"

    from cloudview.app import create_app

    uvicorn.run(
        create_app(source_path),
        host="127.0.0.1",
        port=8765,
    )
