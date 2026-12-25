'use strict';
importScripts('align.js');
// Listens to the singer and returns, for every 20 ms, how likely each English letter is (wav2vec2-base-960h by Meta, Apache-2.0).
// Runs on the graphics chip when the browser allows it, otherwise on the processor. The file (66 MB) is downloaded once.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const MODEL = 'https://huggingface.co/onnx-community/wav2vec2-base-960h-ONNX/resolve/729c1a6730fb549c20a1c73a3d3f96f11020225e/onnx/model_q4f16.onnx', SIZE = 66435863;
const say = msg => postMessage({ type: 'p', msg });
async function getFile() {
  let cache = null; try { cache = await caches.open('vs-models'); const hit = await cache.match(MODEL); if (hit) return await hit.arrayBuffer(); } catch (e) { cache = null; }
  const r = await fetch(MODEL); if (!r.ok) throw new Error('http ' + r.status); const rd = r.body.getReader(), u = []; let got = 0, last = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; u.push(value); got += value.length; if (got - last > 1e6) { last = got; say('أحمّل ملف التزامن، أول مرة بس… ' + Math.round(got / 1e6) + ' من ' + Math.round(SIZE / 1e6) + ' ميجا'); } }
  if (got !== SIZE) throw new Error('cut'); const b = new Blob(u); if (cache) try { await cache.put(MODEL, new Response(b)); } catch (e) { /* storage full */ } return await b.arrayBuffer();
}
let S = null;
async function open(gpu) {
  let ok = false; if (gpu && navigator.gpu) try { const a = await navigator.gpu.requestAdapter(); ok = !!a && a.features.has('shader-f16'); } catch (e) { /* no graphics access */ }
  const buf = await getFile(); say('أجهّز التزامن…'); if (!self.ort) { importScripts(ORT + 'ort.webgpu.min.js'); ort.env.wasm.wasmPaths = ORT; ort.env.logLevel = 'error'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)) : 1; }
  S = await ort.InferenceSession.create(buf, { executionProviders: [ok ? 'webgpu' : 'wasm'], logSeverityLevel: 3 }); return ok;
}
async function listen(x) { // x: 16 kHz mono voice
  const n = x.length, C = 160000, P = 16000, nf = Math.floor(n / 320), out = new Float32Array(nf * 32); for (let i = 0; i < nf; i++) out.fill(-14, i * 32 + 1, i * 32 + 32);
  let top = 0; const pk = []; for (let i = 0; i < n; i += C) { let s = 0; for (let j = i; j < Math.min(n, i + C); j += 3) s = Math.max(s, Math.abs(x[j])); pk.push(s); top = Math.max(top, s); }
  for (let st = 0, q = 0; st < n; st += C, q++) {
    say('أركّب الكلمات على صوت المغني… ' + Math.round(st / n * 100) + '٪'); if (pk[q] < top * .02) continue; const a = st - P, c = new Float32Array(C + 2 * P); for (let i = 0; i < c.length; i++) c[i] = x[a + i] || 0; // fixed length: the graphics program is built once
    let m = 0, v = 0; for (const s of c) m += s; m /= c.length; for (const s of c) v += (s - m) * (s - m); v = Math.sqrt(v / c.length + 1e-7); for (let i = 0; i < c.length; i++) c[i] = (c[i] - m) / v;
    const r = (await S.run({ [S.inputNames[0]]: new ort.Tensor('float32', c, [1, c.length]) }))[S.outputNames[0]], d = r.data, T = r.dims[1];
    for (let i = 0; i < T; i++) { const g = a / 320 + i; if (g < st / 320 || g >= Math.min(nf, (st + C) / 320)) continue; let mx = -1e9, u = 0; for (let k = 0; k < 32; k++) mx = Math.max(mx, d[i * 32 + k]); if (!(mx > -1e8)) throw new Error('nan'); for (let k = 0; k < 32; k++) u += Math.exp(d[i * 32 + k] - mx); u = mx + Math.log(u); for (let k = 0; k < 32; k++) out[g * 32 + k] = d[i * 32 + k] - u; }
  } return out;
}
// The page keeps one worker for all songs; only the model is let go between them, so memory does not grow.
async function close() { try { await S.release(); } catch (e) { /* already gone */ } S = null; }
let EM = null, ID = null;
onmessage = async e => {
  const d = e.data; try {
    if (ID !== d.id) { if (!d.x) { postMessage({ type: 'need', n: d.n }); return; } EM = null; const gpu = await open(true); try { EM = await listen(d.x); } catch (err) { if (!gpu) throw err; await close(); await open(false); EM = await listen(d.x); } await close(); ID = d.id; }
    postMessage({ type: 'done', n: d.n, ...bestLyrics(EM, d.sets) });
  } catch (err) { if (S) await close(); postMessage({ type: 'err', n: d.n, msg: String(err && err.message || err) }); }
};
