import importlib.util
import json
from http.server import BaseHTTPRequestHandler
from pathlib import Path
import tempfile
import threading
import unittest
from types import SimpleNamespace
from urllib.error import HTTPError
from urllib.request import Request, urlopen

spec = importlib.util.spec_from_file_location("preview", Path(__file__).resolve().parents[1] / "scripts/serve-preview.py")
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)


class PreviewTests(unittest.TestCase):
    def test_music_proxy_preserves_stream_ranges_and_blocks_other_origins(self):
        received = []

        class Music(BaseHTTPRequestHandler):
            def do_GET(self):
                received.append((self.path, dict(self.headers)))
                payload = b"audio" if "/stream/" in self.path else b'{"available":true}'
                self.send_response(206 if "/stream/" in self.path else 200)
                self.send_header("Content-Type", "audio/mp4" if "/stream/" in self.path else "application/json")
                self.send_header("Content-Length", str(len(payload)))
                if "/stream/" in self.path:
                    self.send_header("Content-Range", "bytes 0-4/100")
                self.end_headers()
                self.wfile.write(payload)

            def do_POST(self):
                received.append((self.path, dict(self.headers)))
                payload = self.rfile.read(int(self.headers["Content-Length"]))
                self.send_response(200)
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, *args):
                pass

        upstream = preview.ThreadingHTTPServer(("127.0.0.1", 0), Music)
        class Handler(preview.PreviewHandler):
            music_bridge = SimpleNamespace(host=f"127.0.0.1:{upstream.server_port}")
            def log_message(self, *args):
                pass

        server = preview.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threads = [threading.Thread(target=s.serve_forever, daemon=True) for s in [upstream, server]]
        for thread in threads:
            thread.start()
        origin = f"http://127.0.0.1:{server.server_port}"
        try:
            with urlopen(origin + "/_stillroom/music", timeout=3) as response:
                self.assertTrue(json.load(response)["available"])
            request = Request(origin + "/_stillroom/music", data=b'{"action":"search","query":"test"}', headers={"Origin":origin,"X-Stillroom-Token":"test-token","Content-Type":"application/json"})
            with urlopen(request, timeout=3) as response:
                self.assertEqual(json.load(response)["query"], "test")
            self.assertEqual(received[-1][1]["Origin"], "http://" + Handler.music_bridge.host)
            self.assertEqual(received[-1][1]["X-Stillroom-Token"], "test-token")
            request = Request(origin + "/_stillroom/music/stream/" + "a"*48, headers={"Range":"bytes=0-4"})
            with urlopen(request, timeout=3) as response:
                self.assertEqual(response.status, 206)
                self.assertEqual(response.headers["Content-Range"], "bytes 0-4/100")
                self.assertEqual(response.read(), b"audio")
            self.assertEqual(received[-1][1]["Range"], "bytes=0-4")
            for request, code in [(Request(origin + "/_stillroom/music", headers={"Origin":"https://example.com"}),403),(Request(origin + "/_stillroom/music", data=b'{}'),403),(Request(origin + "/_stillroom/music", data=b'x'*4097,headers={"Origin":origin}),413),(Request(origin + "/_stillroom/workspace"),404)]:
                with self.assertRaises(HTTPError) as error:
                    urlopen(request, timeout=3)
                self.assertEqual(error.exception.code, code)
        finally:
            for instance in [server, upstream]:
                instance.shutdown()
                instance.server_close()
            for thread in threads:
                thread.join(timeout=3)

    def test_only_public_files_are_served(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "index.html").write_text("Preview", encoding="utf-8")
            (root / ".owner.json").write_text("private", encoding="utf-8")
            (root / "js").mkdir()
            (root / "js/app.js").write_text("first", encoding="utf-8")
            self.assertEqual(preview.public_path("/", root), root / "index.html")
            self.assertEqual(preview.public_path("/js/app.js?v=1", root), root / "js/app.js")
            for path in ["/.owner.json", "/.git/config", "/dist/app.exe", "/js/", "/js/../.owner.json", "/js/%2e%2e/.owner.json", "/js/%5c..%5c.owner.json", "/PREVIEW.md"]:
                self.assertIsNone(preview.public_path(path, root), path)

    def test_refresh_reads_new_source_even_with_conditional_headers(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "index.html"
            page.write_text("first", encoding="utf-8")

            class Handler(preview.PreviewHandler):
                source_root = root
                def log_message(self, *args):
                    pass

            server = preview.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = f"http://127.0.0.1:{server.server_port}/"
            try:
                with urlopen(url, timeout=3) as response:
                    self.assertEqual(response.read(), b"first")
                    self.assertIn("no-store", response.headers["Cache-Control"])
                page.write_text("edited source", encoding="utf-8")
                request = Request(url, headers={"If-Modified-Since": "Wed, 01 Jan 2100 00:00:00 GMT"})
                with urlopen(request, timeout=3) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.read(), b"edited source")
                with self.assertRaises(HTTPError) as blocked:
                    urlopen(url + ".owner.json", timeout=3)
                self.assertEqual(blocked.exception.code, 404)
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=3)


if __name__ == "__main__":
    unittest.main()
