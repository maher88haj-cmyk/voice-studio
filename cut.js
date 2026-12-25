'use strict';
// Ringtone cutter and two-song joiner. Both work on songs from the device, never on streamed ones.
const t1 = s => { s = Math.max(0, Math.round(s * 10) / 10); return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); };
const cutSay = (el, m, k = '') => { const s = $(el); s.textContent = m; s.className = 'status ' + k; }, quiet = () => { stopPrev(); decks.forEach(d => { if (d.on) playDeck(d, false); }); };
const songOpts = sel => { const s = $(sel); s.replaceChildren(new Option('اختر من أغانيك', ''), ...DJ.songs.filter(x => !x.net).map(x => new Option(x.name, x.id))); s.disabled = s.options.length < 2; };
// a song ready for editing: samples, beat grid, waveform
async function toolSong(src, say1) {
  say1('أقرأ الأغنية…', 'busy'); let pcm, info, name; if (src instanceof File) { pcm = stereo(await decode(src)); name = base(src); } else { const s = DJ.songs.find(x => x.id === src); if (!s) throw new Error('ما لقيت ملف الأغنية.'); pcm = await songPcm(s); name = s.name; if (s.wave) info = s; }
  const n = pcm[0].length; if (n < SR) throw new Error('الأغنية أقصر من اللازم.'); if (n > SR * 600) throw new Error('الأغنية طويلة، الحد ١٠ دقايق.');
  if (!info) { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = (pcm[0][i] + pcm[1][i]) / 2; info = await run({ job: 'scan', x }, [x.buffer]); dsay(''); }
  const w = info.wave, m = w.length / 3, loud = i => w[i * 3] + w[i * 3 + 1] + w[i * 3 + 2] > 18; let lead = 0, end = m - 1; while (lead < m && !loud(lead)) lead++; while (end > lead && !loud(end)) end--; if (lead >= m) lead = 0, end = m - 1;
  return { pcm, name, wave: w, bpm: info.bpm, first: info.first, gain: info.gain, dur: n / SR, lead: Math.max(0, lead / 100 - .02), end: Math.min(n / SR, end / 100 + .3) };
}

