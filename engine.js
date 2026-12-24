'use strict';
// Voice Studio audio engine (runs in a Web Worker).
// Chain: plosives -> noise + room echo -> pitch track -> breaths -> pitch correction -> EQ -> de-ess -> compressor
const SR = 44100, HOP = 441;
const say = m => postMessage({ type: 'p', msg: m });

function hann(n) { const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); return w; }
function hannS(n) { const w = new Float64Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); return w; }
function mkFFT(n) {
  const rev = new Uint32Array(n);
  for (let i = 1; i < n; i++) rev[i] = (rev[i >> 1] >> 1) | ((i & 1) ? n >> 1 : 0);
  const cs = new Float64Array(n / 2), sn = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / n); sn[i] = -Math.sin(2 * Math.PI * i / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, st = n / len;
      for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
        const a = i + k, b = a + h, wr = cs[k * st], wi = sn[k * st];
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  };
}
function ifft(fft, re, im) { const n = re.length; for (let i = 0; i < n; i++) im[i] = -im[i]; fft(re, im); for (let i = 0; i < n; i++) { re[i] /= n; im[i] = -im[i] / n; } }
function pctl(a, p) { const s = Float64Array.from(a).sort(); if (!s.length) return 0; return s[Math.min(s.length - 1, Math.max(0, Math.round(p / 100 * (s.length - 1))))]; }
function runs(m) { const r = []; let a = -1; for (let i = 0; i <= m.length; i++) { const v = i < m.length && m[i]; if (v && a < 0) a = i; else if (!v && a >= 0) { r.push([a, i]); a = -1; } } return r; }
function medf(a, k) { const h = k >> 1, n = a.length, o = new Float64Array(n), b = new Float64Array(k); for (let i = 0; i < n; i++) { for (let j = -h; j <= h; j++) b[j + h] = a[Math.min(n - 1, Math.max(0, i + j))]; b.sort(); o[i] = b[h]; } return o; }
function boxf(a, k) { const h = k >> 1, n = a.length, o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = -h; j <= h; j++) s += a[Math.min(n - 1, Math.max(0, i + j))]; o[i] = s / k; } return o; }
function bq(kind, f0, g, q) {
  const A = 10 ** (g / 40), w0 = 2 * Math.PI * f0 / SR, cw = Math.cos(w0), sw = Math.sin(w0), al = sw / (2 * q), sq = 2 * Math.sqrt(A) * al;
  let b, a;
  if (kind === 'lp') { b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]; a = [1 + al, -2 * cw, 1 - al]; }
  else if (kind === 'hp') { b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]; a = [1 + al, -2 * cw, 1 - al]; }
  else if (kind === 'peak') { b = [1 + al * A, -2 * cw, 1 - al * A]; a = [1 + al / A, -2 * cw, 1 - al / A]; }
  else if (kind === 'lowshelf') { b = [A * ((A + 1) - (A - 1) * cw + sq), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - sq)]; a = [(A + 1) + (A - 1) * cw + sq, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - sq]; }
  else { b = [A * ((A + 1) + (A - 1) * cw + sq), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - sq)]; a = [(A + 1) - (A - 1) * cw + sq, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - sq]; }
  return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
}
function filt(x, c) { const [b0, b1, b2, a1, a2] = c, y = new Float32Array(x.length); let z1 = 0, z2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + z1; z1 = b1 * v - a1 * o + z2; z2 = b2 * v - a2 * o; y[i] = o; } return y; }
function filtfilt(x, c) { const y = filt(x, c).reverse(); return filt(y, c).reverse(); }
function blockRms(x, B) { const nb = Math.ceil(x.length / B), e = new Float64Array(nb); for (let b = 0; b < nb; b++) { let s = 0; const end = Math.min(x.length, b * B + B); for (let i = b * B; i < end; i++) s += x[i] * x[i]; e[b] = Math.sqrt(s / B); } return e; }
const lerpBlocks = (g, i, B) => { const p = i / B - 0.5, b = Math.max(0, Math.min(g.length - 1, Math.floor(p))), fr = Math.max(0, Math.min(1, p - b)); return b + 1 < g.length ? g[b] * (1 - fr) + g[b + 1] * fr : g[b]; };

