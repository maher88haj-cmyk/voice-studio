'use strict';
// Instruments, drums and hum-to-notes. Loaded inside the audio engine worker.
const rnd0 = s => { let q = s || 7; return () => (q = q * 16807 % 2147483647) / 2147483647 * 2 - 1; };
const hz = m => 440 * 2 ** ((m - 69) / 12);

// ---- plucked string (Karplus-Strong with a fractional delay)
function pluck(f, dur, o, rnd) {
  const n = Math.round((dur + o.ring) * SR), y = new Float32Array(n), D = SR / f - 0.5 * o.damp, L = Math.floor(D), fr = D - L, b = new Float32Array(L + 2);
  let lp = 0; for (let i = 0; i < b.length; i++) { lp += o.bright * (rnd() - lp); b[i] = lp; }
  const pk = Math.max(2, Math.round(b.length * o.pos)), c = b.slice(); let m = 0; for (let i = 0; i < b.length; i++) { b[i] = c[i] - c[(i + pk) % b.length]; m += b[i]; } m /= b.length; for (let i = 0; i < b.length; i++) b[i] -= m;
  const g = Math.pow(0.001, 1 / (f * o.t60)), gr = Math.pow(0.001, 1 / (f * 0.12)), rel = Math.round(dur * SR), N = b.length; let w = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const r1 = (w - L + 2 * N) % N, r2 = (w - L - 1 + 2 * N) % N, v = b[r1] * (1 - fr) + b[r2] * fr, av = 0.5 * (v + prev) * o.damp + v * (1 - o.damp); prev = v;
    y[i] = v; b[w] = av * (i > rel ? gr : g); w = (w + 1) % N;
  }
  return y;
}
// ---- held tone made of harmonics (reed, bow, flute, pad)
function held(f, dur, o, rnd) {
  const rel = o.rel, n = Math.round((dur + rel) * SR), y = new Float32Array(n), K = Math.min(o.h.length, Math.floor(9000 / f)); let ph = 0, bn = 0, bn2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, vib = o.vib * Math.min(1, Math.max(0, (t - 0.18) / 0.35)) * Math.sin(2 * Math.PI * 5.3 * t); ph += 2 * Math.PI * f * 2 ** (vib / 12) / SR;
    let v = 0; for (let k = 1; k <= K; k++) v += o.h[k - 1] * Math.sin(k * ph);
    if (o.det) for (let k = 1; k <= Math.min(5, K); k++) v += 0.6 * o.h[k - 1] * Math.sin(k * ph * 1.004 + k);
    if (o.air) { const w = rnd(); bn += 0.25 * (w - bn); bn2 += 0.05 * (bn - bn2); v += o.air * (bn - bn2) * 3; }
    y[i] = v * Math.min(1, t / o.atk) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1);
  }
  return y;
}
const saw = (n, p) => Array.from({ length: n }, (_, k) => 1 / (k + 1) ** p);
const INST = {
  oud: (f, d, r) => pluck(f, d, { ring: .25, bright: .35, pos: .18, t60: 1.5, damp: .75 }, r),
  qanun: (f, d, r) => { const a = pluck(f, d, { ring: .5, bright: .8, pos: .12, t60: 2.6, damp: .35 }, r), b = pluck(f * 1.0025, d, { ring: .5, bright: .8, pos: .12, t60: 2.4, damp: .35 }, r); for (let i = 0; i < Math.min(a.length, b.length); i++) a[i] = (a[i] + b[i]) * .7; return a; },
  sitar: (f, d, r) => { const a = pluck(f, d, { ring: .7, bright: .95, pos: .09, t60: 3, damp: .2 }, r); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); for (let i = 0; i < a.length; i++) { const v = a[i] / (m || 1); a[i] = Math.tanh(v * 2.2 + .25 * Math.abs(v)) * .8 - .1 * Math.abs(v); } return a; },
  ney: (f, d, r) => held(f, d, { h: [1, .35, .22, .06, .04], atk: .07, rel: .12, vib: .22, air: .22 }, r),
  harmonium: (f, d, r) => held(f, d, { h: saw(14, .85), atk: .04, rel: .08, vib: 0, det: true }, r),
  violin: (f, d, r) => held(f, d, { h: [1, .8, .75, .5, .55, .3, .28, .2, .16, .12, .1, .07], atk: .08, rel: .14, vib: .28, air: .03 }, r),
  piano: (f, d) => { const n = Math.round((d + .35) * SR), y = new Float32Array(n), K = Math.min(12, Math.floor(8000 / f)); for (let k = 1; k <= K; k++) { const fk = f * k * Math.sqrt(1 + .0004 * k * k), dec = 2.4 / (1 + .35 * k) * Math.min(1.6, 260 / f + .5), a = Math.exp(-.42 * (k - 1)); for (let i = 0; i < n; i++) { const t = i / SR; y[i] += a * Math.sin(2 * Math.PI * fk * t) * Math.exp(-t / dec) * Math.min(1, t / .004) * (t > d ? Math.exp(-(t - d) * 14) : 1); } } return y; },
  pad: (f, d, r) => { const y = held(f, d, { h: saw(8, 1.4), atk: .18, rel: .5, vib: .06, det: true }, r); return y; },
};
function melody(notes, inst) {
  const mk = INST[inst] || INST.oud, r = rnd0(11), end = notes.reduce((m, n) => Math.max(m, n.t + n.d), 0), out = new Float32Array(Math.round((end + 1.2) * SR));
  for (const nt of notes) {
    const y = mk(hz(nt.m), Math.max(.08, nt.d), r), s = Math.round(nt.t * SR); let e = 0; const q = Math.min(y.length, Math.round(.25 * SR)); for (let i = 0; i < q; i++) e += y[i] * y[i]; const g = .13 / Math.sqrt(e / q + 1e-9) * (nt.v || 1), fo = Math.round(.02 * SR);
    for (let i = 0; i < y.length && s + i < out.length; i++) out[s + i] += y[i] * g * Math.min(1, (y.length - i) / fo);
  }
  return norm(out, .7);
}
function norm(y, p) { let m = 0; for (const v of y) { const a = Math.abs(v); if (a > m) m = a; } if (m > 0) for (let i = 0; i < y.length; i++) y[i] *= p / m; return y; }

