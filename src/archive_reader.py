"""Read selected files from a huge remote .tar with several resumable connections.

Worker i owns every file whose header starts inside its slice, so slices never overlap or leave gaps.
Photos are saved in small part files; after each part the position is recorded, so a rerun continues.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import io
import json
import tarfile
import threading
import time

import requests


def parse(h, prefix):
    """Return (name, size, type) for a valid ustar header block, else None."""
    if len(h) != 512 or h[257:262] != b'ustar':
        return None
    try:
        if sum(h[:148]) + 8*32 + sum(h[156:]) != int(h[148:156].strip(b'\0 '), 8):
            return None
        size = int.from_bytes(h[125:136], 'big') if h[124] & 0x80 else int(h[124:136].strip(b'\0 ') or b'0', 8)
    except ValueError:
        return None
    name, pre = h[:100].split(b'\0')[0], h[345:500].split(b'\0')[0] if h[257:263] == b'ustar\0' else b''
    name = (pre + b'/' + name if pre else name).decode('utf8', 'replace')
    return (name, size, h[156:157]) if name.startswith(prefix) or name.startswith('././@') else None


class Remote:
    """Sequential reader at an absolute position that reconnects where it stopped."""
    def __init__(self, url, pos, total, retries=12, pause=2.0):
        self.url, self.pos, self.total, self.retries, self.pause = url, pos, total, retries, pause
        self.response = None

    def close(self):
        if self.response is not None:
            self.response.close()
        self.response = None

    def connect(self):
        r = requests.get(self.url, headers={'Range': f'bytes={self.pos}-{self.total-1}', 'Accept-Encoding': 'identity'},
                         stream=True, timeout=(30, 60))
        expected = f'bytes {self.pos}-{self.total-1}/{self.total}'
        if r.status_code != 206 or r.headers.get('Content-Range') != expected:
            r.close()
            raise requests.ConnectionError(f'HTTP {r.status_code}, range {r.headers.get("Content-Range")}')
        self.response = r

    def read(self, n, keep=True):
        out, left, failures = bytearray(), min(n, self.total-self.pos), 0
        while left:
            try:
                if self.response is None:
                    self.connect()
                block = self.response.raw.read(min(left, 1 << 18))
                if not block:
                    raise requests.ConnectionError('connection ended early')
            except Exception as error:                      # network errors come in many types; bounded retries
                self.close(); failures += 1
                if failures > self.retries:
                    raise RuntimeError(f'Gave up at byte {self.pos}: {error}') from error
                time.sleep(min(self.pause*2**(failures-1), 60))
                continue
            failures = 0; self.pos += len(block); left -= len(block)
            if keep:
                out += block
        return bytes(out)


def worker(i, url, total, start, end, wanted, out, prefix, part_size, limit, state, pause):
    out, progress = Path(out), Path(out)/f'progress_{i}.json'
    saved = json.loads(progress.read_text()) if progress.exists() else dict(pos=start, part=0, found=0, aligned=start == 0, done=False)
    if saved['done']:
        state[i] = dict(bytes=end-start, found=saved['found']); return
    remote, part, found, begin = Remote(url, saved['pos'], total, pause=pause), saved['part'], saved['found'], saved['pos']
    batch, aligned = [], saved['aligned']

    def flush(pos, done):
        nonlocal part, batch
        if batch:
            temporary = out/f'photos_{i}_{part:03}.tmp'
            with tarfile.open(temporary, 'w') as t:
                for name, data in batch:
                    info = tarfile.TarInfo(name); info.size = len(data); t.addfile(info, io.BytesIO(data))
            temporary.replace(out/f'photos_{i}_{part:03}.tar'); part += 1; batch = []
        note = out/f'progress_{i}.tmp'
        note.write_text(json.dumps(dict(pos=pos, part=part, found=found, aligned=True, done=done))); note.replace(progress)

    try:
        while True:
            at = remote.pos
            state[i] = dict(bytes=at-start, found=found)
            if at >= end or at >= total or (limit and at-begin >= limit):
                flush(at, not limit or at >= end); return
            block = remote.read(512); header = parse(block, prefix)
            if header is None:
                if not aligned:
                    continue                                # still looking for the first header in this slice
                if not any(block):
                    flush(at, True); return                 # end-of-archive padding
                raise RuntimeError(f'Unreadable archive header at byte {at}')
            aligned = True; name, size, kind = header; padded = (size+511)//512*512
            if name.startswith('././@'):
                raise RuntimeError(f'Unexpected long file name entry at byte {at}')
            key = name[len(prefix):]
            if kind in (b'0', b'\0') and key in wanted:
                data = remote.read(padded)[:size]; batch.append((wanted[key], data)); found += 1
                if len(batch) >= part_size:
                    flush(remote.pos, False)
            else:
                remote.read(padded, keep=False)
    finally:
        remote.close()


def fetch(url, wanted, out, connections=4, prefix='origin/', part_size=500, limit=None, report=60, pause=2.0):
    """wanted: {path inside archive (without prefix): name to save}. limit: bytes per connection, for a quick test."""
    Path(out).mkdir(parents=True, exist_ok=True)
    head = requests.head(url, timeout=60); head.raise_for_status(); total = int(head.headers['Content-Length'])
    cuts = [i*total//connections//512*512 for i in range(connections)] + [total]
    state, begin, stop = {}, time.time(), threading.Event()

    def show():
        first = None
        while not stop.wait(report):
            done = sum(s['bytes'] for s in state.values()); first = done if first is None else first
            speed = max(done-first, 1)/max(time.time()-begin-report, 1)
            print(f'{(time.time()-begin)/60:5.0f} min | {done/1e9:6.1f} of {total/1e9:.1f} GB | photos {sum(s["found"] for s in state.values()):,}'
                  f' of {len(wanted):,} | about {(total-done)/speed/3600:.1f} h left', flush=True)
    monitor = threading.Thread(target=show, daemon=True); monitor.start()
    try:
        with ThreadPoolExecutor(connections) as pool:
            jobs = [pool.submit(worker, i, url, total, cuts[i], cuts[i+1], wanted, out, prefix, part_size, limit, state, pause)
                    for i in range(connections)]
        for j in jobs:
            j.result()
    finally:
        stop.set()
    return sum(s['found'] for s in state.values())