// ---- plosives ("p"/"b" air bursts): duck only the low band when it jumps far above normal
function deplosive(x, amt, info) {
  if (amt <= 0 || x.length < SR) return x;
  const lf = filtfilt(x, bq('lp', 160, 0, 0.7071)), B = 220, env = blockRms(lf, B);
  const act = env.filter(v => v > 1e-4); if (act.length < 20) return x;
  const lim = pctl(act, 80) * 10 ** ((14 - 8 * amt) / 20), g = new Float64Array(env.length);
  let prev = 1, hits = 0, inHit = false;
  for (let b = 0; b < env.length; b++) { const t = env[b] > lim ? lim / env[b] : 1; prev = Math.min(t, prev + (1 - prev) * 0.15); g[b] = prev; if (t < 0.7 && !inHit) { hits++; inHit = true; } else if (t >= 0.9) inHit = false; }
  for (let b = 0; b < g.length - 1; b++) g[b] = Math.min(g[b], g[b + 1]);
  info.plosives = hits;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] - lf[i] + lf[i] * lerpBlocks(g, i, B);
  return y;
}

// ---- noise (spectral gating) + room echo (late reverb suppression), one STFT pass
function clean(x, dn, drv) {
  if ((dn <= 0 && drv <= 0) || x.length < 8192) return x;
  const N = 2048, H = 512, nb = N / 2 + 1, fft = mkFFT(N), w = hann(N), n = x.length, off = N - H, nf = Math.ceil((n + off) / H);
  const re = new Float64Array(N), im = new Float64Array(N);
  const load = f => { const s = f * H - off; for (let i = 0; i < N; i++) { const k = s + i; re[i] = (k >= 0 && k < n ? x[k] : 0) * w[i]; im[i] = 0; } };
  let noise = null;
  if (dn > 0) {
    const en = new Float64Array(nf);
    for (let f = 0; f < nf; f++) { load(f); let s = 0; for (let i = 0; i < N; i++) s += re[i] * re[i]; en[f] = s; }
    const idx = [...en.keys()].filter(f => en[f] > 1e-9).sort((a, b) => en[a] - en[b]);
    if (idx.length >= 10) {
      const q = idx.slice(0, Math.max(5, Math.floor(idx.length * 0.1)));
      noise = new Float64Array(nb);
      for (const f of q) { load(f); fft(re, im); for (let k = 0; k < nb; k++) noise[k] += Math.hypot(re[k], im[k]) / q.length; }
    }
  }
  const al = 1 + 2 * dn, fl = 10 ** (-(8 + 22 * Math.max(dn, drv * 0.7)) / 20);
  const D = 4, decay = Math.exp(-2 * (3 * Math.log(10) / 0.5) * (D * H / SR)), beta = 1.4 * drv;
  const past = Array.from({ length: D }, () => new Float64Array(nb)); let pi = 0;
  const g = new Float64Array(nb), gs = new Float64Array(nb).fill(1), pw = new Float64Array(nb);
  const y = new Float32Array(n), ws = new Float32Array(n);
  for (let f = 0; f < nf; f++) {
    load(f); fft(re, im);
    const old = past[pi];
    for (let k = 0; k < nb; k++) {
      const P = re[k] * re[k] + im[k] * im[k], m = Math.sqrt(P);
      let gk = noise ? Math.max(1 - al * noise[k] / Math.max(m, 1e-10), fl) : 1;
      if (drv > 0) { const gr = Math.max(1 - beta * decay * old[k] / Math.max(P, 1e-20), fl); gk = Math.max(gk * gr, fl); }
      g[k] = gk; pw[k] = P;
    }
    old.set(pw); pi = (pi + 1) % D;
    for (let k = 0; k < nb; k++) { const v = (g[Math.max(0, k - 1)] + g[k] + g[Math.min(nb - 1, k + 1)]) / 3; gs[k] = v > gs[k] ? v : gs[k] * 0.6 + v * 0.4; }
    for (let k = 0; k < nb; k++) { re[k] *= gs[k]; im[k] *= gs[k]; if (k > 0 && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; } }
    ifft(fft, re, im);
    const s = f * H - off;
    for (let i = 0; i < N; i++) { const k = s + i; if (k >= 0 && k < n) { y[k] += re[i] * w[i]; ws[k] += w[i] * w[i]; } }
  }
  for (let i = 0; i < n; i++) y[i] = ws[i] > 1e-6 ? y[i] / ws[i] : 0;
  return y;
}