// ---------- ringtone ----------
const CUT = { s: null, a: 0, z: 30, len: 30, raf: 0, t0: 0, drag: null, req: 0 };
$('#cutBtn').onclick = () => { songOpts('#cPick'); cutSay('#cMsg', ''); $('#cBody').hidden = true; $('#cutSheet').showModal(); };
$('#cutSheet').addEventListener('close', () => { stopPrev(); CUT.req++; CUT.s = null; cancelAnimationFrame(CUT.raf); CUT.raf = 0; });
async function cutOpen(src) {
  const me = ++CUT.req; quiet(); $('#cBody').hidden = true; try { const s = await toolSong(src, (m, k) => cutSay('#cMsg', m, k)); if (me !== CUT.req) return; CUT.s = s; $('#cBody').hidden = false; cutSay('#cMsg', ''); cutBest(CUT.len); if (!CUT.raf) cutDraw(); } catch (e) { if (me === CUT.req) cutSay('#cMsg', e.message, 'err'); }
}
$('#cPick').onchange = e => { if (e.target.value) cutOpen(e.target.value); }; $('#cFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { $('#cPick').value = ''; cutOpen(f); } };
// the strongest part of the song, starting on a bar line
function cutBest(len) {
  const s = CUT.s, w = s.wave, m = w.length / 3, k = Math.min(m, Math.round(len * 100)), P = new Float64Array(m + 1); for (let i = 0; i < m; i++) P[i + 1] = P[i] + w[i * 3] + w[i * 3 + 1] * 1.2 + w[i * 3 + 2] * .5;
  let bar = 240 / s.bpm, best = -1, at = 0; if (!(bar > .5 && bar < 6)) bar = 1; let f = s.first % bar; for (let t = f; t * 100 + k <= m; t += bar) { const i = Math.round(t * 100), jump = i > 400 ? (P[Math.min(m, i + 400)] - P[i]) - (P[i] - P[i - 400]) : 0, v = P[i + k] - P[i] + jump * 1.5; if (v > best) { best = v; at = t; } }
  CUT.len = len; cutSet(at, Math.min(s.dur, at + len));
}
function cutSet(a, z, keep) { const D = CUT.s.dur; if (keep === 'a') { z = Math.max(1, Math.min(D, z)); a = Math.min(a, z - 1); } else z = Math.min(D, Math.max(z, a + 1)); a = Math.max(0, Math.min(D - 1, a)); if (z < a + 1) z = Math.min(D, a + 1); stopPrev(); CUT.a = a; CUT.z = z; $('#cA').textContent = t1(a); $('#cZ').textContent = t1(z); $('#cLen').textContent = Math.round((z - a) * 10) / 10; $$('#cLens button').forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.n - (z - a)) < .06)); }
$('#cLens').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { CUT.len = +b.dataset.n; cutSet(Math.max(0, Math.min(CUT.a, CUT.s.dur - CUT.len)), Math.max(0, Math.min(CUT.a, CUT.s.dur - CUT.len)) + CUT.len); } }; $('#cBest').onclick = () => cutBest(Math.max(5, Math.round(CUT.z - CUT.a)));
$('#cNudge').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const v = +b.dataset.v; if (b.dataset.g === 'a') cutSet(CUT.a + v, CUT.z, 'a'); else cutSet(CUT.a, CUT.z + v); };
{
  const cv = $('#cWave'), at = e => { const r = cv.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * CUT.s.dur; };
  cv.onpointerdown = e => { if (!CUT.s) return; const t = at(e), px = CUT.s.dur / cv.clientWidth, da = Math.abs(t - CUT.a) / px, dz = Math.abs(t - CUT.z) / px; cv.setPointerCapture(e.pointerId); CUT.drag = Math.min(da, dz) > 22 ? (t > CUT.a && t < CUT.z ? { k: 'm', d: t - CUT.a } : { k: 'm', d: (CUT.z - CUT.a) / 2 }) : { k: da < dz || da === dz && t < CUT.a ? 'a' : 'z' }; if (CUT.drag.k === 'm') cv.onpointermove(e); };
  cv.onpointermove = e => { const g = CUT.drag; if (!g) return; const t = at(e), L = CUT.z - CUT.a; if (g.k === 'a') cutSet(t, CUT.z, 'a'); else if (g.k === 'z') cutSet(CUT.a, t); else { const a = Math.max(0, Math.min(CUT.s.dur - L, t - g.d)); cutSet(a, a + L); } }; cv.onpointerup = cv.onpointercancel = () => { CUT.drag = null; };
}
function cutDraw() {
  CUT.raf = requestAnimationFrame(cutDraw); const s = CUT.s; if (!s) return; const { g, W, H } = sizeCanvas($('#cWave')); if (!W) return; const pal = palNow(), n = s.wave.length / 3, xa = CUT.a / s.dur * W, xz = CUT.z / s.dur * W; g.clearRect(0, 0, W, H); g.fillStyle = rgba(pal[1], .16); g.fillRect(xa, 0, xz - xa, H);
  for (let x = 0; x < W; x += 3) { const i = Math.floor(x / W * n), j = Math.max(i + 1, Math.floor((x + 3) / W * n)); let v = 0; for (let k = i; k < j && k < n; k++) v = Math.max(v, s.wave[k * 3], s.wave[k * 3 + 1]); const h = Math.max(2, v / 255 * (H - 16)); g.fillStyle = x >= xa && x <= xz ? pal[1] : '#4a4160'; g.fillRect(x, (H - h) / 2, 2, h); }
  g.fillStyle = '#fff'; for (const x of [xa, xz]) { g.fillRect(x - 1, 0, 2, H); g.beginPath(); g.arc(x, x === xa ? 8 : H - 8, 7, 0, 7); g.fill(); }
  const on = !!prevSrc && prevSrc === CUT.src; if (on) { const p = CUT.a + actx.currentTime - CUT.t0; g.fillStyle = '#ff4d6d'; g.fillRect(p / s.dur * W - 1, 0, 2, H); } if (CUT.on !== on) { CUT.on = on; $('#cPlay').textContent = on ? 'وقّف' : 'اسمع النغمة'; }
}
function cutPcm() {
  const { pcm, gain } = CUT.s, a = Math.round(CUT.a * SR), z = Math.min(pcm[0].length, Math.round(CUT.z * SR)), n = z - a, soft = $('#cSoft').checked, fi = Math.round(SR * (soft ? .6 : .005)), fo = Math.round(SR * (soft ? 1.5 : .01)); let pk = 1e-6; const o = pcm.map(x => x.slice(a, z)); for (const c of o) for (const v of c) { const q = v < 0 ? -v : v; if (q > pk) pk = q; }
  const k = Math.min(.95 / pk, Math.max(1, gain || 1) * 1.6); for (const c of o) for (let i = 0; i < n; i++) c[i] *= k * Math.min(1, i / fi, (n - i) / fo); return mkBuf(o);
}
$('#cPlay').onclick = () => { if (prevSrc) { stopPrev(); return; } quiet(); CUT.src = preview(cutPcm()); CUT.t0 = actx.currentTime; };
$('#cSave').onclick = async () => { const b = $('#cSave'), s = CUT.s; b.disabled = true; stopPrev(); try { cutSay('#cMsg', 'أحوّلها MP3…', 'busy'); const f = await encode(cutPcm(), 192); saveBlob(f, tr('نغمة') + ' - ' + s.name + '.mp3'); cutSay('#cMsg', 'تم. تلقاها في «التنزيلات».', 'ok'); } catch (e) { cutSay('#cMsg', e.message, 'err'); } b.disabled = false; };

