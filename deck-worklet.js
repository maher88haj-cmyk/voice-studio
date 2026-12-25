import './stretch.js';
// One DJ deck: any speed, key lock, scratching, loops, and a separate level for vocals and music.
registerProcessor('deck', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.s = []; this.g = [1, 1]; this.gt = [1, 1]; this.n = 0; this.pos = 0; this.on = false; this.rate = 1; this.cur = 0; this.key = 0; this.lock = true; this.loop = null; this.scr = null; this.S = new Stretch(); this.i = 1e9; this.seg = null; this.mode = ''; this.tk = 0; this.fade = 0; this.cr = 0; this.ct = 0; this.hl = 0; this.hr = 0; this.hc = 0; this.k = 44100 / sampleRate;
    this.at = i => { let v = 0; for (let q = 0; q < this.s.length; q++) if (this.g[q] > .01 && i >= 0 && i < this.n) v += this.g[q] * (this.s[q][0][i] + this.s[q][1][i]); return v; };
    this.port.onmessage = e => { const d = e.data;
      if (d.load) { this.s = d.load; this.n = this.s.length ? this.s[0][0].length : 0; if (!d.keep) { this.pos = 0; this.on = false; this.cur = 0; this.loop = null; } this.mode = ''; }
      if (d.play !== undefined) { this.on = d.play; this.brake = d.brake ? 1 : 0; if (d.play && !d.soft) this.cur = this.rate; }
      if (d.seek !== undefined) { this.pos = Math.max(0, d.seek * 44100); this.mode = ''; this.fade = 0; }
      if (d.rate !== undefined) this.rate = d.rate; if (d.key !== undefined) this.key = d.key; if (d.lock !== undefined) this.lock = d.lock; if (d.gains) this.gt = d.gains;
      if (d.crush !== undefined) this.ct = d.crush; if (d.loop !== undefined) this.loop = d.loop && d.loop.map(v => v * 44100);
      if (d.scr !== undefined) { this.scr = d.scr == null ? null : (this.scr || { t: this.pos, v: 0 }); if (this.scr) this.scr.t += d.scr * 44100; if (!this.scr) { this.cur = this.on ? this.rate : 0; this.mode = ''; } }
    };
  }
  rd(p, c) { const i = Math.floor(p), f = p - i; if (i < 1 || i + 2 >= this.n) return 0; let v = 0; for (let q = 0; q < this.s.length; q++) { const g = this.g[q]; if (g < .001) continue; const x = this.s[q][c], a = x[i - 1], b = x[i], d = x[i + 1], e = x[i + 2]; v += g * (b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)))); } return v; }
  process(_, outs) {
    const L = outs[0][0], R = outs[0][1] || L, N = L.length;
    for (let q = 0; q < 2; q++) this.g[q] += (this.gt[q] - this.g[q]) * .06;
    if (this.n) {
      const goal = this.on ? this.rate : 0; if (!this.scr) { if (this.on) this.cur += (goal - this.cur) * .2; else if (this.brake) { this.cur *= .991; if (this.cur < .02) { this.cur = 0; this.brake = 0; } } else this.cur = this.cur > .01 && this.fade > 0 ? this.cur : 0; }
      const stop = !this.on && !this.brake && !this.scr;
      const smart = !this.scr && this.on && !this.brake && Math.abs(this.cur - this.rate) < .01 && this.rate > .2 && (this.lock ? Math.abs(this.rate - 1) > .0005 || this.key : this.key);
      const mode = smart ? 's' : 'd'; if (mode !== this.mode) { this.mode = mode; if (smart) { this.S.seek(this.pos); this.i = 1e9; } }
      const pit = (this.lock ? 1 : this.rate) * 2 ** (this.key / 12) * this.k, H = this.S.H;
      for (let j = 0; j < N; j++) {
        this.fade += ((stop ? 0 : 1) - this.fade) * .012; let l = 0, r = 0;
        if (smart) {
          if (this.i >= H) { if (this.loop && this.S.a >= this.loop[1]) this.S.a -= this.loop[1] - this.loop[0]; this.pit = pit; this.pos = this.S.a; this.seg = this.S.next(this.at, this.rate * this.k, pit); this.i = 0; }
          const [a, g] = this.seg, w = this.S.win[this.i], p = g + this.i * this.pit; l = this.rd(p, 0); r = this.rd(p, 1); if (a != null) { const o = a + this.i * this.pit; l = l * w + (1 - w) * this.rd(o, 0); r = r * w + (1 - w) * this.rd(o, 1); }
          this.i++; this.pos += this.rate * this.k;
        } else {
          if (this.scr) { const want = (this.scr.t - this.pos) * .0016; this.scr.v += (Math.max(-8, Math.min(8, want)) - this.scr.v) * .02; this.pos += this.scr.v; } else if (this.fade > .001) this.pos += this.cur * this.k;
          if (this.loop && !this.scr && this.pos >= this.loop[1]) this.pos -= this.loop[1] - this.loop[0]; if (this.pos < 0) this.pos = 0;
          l = this.rd(this.pos, 0); r = this.rd(this.pos, 1); if (this.scr) { const z = Math.min(1, Math.abs(this.scr.v) * 3); l *= z; r *= z; }
        }
        L[j] = l * this.fade; R[j] = r * this.fade;
      }
      this.cr = this.ct; if (this.cr > .01) { const hold = 2 + this.cr * 14, q = 2 ** (7 - 4 * this.cr); for (let j = 0; j < N; j++) { if (--this.hc <= 0) { this.hc += hold; this.hl = Math.round(L[j] * q) / q; this.hr = Math.round(R[j] * q) / q; } L[j] = this.hl; R[j] = this.hr; } }
      if (this.pos >= this.n && this.on) { this.on = false; this.port.postMessage({ end: 1 }); }
    }
    if (++this.tk % 6 === 0) this.port.postMessage({ p: this.pos / 44100, t: currentTime, v: this.scr ? this.scr.v : this.on ? this.rate : this.cur });
    return true;
  }
});