// ---- pitch tracking (YIN at 11 kHz, 100 frames/s)
function track(x) {
  const n = x.length, nf = Math.floor(n / HOP) + 1, W = 1024, fft = mkFFT(W), win = hann(W), re = new Float64Array(W), im = new Float64Array(W), hb = Math.ceil(1500 * W / SR);
  const rms = new Float64Array(nf), hf = new Float64Array(nf);
  for (let f = 0; f < nf; f++) {
    const s = f * HOP - W / 2; let ss = 0;
    for (let i = 0; i < W; i++) { const k = s + i, v = k >= 0 && k < n ? x[k] : 0; ss += v * v; re[i] = v * win[i]; im[i] = 0; }
    rms[f] = 10 * Math.log10(Math.max(ss / W, 1e-14)); fft(re, im);
    let t = 0, h = 0; for (let b = 0; b <= W / 2; b++) { const p = re[b] * re[b] + im[b] * im[b]; t += p; if (b >= hb) h += p; } hf[f] = h / (t + 1e-12);
  }
  const c = bq('lp', 3500, 0, 0.7071), lp = filt(filt(x, c), c), m = Math.floor(n / 4), sd = SR / 4, Wy = 256, tmax = Math.floor(sd / 70), tmin = Math.floor(sd / 1000), PAD = Wy + tmax + 4;
  const xp = new Float32Array(m + 2 * PAD); for (let i = 0; i < m; i++) xp[PAD + i] = lp[4 * i];
  const gate = Math.max(-62, pctl(rms, 99) - 45), f0 = new Float64Array(nf), conf = new Float64Array(nf), d = new Float64Array(tmax + 2), dn = new Float64Array(tmax + 2);
  for (let f = 0; f < nf; f++) {
    if (rms[f] < gate - 3) continue;
    const s = Math.round(f * HOP / 4) + PAD - ((Wy + tmax) >> 1);
    for (let t = 1; t <= tmax + 1; t++) { let a = 0; for (let j = 0; j < Wy; j++) { const v = xp[s + j] - xp[s + j + t]; a += v * v; } d[t] = a; }
    dn[0] = 1; let cum = 0; for (let t = 1; t <= tmax + 1; t++) { cum += d[t]; dn[t] = cum > 0 ? d[t] * t / cum : 1; }
    let tau = -1; for (let t = tmin; t <= tmax; t++) if (dn[t] < 0.15) { tau = t; while (tau < tmax && dn[tau + 1] < dn[tau]) tau++; break; }
    if (tau < 0) { tau = tmin; for (let t = tmin; t <= tmax; t++) if (dn[t] < dn[tau]) tau = t; }
    conf[f] = 1 - dn[tau];
    const tm = Math.min(Math.max(tau, 1), tmax), A = dn[tm - 1], B = dn[tm], C = dn[tm + 1], den = A - 2 * B + C;
    const sh = Math.abs(den) > 1e-12 ? Math.max(-1, Math.min(1, 0.5 * (A - C) / den)) : 0; f0[f] = sd / Math.max(tm + sh, 1);
  }
  const voiced = new Uint8Array(nf), semis = new Float64Array(nf).fill(NaN);
  for (let f = 0; f < nf; f++) if (conf[f] > 0.8 && rms[f] > gate && f0[f] > 75 && f0[f] < 1000) { voiced[f] = 1; semis[f] = 12 * Math.log2(f0[f] / 440) + 69; }
  for (const [a, b] of runs(voiced)) { if (b - a < 5) { for (let i = a; i < b; i++) { voiced[i] = 0; semis[i] = NaN; } } else semis.set(medf(semis.subarray(a, b), 5), a); }
  return { semis, voiced, rms, hf };
}

