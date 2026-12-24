'use strict';
// Splits a song into stems on the phone itself (Web Worker + ONNX Runtime Web).
//   fast : Spleeter 4 stems by Deezer (MIT weights, Apache-2.0 ONNX export), about 79 MB
//   high : HTDemucs by Meta (MIT). The pre/post-processing follows demucs-web by timcsy (MIT), about 180 MB
// Models are downloaded once and kept in the browser cache.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const HF = 'https://huggingface.co/';
const SPL = HF + 'Best-Practice/spleeter-4stems-onnx/resolve/486643021f18a4d057d282fff1d11b89a30e9887/';
const DEM = HF + 'timcsy/demucs-web-onnx/resolve/92e33df61cfc9eb820272aaa62d2ef6dcf4d950d/htdemucs_embedded.onnx';
const FILES = { fast: ['vocals', 'drums', 'bass', 'other'].map(s => [SPL + s + '.fp16.onnx', 19.7e6]), high: [[DEM, 180.5e6]] };
const N = 4096, H = 1024, NB = N / 2 + 1;
const say = (msg, p) => postMessage({ type: 'p', msg, p });

const rev = new Uint16Array(N); for (let i = 1; i < N; i++) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) ? N >> 1 : 0);
const cs = new Float64Array(N / 2), sn = new Float64Array(N / 2), win = new Float64Array(N);
for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / N); sn[i] = -Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const h = len >> 1, st = N / len;
    for (let k = 0; k < h; k++) { const wr = cs[k * st], wi = sn[k * st]; for (let a = k; a < N; a += len) { const b = a + h, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } }
  }
}
const re = new Float64Array(N), im = new Float64Array(N);
// One FFT carries both channels: left in the real part, right in the imaginary part.
function split(o, S) { for (let k = 0; k < NB; k++) { const m = (N - k) % N; S.lr[o + k] = (re[k] + re[m]) / 2; S.li[o + k] = (im[k] - im[m]) / 2; S.rr[o + k] = (im[k] + im[m]) / 2; S.ri[o + k] = (re[m] - re[k]) / 2; } }
function joinInv(lr, li, rr, ri) { // inverse of the pair (left in re, right in im)
  for (let k = 0; k < NB; k++) { const a = lr[k], b = li[k], c = rr[k], d = ri[k]; re[k] = a - d; im[k] = b + c; if (k > 0 && k < N / 2) { re[N - k] = a + d; im[N - k] = c - b; } }
  for (let i = 0; i < N; i++) im[i] = -im[i]; fft(re, im); for (let i = 0; i < N; i++) { re[i] /= N; im[i] = -im[i] / N; }
}

async function getFile(url, size, base, total) {
  let cache = null; try { cache = await caches.open('vs-models'); const hit = await cache.match(url); if (hit) return await hit.arrayBuffer(); } catch (e) { cache = null; }
  const r = await fetch(url); if (!r.ok) throw new Error('ما قدرت أحمّل ملف الذكاء الاصطناعي (' + r.status + ')');
  const rd = r.body.getReader(), len = +r.headers.get('Content-Length') || size, parts = []; let got = 0, last = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const p = (base + got) / total; if (p - last > 0.01) { last = p; say('أحمّل الذكاء الاصطناعي، أول مرة بس… ' + Math.round((base + got) / 1e6) + ' من ' + Math.round(total / 1e6) + ' ميجا', p * 0.999); } }
  if (r.headers.get('Content-Length') && got < len && !r.headers.get('Content-Encoding')) throw new Error('التحميل انقطع. جرّب مرة ثانية.');
  const u = new Uint8Array(got); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; }
  if (cache) try { await cache.put(url, new Response(u, { headers: { 'Content-Type': 'application/octet-stream' } })); } catch (e) { /* storage full: still usable this time */ }
  return u.buffer;
}
let sess = {}, ready = false;
async function load(mode) {
  if (sess[mode]) return sess[mode];
  if (!ready) {
    importScripts(ORT + 'ort.wasm.min.js'); ort.env.wasm.wasmPaths = ORT; ort.env.logLevel = 'error';
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)) : 1; ready = true;
  }
  for (const k in sess) { for (const s of sess[k]) await s.release(); delete sess[k]; }
  const total = FILES[mode].reduce((a, f) => a + f[1], 0), out = []; let base = 0;
  for (const [u, size] of FILES[mode]) { const buf = await getFile(u, size, base, total); base += size; out.push(await ort.InferenceSession.create(buf, { executionProviders: ['wasm'], graphOptimizationLevel: mode === 'high' ? 'basic' : 'all' })); }
  return sess[mode] = out;
}
const left = (t0, p) => { if (p < 0.02) return ''; const s = (performance.now() - t0) / 1000 * (1 - p) / p; return s > 90 ? ' (باقي ' + Math.round(s / 60) + ' د)' : ' (باقي ' + Math.max(1, Math.round(s)) + ' ث)'; };

