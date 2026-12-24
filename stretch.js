// Time/pitch reader shared by the DJ player (audio worklet) and the studio tools (worker).
// Each step cross-fades to the nearby spot that lines up best with what was just playing.
globalThis.Stretch = class {
  constructor(H = 1408) { this.H = H; this.prev = null; this.a = 0; this.win = new Float32Array(H); for (let i = 0; i < H; i++) this.win[i] = .5 - .5 * Math.cos(Math.PI * (i + .5) / H); }
  seek(p) { this.a = p; this.prev = null; }
  // src(i): sample value by integer index for matching. Returns [oldStart, newStart] for the next H output samples.
  next(src, rate, pitch) {
    const H = this.H, p = this.a; let g = p;
    if (this.prev != null) {
      const t0 = this.prev + H * pitch, K = 96, st = H / K, T = new Float32Array(K); let et = 1e-9; for (let k = 0; k < K; k++) { T[k] = src(Math.round(t0 + k * st * pitch)); et += T[k] * T[k]; }
      const score = d => { let s = 0, e = 1e-9; for (let k = 0; k < K; k++) { const v = src(Math.round(p + d + k * st * pitch)); s += v * T[k]; e += v * v; } return s / Math.sqrt(e * et); };
      let best = -9, bd = 0; for (let d = -640; d <= 640; d += 10) { const s = score(d) - Math.abs(d) * 1e-5; if (s > best) { best = s; bd = d; } } const c = bd; for (let d = c - 9; d <= c + 9; d += 1) { const s = score(d); if (s > best) { best = s; bd = d; } } g = p + bd;
    }
    const old = this.prev == null ? null : this.prev + H * pitch; this.prev = g; this.a = p + H * rate; return [old, g];
  }
};
// Whole-buffer version. tempo > 1 is faster, semis shifts the key.
globalThis.stretchAll = (chs, tempo, semis, tick) => {
  const n = chs[0].length, out = Math.round(n / tempo), pitch = 2 ** (semis / 12), S = new Stretch(), H = S.H, L = chs[0], R = chs[1] || L, at = i => i < 0 || i >= n ? 0 : L[i] + R[i];
  const rd = (c, p) => { const i = Math.floor(p), f = p - i; if (i < 1 || i + 2 >= n) return i >= 0 && i < n ? c[i] : 0; const a = c[i - 1], b = c[i], d = c[i + 1], e = c[i + 2]; return b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); };
  let src = chs;
  if (pitch > 1.01) { const k = .45 / pitch, M = 32, w = new Float32Array(2 * M + 1); let s = 0; for (let i = -M; i <= M; i++) { const x = i ? Math.sin(2 * Math.PI * k * i) / (Math.PI * i) : 2 * k; w[i + M] = x * (.5 + .5 * Math.cos(Math.PI * i / (M + 1))); s += w[i + M]; } src = chs.map(c => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { let v = 0; for (let j = Math.max(-M, -i), e = Math.min(M, n - 1 - i); j <= e; j++) v += c[i + j] * w[j + M]; o[i] = v / s; } return o; }); }
  const y = chs.map(() => new Float32Array(out)); let last = 0;
  for (let o = 0; o < out; o += H) { const [a, g] = S.next(at, tempo, pitch), e = Math.min(H, out - o); src.forEach((c, k) => { const q = y[k]; for (let i = 0; i < e; i++) { const w = S.win[i], v = rd(c, g + i * pitch); q[o + i] = a == null ? v : v * w + (1 - w) * rd(c, a + i * pitch); } }); if (tick && o - last > 441000) { last = o; tick(o / out); } }
  return y;
};