function breaths(x, tr, amt) {
  const info = { count: 0 }, v = tr.voiced, nf = v.length; let nv = 0; for (const q of v) nv += q;
  if (amt <= 0 || nv < 20) return [x, info];
  const fl = pctl(tr.rms, 10), ref = pctl(tr.rms.filter((_, i) => v[i]), 50), cand = new Uint8Array(nf);
  for (let i = 0; i < nf; i++) cand[i] = !v[i] && tr.rms[i] > fl + 5 && tr.rms[i] < ref - 9 && tr.hf[i] > 0.2 ? 1 : 0;
  for (const [a, b] of runs(cand.map(q => 1 - q))) if (a > 0 && b < nf && b - a < 4) cand.fill(1, a, b);
  const mask = new Float64Array(nf).fill(1), gl = 10 ** (-Math.min(amt, 1) * 40 / 20);
  for (const [a, b] of runs(cand)) if (b - a >= 12) { for (let i = Math.max(0, a - 1); i < Math.min(nf, b + 1); i++) mask[i] = gl; info.count++; }
  if (!info.count) return [x, info];
  const g = boxf(mask, 5), y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { const p = i / HOP, f = Math.min(nf - 1, Math.floor(p)), fr = p - f; y[i] = x[i] * (f + 1 < nf ? g[f] * (1 - fr) + g[f + 1] * fr : g[f]); }
  return [y, info];
}

function detectTonic(semis, ivs) {
  const s = []; for (const v of semis) if (!isNaN(v)) s.push(v);
  if (s.length < 20) return 0;
  const h = new Float64Array(48); for (const v of s) { const pc = ((v + 0.125) % 12 + 12) % 12; h[Math.min(47, Math.floor(pc * 4))]++; }
  const k = [0.054, 0.242, 0.399, 0.242, 0.054], hs = new Float64Array(48);
  for (let i = 0; i < 48; i++) for (let j = -2; j <= 2; j++) hs[i] += k[j + 2] * h[(i + j + 48) % 48];
  let best = 0, bs = -1;
  for (let t = 0; t < 12; t++) { let sc = 0.3 * hs[t * 4]; for (const iv of ivs) sc += hs[Math.round(((t + iv) % 12) * 4) % 48]; if (sc > bs) { bs = sc; best = t; } }
  return best;
}
function nearest(c, t, ivs) { const r0 = c - t, o = Math.floor(r0 / 12), r = r0 - 12 * o; let b = 0, bd = 99; for (const iv of ivs.concat([12])) { const d = Math.abs(r - iv); if (d < bd) { bd = d; b = iv; } } return t + 12 * o + b; }
function plan(semis, ivs, tonic, amt, speed, orn) {
  const n = semis.length, corr = new Float64Array(n), info = {}; let nv = 0; for (const v of semis) if (!isNaN(v)) nv++;
  if (tonic === 'auto') { tonic = detectTonic(semis, ivs); info.auto = 1; }
  info.tonic = tonic;
  if (amt <= 0 || nv < 30) return { corr, info };
  const win = Math.max(1, Math.round(21 - 20 * speed)) | 1, vm = semis.map(v => isNaN(v) ? 0 : 1); let glides = 0;
  for (const [a, b] of runs(vm)) {
    const seg = semis.subarray(a, b), c = win > 1 ? medf(seg, win) : Float64Array.from(seg);
    let note = c.map(v => nearest(v, tonic, ivs)); note = medf(note, win > 1 ? 7 : 3);
    let w = null;
    if (orn) {
      const cs = medf(seg, Math.max(win, 9)), L = cs.length, gl = new Float64Array(L);
      for (let i = 0; i < L; i++) { const s = Math.abs(cs[Math.min(L - 1, i + 2)] - cs[Math.max(0, i - 2)]) / 4; if (s > 0.06) for (let j = Math.max(0, i - 3); j <= Math.min(L - 1, i + 3); j++) gl[j] = 1; }
      glides += runs(gl).length; w = boxf(gl.map(q => 1 - q), 7);
    }
    for (let i = 0; i < c.length; i++) corr[a + i] = (note[i] - c[i]) * amt * (w ? w[i] : 1);
  }
  for (let i = 0; i < n; i++) corr[i] = Math.max(-1.5, Math.min(1.5, corr[i]));
  const cr = boxf(corr, speed < 0.7 ? 5 : 3);
  let s = 0, k = 0; for (let i = 0; i < n; i++) if (vm[i]) { s += Math.abs(cr[i]); k++; }
  info.cents = Math.round(s / Math.max(k, 1) * 1000) / 10; if (orn) info.glides = glides;
  return { corr: cr, info };
}
function psola(x, f0, voiced, ratio) {
  const n = x.length, nf = f0.length, P = 1500, xp = new Float32Array(n + 2 * P); xp.set(x, P);
  const lp = filtfilt(xp, bq('lp', 1200, 0, 0.7071)), Tu = Math.round(0.008 * SR), marks = [], per = []; let pos = 0;
  while (pos < n) {
    const fi = Math.min(Math.floor(pos / HOP + 0.5), nf - 1);
    if (voiced[fi]) {
      const T = SR / f0[fi], lo = Math.max(0, Math.floor(pos - 0.3 * T)), hi = Math.min(n, Math.floor(pos + 0.3 * T) + 1);
      let m = Math.floor(pos), bv = -Infinity; for (let k = lo; k < hi; k++) if (lp[P + k] > bv) { bv = lp[P + k]; m = k; }
      if (marks.length && m <= marks[marks.length - 1]) m = marks[marks.length - 1] + 1;
      marks.push(m); per.push(T); pos = m + T;
    } else { marks.push(Math.floor(pos)); per.push(Tu); pos += Tu; }
  }
  const out = new Float32Array(n + 2 * P), ws = new Float32Array(n + 2 * P), wins = {}, last = marks.length - 1; let ts = 0, j = 0;
  while (ts < n) {
    const fi = Math.min(Math.floor(ts / HOP + 0.5), nf - 1);
    while (j < last && marks[j] < ts) j++;
    let jj = j; if (jj > 0 && Math.abs(marks[jj - 1] - ts) <= Math.abs(marks[jj] - ts)) jj--;
    const m = marks[jj], Ta = per[jj], L = Math.max(8, Math.round(Ta)), w = wins[L] || (wins[L] = hannS(2 * L)), c = Math.round(ts);
    for (let k = 0; k < 2 * L; k++) { const o = P + c - L + k; out[o] += xp[P + m - L + k] * w[k]; ws[o] += w[k]; }
    ts += Math.max(voiced[fi] ? Ta / ratio[fi] : Ta, 4);
  }
  const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = out[P + i] / Math.max(ws[P + i], 0.1); return y;
}

