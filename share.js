'use strict';
// Ready-to-post video (9:16, photo + wave + moving lyrics) and duets sent to a friend as one file.
const VW = 1080, VH = 1920, FPS = 30, VID = { len: 30, at: 0, mix: null, mono: null, busy: false, stop: false, file: null, orb: null };

// ---------- the sound of one moment, the same way the live analyser hears it ----------
const FN = 2048, FT = (() => { const w = new Float32Array(FN), c = new Float32Array(FN / 2), s = new Float32Array(FN / 2), r = new Uint16Array(FN); for (let i = 0; i < FN; i++) { w[i] = .42 - .5 * Math.cos(2 * Math.PI * i / FN) + .08 * Math.cos(4 * Math.PI * i / FN); let x = i, y = 0; for (let b = 0; b < 11; b++) { y = y << 1 | x & 1; x >>= 1; } r[i] = y; } for (let i = 0; i < FN / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / FN); s[i] = -Math.sin(2 * Math.PI * i / FN); } return { w, c, s, r, re: new Float32Array(FN), im: new Float32Array(FN), sm: new Float32Array(FN / 2) }; })();
function vFeed(t) {
  const { w, c, s, r, re, im, sm } = FT, x = VID.mono, e = Math.round(t * SR) - FN; for (let i = 0; i < FN; i++) { const v = x[e + i] || 0; V.t[i] = Math.max(0, Math.min(255, 128 * (1 + v))); re[r[i]] = v * w[i]; im[r[i]] = 0; }
  for (let n = 2; n <= FN; n *= 2) { const h = n / 2, q = FN / n; for (let i = 0; i < FN; i += n) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, C = c[k * q], Z = s[k * q], X = re[b] * C - im[b] * Z, Y = re[b] * Z + im[b] * C; re[b] = re[a] - X; im[b] = im[a] - Y; re[a] += X; im[a] += Y; } }
  for (let k = 0; k < FN / 2; k++) { sm[k] = .35 * sm[k] + .65 * Math.hypot(re[k], im[k]) / FN; const d = 20 * Math.log10(sm[k] || 1e-9); V.f[k] = Math.max(0, Math.min(255, 255 * (d + 100) / 70)); }
}
function vReset() { V.lvl = V.bass = V.mid = V.high = V.hit = V.avg = V.idle = V.acc = 0; V.rot = 0; V.top = .15; V.hist.length = 0; V.sm.fill(0); V.pk.fill(0); FT.sm.fill(0); V.last = 0; }