// ---- drums
function tonePart(y, f0, f1, sw, dec, a) { let ph = 0; for (let i = 0; i < y.length; i++) { const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t / sw); ph += 2 * Math.PI * f / SR; y[i] += a * Math.sin(ph) * Math.exp(-t / dec) * Math.min(1, t / .0015); } }
function noisePart(y, kind, f, q, dec, a, r, at = 0) { const x = new Float32Array(y.length); for (let i = 0; i < x.length; i++) x[i] = r(); const z = kind === 'bp' ? filt(filt(x, bq('hp', f / q, 0, .7)), bq('lp', f * q, 0, .7)) : filt(x, bq(kind, f, 0, .7)), s = Math.round(at * SR); for (let i = s; i < y.length; i++) y[i] += a * z[i] * Math.exp(-(i - s) / SR / dec); }
const HIT = {
  D: r => { const y = new Float32Array(.5 * SR); tonePart(y, 150, 82, .03, .16, 1); tonePart(y, 300, 190, .02, .05, .25); noisePart(y, 'lp', 900, 1, .012, .5, r); return y; },
  T: r => { const y = new Float32Array(.22 * SR); tonePart(y, 1050, 980, .01, .035, .35); tonePart(y, 1720, 1650, .01, .022, .25); tonePart(y, 420, 400, .01, .03, .2); noisePart(y, 'bp', 3800, 1.8, .022, .9, r); return y; },
  K: r => { const y = new Float32Array(.16 * SR); tonePart(y, 860, 820, .01, .022, .22); noisePart(y, 'bp', 2700, 1.8, .015, .55, r); return y; },
  na: r => { const y = new Float32Array(.5 * SR); [[1, .1, .5], [2.02, .16, .5], [3.01, .1, .3], [4.02, .05, .18]].forEach(([k, d, a]) => tonePart(y, 311 * k, 311 * k, .1, d, a)); noisePart(y, 'bp', 3000, 2, .008, .7, r); return y; },
  tin: r => { const y = new Float32Array(.7 * SR); [[1, .26, .5], [2.0, .14, .22], [2.98, .06, .1]].forEach(([k, d, a]) => tonePart(y, 311 * k, 311 * k, .1, d, a)); noisePart(y, 'bp', 2000, 2, .006, .3, r); return y; },
  te: r => { const y = new Float32Array(.12 * SR); tonePart(y, 700, 650, .01, .015, .3); noisePart(y, 'bp', 1800, 2, .014, .6, r); return y; },
  ge: r => { const y = new Float32Array(.6 * SR); let ph = 0; for (let i = 0; i < y.length; i++) { const t = i / SR, f = 88 + 34 * Math.min(1, t / .16); ph += 2 * Math.PI * f / SR; y[i] = .95 * Math.sin(ph) * Math.exp(-t / .2) * Math.min(1, t / .002) + .25 * Math.sin(2 * ph) * Math.exp(-t / .08); } noisePart(y, 'lp', 700, 1, .01, .3, r); return y; },
  k: r => { const y = new Float32Array(.45 * SR); tonePart(y, 170, 50, .035, .16, 1); noisePart(y, 'hp', 2500, 1, .004, .35, r); return y; },
  b: r => { const y = new Float32Array(.9 * SR); tonePart(y, 120, 44, .04, .42, 1); for (let i = 0; i < y.length; i++) y[i] = Math.tanh(1.6 * y[i]); return y; },
  s: r => { const y = new Float32Array(.32 * SR); tonePart(y, 240, 185, .02, .07, .5); noisePart(y, 'hp', 1500, 1, .085, .7, r); return y; },
  c: r => { const y = new Float32Array(.3 * SR); for (const a of [0, .011, .022]) noisePart(y, 'bp', 1500, 1.7, a === .022 ? .09 : .008, .7, r, a); return y; },
  h: r => { const y = new Float32Array(.09 * SR); noisePart(y, 'hp', 7500, 1, .018, .5, r); return y; },
  o: r => { const y = new Float32Array(.35 * SR); noisePart(y, 'hp', 7000, 1, .11, .42, r); return y; },
};
const MIXH = { dha: ['ge', 'na'], dhin: ['ge', 'tin'], dhi: ['ge', 'tin'], tu: ['tin'], ti: ['te'], ke: ['te'], ka: ['K'] };
function beat(steps, stepDur, reps) { // steps: array of token arrays; the tail wraps so the loop is seamless
  const n = Math.round(steps.length * stepDur * reps * SR), out = new Float32Array(n), r = rnd0(5), bank = {}, hit = k => bank[k] || (bank[k] = [0, 1, 2].map(() => HIT[k](r)));
  for (let p = 0; p < reps; p++) steps.forEach((toks, i) => { for (let tk of toks) { let v = 1; if (tk.endsWith('.')) { v = .45; tk = tk.slice(0, -1); } for (const k of MIXH[tk] || [tk]) if (HIT[k]) { const y = hit(k)[(p + i) % 3], s = Math.round((p * steps.length + i) * stepDur * SR), g = v * (.92 + .08 * r()); for (let j = 0; j < y.length; j++) out[(s + j) % n] += y[j] * g; } } });
  return norm(out, .8);
}