const EQ = {
  natural: [['hp', 90, 0, .707], ['peak', 250, -2, 1], ['peak', 3000, 2, .9], ['highshelf', 9000, 2, .7]],
  warm: [['hp', 80, 0, .707], ['lowshelf', 180, 2.5, .7], ['peak', 3500, -1, 1], ['highshelf', 9000, .5, .7]],
  bright: [['hp', 100, 0, .707], ['peak', 250, -2, 1], ['peak', 4000, 3, .9], ['highshelf', 9000, 4, .7]],
};
function eq(x, st, amt) { if (amt <= 0) return x; for (const [k, f, g, q] of EQ[st] || EQ.natural) x = filt(x, bq(k, f, g * amt, q)); return x; }

// ---- de-esser: turn down only the 5 kHz+ band while an "s"/"sh" is sounding
function deess(x, amt) {
  if (amt <= 0 || x.length < SR) return x;
  const hp = filtfilt(x, bq('hp', 5000, 0, 0.7071)), B = 44, he = blockRms(hp, B), fe = blockRms(x, B);
  const act = []; for (let b = 0; b < fe.length; b++) if (fe[b] > 0.003) act.push(he[b]);
  if (act.length < 50) return x;
  const thr = pctl(act, 85), g = new Float64Array(he.length); let cur = 0;
  for (let b = 0; b < he.length; b++) {
    const red = he[b] > thr && he[b] > 0.35 * fe[b] ? Math.min(12, 30 * Math.log10(he[b] / thr)) * amt : 0;
    cur = red > cur ? cur + (red - cur) * 0.5 : cur + (red - cur) * 0.05; g[b] = 10 ** (-cur / 20);
  }
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] - hp[i] + hp[i] * lerpBlocks(g, i, B);
  return y;
}