// ---------- one picture ----------
const wraps = new Map();
function vWrap(g, x, size, max) { const k = size + '|' + x; if (wraps.has(k)) return wraps.get(k); const o = []; let l = ''; for (const w of x.split(/\s+/)) { const q = l ? l + ' ' + w : w; if (l && g.measureText(q).width > max) { o.push(l); l = w; } else l = q; } o.push(l); const r = o.slice(0, 3).map(s => ({ s, w: Math.min(max, g.measureText(s).width) })); wraps.set(k, r); return r; }
function vFrame(g, t, ms) { // t: time in the song, ms: running clock of the video
  const on = LX.on; LX.on = false; const pal = palNow(), A = pal[1], D = S.look.pal === 'duo' ? S.look.c2 : pal[3], font = s => `800 ${s}px Tajawal,"IBM Plex Sans Arabic",sans-serif`;
  try {
    g.globalAlpha = 1; g.fillStyle = '#07040d'; g.fillRect(0, 0, VW, VH); let q = g.createRadialGradient(VW / 2, 720, 50, VW / 2, 720, 1250); q.addColorStop(0, rgba(D, .5)); q.addColorStop(.55, rgba(D, .16)); q.addColorStop(1, rgba(D, 0)); g.fillStyle = q; g.fillRect(0, 0, VW, VH);
    const o = VID.orb || (VID.orb = (() => { const c = document.createElement('canvas'); c.width = VW; c.height = 860; return c; })()), og = o.getContext('2d'); V.feed = () => vFeed(t); drawOrb(o, ms, { g: og, W: VW, H: 860 }); V.feed = null; g.drawImage(o, 0, 300);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[\u0590-\u08ff]/.test(kar().title) ? 'rtl' : 'ltr'; g.fillStyle = '#f3f1f8'; g.font = font(60); g.fillText(kar().title, VW / 2, 210, 900); if (kar().artist) { g.fillStyle = '#b9b3c9'; g.font = '600 36px "IBM Plex Sans Arabic",sans-serif'; g.fillText(kar().artist, VW / 2, 275, 900); }
    const L = kar().lines; if (kSynced()) {
      const u = t - kar().off, i = lineAt(t), put = (k, y, size, now) => {
        const x = L[k].x, rtl = /[\u0590-\u08ff]/.test(x); g.font = font(size); g.direction = rtl ? 'rtl' : 'ltr'; const rows = vWrap(g, x, size, 940), lh = size * 1.25, all = rows.reduce((a, r) => a + r.w, 0); let done = 0;
        const end = k + 1 < L.length ? L[k + 1].t : L[k].t + 5, p = now ? Math.max(0, Math.min(1, (u - L[k].t) / Math.min(end - L[k].t, 8))) * all : 0;
        rows.forEach((r, j) => { const yy = y + j * lh; g.fillStyle = now ? '#ffffff' : '#8f86a8'; g.fillText(r.s, VW / 2, yy, 940); const f = Math.max(0, Math.min(r.w, p - done)); done += r.w; if (f > 0) { g.save(); g.beginPath(); g.rect(rtl ? VW / 2 + r.w / 2 - f : VW / 2 - r.w / 2, yy - lh / 2, f, lh); g.clip(); g.fillStyle = lift(A); g.fillText(r.s, VW / 2, yy, 940); g.restore(); } }); return y + rows.length * lh;
      };
      if (i >= 0) { const a = Math.min(1, (u - L[i].t) / .22); g.globalAlpha = a; const sh = (1 - a) * 36, pt = partOf(i); if (pt != null) { g.font = '600 34px "IBM Plex Sans Arabic",sans-serif'; g.fillStyle = lift(A); g.fillText(kar().duet.names[pt], VW / 2, 1195 + sh, 700); } const y = put(i, 1270 + sh, 74, true); g.globalAlpha = 1; if (y < 1530 && L[i + 1] && L[i + 1].t - L[i].t < 14) put(i + 1, y + 26 + sh, 46, false); } else if (L[0]) put(0, 1290, 54, false);
    }
    g.direction = /[\u0590-\u08ff]/.test(S.uname) ? 'rtl' : 'ltr'; g.fillStyle = '#f3f1f8'; g.font = font(44); const who = kar().duet && kar().duet.names[1] ? kar().duet.names.join(' × ') : S.uname; if (who) g.fillText(who, VW / 2, 1650, 800);
  } finally { LX.on = on; V.feed = null; g.globalAlpha = 1; }
}
// text needs a light colour even when the wave is dark
const lift = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), y = (.3 * c[0] + .59 * c[1] + .11 * c[2]) / 255, m = Math.max(0, .58 - y); return `rgb(${c.map(v => Math.round(v + (255 - v) * m)).join(',')})`; };

