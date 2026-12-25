'use strict';
// Hindi (and Punjabi) lyrics written in English letters, the way singers type them: तुम ही हो → tum hi ho
const RO_C = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h' };
const RO_N = { 'क': 'q', 'ज': 'z', 'फ': 'f' }, RO_M = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e', 'ॆ': 'e', 'ॊ': 'o' }, RO_V = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e' };
const RO_X = Object.fromEntries('वह woh,वो woh,हम hum,हमको humko,हमने humne,हमसे humse,हमें humein,हमारा humaara,हमारी humaari,हमारे humaare,हमसफ़र humsafar,हमसफर humsafar,हमदम humdum,हरदम hardam,सनम sanam,क्यों kyun,क्यूँ kyun,क्यूं kyun,यूँ yun,यूं yun,तूने tune,मैंने maine,बेवफ़ा bewafa,बेवफा bewafa,धड़कनें dhadkanein,धड़कनों dhadkanon,दुःख dukh,ॐ om,सफर safar,नजर nazar,जिंदगी zindagi,ज़िन्दगी zindagi,जिन्दगी zindagi,ज्यादा zyaada,जरा zara,फासले faasle,फना fana,मुलाकात mulaaqaat,ज़मीं zameen,जमीं zameen,केसरिया kesariya,फ़िक्र fikr,फिक्र fikr,ज़िक्र zikr,जिक्र zikr,सब्र sabr,उम्र umr,क़ब्र qabr,कब्र qabr,क़द्र qadr,कद्र qadr'.split(',').map(p => { const [a, b] = p.split(' '); return [a.normalize('NFD'), b]; }));
function roWord(w) {
  if (RO_X[w]) return RO_X[w]; const u = []; // units: c = consonants, v = vowel, d = plain "a" that may be silent, n = nasal
  for (let i = 0; i < w.length; i++) {
    const c = w[i], p = u[u.length - 1]; if (RO_C[c]) { let r = RO_C[c]; if (w[i + 1] === '़') { r = RO_N[c] || r; i++; } if (c === 'ज' && w[i + 1] === '्' && w[i + 2] === 'ञ') { r = 'gy'; i += 2; } if (p && p.h) { p.c += r; p.k++; p.h = false; p.z = c; } else u.push({ c: r, k: 1, v: 'a', d: true, z: c }); }
    else if (RO_V[c]) u.push({ c: '', k: 0, v: RO_V[c], z: '' }); else if (!p) continue; else if (RO_M[c]) { p.v = RO_M[c]; p.d = false; } else if (c === '्') p.h = true; else if (c === 'ं' || c === 'ँ') p.n = true;
  }
  const L = u.length - 1; if (L < 0) return ''; const e = u[L]; if (e.h) { e.v = ''; e.d = false; } if (L && e.d && !e.n && !(e.k > 1 && 'यरवन'.includes(e.z)) && !(e.z === 'य' && /^(i|ee)$/.test(u[L - 1].v))) e.v = '';
  for (let i = L - 1; i > 0; i--) { const a = u[i], b = u[i + 1], p = u[i - 1]; if (a.d && a.k === 1 && !a.n && p.v && !p.n && b.k === 1 && b.v) a.v = ''; }
  let o = ''; u.forEach((x, i) => {
    const last = i === L, p = u[i - 1], b = u[i + 1]; let c = x.c, v = x.v; if (c.endsWith('v') && /^aa?$/.test(v)) c = c.slice(0, -1) + 'w'; if (last && c === 'chh' && !v) c = 'ch';
    if (!x.k && p && ((/^e/.test(v) && /^(a|aa|i|o)$/.test(p.v) && !(v === 'ee' && p.v === 'o')))) c = 'y';
    if (v === 'a' && b && b.z === 'ह' && b.k === 1 && b.d && (i + 1 < L || !i)) v = 'e';
    if (!x.k && p) { if (v === 'oo') v = 'u'; else if (v === 'aa' && p.v === 'u') v = 'a'; }
    if (last && x.k) v = x.n ? { ee: 'i', e: 'ei' }[v] || v : { aa: 'a', ee: 'i', oo: 'u' }[v] || v; else if (last && v !== 'aa') v = x.n && v === 'e' ? 'ei' : { ee: 'i', oo: 'u' }[v] || v;
    o += c + v + (x.n ? (b && /^[pbm]/.test(b.c) ? 'm' : 'n') : '');
  }); return o.replace(/chchh/g, 'chh').replace(/chch/g, 'cch').replace(/shsh/g, 'ssh');
}
const HINDI = /[\u0900-\u097f\u0a00-\u0a7f]/;
function roman(s) {
  if (!HINDI.test(s)) return s; s = s.normalize('NFD').replace(/[\u200b-\u200d\u0a71]/g, '').replace(/\u0a70/g, 'ं').replace(/[\u0a01-\u0a6f]/g, c => String.fromCharCode(c.charCodeAt(0) - 256)).replace(/[।॥]/g, '').replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966);
  return s.replace(/[\u0900-\u097f]+/g, roWord).replace(/\s+/g, ' ').trim().replace(/^[^a-z]*[a-z]/, c => c.toUpperCase());
}

