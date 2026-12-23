// Chạy các trường hợp kiểm thử song song trên một trình duyệt.
//   node test/e2e/run.mjs            chạy tất cả
//   node test/e2e/run.mjs TC46 BS    chỉ chạy các mã bắt đầu bằng TC46 hoặc BS
// Biến môi trường: E2E_REPEAT chạy lặp để tìm lỗi chập chờn, E2E_JOBS số phiên song song, E2E_SHOTS thư mục lưu ảnh lúc trượt.
import { writeFileSync } from 'node:fs';
import { CASES } from './cases.mjs';
import { serve, browser, prepare, patient } from './kit.mjs';

const want = process.argv.slice(2), list = Array.from({ length: Number(process.env.E2E_REPEAT || 1) }, () => CASES.filter(([id]) => !want.length || want.some((w) => id.startsWith(w)))).flat(), t0 = Date.now(), port = Number(process.env.E2E_PORT || 5290), N = Number(process.env.E2E_JOBS || 6);
const site = await serve(port), b = await browser(['--use-fake-ui-for-media-stream']); await prepare(b, site.base);
let denied = null; const queue = list.map((c, i) => ({ c, i })).sort((a, z) => (z.c[3] || 0) - (a.c[3] || 0)), out = [];
/** Phiên có kiểm tra tư thế bằng camera, để thử theo dõi tư thế trong lúc tập. */
const CAM = { method: 'camera', at: new Date().toISOString(), passed: true, save: true, ref: { shoulderAngle: 0, headTilt: 0, headOffset: 0, headHeight: 58, width: .48, center: .5 }, thr: {} };
async function one({ c: [id, name, fn], i }) {
  const pages = [], s = Date.now(), x = { async patient(o = {}) { const br = o.deny ? denied ??= await browser(['--deny-permission-prompts']) : b, p = await patient(br, site.base, { ...o, ...(o.camera && { posture: CAM }) }); pages.push(p); return p; } };
  let r; try { const note = await fn(x); r = { id, name, pass: true, note }; } catch (e) { r = { id, name, pass: false, note: e.message.split('\n')[0] }; if (process.env.E2E_SHOTS) await pages.at(-1)?.screenshot({ path: `${process.env.E2E_SHOTS}/${id}.png` }).catch(() => {}); }
  await Promise.all(pages.map((p) => p.context().close().catch(() => {}))); r.ms = Date.now() - s; out[i] = r; if (!r.pass || want.length) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${id}  ${name}${r.note ? '  → ' + r.note : ''}  ${(r.ms / 1000).toFixed(1)}s`);
}
await Promise.all(Array.from({ length: N }, async () => { while (queue.length) await one(queue.shift()); }));
await b.close(); await denied?.close(); site.stop();
const pass = out.filter((r) => r.pass).length; if (process.env.E2E_OUT) writeFileSync(process.env.E2E_OUT, JSON.stringify(out, null, 1));
console.log(`\n${pass} PASS, ${out.length - pass} FAIL, ${((Date.now() - t0) / 1000).toFixed(0)} giây`); process.exit(pass === out.length ? 0 : 1);
