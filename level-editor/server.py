"""Local-only Pancho editor. Run from any working directory."""
import json
from pathlib import Path
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from tempfile import NamedTemporaryFile
from threading import Lock
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
LEVELS = ROOT / 'levels'
PORT = 8010
LOCK = Lock()


def save_pair(files):
    pending = []
    original = {}
    try:
        for path, data in files:
            if path.is_symlink():
                raise ValueError('Cannot replace a linked file.')
            original[path] = path.read_bytes() if path.exists() else None
            with NamedTemporaryFile(dir=LEVELS, delete=False) as temp:
                pending.append((Path(temp.name), path))
                temp.write(data)
                if path.exists():
                    Path(temp.name).chmod(path.stat().st_mode & 0o777)
        for temp, path in pending:
            temp.replace(path)
    except OSError:
        for temp, path in pending:
            if not temp.exists():
                if original[path] is None:
                    path.unlink(missing_ok=True)
                else:
                    path.write_bytes(original[path])
        raise
    finally:
        for temp, _ in pending:
            temp.unlink(missing_ok=True)


class Editor(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def reply(self, body, status=200, mime='text/plain'):
        data = body.encode()
        self.send_response(status)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == '/maps':
            names = []
            for file in sorted(LEVELS.glob('*.json')):
                if file.is_symlink() or file.stem.endswith('_fixed_y'):
                    continue
                try:
                    data = json.loads(file.read_text())
                    if data.get('version') == 1.1 and data.get('type') == 'map':
                        names.append(file.name)
                except (ValueError, AttributeError, OSError):
                    continue
            self.reply(json.dumps(names), mime='application/json')
        elif path == '/game/preview.html':
            html = (ROOT / 'game/index.html').read_text()
            marker = '<script src="leveldata.js"></script>'
            self.reply(html.replace(marker, marker + '<script src="../level-editor/preview.js"></script>'), mime='text/html')
        else:
            super().do_GET()

    def do_POST(self):
        host = self.headers.get('Host')
        if (self.path != '/save' or host not in (f'localhost:{PORT}', f'127.0.0.1:{PORT}')
                or self.headers.get('Origin') != 'http://' + host
                or self.headers.get('Content-Type') != 'application/json'):
            return self.reply('Invalid request', 403)
        try:
            length = int(self.headers['Content-Length'])
            if not 0 < length <= 24000000:
                return self.reply('Map exceeds the save size limit.', 413)
            body = json.loads(self.rfile.read(length))
            name = body['name']
            if not re.fullmatch(r'[A-Za-z0-9_-]{1,100}', name) or name.endswith('_fixed_y'):
                return self.reply('Use letters, numbers, underscores or hyphens in the map name.', 400)
            data = body['map']
            xml = ElementTree.fromstring(body['tmx'])
            if (data['version'] != 1.1 or data['type'] != 'map' or xml.tag != 'map'
                    or xml.find('editorsettings/export').get('target') != name + '.json'):
                raise ValueError('Invalid map pair')
            files = [(LEVELS / (name + '.json'), (json.dumps(data, ensure_ascii=False) + '\n').encode()),
                     (LEVELS / (name + '.tmx'), body['tmx'].encode())]
            with LOCK:
                if body.get('overwrite') is not True and any(p.exists() for p, _ in files):
                    return self.reply('Map already exists', 409)
                save_pair(files)
            self.reply('Saved JSON and TMX in levels/')
        except (ValueError, TypeError, KeyError, AttributeError, ElementTree.ParseError):
            self.reply('Invalid map pair.', 400)
        except OSError as error:
            self.reply(str(error), 500)


if __name__ == '__main__':
    print(f'Open http://127.0.0.1:{PORT}/level-editor/', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), Editor).serve_forever()
