'use strict';
// Studio tools: undo, cutting, fades, speed and key, backing voices, lyrics, voice range.
const undoS = [];
function snap() { undoS.push({ list: tracks.map(t => ({ ...t, el: null, n: null, s: null, wave: null, fx: t.fx && JSON.parse(JSON.stringify(t.fx)) })), songKey, bpm: S.bpm }); if (undoS.length > 15) undoS.shift(); $('#undo').disabled = false; }
$('#undo').onclick = () => { if (recOn) return; const u = undoS.pop(); if (!u) return; const on = P.on; halt(); tracks = u.list; songKey = u.songKey; setBpm(u.bpm); tanBuf = null; $('#undo').disabled = !undoS.length; changed(true); if (on) play(); toast('رجعت خطوة.'); };
const mapBuf = (b, fn) => mkBuf([...Array(b.numberOfChannels).keys()].map(c => fn(b.getChannelData(c))));
function edit(t, fn, keep) { snap(); const on = P.on, p = posNow(); halt(); P.pos = p; t.raw = mapBuf(t.raw, fn); if (t.proc) t.proc = mapBuf(t.proc, fn); if (!keep) t.G = null; t.wave = null; changed(true); if (on) play(p); if (fxT === t) openFx(t); }
function cutAt(t) { const c = Math.round((P.pos - t.off) * SR), n = t.raw.length; if (P.on) { halt(); } const k = Math.round((posNow() - t.off) * SR); if (k < SR * .1 || k > n - SR * .1) { toast('حرّك المؤشر الأبيض لمكان داخل المسار أول.'); return 0; } return k; }
const soft = (d, a, z) => { const o = d.slice(a, z), f = Math.min(220, o.length >> 1); if (a > 0) for (let i = 0; i < f; i++) o[i] *= i / f; if (z < d.length) for (let i = 0; i < f; i++) o[o.length - 1 - i] *= i / f; return o; };
async function stretchBuf(b, tempo, semis) { const r = await run({ job: 'stretch', chs: [...Array(b.numberOfChannels).keys()].map(c => b.getChannelData(c).slice()), tempo, semis }); return mkBuf(r.chs); }
async function retime(list, tempo, semis, all) {
  snap(); halt(); const jobs = list.map(t => ({ t, k: ['beat', 'mouth'].includes(t.kind) || t.name === 'الطبول' ? 0 : semis }));
  for (const { t, k } of jobs) { if (tempo === 1 && !k) continue; const raw = await stretchBuf(t.raw, tempo, k), proc = t.proc ? await stretchBuf(t.proc, tempo, k) : null; t.raw = raw; t.proc = proc; t.G = null; t.wave = null; if (all) t.off /= tempo; }
  if (all) { if (tempo !== 1) setBpm(S.bpm * tempo); if (songKey != null) songKey = ((songKey + semis) % 12 + 12) % 12; tanBuf = null; buildNotes(); } say('تغيّرت السرعة والطبقة. لو ما عجبك اضغط «تراجع».', 'ok'); changed(true);
}
const HARM = { up3: ['صوت فوق', 2, -.5], dn3: ['صوت تحت', -2, .5], up5: ['صوت عالي', 4, .35], oct: ['أوكتاف تحت', -12, 0], dbl: ['دبل', 0, .4] };
async function addHarm(t, k) {
  const [n, st, pan] = HARM[k], b = t.proc && t.useProc ? t.proc : t.raw; let y;
  if (k === 'dbl') { const d = b.getChannelData(0), o = new Float32Array(d.length); let ph = 0; for (let i = 0; i < o.length; i++) { const q = i - SR * (.024 + .003 * Math.sin(2 * Math.PI * .7 * i / SR)), j = Math.floor(q), f = q - j; if (j >= 0 && j + 1 < d.length) o[i] = d[j] * (1 - f) + d[j + 1] * f; } y = o; }
  else { let ivs = SC[S.scale].iv, tonic = saTonic(); if (S.scale === 'chromatic') { const x = b.getChannelData(0).slice(), q = songKey == null ? (await run({ job: 'key', x }, [x.buffer])).key : null, maj = [0, 2, 4, 5, 7, 9, 11]; ivs = q && q.m !== 'maj' ? [0, 2, 3, 5, 7, 8, 10] : maj; tonic = q ? q.t : songKey; } const x = b.getChannelData(0).slice(); y = (await run({ job: 'harm', x, ivs, tonic, step: st }, [x.buffer])).y; }
  addTrack({ name: n, kind: 'harm', col: '#f0a6d8', raw: mkBuf([y]), off: t.off, vol: t.vol - 7, pan, rev: Math.max(.2, t.rev), revSize: t.revSize }); say('انضاف «' + n + '». عدّل مستواه من مساره.', 'ok');
}
function toolsHtml(t) {
  return `<details data-tools><summary>قص وتعديل</summary><div class="chips"><button data-tl="split">اقسمه عند المؤشر</button><button data-tl="before">احذف اللي قبل المؤشر</button><button data-tl="after">احذف اللي بعد المؤشر</button><button data-tl="fin">دخول تدريجي</button><button data-tl="fout">خروج تدريجي</button><button data-tl="norm">علّي الصوت للحد</button><button data-tl="rev">اعكسه</button></div></details>
  <details data-tools><summary>السرعة والطبقة</summary><div class="sl"><span>السرعة</span><output data-to="tempo">100%</output><input type="range" data-tr="tempo" min="60" max="150" value="100" step="1" aria-label="السرعة"></div><div class="sl"><span>الطبقة</span><output data-to="semi">0</output><input type="range" data-tr="semi" min="-7" max="7" value="0" step="1" aria-label="الطبقة"></div><label class="chk"><input type="checkbox" data-tall ${t.isSong ? 'checked' : ''}>طبّقها على كل المسارات عشان ما تختلف</label><button class="pri" data-tl="retime">طبّق</button></details>
  ${t.fx ? `<details data-tools><summary>كورال من صوتك</summary><p class="mut">يضيف مسار جديد يغنّي معك على نفس المقام.</p><div class="chips">${Object.entries(HARM).map(([k, v]) => `<button data-h="${k}">${v[0]}</button>`).join('')}</div></details>` : ''}`;
}
$('#fxBody').addEventListener('input', e => { const k = e.target.dataset.tr; if (k) $(`#fxBody [data-to=${k}]`).textContent = k === 'tempo' ? e.target.value + '%' : (e.target.value > 0 ? '+' : '') + e.target.value; });
$('#fxBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-tl],[data-h]'), t = fxT; if (!b || !t || recOn) return; const a = b.dataset.tl; let k;
  try {
    if (b.dataset.h) { $('#fxSheet').close(); await addHarm(t, b.dataset.h); return; }
    if (a === 'retime') { const tempo = +$('#fxBody [data-tr=tempo]').value / 100, semis = +$('#fxBody [data-tr=semi]').value, all = $('#fxBody [data-tall]').checked; if (tempo === 1 && !semis) { toast('حرّك السرعة أو الطبقة أول.'); return; } $('#fxSheet').close(); await retime(all ? [...tracks] : [t], tempo, semis, all); return; }
    if (a === 'split') { if (!(k = cutAt(t))) return; snap(); const second = { ...t, raw: mapBuf(t.raw, d => soft(d, k, d.length)), proc: t.proc && mapBuf(t.proc, d => soft(d, k, d.length)), off: t.off + k / SR, G: null, fx: t.fx && JSON.parse(JSON.stringify(t.fx)) }; for (const q of ['id', 'el', 'n', 's', 'wave', 'busy']) delete second[q]; t.raw = mapBuf(t.raw, d => soft(d, 0, k)); t.proc = t.proc && mapBuf(t.proc, d => soft(d, 0, k)); t.G = null; t.wave = null; addTrack(second, true); $('#fxSheet').close(); toast('انقسم لمسارين.'); }
    if (a === 'before') { if (!(k = cutAt(t))) return; edit(t, d => soft(d, k, d.length)); t.off += k / SR; changed(true); }
    if (a === 'after') { if (!(k = cutAt(t))) return; edit(t, d => soft(d, 0, k)); }
    if (a === 'fin' || a === 'fout') { edit(t, d => { const o = d.slice(), f = Math.min(o.length, 2 * SR); for (let i = 0; i < f; i++) o[a === 'fin' ? i : o.length - 1 - i] *= Math.sin(i / f * Math.PI / 2); return o; }, true); toast('تم على ثانيتين.'); }
    if (a === 'norm') { const m = b2 => { let p = 0; for (let c = 0; c < b2.numberOfChannels; c++) for (const v of b2.getChannelData(c)) p = Math.max(p, Math.abs(v)); return p; }, p = m(tbuf(t)) || 1; edit(t, d => d.map(v => v * .95 / p), true); toast('تم.'); }
    if (a === 'rev') edit(t, d => d.slice().reverse());
  } catch (err) { say(err.message, 'err'); }
});
// ---------- lyrics ----------
$('#lyr').oninput = e => { proj.lyrics = e.target.value; changed(); };
const lyrLoad = () => { $('#lyr').value = proj.lyrics || ''; };
function lyrShow(on) { const b = $('#lyrBox'); b.hidden = !(on && (proj.lyrics || '').trim()); if (!b.hidden) { b.textContent = proj.lyrics; b.scrollTop = 0; } }
let lyrTouch = 0; $('#lyrBox').addEventListener('pointerdown', () => { lyrTouch = performance.now(); });
setInterval(() => { const b = $('#lyrBox'); if (b.hidden || !recOn || performance.now() - lyrTouch < 6000) return; const d = projDur(); if (d > 10) b.scrollTop = Math.max(0, posNow() / d * b.scrollHeight - b.clientHeight / 2); }, 400);
// ---------- voice range ----------
let rng = null;
$('#rngBtn').onclick = async () => { if (rng) { rngEnd(); return; } try { if (!live.on) await liveOn(); } catch (e) { $('#rngOut').textContent = micMsg(e); return; } rng = { lo: 999, hi: -999, last: null, n: 0 }; $('#rngBtn').textContent = 'خلصت'; $('#rngOut').textContent = 'غنّ «آآ» من أوطى نوتة تقدر عليها، واطلع شوي شوي لأعلى نوتة.'; };
function rngTick() { if (!rng) return; const s = live.cur; if (s == null || rng.last == null || Math.abs(s - rng.last) > .7) { rng.last = s; rng.n = 0; return; } if (++rng.n > 14) { const m = Math.round(s); if (m < rng.lo || m > rng.hi) { rng.lo = Math.min(rng.lo, m); rng.hi = Math.max(rng.hi, m); $('#rngOut').textContent = `من ${midiN(rng.lo)} إلى ${midiN(rng.hi)}`; } } rng.last = rng.last * .8 + s * .2; }
const midiN = m => NOTE[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
function rngEnd() { const r = rng; rng = null; liveOff(); $('#rngBtn').textContent = 'ابدأ الاختبار'; if (r.hi < r.lo) { $('#rngOut').textContent = 'ما سمعت نوتة ثابتة. جرّب مرة ثانية، وثبّت كل نوتة ثانية.'; return; } const c = (r.lo + r.hi) / 2, n = r.hi - r.lo; $('#rngOut').textContent = `مداك من ${midiN(r.lo)} إلى ${midiN(r.hi)}، يعني ${(n / 12).toFixed(1)} أوكتاف. وسط صوتك ${midiN(Math.round(c))}، وأقرب نوع: ${c < 51 ? 'باص' : c < 55 ? 'باريتون' : c < 60 ? 'تينور' : c < 65 ? 'ألتو' : 'سوبرانو'}.`; }
// ---------- export ----------
function wavBlob(b) { const n = b.length, v = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true); const L = b.getChannelData(0), R = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0); for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); } return new Blob([v], { type: 'audio/wav' }); }