function compress(x, amt) {
  if (amt <= 0 || x.length < 4096) return x;
  const hop = 44, n = x.length, nb = Math.floor(n / hop) + 1, db = new Float64Array(nb);
  for (let b = 0; b < nb; b++) { let m = 0; for (let i = b * hop; i < Math.min(n, b * hop + hop); i++) m = Math.max(m, Math.abs(x[i])); db[b] = 20 * Math.log10(Math.max(m, 1e-5)); }
  const act = db.filter(v => v > -50), ref = act.length > 10 ? pctl(act, 95) : Math.max(...db), thr = ref - (4 + 8 * amt), ratio = 1.5 + 3 * amt;
  const atk = Math.exp(-1 / 6), rel = Math.exp(-1 / 120), mk = (ref - thr) * (1 - 1 / ratio) * 0.6, g = new Float64Array(nb); let cur = 0;
  for (let b = 0; b < nb; b++) { const t = -Math.max(db[b] - thr, 0) * (1 - 1 / ratio), c = t < cur ? atk : rel; cur = c * cur + (1 - c) * t; g[b] = 10 ** ((cur + mk) / 20); }
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i / hop - 0.5, b = Math.max(0, Math.min(nb - 1, Math.floor(p))), fr = Math.max(0, Math.min(1, p - b)); y[i] = x[i] * (b + 1 < nb ? g[b] * (1 - fr) + g[b + 1] * fr : g[b]); }
  return y;
}

// ---- singer removal: subtract what is identical in left and right (the centred lead voice), in place
function karaoke(L, R, amt) {
  const n = L.length, N = 4096, H = 1024, nb = N / 2 + 1, fft = mkFFT(N), w = hann(N), off = N - H, nf = Math.ceil((n + off) / H);
  let sl = 0, sr = 0, slr = 0; for (let i = 0; i < n; i += 7) { sl += L[i] * L[i]; sr += R[i] * R[i]; slr += L[i] * R[i]; }
  if (Math.sqrt(Math.max(0, sl + sr - 2 * slr) / (sl + sr + 1e-12)) < 0.02) return { L, R, mono: true };
  const lr = new Float64Array(N), li = new Float64Array(N), rr = new Float64Array(N), ri = new Float64Array(N);
  const aL = new Float64Array(N), aR = new Float64Array(N), aW = new Float64Array(N), mk = new Float64Array(nb), band = new Float64Array(nb), chroma = new Float64Array(12);
  for (let k = 0; k < nb; k++) { const f = k * SR / N; band[k] = f < 120 ? 0 : f < 220 ? (f - 120) / 100 : f < 7000 ? 1 : f < 11000 ? (11000 - f) / 4000 : 0; }
  for (let f = 0; f < nf; f++) {
    const s = f * H - off;
    for (let i = 0; i < N; i++) { const k = s + i, ok = k >= 0 && k < n; lr[i] = (ok ? L[k] : 0) * w[i]; rr[i] = (ok ? R[k] : 0) * w[i]; li[i] = 0; ri[i] = 0; }
    fft(lr, li); fft(rr, ri);
    for (let k = 0; k < nb; k++) {
      const a = lr[k] * lr[k] + li[k] * li[k], b = rr[k] * rr[k] + ri[k] * ri[k], xr = lr[k] * rr[k] + li[k] * ri[k], xi = li[k] * rr[k] - lr[k] * ri[k];
      const c = 2 * Math.hypot(xr, xi) / (a + b + 1e-12), m = band[k] * c ** 8; mk[k] = f ? 0.5 * mk[k] + 0.5 * m : m;
      const g = amt * mk[k], cr = (lr[k] + rr[k]) / 2, ci = (li[k] + ri[k]) / 2, fq = k * SR / N;
      if (fq > 80 && fq < 2000) { const pc = ((Math.round(12 * Math.log2(fq / 440)) + 69) % 12 + 12) % 12; chroma[pc] += (a + b) * (1 - mk[k]); }
      lr[k] -= g * cr; li[k] -= g * ci; rr[k] -= g * cr; ri[k] -= g * ci;
      if (k > 0 && k < N / 2) { lr[N - k] = lr[k]; li[N - k] = -li[k]; rr[N - k] = rr[k]; ri[N - k] = -ri[k]; }
    }
    ifft(fft, lr, li); ifft(fft, rr, ri);
    for (let i = 0; i < N; i++) { aL[i] += lr[i] * w[i]; aR[i] += rr[i] * w[i]; aW[i] += w[i] * w[i]; }
    for (let i = 0; i < H; i++) { const k = s + i; if (k >= 0 && k < n) { const d = aW[i] > 1e-6 ? aW[i] : 0; L[k] = d ? aL[i] / d : 0; R[k] = d ? aR[i] / d : 0; } }
    aL.copyWithin(0, H); aR.copyWithin(0, H); aW.copyWithin(0, H); aL.fill(0, N - H); aR.fill(0, N - H); aW.fill(0, N - H);
    if (f % 300 === 0) say('أشيل صوت المغني… ' + Math.round(f / nf * 100) + '٪');
  }
  return { L, R, key: bestKey(chroma) };
}

