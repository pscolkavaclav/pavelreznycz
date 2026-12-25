import re
from contextlib import closing
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from content_db import ROOT, connect, initialize, render

PUBLIC = (ROOT / "public").resolve()


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".m3u": "application/vnd.apple.mpegurl"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC), **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path
        if path == "/_online":
            self.send_response(200)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return BytesIO()
        if path in ("/", "/index.html"):
            with closing(connect()) as db:
                body = render(db)
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return BytesIO(body)
        asset = Path(self.translate_path(self.path)).resolve()
        if not asset.is_relative_to(PUBLIC) or not asset.is_file():
            return self.send_error(404)
        # The HLS playlists refer to byte ranges in local MP4 and M4A files.
        match = re.fullmatch(r"bytes=(\d{0,18})-(\d{0,18})", self.headers.get("Range", ""))
        if match and asset.suffix in (".mp4", ".m4a"):
            size = asset.stat().st_size
            left, right = match.groups()
            start = int(left) if left else max(0, size - int(right or 0))
            end = min(int(right), size - 1) if left and right else size - 1
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return None
            self.send_response(206)
            self.send_header("Content-Type", self.guess_type(str(asset)))
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
            with asset.open("rb") as stream:
                stream.seek(start)
                return BytesIO(stream.read(end - start + 1))
        return super().send_head()


if __name__ == "__main__":
    with closing(connect()) as db:
        initialize(db)
    ThreadingHTTPServer(("0.0.0.0", 3000), Handler).serve_forever()