// ---------- automatic lyric timing: the letters the voice sings are matched with the letters of the lyrics ----------
const CT = " ETAONIHSRDLUMWCFGYPBVK'XJQZ"; // letter = token number - 4 of the listening model
const AR_L = { 'ا': 'A', 'أ': 'A', 'إ': 'I', 'آ': 'A', 'ى': 'A', 'ب': 'B', 'ت': 'T', 'ث': 'TH', 'ج': 'J', 'ح': 'H', 'خ': 'KH', 'د': 'D', 'ذ': 'TH', 'ر': 'R', 'ز': 'Z', 'س': 'S', 'ش': 'SH', 'ص': 'S', 'ض': 'D', 'ط': 'T', 'ظ': 'Z', 'ع': 'A', 'غ': 'G', 'ف': 'F', 'ق': 'K', 'ك': 'K', 'ک': 'K', 'گ': 'G', 'ل': 'L', 'م': 'M', 'ن': 'N', 'ه': 'H', 'ة': 'A', 'و': 'W', 'ي': 'Y', 'ی': 'Y', 'ئ': 'E', 'ؤ': 'O', 'پ': 'P', 'چ': 'CH' };
function letters(x) { const s = roman(x).normalize('NFD').replace(/[\u0600-\u06ff]/g, c => AR_L[c] || '').toUpperCase().replace(/[^A-Z' ]+/g, m => /^[\u0300-\u036f]+$/.test(m) ? '' : ' ').replace(/ +/g, ' ').trim(); return [...s].map(c => CT.indexOf(c) + 4); }
// em: log-probabilities, 32 per step of 20 ms. pred: expected start of each line in seconds, or null. Returns the start of each line.
function matchLines(em, lines, pred, o) {
  const nf = em.length / 32, m = lines.length, tk = [], ty = [], ln = [], W = [], E = []; let s = 0; // ty 0 wild, 1 first letter, 2 blank, 3 letter, 4 letter that may follow directly
  lines.forEach((l, i) => { const L = letters(l.x); W.push(s); tk.push(-1); ty.push(0); ln.push(i); s++; if (!L.length) L.push(4); L.forEach((c, k) => { if (k) { tk.push(0); ty.push(2); ln.push(i); s++; } tk.push(c); ty.push(!k ? 1 : L[k - 1] === c ? 3 : 4); ln.push(i); s++; }); tk.push(0); ty.push(2); ln.push(i); s++; E.push(s - 1); });
  W.push(s); tk.push(-1); ty.push(0); ln.push(m); s++; const NEG = -1e9, B = new Uint8Array(nf * s); let A = new Float32Array(s).fill(NEG), N = new Float32Array(s);
  const fr = f => { const q = f * 32; return Math.max(em[q], em[q + 4], o.wild); }, pc = (i, f) => pred ? Math.min(o.cap, Math.max(0, Math.abs(f * .02 - pred[i]) - .15) * o.pull) : 0;
  A[0] = fr(0); A[1] = em[tk[1]] - pc(0, 0); for (let i = 1; i <= m; i++) A[W[i]] = A[W[i - 1]] - o.skip;
  for (let f = 1; f < nf; f++) {
    const w = fr(f), q = f * 32, b = f * s;
    for (let j = 0; j < s; j++) {
      const y = ty[j]; let v = A[j], c = 0;
      if (y === 0) { const i = ln[j]; if (i) { const e = E[i - 1]; if (A[e] > v) { v = A[e]; c = 1; } if (A[e - 1] > v) { v = A[e - 1]; c = 2; } const k = A[W[i - 1]] - o.skip; if (k > v) { v = k; c = 3; } } N[j] = v + w; }
      else if (y === 1) { const i = ln[j], p = pc(i, f); if (A[j - 1] - p > v) { v = A[j - 1] - p; c = 1; } if (i) { const e = E[i - 1]; if (A[e] - p > v) { v = A[e] - p; c = 4; } if (A[e - 1] - p > v) { v = A[e - 1] - p; c = 5; } } N[j] = v + em[q + tk[j]]; }
      else { if (A[j - 1] > v) { v = A[j - 1]; c = 1; } if (y === 4 && A[j - 2] > v) { v = A[j - 2]; c = 2; } N[j] = v + em[q + tk[j]]; }
      B[b + j] = c;
    } const t = A; A = N; N = t;
  }
  let j = s - 1; if (A[j - 1] > A[j]) j--; const T = Array(m).fill(null), Q = new Float32Array(m), C = new Float32Array(m);
  for (let f = nf - 1; f >= 0; f--) { const c = B[f * s + j], y = ty[j], i = ln[j]; if (y) { T[i] = f * .02; Q[i] += em[f * 32 + tk[j]]; C[i]++; } if (!c) continue; if (y === 0) j = c === 1 ? E[i - 1] : c === 2 ? E[i - 1] - 1 : W[i - 1]; else if (y === 1) j = c === 1 ? j - 1 : c === 4 ? E[i - 1] : E[i - 1] - 1; else j -= c; }
  return { t: T, q: Q.map((v, i) => C[i] ? v / C[i] : -9) };
}
// Every line is looked for everywhere in the song on its own; the speed and shift where most lines are heard at once wins.
function hearLine(em, l, wild) {
  const nf = em.length / 32, L = letters(l.x).slice(0, 28), n = L.length, V = new Float32Array(n + 1), Z = new Float32Array(nf); if (n < 4) return null; let a = 0, b = 0;
  const N = new Float32Array(n), K = new Float32Array(n).fill(-1e6); // N: in letter k, K: in the blank after letter k
  for (let f = nf - 1; f >= 0; f--) { const q = f * 32, w = Math.max(em[q], em[q + 4], wild); let pn = N[0], pk = K[0];
    for (let k = 0; k < n; k++) { const nn = k + 1 < n ? N[k + 1] : 0, on = pn, ok = pk; if (k + 1 < n) { pn = N[k + 1]; pk = K[k + 1]; } N[k] = em[q + L[k]] - w + Math.max(on, ok, k + 1 < n && L[k + 1] !== L[k] ? nn : k + 1 < n ? -1e6 : 0); K[k] = em[q] - w + Math.max(ok, k + 1 < n ? nn : 0); }
    Z[f] = N[0]; a += N[0]; b += N[0] * N[0]; }
  a /= nf; b = Math.sqrt(b / nf - a * a) + 1e-3; for (let f = 0; f < nf; f++) Z[f] = Math.max(0, (Z[f] - a) / b); return Z;
}
function hearFit(em, lines, wild, near) {
  const nf = em.length / 32, st = 5, n = Math.floor(nf / st), Z = lines.map(l => { const z = hearLine(em, l, wild); if (!z) return null; const o = new Float32Array(n); for (let i = 0; i < n; i++) for (let f = Math.max(0, i * st - 12); f < Math.min(nf, i * st + 13); f++) if (z[f] > o[i]) o[i] = z[f]; return o; }), dt = st * .02, all = [];
  const t0 = lines[0].t, tn = lines[lines.length - 1].t; for (let k = .76; k <= 1.32; k += .005) { const lo = -Math.min(60, tn * k * .5), hi = n * dt - t0 * k; let top = null; const same = near && Math.abs(k - 1) < .012; for (let c = lo; c < hi; c += dt) { let s = 0; for (let i = 0; i < lines.length; i++) { const z = Z[i], g = Math.round((lines[i].t * k + c) / dt); if (z && g >= 0 && g < n) s += Math.min(z[g], 4); } if (same && Math.abs(c) < 2.5) s += lines.length * .6; if (!top || s > top.s) top = { s, k, c }; } if (top) all.push(top); }
  if (!all.length) return { k: 1, c: 0, hit: -1 };
  const best = all.reduce((a, b) => b.s - Math.abs(b.k - 1) * lines.length * .3 > a.s - Math.abs(a.k - 1) * lines.length * .3 ? b : a); let u = 0, c = 0; for (const z of Z) if (z) for (let i = 0; i < n; i += 7) { u += Math.min(z[i], 4); c++; } const m = u / c, used = Z.filter(Boolean).length; const plus = near && Math.abs(best.k - 1) < .012 && Math.abs(best.c) < 2.5 ? lines.length * .6 : 0; return { k: best.k, c: best.c, hit: used ? (best.s - plus) / used - m : 0 }; // how far above chance, per line
}
const CO = { wild: -2.2, skip: 30, pull: 4, pull1: .4, cap: 30, trust: .4, sure: .7 };
function timeLyrics(em, lines, o = CO) {
  let fit = null, p = null; if (lines[0].t != null) { fit = hearFit(em, lines, o.wild, o.near); p = lines.map(l => fit.k * l.t + fit.c); }
  let r = matchLines(em, lines, p, p ? { ...o, pull: o.pull1 } : o); if (p) { // the shift is made exact with the lines that were heard well, then the lines are placed again
    const I = lines.map((_, i) => i).filter(i => r.t[i] != null && r.q[i] > -4 && Math.abs(r.t[i] - p[i]) < 2.5), md = a => a.sort((x, y) => x - y)[a.length >> 1]; if (I.length > 5) { const h = I.length >> 1, a = md(I.slice(0, h).map(i => r.t[i] - p[i])), b = md(I.slice(h).map(i => r.t[i] - p[i])), x = md(I.slice(0, h)), y = md(I.slice(h)); const sl = Math.abs(b - a) < 1.2 && lines[y].t - lines[x].t > 20 ? (b - a) / (lines[y].t - lines[x].t) : 0; p = lines.map((l, i) => p[i] + (a + b) / 2 + sl * (l.t - (lines[x].t + lines[y].t) / 2)); r = matchLines(em, lines, p, o); } }
  const t = r.t, q = r.q; if (p) { // a line heard far from where its neighbours say it should be was misheard: it goes where they say
    const R = t.map((v, i) => v == null || q[i] < -6 ? null : v - p[i]), M = t.map((_, i) => { const a = []; for (let w = 3; w < t.length && a.length < 5; w += 2) { a.length = 0; for (let k = Math.max(0, i - w); k <= Math.min(t.length - 1, i + w); k++) if (R[k] != null && Math.abs(R[k]) < 6) a.push(R[k]); } a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; });
    for (let i = 0; i < t.length; i++) if (R[i] == null || Math.abs(R[i] - M[i]) > o.trust) t[i] = Math.max(0, p[i] + M[i]); for (let i = 1; i < t.length; i++) if (t[i] < t[i - 1] + .1) t[i] = t[i - 1] + .1; }
  for (let i = 0; i < t.length; i++) if (t[i] == null) { let j = i; while (j < t.length && t[j] == null) j++; const a = i ? t[i - 1] : 0, b = j < t.length ? t[j] : a + 3 * (j - i + 1); for (let k = i; k < j; k++) t[k] = a + (b - a) * (k - i + 1) / (j - i + 1); }
  return { t, q, fit, mean: q.reduce((a, b) => a + b, 0) / q.length };
}
// sets: several lyrics for the same song. The one heard best is used. near: the lyrics were timed for a copy of the same length.
function bestLyrics(em, sets) {
  let b = null; sets.forEach((s, i) => { let v = -1; if (s.lines[0].t != null) v = hearFit(em, s.lines, CO.wild, s.near).hit + (s.near ? .3 : 0); if (!b || v > b.v) b = { i, v }; }); const s = sets[b.i], r = timeLyrics(em, s.lines, { ...CO, near: s.near });
  const timed = s.lines[0].t != null, sure = timed ? r.fit.hit >= CO.sure + Math.max(0, 12 - s.lines.length) * .25 : false; return { i: b.i, sure, hit: b.v, t: timed && !sure && s.near ? s.lines.map(l => l.t) : r.t };
}