function bestKey(chroma) {
  const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  const cor = (p, t) => { let mx = 0, my = 0; for (let i = 0; i < 12; i++) { mx += chroma[(i + t) % 12]; my += p[i]; } mx /= 12; my /= 12; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < 12; i++) { const a = chroma[(i + t) % 12] - mx, b = p[i] - my; sxy += a * b; sx += a * a; sy += b * b; } return sxy / Math.sqrt(sx * sy + 1e-12); };
  let best = { r: -9 }; for (let t = 0; t < 12; t++) { const a = cor(MAJ, t), b = cor(MIN, t); if (a > best.r) best = { r: a, t, m: 'maj' }; if (b > best.r) best = { r: b, t, m: 'min' }; }
  return best;
}
importScripts('make.js', 'stretch.js', 'djcore.js');

onmessage = e => {
  const d = e.data;
  try {
    if (d.job === 'karaoke') { const r = karaoke(d.L, d.R, d.amt); postMessage({ type: 'kdone', L: r.L, R: r.R, key: r.key, mono: !!r.mono }, [r.L.buffer, r.R.buffer]); return; }
    if (djJob(d)) return;
    if (d.job === 'key') { postMessage({ type: 'done', key: songKeyOf(d.x) }); return; }
    if (d.job === 'melody') { say('أعزف اللحن…'); const y = melody(d.notes, d.inst); postMessage({ type: 'done', y }, [y.buffer]); return; }
    if (d.job === 'beat') { const y = beat(d.steps, d.stepDur, d.reps || 1); postMessage({ type: 'done', y }, [y.buffer]); return; }
    if (d.job === 'mouth') { const r = mouthDrums(d.x, d.step); postMessage({ type: 'done', steps: r.steps, hits: r.hits }); return; }
    if (d.job === 'hum') { say('أسمع دندنتك وأطلّع النوتات…'); if (!d.tr) { let q = clean(d.x, .35, 0); d.tr = track(q); } postMessage({ type: 'done', tr: d.tr, fits: d.scales ? fitScales(d.tr.semis, d.scales) : null, notes: d.ivs ? toNotes(d.tr, d.ivs, d.tonic) : null }); return; }
    const o = d.o; let y = d.x; let mean = 0; for (let i = 0; i < y.length; i++) mean += y[i]; mean /= y.length || 1; for (let i = 0; i < y.length; i++) y[i] -= mean;
    const info = {};
    if (o.deplosive > 0) { say('أشيل ضربات الهوا…'); y = deplosive(y, o.deplosive, info); }
    if (o.denoise > 0 || o.dereverb > 0) { say('أنظّف الضجيج والصدى…'); y = clean(y, o.denoise, o.dereverb); }
    let tr = null, corr = null;
    if (y.length > SR) { say('أتتبّع النغمة…'); tr = track(y); let v = 0; for (const q of tr.voiced) v += q; info.voiced = Math.round(v / tr.voiced.length * 100); }
    if (tr && o.breath > 0) { say('أشيل النفَس…'); const r = breaths(y, tr, o.breath); y = r[0]; info.br = r[1].count; }
    if (tr) {
      const p = plan(tr.semis, o.ivs, o.tonic, o.pitch, o.speed, o.orn); Object.assign(info, p.info); corr = p.corr;
      if (o.pitch > 0 && corr.some(v => Math.abs(v) > 0.01)) {
        say('أصحّح النشاز…');
        const f0 = tr.semis.map((s, i) => tr.voiced[i] ? 440 * 2 ** ((s - 69) / 12) : 0), ratio = corr.map(c => 2 ** (c / 12));
        y = psola(y, f0, tr.voiced, ratio);
      }
    }
    say('أصفّي الصوت…'); y = eq(y, o.eqStyle, o.eq); y = deess(y, o.deess); y = compress(y, o.comp);
    const out = y instanceof Float32Array ? y : Float32Array.from(y);
    postMessage({ type: 'done', y: out, semis: tr ? Float32Array.from(tr.semis) : null, corr: corr ? Float32Array.from(corr) : null, info }, [out.buffer]);
  } catch (err) { postMessage({ type: 'err', msg: String(err && err.message || err) }); }
};
