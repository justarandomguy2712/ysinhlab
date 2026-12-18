// Chỉ để mở website trên máy này: phục vụ các tệp trong thư mục public. Dữ liệu nằm trong trình duyệt.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, normalize, extname, sep } from 'node:path';

const PUBLIC = fileURLToPath(new URL('./public', import.meta.url)), PORT = Number(process.env.PORT || 5178);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
    if (!file.startsWith(PUBLIC + sep)) throw new Error('ngoài thư mục public');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': (MIME[extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(data);
  } catch { res.writeHead(404); res.end('404'); }
}).listen(PORT, '127.0.0.1', () => console.log(`ARMOTION đang chạy: http://localhost:${PORT}`));
