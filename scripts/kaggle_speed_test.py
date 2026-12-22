"""Paste into a Kaggle cell (Internet ON). Takes about 30 seconds and saves nothing.

Tells us whether Kaggle can stream the 98 GB VisualNews archive within one session (needs about 3 MB/s).
"""

import time
from concurrent.futures import ThreadPoolExecutor

import requests

URL, SIZE, SECONDS, CONNECTIONS = (
    "https://www.cs.rice.edu/~vo9/visualnews/origin.tar",
    97_916_641_280,
    25,
    4,
)


def read(start):
    got, begin = 0, time.time()
    try:
        with requests.get(
            URL,
            headers={"Range": f"bytes={start}-{start + 400_000_000}"},
            stream=True,
            timeout=20,
        ) as r:
            r.raise_for_status()
            for block in r.iter_content(65536):
                got += len(block)
                if time.time() - begin > SECONDS:
                    break
    except requests.RequestException as error:
        print("connection problem:", error)
    return got


t = time.time()
with ThreadPoolExecutor(CONNECTIONS) as pool:
    total = sum(pool.map(read, [i * SIZE // CONNECTIONS for i in range(CONNECTIONS)]))
speed = total / (time.time() - t)
print(
    f"{speed / 1e6:.2f} MB/s -> {SIZE / max(speed, 1) / 3600:.1f} hours for the archive"
)
print("OK for ViT-L/14" if speed >= 3e6 else "Too slow: keep ViT-L/14 as future work")
