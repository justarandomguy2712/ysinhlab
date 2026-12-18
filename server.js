// Chỉ để mở website trên máy này: phục vụ các tệp trong thư mục public. Dữ liệu nằm trong trình duyệt.
// Dùng đúng các header bảo mật trong vercel.json, để lỗi nào xảy ra trên Vercel thì cũng thấy được ở đây.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, normalize, extname, sep } from 'node:path';

const PUBLIC = fileURLToPath(new URL('./public', import.meta.url)), PORT = Number(process.env.PORT || 5178);
const TEXT = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain' };
const BINARY = { '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.task': 'application/octet-stream' };
const HEADERS = Object.fromEntries(JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')).headers.flatMap((h) => h.headers.map((x) => [x.key, x.value])));

http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = normalize(join(PUBLIC, path === '/' ? 'index.html' : path));
    if (!file.startsWith(PUBLIC + sep)) throw new Error('ngoài thư mục public');
    const data = await readFile(file), ext = extname(file);
    const type = TEXT[ext] ? TEXT[ext] + '; charset=utf-8' : BINARY[ext] || 'application/octet-stream';
    res.writeHead(200, { ...HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache' }); res.end(data);
  } catch { res.writeHead(404); res.end('404'); }
}).listen(PORT, '127.0.0.1', () => console.log(`ARMOTION đang chạy: http://localhost:${PORT}`));
