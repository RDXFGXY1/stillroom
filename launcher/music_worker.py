"""Private stdin/stdout protocol. Only verified YouTube IDs enter the extractor."""
import json
import re
import sys

sys.path.insert(0, sys.argv[1])
from yt_dlp import YoutubeDL

options = dict(quiet=True, no_warnings=True, noplaylist=True, skip_download=True,
               socket_timeout=15, retries=1, extractor_retries=1,
               format='bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio')
if len(sys.argv) == 4:
    options['js_runtimes'] = {sys.argv[2]: {'path': sys.argv[3]}}
fields = 'id title channel uploader duration is_live live_status url protocol ext http_headers'.split()
with YoutubeDL(options) as extractor:
    for line in sys.stdin:
        video = line.strip()
        if not re.fullmatch(r'[A-Za-z0-9_-]{11}', video):
            break
        try:
            data = extractor.extract_info('https://www.youtube.com/watch?v=' + video, download=False)
            result = {key: data.get(key) for key in fields}
        except Exception:
            result = None
        print(json.dumps(result, ensure_ascii=True), flush=True)
