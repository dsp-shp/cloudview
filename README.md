# Cloudview

Cloudview is a private file browser for local folders and cloud storage. It uses [rclone](https://rclone.org/) to access storage and lets you browse files in your web browser. Files are encrypted and their names are concealed before they are stored.

> ***IMPORTANT:** currently works only for viewing: no new files supported through UI, use Python API instead.*

## Requirements
- Python 3.13 or later
- [ffmpeg](https://www.ffmpeg.org/)
- [rclone](https://rclone.org/install/)
- An rclone remote, if you want to use cloud storage

## Get started

Install the project dependencies and start Cloudview with `uv`:

```bash
uv sync
uv run cloudview "drive:folder"
```

Replace `drive:folder` with the path to your rclone remote. For cloud storage, configure the remote with `rclone config` before starting. To browse a local folder instead simply do:

```bash
uv run cloudview "/path/to/folder"
```

Open [http://127.0.0.1:8765](http://127.0.0.1:8765) in your browser and enter a password to unlock the files. Cloudview uses the same password to recognize and access the corresponding stored files. Keep it safe: files stored with a different password will not appear in the browser.

## Options

```text
cloudview [--secret SECRET] [--no-cache] SOURCE_PATH
```

- `--secret` sets the service secret used for encryption. It defaults to `cloudview`; keep it consistent to access existing files.
- `--no-cache` disables local caching.