// ---- hum to notes
function fitScales(semis, scales) {
  const h = new Float64Array(24); let tot = 0, low = 0, last = null; for (const v of semis) if (!isNaN(v)) { h[((Math.round(v * 2) % 24) + 24) % 24]++; tot++; last = v; }
  if (tot < 20) return []; const res = [];
  for (const [key, ivs] of scales) for (let t = 0; t < 12; t++) {
    let inn = 0; const set = new Set(ivs.map(v => (Math.round((t + v) * 2) % 24))); for (const s of set) inn += h[s]; let used = 0; for (const s of set) if (h[s] > tot * .015) used++;
    const lt = Math.abs((((last - t) % 12) + 18) % 12 - 6) < .6 ? .14 : 0; res.push({ key, t, sc: inn / tot + .12 * used / set.size - .008 * ivs.length + .25 * (h[t * 2] / tot) + lt });
  }
  res.sort((a, b) => b.sc - a.sc); const out = [], seen = new Set(); for (const r of res) { if (seen.has(r.key)) continue; seen.add(r.key); out.push(r); if (out.length === 4) break; } return out;
}
function toNotes(tr, ivs, tonic) {
  const { semis, voiced, rms } = tr, notes = [], n = semis.length;
  for (const [a, b] of runs(voiced)) {
    if (b - a < 8) continue; const sm = medf(semis.subarray(a, b), 9), q = medf(sm.map(v => nearest(v, tonic, ivs)), 13); let s = 0;
    const push = (i, j) => { if (j - i < 8) { const p = notes[notes.length - 1]; if (p && p.e === a + i) p.e = a + j; return; } let e = -99; for (let k = i; k < j; k++) e = Math.max(e, rms[a + k]); const p = notes[notes.length - 1]; if (p && p.m === q[i] && p.e === a + i && !p.cut) { p.e = a + j; return; } notes.push({ s: a + i, e: a + j, m: q[i], r: e }); };
    for (let i = 1; i <= q.length; i++) {
      let cut = i === q.length || q[i] !== q[i - 1];
      if (!cut && i - s > 10 && i + 8 < q.length) { const d = Math.min(rms[a + i - 8], rms[a + i + 8]) - rms[a + i]; if (d > 5 && rms[a + i] <= rms[a + i - 1] && rms[a + i] <= rms[a + i + 1]) { push(s, i); if (notes.length) notes[notes.length - 1].cut = true; s = i; continue; } }
      if (cut) { push(s, i); s = i; }
    }
  }
  const mx = Math.max(-99, ...notes.map(x => x.r)); return notes.filter(x => x.r > mx - 30).map(x => ({ t: x.s / 100, d: (x.e - x.s) / 100, m: x.m, v: Math.max(.5, Math.min(1, 10 ** ((x.r - mx) / 40))) }));
}
// ---- mouth beat to drum hits on the grid
function mouthDrums(x, step) {
  const B = 220, e = blockRms(x, B), lo = blockRms(filt(filt(x, bq('lp', 220, 0, .7)), bq('lp', 220, 0, .7)), B), hi = blockRms(filt(filt(x, bq('hp', 4500, 0, .7)), bq('hp', 4500, 0, .7)), B), pk = pctl(e, 98), nS = Math.round(x.length / SR / step), steps = Array.from({ length: nS }, () => []); let last = -99, hits = 0;
  for (let b = 2; b < e.length - 1; b++) if (e[b] > .16 * pk && e[b] > 1.7 * Math.min(e[b - 1], e[b - 2]) && b - last > 14) {
    let E = 0, Lw = 0, Hg = 0; for (let k = b; k < Math.min(e.length, b + 12); k++) { E += e[k] ** 2; Lw += lo[k] ** 2; Hg += hi[k] ** 2; } last = b; const s = Math.round(b * B / SR / step) % nS, kind = Lw / E > .45 ? 'k' : Hg / E > .45 ? 'h' : 's'; if (!steps[s].includes(kind)) { steps[s].push(kind); hits++; }
  }
  return { steps, hits };
}
function songKeyOf(x) {
  const n = x.length, N = 4096, H = 8192, fft_ = mkFFT(N), w = hann(N), a = new Float64Array(N), b = new Float64Array(N), chroma = new Float64Array(12);
  for (let s = 0; s + N < n; s += H) { for (let i = 0; i < N; i++) { a[i] = x[s + i] * w[i]; b[i] = 0; } fft_(a, b); for (let k = 8; k < 186; k++) { const pc = ((Math.round(12 * Math.log2(k * SR / N / 440)) + 69) % 12 + 12) % 12; chroma[pc] += Math.hypot(a[k], b[k]); } }
  return bestKey(chroma);
}
