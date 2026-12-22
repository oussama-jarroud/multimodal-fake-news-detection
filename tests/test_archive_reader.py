import functools, http.server, io, random, sys, tarfile, tempfile, threading, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'src'))
import archive_reader as ar


class Handler(http.server.BaseHTTPRequestHandler):
    """Range server that cuts connections at random points."""
    data, rng, drop = b'', random.Random(1), True
    def log_message(self, *a): pass
    def do_HEAD(self):
        self.send_response(200); self.send_header('Content-Length', str(len(self.data))); self.end_headers()
    def do_GET(self):
        a, b = (int(x) for x in self.headers['Range'][6:].split('-')); body = self.data[a:b+1]
        self.send_response(206); self.send_header('Content-Range', f'bytes {a}-{b}/{len(self.data)}')
        self.send_header('Content-Length', str(len(body))); self.end_headers()
        if self.drop: body = body[:self.rng.randint(1, 400_000)]
        try: self.wfile.write(body)
        except OSError: pass
        self.close_connection = True


class ReaderTest(unittest.TestCase):
    def setUp(self):
        rng, buffer, self.files = random.Random(0), io.BytesIO(), {}
        with tarfile.open(fileobj=buffer, mode='w', format=tarfile.GNU_FORMAT) as t:
            for i in range(600):
                name = f'x/images/{i:04}.jpg'; data = rng.randbytes(rng.choice([0, 1, 511, 512, 513, 9000, 40000])); self.files[name] = data
                info = tarfile.TarInfo('origin/'+name); info.size = len(data); t.addfile(info, io.BytesIO(data))
        Handler.data = buffer.getvalue()
        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.server.server_port}/a.tar'
        self.wanted = {n: n.replace('/', '_') for i, n in enumerate(self.files) if i % 3 == 0}

    def tearDown(self): self.server.shutdown(); self.server.server_close()

    def contents(self, folder):
        got = {}
        for p in sorted(Path(folder).glob('photos_*.tar')):
            with tarfile.open(p) as t:
                for m in t:
                    self.assertNotIn(m.name, got); got[m.name] = t.extractfile(m).read()
        return got

    def expected(self): return {v: self.files[k] for k, v in self.wanted.items()}

    def test_matches_plain_read_despite_drops(self):
        for n in (1, 4, 7):
            with tempfile.TemporaryDirectory() as d:
                ar.fetch(self.url, self.wanted, d, connections=n, part_size=11, pause=.001)
                self.assertEqual(self.contents(d), self.expected())

    def test_resumes_after_interruption(self):
        with tempfile.TemporaryDirectory() as d:
            for _ in range(3): ar.fetch(self.url, self.wanted, d, part_size=7, pause=.001, limit=300_000)
            self.assertLess(len(self.contents(d)), len(self.wanted))
            ar.fetch(self.url, self.wanted, d, part_size=7, pause=.001)
            self.assertEqual(self.contents(d), self.expected())


if __name__ == '__main__': unittest.main()
