#!/usr/bin/env python3
"""Server chạy game + công cụ tạo màn trên máy, có thêm API lưu màn vào thư mục levels/.

Chạy:  python3 tools/server.py [cổng]   (mặc định 8779)
Mở:    http://127.0.0.1:8779/tools/tao-man.html
Chỉ nghe ở 127.0.0.1 (máy này), không mở ra mạng ngoài.
"""
import http.server, json, os, sys, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEVELS = os.path.join(ROOT, 'levels')
LEVELDATA = os.path.join(LEVELS, 'levelData.json')
CFG_KEYS = ['hard', 'doubleConfig', 'questionConfig', 'iceConfig', 'boxcCnfig', 'goldReward', 'perSandNum']


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == '/api/ping':  # công cụ dùng để biết đang chạy bản trên máy (có lưu) hay bản công khai
            return self.reply(200, {'ok': True})
        return super().do_GET()

    def do_POST(self):
        if self.path != '/api/save-level':
            return self.reply(404, {'ok': False, 'error': 'không có API này'})
        try:
            data = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or b'{}')
            n = int(data['n'])
            if not 1 <= n <= 9999:
                raise ValueError('số màn phải trong 1..9999')
            level, cfg = data['level'], data['cfg']
            if level.get('format') != 'sand-level-source' or 'picture' not in level or 'main' not in level:
                raise ValueError('dữ liệu màn không đúng định dạng')
            level['level'] = n
            path = os.path.join(LEVELS, '%d.json' % (20000 + n))
            existed = os.path.exists(path)
            with open(path, 'w', encoding='utf-8') as f:
                json.dump(level, f, ensure_ascii=False, separators=(',', ':'))
            with open(LEVELDATA, encoding='utf-8') as f:
                ld = json.load(f)
            shutil.copyfile(LEVELDATA, LEVELDATA + '.bak')  # bản sao trước khi ghi (đã nằm trong .gitignore)
            row = {'ID': n, 'levelId': 20000 + n}
            for k in CFG_KEYS:
                row[k] = cfg.get(k)
            ld[str(n)] = row
            with open(LEVELDATA, 'w', encoding='utf-8') as f:
                # giữ đúng kiểu file gốc: khoá ngoài xếp theo chuỗi ("1","10","100"...), thứ tự khoá bên trong giữ nguyên
                json.dump({k: ld[k] for k in sorted(ld)}, f, ensure_ascii=False, indent=0)
            self.reply(200, {'ok': True, 'file': os.path.relpath(path, ROOT), 'overwrote': existed, 'levels': len(ld)})
        except Exception as e:  # noqa
            self.reply(400, {'ok': False, 'error': str(e)})


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8779
    print('Công cụ tạo màn: http://127.0.0.1:%d/tools/tao-man.html' % port)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