// ---------- MP4 file ----------
function mp4(v, a) { // v, a: { cfg, s: [{ d, dur, key }] }
  const cat = l => { let n = 0; for (const x of l) n += x.length; const o = new Uint8Array(n); n = 0; for (const x of l) { o.set(x, n); n += x.length; } return o; }, u32 = (...v) => { const o = new Uint8Array(v.length * 4), d = new DataView(o.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return o; }, u16 = (...v) => { const o = new Uint8Array(v.length * 2), d = new DataView(o.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return o; }, asc = s => Uint8Array.from(s, c => c.charCodeAt(0)), box = (t, ...l) => { const b = cat(l); return cat([u32(b.length + 8), asc(t), b]); }, z = n => new Uint8Array(n), MX = u32(65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000);
  const T = [{ ...v, ts: 30000, vid: true }, { ...a, ts: SR }]; for (const t of T) { t.dur = t.s.reduce((n, s) => n + s.dur, 0); t.ch = []; }
  // half a second of picture, then half a second of sound, and so on
  const order = []; let vi = 0, ai = 0, vt = 0, at = 0; while (vi < T[0].s.length || ai < T[1].s.length) { const c = [], d = []; while (vi < T[0].s.length && c.length < 15) { vt += T[0].s[vi].dur / 30000; c.push(T[0].s[vi++]); } while (ai < T[1].s.length && (at < vt || vi >= T[0].s.length)) { at += T[1].s[ai].dur / SR; d.push(T[1].s[ai++]); } for (const [k, l] of [[0, c], [1, d]]) if (l.length) { T[k].ch.push(l.length); order.push([k, l]); } }
  const runs = l => { const o = []; for (const x of l) { const q = o[o.length - 1]; if (q && q[1] === x) q[0]++; else o.push([1, x]); } return o; }, desc = (tag, ...l) => { const b = cat(l); return cat([new Uint8Array([tag, 0x80, 0x80, 0x80 | b.length >> 7, b.length & 127]), b]); };
  const trak = (t, i, off) => {
    const ms = Math.round(t.dur / t.ts * 1000), st = runs(t.s.map(s => s.dur)), sc = []; t.ch.forEach((n, k) => { if (!k || n !== t.ch[k - 1]) sc.push(k + 1, n, 1); }); const by = new Uint8Array(t.cfg.description.buffer || t.cfg.description, t.cfg.description.byteOffset || 0, t.cfg.description.byteLength);
    const ent = t.vid ? box('avc1', z(6), u16(1), z(16), u16(VW, VH), u32(0x480000, 0x480000, 0), u16(1), z(32), u16(24, 0xffff), box('avcC', by), box('colr', asc('nclx'), u16(1, 1, 1), z(1))) : box('mp4a', z(6), u16(1), z(8), u16(2, 16, 0, 0), u32(SR * 65536), box('esds', z(4), desc(3, u16(1), z(1), desc(4, new Uint8Array([0x40, 0x15, 0, 0, 0]), u32(192000, 160000), desc(5, by)), desc(6, new Uint8Array([2])))));
    const keys = []; t.s.forEach((s, k) => { if (s.key) keys.push(k + 1); });
    return box('trak', box('tkhd', u32(3, 0, 0, i + 1, 0, ms, 0, 0), u16(0, i, t.vid ? 0 : 256, 0), MX, u32(t.vid ? VW * 65536 : 0, t.vid ? VH * 65536 : 0)), box('mdia', box('mdhd', u32(0, 0, 0, t.ts, t.dur), u16(0x55c4, 0)), box('hdlr', u32(0, 0), asc(t.vid ? 'vide' : 'soun'), z(12), asc('Mahyar\0')), box('minf', t.vid ? box('vmhd', u32(1), z(8)) : box('smhd', z(8)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
      box('stbl', box('stsd', u32(0, 1), ent), box('stts', u32(0, st.length), ...st.map(r => u32(...r))), ...(t.vid ? [box('stss', u32(0, keys.length), u32(...keys))] : []), box('stsc', u32(0, sc.length / 3), u32(...sc)), box('stsz', u32(0, 0, t.s.length), u32(...t.s.map(s => s.d.length))), box('stco', u32(0, off.length), u32(...off))))));
  };
  const ftyp = box('ftyp', asc('isom'), u32(512), asc('isomiso2avc1mp41')), moov = O => box('moov', box('mvhd', u32(0, 0, 0, 1000, Math.ceil(Math.max(...T.map(t => t.dur / t.ts * 1000))), 65536), u16(256, 0), z(8), MX, z(24), u32(3)), ...T.map((t, i) => trak(t, i, O[i])));
  const base = ftyp.length + moov(T.map(t => t.ch.map(() => 0))).length + 8, O = [[], []]; let p = base; for (const [k, l] of order) { O[k].push(p); for (const s of l) p += s.d.length; }
  return new Blob([ftyp, moov(O), u32(p - base + 8), asc('mdat'), ...order.flatMap(([, l]) => l.map(s => s.d))], { type: 'video/mp4' });
}

// ---------- making the video ----------
const vBreath = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
function vClip(from, len) { const n = Math.round(len * SR), s = Math.round(from * SR), f = Math.round(.5 * SR), h = Math.round(.06 * SR), m = VID.mix; return [0, 1].map(c => { const d = m.getChannelData(Math.min(c, m.numberOfChannels - 1)).slice(s, s + n), o = new Float32Array(n); o.set(d); for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f; if (from > .1) for (let i = 0; i < h; i++) o[i] *= i / h; return o; }); }
async function vCodec() { // the strongest H.264 setting this device can do
  if (!window.VideoEncoder || !window.AudioEncoder) return null; const au = { codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, bitrate: 160000 };
  try { if (!(await AudioEncoder.isConfigSupported(au)).supported) return null; for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42002a']) { const vc = { codec, width: VW, height: VH, bitrate: !VID.len || VID.len > 60 ? 35e5 : 5e6, framerate: FPS, avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(vc)).supported) return { vc, au }; } } catch (e) { /* older browser */ } return null;
}
async function vFast(cv, g, cfg, from, len, tick) {
  let bad = null; const v = { s: [] }, a = { s: [] }, take = (t, dur) => (c, m) => { if (m && m.decoderConfig && m.decoderConfig.description) t.cfg = m.decoderConfig; const d = new Uint8Array(c.byteLength); c.copyTo(d); if (t.last != null && c.timestamp < t.last) bad = new Error('order'); t.last = c.timestamp; t.s.push({ d, dur, key: c.type === 'key' }); }, fail = e => { bad = e; };
  const ve = new VideoEncoder({ output: take(v, 1000), error: fail }), ae = new AudioEncoder({ output: take(a, 1024), error: fail });
  try {
    ve.configure(cfg.vc); ae.configure(cfg.au); const pcm = vClip(from, len), n = pcm[0].length; for (let i = 0; i < n && !bad; i += 8192) { const k = Math.min(8192, n - i), d = new Float32Array(k * 2); d.set(pcm[0].subarray(i, i + k)); d.set(pcm[1].subarray(i, i + k), k); const x = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / SR * 1e6), data: d }); ae.encode(x); x.close(); }
    const N = Math.round(len * FPS); for (let i = 0; i < N; i++) { if (VID.stop) throw new DOMException('stop', 'AbortError'); if (bad) throw bad; vFrame(g, from + i / FPS, 1000 + i * 1000 / FPS); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close(); if (i % 5 === 0) tick(i / N); await vBreath(); while (ve.encodeQueueSize > 6 && !bad) await sleep(4); }
    await Promise.all([ve.flush(), ae.flush()]); if (bad) throw bad; if (!v.cfg || !a.cfg) throw new Error('config'); return mp4(v, a);
  } finally { for (const e of [ve, ae]) if (e.state !== 'closed') e.close(); }
}
async function vSlow(cv, g, from, len, tick) { // older browsers: record the picture while it plays, without sound in the room
  const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)); if (!type || !cv.captureStream) throw new Error('متصفحك ما يقدر يصنع فيديو. حدّثه أو افتح البرنامج من Chrome.');
  const c = ctx(), out = c.createMediaStreamDestination(), s = c.createBufferSource(), P2 = vClip(from, len); s.buffer = mkBuf(P2); s.connect(out); const st = cv.captureStream(FPS); out.stream.getAudioTracks().forEach(t => st.addTrack(t)); const r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 6e6 }), parts = []; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; const end = new Promise(k => { r.onstop = k; });
  vFrame(g, from, 1000); r.start(500); const t0 = c.currentTime + .1; s.start(t0); await new Promise(k => { const f = () => { const u = c.currentTime - t0; if (VID.stop || u >= len) { k(); return; } if (u >= 0) { vFrame(g, from + u, 1000 + u * 1000); tick(u / len); } requestAnimationFrame(f); }; f(); }); try { s.stop(); } catch (e) { /* ended */ } r.stop(); await end; st.getTracks().forEach(t => t.stop()); if (VID.stop) throw new DOMException('stop', 'AbortError'); return new Blob(parts, { type: type.split(';')[0] });
}
const vLen = () => VID.len ? Math.min(VID.len, projDur()) : projDur();
function vBest() { // the part to show first: the best-sung lines, else the loudest part
  const D = projDur(), n = vLen(), top = Math.max(0, D - n); if (!top) return 0; const L = kar().lines, rows = kar().rows; let best = null; if (kSynced()) { for (let i = 0; i < L.length; i++) { const a = Math.max(0, L[i].t + kar().off - .5); if (a > top) break; let s = 0; for (let j = i; j < L.length && L[j].t + kar().off < a + n - 1; j++) { const r = rows && rows.find(q => q.i === j); s += r ? r.v : rows ? 20 : 50; } if (!best || s > best[0] * 1.02) best = [s, a]; } if (best) return best[1]; }
  const x = VID.mono, H = SR; let sum = 0; const e = []; for (let i = 0; i + H <= x.length; i += H) { let q = 0; for (let k = i; k < i + H; k += 8) q += x[k] * x[k]; e.push(q); } for (let i = 0; i < e.length; i++) { sum += e[i]; if (i >= n) sum -= e[Math.floor(i - n)]; const a = i - n + 1; if (a >= 0 && a <= top && (!best || sum > best[0])) best = [sum, a]; } return best ? best[1] : 0;
}
function vStill() { if (!VID.mix || VID.busy) return; const cv = $('#vCan'), g = cv.getContext('2d'); vReset(); const t = VID.at + Math.min(1.2, vLen() / 2); for (let i = 24; i > 0; i--) { V.feed = () => vFeed(t - i / FPS); listen(1 / FPS, 1000); V.feed = null; } V.last = 1000; vFrame(g, t, 1033); vReset(); }
function vUi(still) { const D = projDur(), top = Math.max(0, D - vLen()); VID.at = Math.min(VID.at, top); $$('#vSeg button').forEach(b => b.classList.toggle('on', +b.dataset.vl === VID.len)); $('#vAtBox').hidden = top < 1; $('#vAt').max = top; $('#vAt').value = VID.at; $('#vAtV').textContent = fmt(VID.at) + ' – ' + fmt(VID.at + vLen()); $('#vHave').hidden = !VID.file; $('#vMake').hidden = !!VID.file; $('#vCan').hidden = !!VID.file; $('#vOut').hidden = !VID.file; if (still && !VID.file) vStill(); }
function vDrop() { VID.file = null; const o = $('#vOut'); if (o.src) { o.pause(); URL.revokeObjectURL(o.src); o.removeAttribute('src'); o.load(); } }
$('#kVideo').onclick = e => kDo(e.currentTarget, async () => {
  const t = mine(); if (t && t.busy) throw new Error('صوتك لسه يتجهز. انتظر شوي.'); halt(); stopPrev(); say('أجهّز الأغنية…', 'busy'); await sleep(30); VID.mix = await mixdown(); VID.mono = mono(VID.mix).getChannelData(0); say(''); wraps.clear();
  await Promise.all([document.fonts.load('800 60px Tajawal', 'أ a'), document.fonts.load('600 36px "IBM Plex Sans Arabic"', 'أ a')]).catch(() => {}); vDrop(); VID.at = vBest(); $('#vMsg').textContent = ''; $('#vidSheet').showModal(); vUi(true);
});
$('#vSeg').onclick = e => { const b = e.target.closest('[data-vl]'); if (!b || VID.busy) return; VID.len = +b.dataset.vl; stopPrev(); vDrop(); VID.at = vBest(); vUi(true); };
$('#vAt').oninput = e => { if (VID.busy) return; VID.at = +e.target.value; stopPrev(); vDrop(); vUi(true); };
$('#vHear').onclick = () => { if (prevSrc) { stopPrev(); return; } preview(mkBuf(vClip(VID.at, vLen()))); };
$('#vAgain').onclick = () => { vDrop(); vUi(true); };
$('#vStop').onclick = () => { VID.stop = true; };
$('#vMake').onclick = async () => {
  if (VID.busy) return; VID.busy = true; VID.stop = false; stopPrev(); let lock = null; if (navigator.wakeLock) lock = await navigator.wakeLock.request('screen').catch(() => null); const ctl = $$('#vSeg button,#vAt,#vHear,#vMake'), cv = $('#vCan'), g = cv.getContext('2d'), from = VID.at, len = vLen(); ctl.forEach(b => { b.disabled = true; }); $('#vProg').hidden = false; $('#vMsg').textContent = '';
  const tick = u => { $('#vBar').value = u; $('#vPct').textContent = Math.round(u * 100) + '٪'; }; tick(0);
  try {
    const cfg = VID.slow ? null : await vCodec(); vReset(); let b = null; if (cfg) try { b = await vFast(cv, g, cfg, from, len, tick); } catch (e) { if (e.name === 'AbortError') throw e; console.warn('fast video', e.message); } if (!b) { vReset(); b = await vSlow(cv, g, from, len, tick); }
    VID.file = new File([b], (kar().title || tr('أغنيتي')).replace(/[\\/:*?"<>|]/g, '-') + (b.type === 'video/webm' ? '.webm' : '.mp4'), { type: b.type }); $('#vOut').src = URL.createObjectURL(b); $('#vShare').hidden = !(navigator.canShare && navigator.canShare({ files: [VID.file] })); $('#vMsg').textContent = `جاهز! ${(b.size / 1048576).toFixed(1)} ميجا.`;
  } catch (e) { $('#vMsg').textContent = e.name === 'AbortError' ? 'وقّفت الفيديو.' : e.message; }
  if (lock) lock.release().catch(() => {}); VID.busy = false; vReset(); ctl.forEach(b => { b.disabled = false; }); $('#vProg').hidden = true; vUi(true);
};
$('#vShare').onclick = () => navigator.share({ files: [VID.file] }).catch(() => {}); $('#vSave').onclick = () => { saveBlob(VID.file, VID.file.name); $('#vMsg').textContent = 'تم. تلقاه في «التنزيلات».'; };
$('#vidSheet').addEventListener('cancel', e => { if (VID.busy) { e.preventDefault(); VID.stop = true; } }); $('#vidSheet').addEventListener('close', () => { VID.stop = true; stopPrev(); vDrop(); VID.mix = VID.mono = null; wraps.clear(); });

// ---------- duet ----------
// The file is a real MP3 (a short taste of the song). The music, the voice and the lyrics travel inside its tag.
const DOWN = 'mahyar-duet\0', MP3LAG = 1105;
const mateName = () => { const d = kar().duet; return d.names[1 - d.me] || tr('صاحبك'); };
function duetPrep() { const d = kar().duet, got = d && d.me === 1; $('#kDuoBtn').hidden = got; $('#kDuoNote').hidden = !d; if (d) $('#kDuoNote').textContent = partOf(0) == null ? `دويتو مع ${mateName()}: تغنون كلكم مع بعض.` : `دويتو مع ${mateName()}: أسطرك تطلع بنفسجية، وأسطر صاحبك زرقا.`; $('#kStemCard').hidden = got; }
$('#kDuoBtn').onclick = () => { const d = kar().duet; $('#duName').value = d ? d.names[0] : S.uname; $('#duMate').value = d ? d.names[1] : ''; duMode(d ? d.mode : 'one'); $('#duOff').hidden = !d; $('#duParts').hidden = !kSynced(); $('#duSheet').showModal(); };
let duM = 'one'; const duMode = m => { duM = m; $$('#duSeg button').forEach(b => b.classList.toggle('on', b.dataset.du === m)); }; $('#duSeg').onclick = e => { const b = e.target.closest('[data-du]'); if (b) duMode(b.dataset.du); };
$('#duGo').onclick = () => { kar().duet = { me: 0, mode: kSynced() ? duM : 'all', names: [$('#duName').value.trim() || S.uname || tr('أنا'), $('#duMate').value.trim() || tr('صاحبك')] }; changed(); $('#duSheet').close(); kPrep(); toast('تمام. غنّ دورك، وبعدها أرسله لصاحبك.'); };
$('#duOff').onclick = () => { delete kar().duet; changed(); $('#duSheet').close(); kPrep(); };
const jsonOf = o => new TextEncoder().encode(JSON.stringify(o)), bytes = async b => new Uint8Array(await b.arrayBuffer());
async function duetMake() {
  const k = kar(), t = mine(), m = role('music'); if (t.busy) throw new Error('صوتك لسه يتجهز. انتظر شوي.'); halt(); say('أجهّز الدويتو…', 'busy'); await sleep(30); const a = await bytes(await encode(m.raw, 160)), b = await bytes(await encode(tbuf(t), 96, true)), g = k.guide ? new Uint8Array(k.guide.s.buffer.slice(k.guide.s.byteOffset, k.guide.s.byteOffset + k.guide.s.byteLength)) : new Uint8Array(0), from = kSynced() ? Math.max(0, k.lines[0].t + k.off - 1) : 0, mix = await mixdown(), sm = await bytes(await encode(cutBuf(mix, from, from + 25), 96));
  const pick = q => ({ vol: q.vol, off: q.off, rev: q.rev, revSize: q.revSize, echo: q.echo, bass: q.bass, treb: q.treb, pan: q.pan }), head = jsonOf({ v: 1, title: k.title, artist: k.artist, lines: k.lines, off: k.off, key: k.key, hindi: !!k.hindi, segs: k.segs, dt: k.guide ? k.guide.dt : 0, duet: k.duet, songKey, bpm: S.bpm, music: pick(m), voice: pick(t), score: k.score ? k.score.total : 0, size: [a.length, b.length, g.length] });
  const own = Uint8Array.from(DOWN, c => c.charCodeAt(0)), body = own.length + 4 + head.length + a.length + b.length + g.length, h = new Uint8Array(20), d = new DataView(h.buffer), tot = body + 10; h.set([0x49, 0x44, 0x33, 3, 0, 0, tot >> 21 & 127, tot >> 14 & 127, tot >> 7 & 127, tot & 127, 0x50, 0x52, 0x49, 0x56]); d.setUint32(14, body); const hl = new Uint8Array(4); new DataView(hl.buffer).setUint32(0, head.length); say('');
  return new File([h, own, hl, head, a, b, g, sm], (tr('دويتو') + ' - ' + k.title).replace(/[\\/:*?"<>|]/g, '-') + '.mp3', { type: 'audio/mpeg' });
}
async function duetRead(f) { // null when it is an ordinary song
  const h = new Uint8Array(await f.slice(0, 36).arrayBuffer()); if (h.length < 36 || String.fromCharCode(...h.subarray(0, 3)) !== 'ID3' || String.fromCharCode(...h.subarray(20, 32)) !== DOWN) return null; const n = new DataView(h.buffer).getUint32(32); if (n > 4e6 || 36 + n > f.size) throw new Error('ملف الدويتو ناقص. اطلب من صاحبك يرسله مرة ثانية.');
  const j = JSON.parse(await f.slice(36, 36 + n).text()); let p = 36 + n; if (j.v !== 1 || !Array.isArray(j.lines) || !j.duet || !Array.isArray(j.duet.names) || !Array.isArray(j.size) || p + j.size[0] + j.size[1] + j.size[2] > f.size) throw new Error('ملف الدويتو ناقص. اطلب من صاحبك يرسله مرة ثانية.'); const part = l => { const b = f.slice(p, p + l); p += l; return b; };
  return { j, music: part(j.size[0]), voice: part(j.size[1]), guide: new Int16Array(await part(j.size[2]).arrayBuffer()) };
}
const unlag = b => mkBuf([...Array(b.numberOfChannels).keys()].map(c => b.getChannelData(c).slice(MP3LAG)));
async function duetOpen(r) {
  say('أفتح الدويتو…', 'busy'); const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d, txt = (v, n) => String(v == null ? '' : v).slice(0, n), j = r.j, m = unlag(await decode(r.music)), v = mono(unlag(await decode(r.voice)));
  clearTimeout(saveT); if (tracks.length) await saveProj().catch(() => {}); newProj(); proj.name = txt(j.title, 80) || tr('دويتو'); projLabel(); const mix = (o, q) => { o = o || {}; return { vol: num(o.vol, -36, 9, q), off: num(o.off, -5, 5, 0), rev: num(o.rev, 0, 1, 0), revSize: num(o.revSize, .4, 3.5, 1.4), echo: num(o.echo, 0, 1, 0), bass: num(o.bass, -12, 12, 0), treb: num(o.treb, -12, 12, 0), pan: num(o.pan, -1, 1, 0) }; };
  const lines = j.lines.slice(0, 400).map(l => { const q = { t: typeof l.t === 'number' && isFinite(l.t) ? l.t : null, x: txt(l.x, 200) }; if (l.o != null) q.o = txt(l.o, 200); return q; }), segs = (Array.isArray(j.segs) ? j.segs : []).slice(0, 20000).map(s => ({ t0: num(s.t0, 0, 600, 0), t1: num(s.t1, 0, 600, 0), m: num(s.m, 0, 127, 60) }));
  proj.kar = { title: proj.name, artist: txt(j.artist, 60), lines, off: num(j.off, -5, 5, 0), key: Math.round(num(j.key, -6, 6, 0)), hindi: !!j.hindi, segs, guide: r.guide.length && j.dt > 0 ? { dt: num(j.dt, .001, 1, .01), s: r.guide } : null, score: null, ready: true, duet: { me: 1, mode: ['one', 'four', 'half', 'all'].includes(j.duet.mode) ? j.duet.mode : 'all', names: [txt(j.duet.names[0], 24), txt(j.duet.names[1], 24)] } }; proj.kept = true;
  songKey = j.songKey == null ? null : Math.round(num(j.songKey, 0, 11, 0)); S.bpm = Math.round(num(j.bpm, 50, 180, 90)); addTrack({ name: 'الموسيقى', isSong: true, raw: m, role: 'music', ...mix(j.music, -4) }); addTrack({ name: proj.kar.duet.names[0] || 'صاحبك', kind: 'music', col: '#4cc9f0', raw: v, role: 'mate', ...mix(j.voice, 0) }); tanBuf = null; buildNotes(); kOpen(); kStep('prep'); changed(true); say(`وصلك دويتو من ${proj.kar.duet.names[0]}. غنّ أسطرك ويكتمل.`, 'ok');
}
$('#kDuoFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f || K.busy) return; try { const r = await duetRead(f); if (!r) throw new Error('هذا الملف ما فيه دويتو. اطلب من صاحبك يرسله لك كمستند، مو كمقطع صوتي.'); await duetOpen(r); } catch (err) { say(err.message, 'err'); } };
$('#kSend').onclick = e => kDo(e.currentTarget, async () => {
  const b = $('#kSend'), can = f => navigator.canShare && navigator.canShare({ files: [f] }); if (!K.duo) { const f = await duetMake(); if (can(f)) { K.duo = f; b.textContent = 'جاهز، اضغط للإرسال'; return; } saveBlob(f, f.name); say('نزّلته لك في «التنزيلات». أرسله لصاحبك كمستند، ويفتحه من «دويتو وصلك».', 'ok'); return; }
  await navigator.share({ files: [K.duo], title: K.duo.name });
});