async function fast(L, R, want) {
  const S4 = await load('fast'), n = L.length, PAD = N - H, T = 512, F = 1024, nf = Math.ceil((PAD + n) / H), splits = Math.ceil(nf / T), t0 = performance.now();
  const keep = want === 4 ? [0, 1, 2, 3] : [0], out = keep.map(() => [new Float32Array(n), new Float32Array(n)]);
  const S = { lr: new Float32Array(T * NB), li: new Float32Array(T * NB), rr: new Float32Array(T * NB), ri: new Float32Array(T * NB) };
  const a = new Float64Array(NB), b = new Float64Array(NB), c = new Float64Array(NB), d = new Float64Array(NB), mL = new Float32Array(F), mR = new Float32Array(F);
  for (let p = 0; p < splits; p++) {
    say('أفصل الأصوات… ' + Math.round(p / splits * 100) + '٪' + left(t0, p / splits), p / splits);
    const mag = new Float32Array(2 * T * F), nt = Math.min(T, nf - p * T);
    for (let t = 0; t < nt; t++) {
      const s = (p * T + t) * H - PAD; for (let i = 0; i < N; i++) { const k = s + i, ok = k >= 0 && k < n; re[i] = ok ? L[k] * win[i] : 0; im[i] = ok ? R[k] * win[i] : 0; }
      fft(re, im); split(t * NB, S);
      for (let k = 0; k < F; k++) { const o = t * NB + k; mag[t * F + k] = Math.hypot(S.lr[o], S.li[o]); mag[(T + t) * F + k] = Math.hypot(S.rr[o], S.ri[o]); }
    }
    const est = [], den = new Float32Array(2 * T * F).fill(1e-10);
    for (const s of S4) { const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', mag, [2, 1, T, F]) }), y = r[s.outputNames[0]].data; for (let i = 0; i < y.length; i++) { y[i] *= y[i]; den[i] += y[i]; } est.push(y); }
    keep.forEach((si, oi) => {
      const e = est[si], [oL, oR] = out[oi];
      for (let t = 0; t < nt; t++) {
        let ml = 0, mr = 0; for (let k = 0; k < F; k++) { const i = t * F + k, j = (T + t) * F + k; ml += mL[k] = (e[i] + 2.5e-11) / den[i]; mr += mR[k] = (e[j] + 2.5e-11) / den[j]; } ml /= F; mr /= F;
        for (let k = 0; k < NB; k++) { const o = t * NB + k, gl = k < F ? mL[k] : ml, gr = k < F ? mR[k] : mr; a[k] = S.lr[o] * gl; b[k] = S.li[o] * gl; c[k] = S.rr[o] * gr; d[k] = S.ri[o] * gr; }
        joinInv(a, b, c, d); const s = (p * T + t) * H - PAD;
        for (let i = 0; i < N; i++) { const k = s + i; if (k >= 0 && k < n) { oL[k] += re[i] * win[i] / 1.5; oR[k] += im[i] * win[i] / 1.5; } }
      }
    });
  }
  return out;
}

async function high(L, R, want) {
  const [s] = await load('high'), n = L.length, TS = 343980, MB = 2048, MF = 336, PAD = 1536, stride = Math.floor(TS * 0.75), sc = 1 / Math.sqrt(N), t0 = performance.now();
  const keep = want === 4 ? [3, 0, 1, 2] : [3], out = keep.map(() => [new Float32Array(n), new Float32Array(n)]), W = new Float32Array(n);
  const starts = []; for (let st = 0; st === 0 || st + stride * 0.34 < n; st += stride) starts.push(st);
  const refl = (i, len) => { if (i < 0) i = -i; if (i >= len) i = 2 * (len - 1) - i; return i; };
  const S = { lr: new Float32Array(NB), li: new Float32Array(NB), rr: new Float32Array(NB), ri: new Float32Array(NB) };
  const a = new Float64Array(NB), b = new Float64Array(NB), c = new Float64Array(NB), d = new Float64Array(NB);
  for (let q = 0; q < starts.length; q++) {
    say('أفصل الأصوات بجودة عالية… ' + Math.round(q / starts.length * 100) + '٪' + left(t0, q / starts.length), q / starts.length);
    const st = starts[q], len = Math.min(TS, n - st), wav = new Float32Array(2 * TS); wav.set(L.subarray(st, st + len), 0); wav.set(R.subarray(st, st + len), TS);
    const spec = new Float32Array(4 * MB * MF);
    for (let f = 0; f < MF; f++) {
      const o = f * H - PAD; for (let i = 0; i < N; i++) { const k = refl(o + i, TS); re[i] = wav[k] * win[i]; im[i] = wav[TS + k] * win[i]; }
      fft(re, im); split(0, S); for (let k = 0; k < MB; k++) { spec[k * MF + f] = S.lr[k] * sc; spec[(MB + k) * MF + f] = S.li[k] * sc; spec[(2 * MB + k) * MF + f] = S.rr[k] * sc; spec[(3 * MB + k) * MF + f] = S.ri[k] * sc; }
    }
    const feeds = {}; feeds[s.inputNames[0]] = new ort.Tensor('float32', wav, [1, 2, TS]); if (s.inputNames[1]) feeds[s.inputNames[1]] = new ort.Tensor('float32', spec, [1, 4, MB, MF]);
    const r = await s.run(feeds); let td = null, fd = null; for (const k of s.outputNames) { const t = r[k]; if (t.dims.length === 4 && t.dims[2] === 2) td = t.data; else if (t.dims.length === 5) fd = t.data; }
    const g = new Float32Array(len); for (let i = 0; i < len; i++) g[i] = Math.max(1e-4, Math.min(q === 0 ? 1 : i / (stride / 2), q === starts.length - 1 ? 1 : (len - i) / (stride / 2), 1));
    for (let i = 0; i < len; i++) W[st + i] += g[i];
    keep.forEach((tr, oi) => {
      const [oL, oR] = out[oi], tb = tr * 2 * TS, yl = new Float32Array(TS), yr = new Float32Array(TS), ws = new Float32Array(TS);
      if (fd) for (let f = 0; f < MF; f++) {
        const fb = tr * 4 * MB * MF; for (let k = 0; k < MB; k++) { a[k] = fd[fb + k * MF + f]; b[k] = fd[fb + (MB + k) * MF + f]; c[k] = fd[fb + (2 * MB + k) * MF + f]; d[k] = fd[fb + (3 * MB + k) * MF + f]; } a[MB] = b[MB] = c[MB] = d[MB] = 0;
        joinInv(a, b, c, d); const o = f * H - PAD; for (let i = 0; i < N; i++) { const k = o + i; if (k >= 0 && k < TS) { yl[k] += re[i] * win[i] / sc; yr[k] += im[i] * win[i] / sc; ws[k] += win[i] * win[i]; } }
      }
      for (let i = 0; i < len; i++) { const w = ws[i] > 1e-6 ? ws[i] : 1; oL[st + i] += (yl[i] / w + td[tb + i]) * g[i]; oR[st + i] += (yr[i] / w + td[tb + TS + i]) * g[i]; }
    });
  }
  for (const [x, y] of out) for (let i = 0; i < n; i++) { x[i] /= W[i] || 1; y[i] /= W[i] || 1; }
  return out;
}

onmessage = async e => {
  const { L, R, mode, want } = e.data;
  try {
    const o = await (mode === 'high' ? high : fast)(L, R, want);
    if (want !== 4) { const [v] = o; for (let i = 0; i < L.length; i++) { L[i] -= v[0][i]; R[i] -= v[1][i]; } o.push([L, R]); }
    const names = want === 4 ? ['vocals', 'drums', 'bass', 'other'] : ['vocals', 'music'];
    postMessage({ type: 'done', stems: o.map((s, i) => ({ name: names[i], L: s[0], R: s[1] })), threads: ort.env.wasm.numThreads }, o.flatMap(s => [s[0].buffer, s[1].buffer]));
  } catch (err) {
    const m = String(err && err.message || err); sess = {};
    postMessage({ type: 'err', msg: /memory|allocation|bad_alloc|RangeError/i.test(m) ? 'ذاكرة الجهاز ما كفّت. جرّب «سريع»، أو أغنية أقصر، وسكّر التطبيقات الثانية.' : /fetch|network/i.test(m) ? 'ما قدرت أحمّل الذكاء الاصطناعي. تأكد من الإنترنت وجرّب مرة ثانية.' : m });
  }
};
