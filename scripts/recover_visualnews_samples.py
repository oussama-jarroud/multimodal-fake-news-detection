import io
import time
from pathlib import Path

import pandas as pd
import requests

URL = "https://www.cs.rice.edu/~vo9/visualnews/origin.tar"
MANIFEST = Path("data/newsclippings_prepared/features/train_manifest.csv")
OUTPUT = Path("data/visualnews")

# Each request caches a 4 MiB section of the archive.
BLOCK_SIZE = 512 * 1024
TOTAL_SIZE = 97_916_641_280
MAX_SCAN = 8 * 1024**3  # Safety limit: 8 GiB, not the full archive.

session = requests.Session()
cache_start = None
cache_data = None


def get_range(start, length):
    """Read an archive range, including across block boundaries."""
    global cache_start, cache_data

    if length == 0:
        return b""

    if start < 0 or start + length > TOTAL_SIZE:
        raise ValueError("Requested range is outside the archive.")

    result = bytearray()
    position = start
    remaining = length

    while remaining > 0:
        # Check whether the current position is already cached.
        if (
            cache_start is None
            or cache_data is None
            or not (cache_start <= position < cache_start + len(cache_data))
        ):
            block_start = (position // BLOCK_SIZE) * BLOCK_SIZE
            block_end = min(block_start + BLOCK_SIZE - 1, TOTAL_SIZE - 1)

            last_error = None

            for attempt in range(6):
                try:
                    response = session.get(
                        URL,
                        headers={
                            "Range": f"bytes={block_start}-{block_end}",
                            "Accept-Encoding": "identity",
                        },
                        timeout=(30, 300),
                    )

                    response.raise_for_status()

                    if response.status_code != 206:
                        raise RuntimeError(
                            f"Expected HTTP 206, got {response.status_code}"
                        )

                    expected = f"bytes {block_start}-{block_end}/"
                    content_range = response.headers.get("Content-Range", "")

                    if not content_range.startswith(expected):
                        raise RuntimeError(f"Unexpected Content-Range: {content_range}")

                    data = response.content

                    expected_length = block_end - block_start + 1

                    if len(data) != expected_length:
                        raise RuntimeError(
                            f"Block size mismatch: {len(data)} / {expected_length}"
                        )

                    cache_start = block_start
                    cache_data = data

                    break

                except (requests.RequestException, RuntimeError) as exc:
                    last_error = exc

                    if attempt < 5:
                        wait = min(10 * (2**attempt), 120)

                        print(
                            f"Request failed ({attempt + 1}/6): {exc}\n"
                            f"Retrying in {wait} seconds...",
                            flush=True,
                        )

                        time.sleep(wait)

            else:
                raise RuntimeError(
                    f"Failed to retrieve block at byte {block_start}"
                ) from last_error

        # Copy the available portion of the cached block.
        offset_in_block = position - cache_start

        available = len(cache_data) - offset_in_block
        take = min(remaining, available)

        result.extend(cache_data[offset_in_block : offset_in_block + take])

        position += take
        remaining -= take

    return bytes(result)


def decode_field(value):
    return value.split(b"\0", 1)[0].decode("utf-8", "replace")


def parse_header(header):
    """Return TAR path, size and type from a standard 512-byte header."""
    name = decode_field(header[0:100])
    prefix = decode_field(header[345:500])

    raw_size = header[124:136].strip(b"\0 ")

    if raw_size:
        size = int(raw_size, 8)
    else:
        size = 0

    path = f"{prefix}/{name}" if prefix else name
    entry_type = header[156:157]

    return path, size, entry_type


# Load pristine candidates and prefer BBC entries, which appear early.
df = pd.read_csv(MANIFEST)

candidates = df[
    (df["label"] == 0)
    & (df["visualnews_image_path"].notna())
    & (df["path_known"] == True)
].copy()

candidates["archive_path"] = (
    candidates["visualnews_image_path"]
    .astype(str)
    .str.replace("\\", "/", regex=False)
    .str.lstrip("./")
)

candidates = candidates.drop_duplicates(subset=["image_id", "caption_id"])

bbc = candidates[candidates["archive_path"].str.startswith("bbc/")]

others = candidates[~candidates["archive_path"].str.startswith("bbc/")]

ordered = pd.concat([bbc, others]).drop_duplicates(subset=["image_id"])

selected = ordered.drop_duplicates(subset=["caption_id"]).head(3)

if len(selected) < 3:
    raise RuntimeError("Could not select three distinct pristine captions.")

targets = {"origin/" + row.archive_path: row for row in selected.itertuples()}

print("Selected original images:")
for path, row in targets.items():
    print(path, "| image_id:", row.image_id, "| caption_id:", row.caption_id)

found = set()
offset = 0

print("\nScanning archive headers...")

while offset + 512 <= TOTAL_SIZE:
    if offset > MAX_SCAN:
        raise RuntimeError(
            "Safety scan limit reached before all images were found. "
            "No scan limit was increased automatically."
        )

    header = get_range(offset, 512)

    if not any(header):
        break

    path, size, entry_type = parse_header(header)

    if size < 0:
        raise RuntimeError(f"Invalid TAR size at byte {offset}")

    if path in targets and path not in found:
        # Extract only the matching image payload.
        image_start = offset + 512
        image_bytes = get_range(image_start, size)

        if len(image_bytes) != size:
            raise RuntimeError(f"Incomplete image: {path}")

        if not image_bytes.startswith(b"\xff\xd8"):
            raise RuntimeError(f"Matched file does not appear to be a JPEG: {path}")

        relative_path = path.removeprefix("origin/")
        destination = OUTPUT / relative_path
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(image_bytes)

        found.add(path)
        print(f"RECOVERED: {destination} ({size:,} bytes)")

        if len(found) == len(targets):
            break

    # Move to the next TAR entry without reading its payload.
    offset += 512 + ((size + 511) // 512) * 512

    if offset and offset % (100 * 1024**2) < 512:
        print(f"Scanned approximately {offset / 1024**3:.2f} GiB")

missing = set(targets) - found

print("\nRecovery summary:")
print(f"Recovered: {len(found)} / {len(targets)}")

if missing:
    print("Not found:")
    for path in sorted(missing):
        print(" ", path)
    raise RuntimeError("Not all selected images were recovered.")

print("\nSUCCESS: Three original JPEGs recovered.")