// ---------- join two songs ----------
const JN = { a: null, b: null, mode: 'after', out: null, key: '', fit: null, busy: false, req: { a: 0, b: 0 } };
const jSay = (m, k) => cutSay('#jMsg', m, k), jUi = () => { for (const k of ['a', 'b']) $('#jN' + k).textContent = JN[k] ? `${JN[k].name} · ${fmt(JN[k].dur)} · ${Math.round(JN[k].bpm)} BPM` : ''; const both = JN.a && JN.b; $('#jOpts').hidden = !both; $$('#jSeg button').forEach(b => b.classList.toggle('on', b.dataset.j === JN.mode)); $('#jAfter').hidden = JN.mode !== 'after'; $('#jOver').hidden = JN.mode !== 'over'; if (both) { const s = $('#jAt'); s.max = Math.max(1, Math.floor(JN.a.dur - 2)); $('#jAtV').textContent = fmt(+s.value); } };
$('#joinBtn').onclick = () => { songOpts('#jA'); songOpts('#jB'); jSay(''); jUi(); $('#joinSheet').showModal(); };
$('#joinSheet').addEventListener('close', () => { stopPrev(); JN.req.a++; JN.req.b++; JN.a = JN.b = JN.out = JN.fit = null; JN.key = ''; });
async function jLoad(k, src) { const me = ++JN.req[k]; quiet(); JN[k] = null; JN.out = null; if (k === 'b') JN.fit = null; jUi(); try { const s = await toolSong(src, jSay); if (me !== JN.req[k]) return; JN[k] = s; if (k === 'a') $('#jAt').value = 0; jSay(''); } catch (e) { if (me === JN.req[k]) jSay(e.message, 'err'); } jUi(); }
for (const k of ['a', 'b']) { const K = k.toUpperCase(); $('#j' + K).onchange = e => { if (e.target.value) jLoad(k, e.target.value); }; $('#jF' + k).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { $('#j' + K).value = ''; jLoad(k, f); } }; }
$('#jSeg').onclick = e => { const b = e.target.closest('[data-j]'); if (b) { JN.mode = b.dataset.j; stopPrev(); jUi(); } }; $('#jAt').oninput = () => { stopPrev(); jUi(); }; for (const q of ['#jX', '#jVa', '#jVb', '#jFit']) $(q).addEventListener('input', () => stopPrev());
async function jBuild() {
  const { a } = JN, fit = $('#jFit').checked, X = +$('#jX').value, at = +$('#jAt').value, va = +$('#jVa').value, vb = +$('#jVb').value, key = [JN.mode, fit, X, at, va, vb].join(); if (JN.out && JN.key === key) return JN.out; let b = JN.b;
  if (fit) { let r = a.bpm / b.bpm; while (r > 1.42) r /= 2; while (r < .71) r *= 2; if (Math.abs(r - 1) > .003) { if (!JN.fit || JN.fit.r !== r) { jSay('أوحّد السرعة…', 'busy'); const q = await run({ job: 'stretch', chs: b.pcm, tempo: r, semis: 0 }); dsay(''); JN.fit = { ...b, pcm: q.chs, r, bpm: b.bpm * r, first: b.first / r, lead: b.lead / r, end: b.end / r, dur: q.chs[0].length / SR }; } b = JN.fit; } }
  jSay('أدمج…', 'busy'); await sleep(20); const bt = 60 / a.bpm, bf = b.first - b.lead; let T, x = 0;
  if (JN.mode === 'after') { x = Math.min(X, a.end - a.lead - 1, b.end - b.lead - 1); T = a.end - x; if (fit) { const k = Math.floor((T + bf - a.first) / (4 * bt)); T = Math.max(1, a.first + k * 4 * bt - bf); } } else { T = at; if (fit) { T = a.first + Math.round((at + bf - a.first) / bt) * bt - bf; while (T < 0) T += bt; } }
  // positions in samples; song b starts after its own silence, and a stops when the blend is over
  const s0 = Math.round(b.lead * SR), nb = Math.round((b.end - b.lead) * SR), t0 = Math.round(T * SR), f = Math.max(Math.round(.012 * SR), Math.round(x * SR)), na = JN.mode === 'after' ? Math.min(a.pcm[0].length, t0 + f) : a.pcm[0].length, N = Math.max(na, t0 + nb), ga = va * (a.gain || 1), gb = vb * (b.gain || 1), o = [new Float32Array(N), new Float32Array(N)]; let pk = 1e-6;
  for (let c = 0; c < 2; c++) { const A = a.pcm[c], B = b.pcm[c], y = o[c], aft = JN.mode === 'after', e = Math.round(.4 * SR); for (let i = 0; i < na; i++) y[i] = A[i] * ga * (aft && i > t0 ? Math.cos((i - t0) / f * Math.PI / 2) : 1); for (let i = 0; i < nb && s0 + i < B.length; i++) y[t0 + i] += B[s0 + i] * gb * (aft && i < f ? Math.sin(i / f * Math.PI / 2) : 1) * Math.min(1, (nb - i) / e); for (let i = 0; i < N; i++) { const v = y[i] < 0 ? -y[i] : y[i]; if (v > pk) pk = v; } await sleep(0); }
  const k = Math.min(1, .95 / pk); if (k < 1) for (const y of o) for (let i = 0; i < N; i++) y[i] *= k; JN.key = key; JN.out = { buf: mkBuf(o), T, x }; jSay(''); return JN.out;
}
const jDo = fn => async () => { if (JN.busy) return; JN.busy = true; const B = $$('#jBtns button'); B.forEach(b => { b.disabled = true; }); try { await fn(await jBuild()); } catch (e) { jSay(e.message, 'err'); } JN.busy = false; B.forEach(b => { b.disabled = false; }); };
const jName = () => (JN.a.name.slice(0, 24) + ' + ' + JN.b.name.slice(0, 24)).replace(/[\\/:*?"<>|]/g, '-');
$('#jPlay').onclick = () => { if (prevSrc) { stopPrev(); return; } jDo(async r => { if (!$('#joinSheet').open) return; quiet(); const from = Math.max(0, r.T - 4), s = preview(r.buf); s.onended = null; s.stop(); const n = actx.createBufferSource(); n.buffer = r.buf; n.connect(bus); n.start(0, from); prevSrc = n; n.onended = () => { if (prevSrc === n) prevSrc = null; }; })(); };
setInterval(() => { if ($('#joinSheet').open) { const on = !!prevSrc, b = $('#jPlay'); if (JN.on !== on) { JN.on = on; b.textContent = on ? 'وقّف' : 'اسمع مكان الدمج'; } } }, 200);
$('#jSave').onclick = jDo(async r => { stopPrev(); const n = jName(); jSay('أحوّلها MP3…', 'busy'); saveBlob(await encode(r.buf), n + '.mp3'); jSay('تم. تلقاها في «التنزيلات».', 'ok'); });
$('#jAdd').onclick = jDo(async r => { stopPrev(); const s = { id: 's' + Date.now().toString(36), name: jName() }; jSay('أحوّلها MP3…', 'busy'); const blob = await encode(r.buf); await djs('songs', 'readwrite', q => q.put({ ...s, blob }, s.id)); DJ.songs.push(s); order(); drawList(); await scan(s); dsay(''); jSay('انضافت لأغانيك.', 'ok'); });
