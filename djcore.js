'use strict';
// Worker jobs for the DJ page and the studio tools.
// Beat grid + three-band waveform (100 points a second).
function djScan(x) {
  const n = x.length, B = 441, m = Math.floor(n / B), W = new Uint8Array(m * 3), on = new Float32Array(m), lo = new Float32Array(m); let a = 0, b = 0, pl = 0, pa = 0, e2 = 0; const kl = 1 - Math.exp(-2 * Math.PI * 160 / SR), kh = 1 - Math.exp(-2 * Math.PI * 2500 / SR), mx = [1e-6, 1e-6, 1e-6], P = new Float32Array(m * 3);
  for (let i = 0; i < m; i++) { let p0 = 0, p1 = 0, p2 = 0, s = 0, z = 0; for (let j = i * B, e = j + B; j < e; j++) { const v = x[j]; a += kl * (v - a); b += kh * (v - b); const h = v - b, d = b - a; p0 = Math.max(p0, Math.abs(a)); p1 = Math.max(p1, Math.abs(d)); p2 = Math.max(p2, Math.abs(h)); s += a * a; z += v * v; e2 += v * v; } P[i * 3] = p0; P[i * 3 + 1] = p1; P[i * 3 + 2] = p2; for (let k = 0; k < 3; k++) mx[k] = Math.max(mx[k], P[i * 3 + k]); const l = Math.log(1e-4 + s / B), q = Math.log(1e-4 + z / B); on[i] = Math.max(0, l - pl) * 1.0 + Math.max(0, q - pa) * .8; lo[i] = Math.max(0, l - pl); pl = l; pa = q; }
  const top = Math.max(...mx); for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) W[i * 3 + k] = Math.min(255, 255 * P[i * 3 + k] / (k ? mx[k] * (k === 1 ? .55 : .3) + top * (k === 1 ? .45 : .7) : top));
  let mean = 0; for (const v of on) mean += v / m; for (let i = 0; i < m; i++) on[i] -= mean;
  const len = Math.min(m, 12000), s0 = Math.floor((m - len) / 2), ac = l => { let s = 0; const f = Math.floor(l), q = l - f; for (let i = s0; i < s0 + len - f - 1; i++) s += on[i] * (on[i + f] * (1 - q) + on[i + f + 1] * q); return s / (len - f); };
  let bpm = 0, bs = -1e9; for (let t = 65; t <= 185; t += .5) { const l = 6000 / t, s = (ac(l) + .5 * ac(2 * l) + .25 * ac(4 * l)) * Math.exp(-.5 * (Math.log2(t / 112) / .75) ** 2); if (s > bs) { bs = s; bpm = t; } }
  const comb = t => { const l = 6000 / t; let best = -1e9, bp = 0; for (let ph = 0; ph < l; ph++) { let s = 0, c = 0; for (let q = ph; q < m - 1; q += l) { const i = Math.round(q); s += on[i] + .5 * on[Math.max(0, i - 1)] + .5 * on[i + 1]; c++; } s /= c; if (s > best) { best = s; bp = ph; } } return [best, bp]; };
  let bt = bpm, bc = [-1e9, 0]; for (const st of [[.6, .05], [.05, .005]]) { const c = bt; for (let t = c - st[0]; t <= c + st[0]; t += st[1]) { const r = comb(t); if (r[0] > bc[0]) { bc = r; bt = t; } } } if (Math.abs(bt - Math.round(bt)) < .04) { bt = Math.round(bt); bc = comb(bt); }
  // most songs start their bar on the strongest low hit
  const l = 6000 / bt; let bar = 0, bb = -1; for (let k = 0; k < 4; k++) { let s = 0; for (let q = bc[1] + k * l; q < m; q += 4 * l) s += lo[Math.round(q)] || 0; if (s > bb * 1.08) { bb = s; bar = k; } }
  return { bpm: Math.round(bt * 100) / 100, first: ((bc[1] + bar * l) / 100) % (4 * l / 100), wave: W, gain: Math.min(2.5, Math.max(.3, .16 / Math.sqrt(e2 / n + 1e-9))) };
}
// Backing voices: each frame moves to another step of the same scale.
function harmony(x, ivs, tonic, step) {
  const tr = track(x.slice()), f0 = tr.semis.map((s, i) => tr.voiced[i] ? 440 * 2 ** ((s - 69) / 12) : 0), pcs = [...ivs].sort((a, b) => a - b), N = pcs.length, ratio = new Float64Array(f0.length).fill(1); let sm = null;
  const med = medf(tr.semis.map(s => isNaN(s) ? NaN : s), 15);
  for (let i = 0; i < f0.length; i++) { if (!tr.voiced[i]) { sm = null; continue; } let d; if (Math.abs(step) >= 12) d = step; else { const s = med[i]; if (isNaN(s)) d = sm || 0; else { let k = 0, bd = 99, bo = 0; for (let o = 0; o < 11; o++) for (let q = 0; q < N; q++) { const v = Math.abs(tonic + 12 * o + pcs[q] - s); if (v < bd) { bd = v; k = q; bo = o; } } const t = k + step, oo = Math.floor(t / N); d = pcs[((t % N) + N) % N] + 12 * oo - pcs[k]; } } sm = sm == null ? d : sm + (d - sm) * .25; ratio[i] = 2 ** (sm / 12); }
  return psola(x, f0, tr.voiced, ratio);
}
// Built-in pad sounds.
const PADS = {
  horn(t) { const f = 466, on = t < .16 || (t > .22 && t < .38) || t > .44; if (!on || t > 1.5) return 0; let v = 0; for (const d of [1, 1.006, .994, 1.19, 1.5]) v += ((t * f * d) % 1) * 2 - 1; return Math.tanh(v * .8) * Math.min(1, (1.5 - t) * 6); },
  siren(t, s) { const f = 700 + 500 * Math.sin(2 * Math.PI * 1.4 * t - 1.5); s.p = (s.p || 0) + f / SR; return t > 2.8 ? 0 : Math.tanh(3 * Math.sin(2 * Math.PI * s.p)) * .7 * Math.min(1, (2.8 - t) * 4); },
  laser(t, s) { s.p = (s.p || 0) + (150 + 3200 * Math.exp(-t * 9)) / SR; return t > .7 ? 0 : (((s.p % 1) * 2 - 1) * .6 + Math.sin(6.283 * s.p) * .6) * Math.exp(-t * 5); },
  riser(t, s) { if (t > 3.9) return 0; const u = t / 3.9; s.p = (s.p || 0) + (180 * 2 ** (u * 3)) / SR; s.l = (s.l || 0) + (.03 + .7 * u * u) * ((Math.random() * 2 - 1) - (s.l || 0)); return (s.l * .9 + .35 * ((s.p % 1) * 2 - 1)) * u * (.7 + .3 * Math.sin(6.283 * (4 * u + 12 * u * u) * t)); },
  boom(t, s) { if (t > 2.6) return 0; s.p = (s.p || 0) + (32 + 90 * Math.exp(-t * 12)) / SR; s.l = (s.l || 0) + .12 * ((Math.random() * 2 - 1) - (s.l || 0)); return Math.tanh(2.4 * Math.sin(6.283 * s.p)) * Math.exp(-t * 1.8) + s.l * 1.6 * Math.exp(-t * 4); },
  clap(t) { let e = 0; for (const o of [0, .012, .024, .036]) if (t >= o) e = Math.max(e, Math.exp(-(t - o) * (o > .03 ? 16 : 90))); return t > .5 ? 0 : (Math.random() * 2 - 1) * e; },
  scratch(t, s) { if (t > .62) return 0; const q = t < .2 ? t / .2 : t < .4 ? 1 - (t - .2) / .2 : (t - .4) / .22, f = 250 + 1500 * Math.sin(Math.PI * q); s.p = (s.p || 0) + f / SR; s.l = (s.l || 0) + Math.min(.9, f / 2400) * ((Math.random() * 2 - 1) - (s.l || 0)); return (s.l + .5 * ((s.p % 1) * 2 - 1)) * Math.sin(Math.PI * q) ** .5; },
  zagh(t, s) { if (t > 2.4) return 0; const f = 1250 + 90 * Math.min(1, t * 3); s.p = (s.p || 0) + f * (1 + .05 * Math.sign(Math.sin(6.283 * 11.5 * t))) / SR; const a = .45 + .55 * (Math.sin(6.283 * 11.5 * t + 1) > -.2 ? 1 : .25); s.a = (s.a || 0) + .01 * (a - (s.a || 0)); return (Math.sin(6.283 * s.p) + .45 * Math.sin(12.566 * s.p) + .2 * Math.sin(18.85 * s.p)) * s.a * Math.min(1, t * 12, (2.4 - t) * 5); },
};
function padSound(k) {
  const drum = { kick: [['k', 's']], doum: [['D']], tak: [['T']], roll: 'T T. T T. T T T T'.split(' ').map(v => [v]) }[k]; if (drum) return beat(k === 'kick' ? [['k', 'c']] : drum, k === 'roll' ? .075 : .5, 1);
  const f = PADS[k], n = Math.round(4 * SR), y = new Float32Array(n), s = {}; let pk = 0, end = 0; for (let i = 0; i < n; i++) { const v = f(i / SR, s); y[i] = v; if (Math.abs(v) > pk) pk = Math.abs(v); if (Math.abs(v) > 1e-3) end = i; } for (let i = 0; i <= end; i++) y[i] *= .8 / pk; return y.slice(0, end + 1);
}
function djJob(d) {
  if (d.job === 'scan') { say('أحلّل الأغنية…'); const r = djScan(d.x), k = songKeyOf(d.x); postMessage({ type: 'done', ...r, key: k }, [r.wave.buffer]); return true; }
  if (d.job === 'pad') { const y = padSound(d.k); postMessage({ type: 'done', y }, [y.buffer]); return true; }
  if (d.job === 'stretch') { say('أغيّر السرعة والطبقة…'); const y = stretchAll(d.chs, d.tempo, d.semis, p => say(`أغيّر السرعة والطبقة… ${Math.round(p * 100)}٪`)); postMessage({ type: 'done', chs: y }, y.map(c => c.buffer)); return true; }
  if (d.job === 'harm') { say('أسوي لك كورال…'); const y = Float32Array.from(harmony(d.x, d.ivs, d.tonic, d.step)); postMessage({ type: 'done', y }, [y.buffer]); return true; }
  return false;
}
