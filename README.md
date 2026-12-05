# Cloudview

Cloudview is a private file browser for local folders and cloud storage. It uses [rclone](https://rclone.org/) to access storage and lets you browse files in your web browser. Files are encrypted and their names are concealed before they are stored.

> ***IMPORTANT:** currently works only for viewing: no new files supported through UI, use Python API instead.*

## Requirements
- Python 3.13 or later
- [ffmpeg](https://www.ffmpeg.org/)
- [rclone](https://rclone.org/install/)

## Usage
```text
cloudview [-h] [-i HOST] [-p PORT] [--no-cache] source_path

positional arguments:
source_path        path or location for the selected source; for local source simply use absolute path
                   "/home/user/files" or "local:/home/user/files"; for remote rclone and specific service use
                   "{service}:{path}" like "yandex:path/to/files"

options:
  -h, --help       show this help message and exit
  -i, --host HOST  host to run service with, defaults to localhost
  -p, --port PORT  port to run service with, defaults to 8765
  --no-cache       disable caching, defaults to false (use cache)
```

At first ensure rclone config created locally in `~/.config/rclone/rclone.conf` if you want to use cloud storage. See [official configuration guide](https://rclone.org/docs/#configure) for more details.

### • docker
```bash
docker build -t cloudview https://github.com/dsp-shp/cloudview && \
docker run --rm -v ~/.config/rclone:/home/cloudview/.config/rclone:ro -p 8765:8765 \
    cloudview "{service}:{path}"
```

### • uv
```bash
# Ensure rclone & ffmpeg installed locally
uv run --with git+https://github.com/dsp-shp/cloudview \
    cloudview "{service}:{path}"
```

### • pip
```bash
# Ensure rclone & ffmpeg installed locally
pip install git+https://github.com/dsp-shp/cloudview && \
    cloudview "{service}:{path}"
```

Open [127.0.0.1:8765](http://127.0.0.1:8765) in your browser and enter a password to unlock the files. Cloudview uses the same password to recognize and access the corresponding stored files. Keep it safe: files stored with a different password will not appear in the browser.

