"""Utilities"""

import logging
import typing as t
from contextlib import contextmanager
from pathlib import Path
from tempfile import NamedTemporaryFile

import ffmpeg

logger = logging.getLogger(__name__)


@contextmanager
def create_thumbnail(
    source: Path,
    cols: int = 4,
    rows: int = 4,
    width: int = 320,
    exclude_seconds: int = 5
) -> t.Generator[Path]:
    """Generate thumbnail
    """
    total = cols * rows

    probe = ffmpeg.probe(source)
    duration = float(probe["format"]["duration"])
    if duration < 60.0:
        exclude_seconds = 0

    start = exclude_seconds
    end = duration - exclude_seconds

    if end <= start:
        raise ValueError(
            f"Video is too short: {duration:.2f} seconds"
        )

    interval = (end - start) / total
    first_frame = start + interval / 2

    with NamedTemporaryFile(suffix=".jpg") as output:
        (
            ffmpeg
            .input(source)
            .filter(
                "fps",
                fps=1 / interval,
                start_time=first_frame
            )
            .filter("scale", width, -2)
            .filter("tile", f"{cols}x{rows}")
            .output(
                output.name, # TODO: get output back after test
                vframes=1,
                **{"q:v": 2}
            )
            .overwrite_output()
            .run(
                capture_stdout=True,
                capture_stderr=True
            )
        )
        yield output.name