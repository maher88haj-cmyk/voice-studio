'use strict';
// Tracks, transport, recording, effects, stem separation, export and projects.
const COL = { vocal: '#ff7ac6', music: '#9b6bff', vocals: '#ff7ac6', drums: '#ffb057', bass: '#4cc9f0', other: '#8b5cf6', beat: '#ffb057', melody: '#7be08a', mouth: '#f6e05e', tan: '#c9c4d8' };
let tracks = [], tid = 0, uid = 1, P = { on: false, t0: 0, pos: 0 }, proj = { id: 'p' + Date.now(), name: '' }, fxT = null;
const bufId = new WeakMap(), peaksOf = new WeakMap();
const mkBuf = (chs, sr = SR) => { const b = new AudioBuffer({ length: chs[0].length, sampleRate: sr, numberOfChannels: chs.length }); chs.forEach((c, i) => b.copyToChannel(c, i)); return b; };
const tbuf = t => t.proc && t.useProc ? t.proc : t.raw;
const uniq = n => { if (!tracks.some(t => t.name === n)) return n; let i = 2; while (tracks.some(t => t.name === n + ' ' + i)) i++; return n + ' ' + i; };
function addTrack(o, quiet) {
  if (!quiet) snap();
  const t = Object.assign({ id: ++tid, name: 'صوت', kind: 'music', col: COL.music, raw: null, proc: null, useProc: true, vol: 0, pan: 0, mute: false, solo: false, off: 0, bass: 0, treb: 0, rev: 0, revSize: 1.4, echo: 0, loop: false, mic: null, fx: null, info: null, G: null }, o);
  t.name = uniq(t.name); tracks.push(t); changed(true); return t;
}
function projDur() { let d = 0, l = 0; for (const t of tracks) { const b = tbuf(t); if (!b) continue; if (t.loop) l = Math.max(l, b.duration); else d = Math.max(d, t.off + b.duration); } return d || (l ? Math.max(l * 2, l * Math.ceil(16 / l)) : 0); }
const audible = t => !t.mute && (!tracks.some(x => x.solo) || t.solo);

// ---------- graph shared by playback and export ----------
function chain(c, t, dest) {
  const lo = c.createBiquadFilter(), hi = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); lo.type = 'lowshelf'; lo.frequency.value = 200; hi.type = 'highshelf'; hi.frequency.value = 4500;
  lo.connect(hi); hi.connect(g); g.connect(p); p.connect(dest); const n = { lo, hi, g, p, inp: lo };
  if (t.rev > 0) { const cv = c.createConvolver(); cv.normalize = false; cv.buffer = ir(t.revSize, c.sampleRate); n.rg = c.createGain(); p.connect(cv); cv.connect(n.rg); n.rg.connect(dest); }
  if (t.echo > 0) { const d = c.createDelay(1), fb = c.createGain(), s = 60 / S.bpm * .75; d.delayTime.value = Math.min(.9, s); fb.gain.value = .35; n.eg = c.createGain(); p.connect(d); d.connect(fb); fb.connect(d); d.connect(n.eg); n.eg.connect(dest); }
  setChain(n, t); return n;
}
function setChain(n, t) { n.lo.gain.value = t.bass; n.hi.gain.value = t.treb; n.g.gain.value = audible(t) ? dbl(t.vol) : 0; n.p.pan.value = t.pan; if (n.rg) n.rg.gain.value = .8 * t.rev; if (n.eg) n.eg.gain.value = .6 * t.echo; }
function startSrc(c, t, n, when, pos) {
  const b = tbuf(t), s = c.createBufferSource(); s.buffer = b; s.connect(n.inp); const rel = pos - t.off;
  if (t.loop) { s.loop = true; s.loopEnd = b.duration; if (rel >= 0) s.start(when, rel % b.duration); else s.start(when - rel, 0); }
  else if (rel >= b.duration) return null; else if (rel >= 0) s.start(when, rel); else s.start(when - rel, 0);
  return s;
}
// ---------- transport ----------
const posNow = () => P.on ? Math.max(0, P.pos + actx.currentTime - P.t0) : P.pos;
function play(pos, when) {
  halt(); const c = ctx(), w = when || c.currentTime + .06; P = { on: true, t0: w, pos: pos == null ? P.pos : pos };
  for (const t of tracks) { if (!tbuf(t)) continue; t.n = chain(c, t, bus); t.s = startSrc(c, t, t.n, w, P.pos); }
  $('#play').innerHTML = ic('pause'); $('#play').setAttribute('aria-label', 'إيقاف مؤقت');
}
function halt() {
  if (P.on) P.pos = posNow(); P.on = false; for (const t of tracks) { if (t.s) { try { t.s.stop(); } catch (e) { /* not started */ } } if (t.n) { for (const k in t.n) t.n[k].disconnect(); } t.s = t.n = null; }
  $('#play').innerHTML = ic('play'); $('#play').setAttribute('aria-label', 'تشغيل');
}
const replay = () => { if (P.on && !recOn) play(posNow()); };
$('#play').onclick = () => { if (recOn) { stopRec(); return; } if (P.on) { halt(); return; } if (!tracks.length) { toast('ما فيه شي أشغّله. سجّل صوتك أو أضف أغنية.'); return; } stopTan(); stopPrev(); if (P.pos >= projDur() - .05) P.pos = 0; play(); };
$('#toStart').onclick = () => { if (recOn) return; const on = P.on; halt(); P.pos = 0; if (on) play(0); paint(true); };
$('#seek').oninput = e => { if (recOn) return; const p = e.target.value / 1000 * projDur(); if (P.on) play(p); else { P.pos = p; paint(true); } };
let prevSrc = null;
function stopPrev() { if (prevSrc) { try { prevSrc.stop(); } catch (e) { /* ended */ } prevSrc = null; } }
function preview(buf, loop) { const c = ctx(); halt(); stopPrev(); const s = c.createBufferSource(); s.buffer = buf; s.loop = !!loop; s.connect(bus); s.start(); prevSrc = s; s.onended = () => { if (prevSrc === s) prevSrc = null; }; return s; }
function paint(force) {
  const d = projDur(), p = posNow(); if (P.on && !recOn && p >= d) { halt(); P.pos = 0; }
  if (P.on || force) { $('#seek').value = d ? Math.min(1000, p / d * 1000) : 0; $('#time').textContent = fmt(Math.min(p, d || p)) + ' / ' + fmt(d); if (curTab === 'studio') for (const t of tracks) paintWave(t); }
}

// ---------- track list ----------
const ico = { mute: 'كتم', solo: 'لحاله' };
function renderTracks() {
  $('#empty').hidden = !!tracks.length; $('#outRow').hidden = !tracks.length; $('#humFromVoc').hidden = !tracks.some(t => t.kind === 'vocal');
  $('#tracks').replaceChildren(...tracks.map(t => {
    const d = document.createElement('div'); d.className = 'trk'; t.el = d;
    d.innerHTML = `<div class="hd"><i class="dot" style="background:${t.col}"></i><b></b><button data-a="mute">${ico.mute}</button><button data-a="solo">${ico.solo}</button><button data-a="fx">${ic('tune')}تعديل</button></div><canvas></canvas><div class="vol"><span>الصوت</span><input type="range" min="-36" max="9" step="1"><output></output></div>`;
    d.querySelector('b').textContent = t.name; const v = d.querySelector('input'); v.value = t.vol; v.setAttribute('aria-label', 'مستوى ' + t.name);
    v.oninput = () => { t.vol = +v.value; live1(t); trkState(); changed(); };
    d.onclick = e => { const a = e.target.dataset.a; if (a === 'mute' || a === 'solo') { t[a] = !t[a]; live1(); trkState(); changed(); } if (a === 'fx') openFx(t); };
    d.querySelector('canvas').onclick = e => { if (recOn) return; const r = e.target.getBoundingClientRect(), p = (e.clientX - r.left) / r.width * projDur(); if (P.on) play(p); else { P.pos = p; paint(true); } };
    return d;
  })); trkState(); drawWaves();
}
function trkState() { for (const t of tracks) if (t.el) { t.el.classList.toggle('off', !audible(t)); for (const a of ['mute', 'solo']) { const b = t.el.querySelector(`[data-a=${a}]`); b.classList.toggle('on', t[a]); b.setAttribute('aria-pressed', t[a]); } t.el.querySelector('output').textContent = dbf(t.vol); } }
function live1() { for (const t of tracks) if (t.n) setChain(t.n, t); }
function peaks(b) { let p = peaksOf.get(b); if (p) return p; const N = 600, d = b.getChannelData(0), st = d.length / N; p = new Float32Array(N); let m = 0; for (let i = 0; i < N; i++) { let v = 0; const e = Math.min(d.length, Math.floor((i + 1) * st)), h = Math.max(1, Math.floor(st / 200)); for (let j = Math.floor(i * st); j < e; j += h) { const a = Math.abs(d[j]); if (a > v) v = a; } p[i] = v; m = Math.max(m, v); } if (m) for (let i = 0; i < N; i++) p[i] /= m; peaksOf.set(b, p); return p; }
function drawWaves() { drawRuler(); if (curTab === 'studio') for (const t of tracks) { t.wave = null; paintWave(t); } }
// time marks above the tracks
function drawRuler() {
  const cv = $('#ruler'), D = projDur(); cv.hidden = !tracks.length || !D; if (cv.hidden || curTab !== 'studio' || !cv.clientWidth) return;
  const { g, W, H } = sizeCanvas(cv), st = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find(x => x / D * W >= 56) || 1200; g.clearRect(0, 0, W, H); g.font = '11px "IBM Plex Sans Arabic",sans-serif'; g.textBaseline = 'top'; g.textAlign = 'left'; g.direction = 'ltr';
  for (let k = 0; k * st / 5 < D; k++) { const x = k * st / 5 / D * W, big = k % 5 === 0; g.fillStyle = big ? '#6f6687' : '#3a2d52'; g.fillRect(x, big ? 4 : H - 6, 1, H); if (big && x < W - 30) { g.fillStyle = '#b9b3c9'; g.fillText(fmt(k * st / 5), x + 5, 3); } }
}
$('#ruler').onclick = e => { if (recOn) return; const r = e.target.getBoundingClientRect(), p = Math.max(0, (e.clientX - r.left) / r.width) * projDur(); if (P.on) play(p); else { P.pos = p; paint(true); } };
function paintWave(t) {
  const cv = t.el && t.el.querySelector('canvas'), b = tbuf(t), D = projDur(); if (!cv || !b || !D || !cv.clientWidth) return; const { g, W, H } = sizeCanvas(cv);
  if (!t.wave || t.wave.width !== cv.width) { const w = document.createElement('canvas'); w.width = cv.width; w.height = cv.height; const q = w.getContext('2d'), k = cv.width / W; q.scale(k, k); q.fillStyle = t.col; const p = peaks(b); for (let x = 0; x < W; x += 3) { let s = x / W * D - t.off; if (s < 0) continue; if (t.loop) s %= b.duration; if (s >= b.duration) continue; const h = Math.max(1.5, p[Math.min(599, Math.floor(s / b.duration * 600))] * (H - 8)); q.fillRect(x, (H - h) / 2, 2, h); } t.wave = w; }
  g.clearRect(0, 0, W, H); g.drawImage(t.wave, 0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(Math.min(W - 2, posNow() / D * W), 0, 2, H);
}

// ---------- voice clean-up and tuning ----------
function voiceOpts(t) { const f = t.fx, o = {}, prof = S.autoProf ? PROF[t.mic] || {} : {}; for (const x of VFX) o[x] = f.on[x] ? Math.max(0, Math.min(1, f.v[x] + (prof[x] || 0))) : 0; return Object.assign(o, { speed: f.speed, orn: f.orn, eqStyle: f.eqStyle, ivs: SC[S.scale].iv, tonic: S.tonic === 'auto' && songKey != null ? songKey : S.tonic }); }
async function processTrack(t) {
  if (t.busy) { t.again = true; return; } t.busy = true;
  try {
    do {
      t.again = false; const o = voiceOpts(t), x = t.raw.getChannelData(0).slice(), r = await run({ o, x }, [x.buffer]); const nb = mkBuf([r.y]); t.proc = nb; t.useProc = true; if (r.info.tonic != null && songKey == null) { lastTonic = r.info.tonic; tanBuf = null; }
      t.info = r.info; t.G = r.semis ? { semis: r.semis, corr: r.corr, tonic: r.info.tonic, ivs: o.ivs } : null; t.pitchOn = o.pitch > 0;
    } while (t.again); say(curTab === 'sing' ? 'صوتك جاهز.' : 'صوتك جاهز. قارن بين الأصلي والمعدّل من «تعديل».', 'ok');
  } catch (e) { say(e.message, 'err'); }
  t.busy = false; changed(true); replay(); if (fxT === t) openFx(t);
}

// ---------- effects sheet ----------
const CTL = [['denoise', 'تنظيف الضجيج', 'يشيل صوت المكيف والغرفة والشارع'], ['dereverb', 'إزالة صدى الغرفة', 'يخفّف الرجّة اللي تطلع في الغرف الفاضية'], ['deplosive', 'ضربات الهوا', 'يشيل دقّة الهوا على المايك'], ['breath', 'إزالة التنفس', 'يخفض أصوات النفَس بين الجمل'], ['deess', 'تخفيف الصفير', 'يهدّي حروف س و ش الحادة'], ['pitch', 'تصحيح النشاز', 'يسحب النغمة لأقرب نوتة في المقام اللي اخترته'], ['eq', 'تصفية الصوت', 'يوضّح الصوت ويشيل الدمدمة'], ['comp', 'توازن الصوت', 'يقرّب الصوت العالي والواطي من بعض']];
const LIVE = [['pan', 'يمين ويسار', -1, 1, .1, v => Math.abs(v) < .05 ? 'الوسط' : v > 0 ? 'يمين ' + pct(v) : 'يسار ' + pct(-v)], ['off', 'تقديم أو تأخير', -2, 2, .01, v => Math.round(v * 1000) + ' ms'], ['rev', 'صدى', 0, 1, .05, pct], ['revSize', 'حجم المكان', .4, 3.5, .1, v => (+v).toFixed(1) + ' ث'], ['echo', 'ترديد', 0, 1, .05, pct], ['bass', 'البيس', -12, 12, 1, dbf], ['treb', 'الحدّة', -12, 12, 1, dbf]];
const range = (k, label, a, b, st, v, f) => `<div class="sl"><span>${label}</span><output data-o="${k}">${f(v)}</output><input type="range" data-k="${k}" min="${a}" max="${b}" step="${st}" value="${v}" aria-label="${label}"></div>`;
function openFx(t) {
  fxT = t; const f = t.fx, box = $('#fxBody'), adv = box.querySelector('details') && box.querySelector('details').open;
  const offR = ['off', 'تقديم أو تأخير', Math.min(-2, t.off - 2), Math.max(2, t.off + 2), .01, LIVE[1][5]], L = LIVE.map(r => r[0] === 'off' ? offR : r);
  box.innerHTML = `<h2></h2><label class="f">الاسم<input type="text" data-k="name" maxlength="40"></label>` + (f ? `
   <h3 class="mt">شكل الصوت</h3><div class="chips">${Object.entries(PRESETS).map(([k, [n]]) => `<button data-p="${k}" class="${f.preset === k ? 'on' : ''}">${n}</button>`).join('')}</div>
   ${t.proc ? `<div class="seg"><button data-ab="0" class="${t.useProc ? '' : 'on'}">الأصلي</button><button data-ab="1" class="${t.useProc ? 'on' : ''}">المعدّل</button></div><div class="fig"><canvas id="graph" aria-label="منحنى النغمة قبل التصحيح وبعده"></canvas></div><div class="legend"><span><i style="background:#b9b3c9"></i>كما غنّيته</span><span><i style="background:#ff7ac6"></i>بعد التصحيح</span><span><i style="background:#b79bff"></i>نوتات المقام</span></div><div class="info" id="info"></div>` : ''}
   <div class="two mt"><label class="f">المقام أو الراغ<select data-g="scale">${scaleOpts}</select></label><label class="f">النغمة الأساسية<select data-g="tonic">${tonicOpts}</select></label></div>
   <details${adv ? ' open' : ''}><summary>تحكم متقدم</summary>${CTL.map(([k, n, d]) => `<div class="ctl${f.on[k] ? '' : ' off'}"><header><h3>${n}</h3><label class="sw"><input type="checkbox" data-on="${k}" ${f.on[k] ? 'checked' : ''} aria-label="${n}"><i></i></label></header><p class="d">${d}</p><div class="bd">${range('v.' + k, k === 'pitch' ? 'الشدة' : 'القوة', .05, 1, .05, f.v[k], pct)}${k === 'pitch' ? range('speed', 'طبيعي ← روبوتي', 0, 1, .05, f.speed, pct) + `<label class="chk"><input type="checkbox" data-orn ${f.orn ? 'checked' : ''}>حافظ على الميند والزخارف</label>` : k === 'eq' ? `<select data-eq aria-label="نوع التصفية"><option value="natural">طبيعي</option><option value="warm">دافئ</option><option value="bright">لامع</option></select>` : ''}</div></div>`).join('')}</details>
   <button class="apply${t.stale ? ' dirty' : ''}" data-apply>${t.proc ? 'طبّق التعديلات' : 'نظّف وصحّح صوتي'}</button>` : '') + `
   ${toolsHtml(t)}<h3 class="mt">المكان والمؤثرات</h3><div class="bd">${L.map(([k, n, a, b, s, fm]) => range(k, n, a, b, s, t[k], fm)).join('')}</div>
   <label class="chk"><input type="checkbox" data-loop ${t.loop ? 'checked' : ''}>كرّر المسار لين تخلص الأغنية</label>
   <div class="row mt">${f ? '' : '<button data-do="voice">عالجه كغناء</button>'}${t.kind === 'music' ? '<button data-do="split">افصل الأصوات</button>' : ''}<button data-do="dup">انسخ المسار</button><button class="danger" data-do="del">احذف المسار</button></div>`;
  box.querySelector('h2').textContent = t.name; box.querySelector('[data-k=name]').value = t.name;
  if (f) { box.querySelector('[data-g=scale]').value = S.scale; box.querySelector('[data-g=tonic]').value = String(S.tonic); box.querySelector('[data-eq]').value = f.eqStyle; }
  if (!$('#fxSheet').open) $('#fxSheet').showModal(); if (t.proc) { showInfo(t); requestAnimationFrame(() => drawGraph(t)); }
}
$('#fxSheet').addEventListener('close', () => { fxT = null; });
const stale = () => { fxT.stale = true; const b = $('#fxBody [data-apply]'); if (b) b.classList.add('dirty'); };
$('#fxBody').addEventListener('input', e => {
  const el = e.target, k = el.dataset.k, t = fxT; if (!t) return;
  if (k === 'name') { t.name = el.value.trim() || 'صوت'; $('#fxBody h2').textContent = t.name; renderTracks(); changed(); return; }
  if (el.dataset.g) { const v = el.value; S[el.dataset.g] = el.dataset.g === 'tonic' && v !== 'auto' ? +v : v; scaleChanged(); stale(); return; }
  if (el.dataset.on) { t.fx.on[el.dataset.on] = el.checked; el.closest('.ctl').classList.toggle('off', !el.checked); t.fx.preset = ''; stale(); return; }
  if ('orn' in el.dataset) { t.fx.orn = el.checked; stale(); return; } if ('eq' in el.dataset) { t.fx.eqStyle = el.value; stale(); return; }
  if ('loop' in el.dataset) { t.loop = el.checked; changed(true); replay(); return; }
  if (!k) return; const v = +el.value, out = $(`#fxBody [data-o="${k}"]`);
  if (k.startsWith('v.')) { t.fx.v[k.slice(2)] = v; t.fx.preset = ''; out.textContent = pct(v); stale(); } else if (k === 'speed') { t.fx.speed = v; out.textContent = pct(v); stale(); }
  else { const had = [t.rev > 0, t.echo > 0].join(); t[k] = v; out.textContent = LIVE.find(r => r[0] === k)[5](v); if ([t.rev > 0, t.echo > 0].join() !== had || k === 'revSize' || k === 'off') { clearTimeout(t.rt); t.rt = setTimeout(replay, 250); } else live1(); if (k === 'off') { t.wave = null; drawWaves(); } changed(); }
});
$('#fxBody').addEventListener('click', async e => {
  const b = e.target.closest('button'), t = fxT; if (!b || !t) return;
  if (b.dataset.p) { t.fx = fxOf(b.dataset.p); S.voice = fxOf(b.dataset.p); save(); const p = PRESETS[b.dataset.p][1]; t.rev = p.reverb; t.revSize = p.size; t.stale = false; openFx(t); processTrack(t); return; }
  if (b.dataset.ab) { t.useProc = b.dataset.ab === '1'; $$('#fxBody [data-ab]').forEach(x => x.classList.toggle('on', x === b)); t.wave = null; if (P.on) replay(); else play(P.pos); changed(); return; }
  if ('apply' in b.dataset) { t.stale = false; b.classList.remove('dirty'); processTrack(t); return; }
  if (b.dataset.do === 'del') { if (b.dataset.sure) { snap(); halt(); tracks = tracks.filter(x => x !== t); if (t.isSong) songKey = tracks.some(x => x.isSong) ? songKey : null; $('#fxSheet').close(); changed(true); } else { b.dataset.sure = 1; b.textContent = 'متأكد؟ اضغط مرة ثانية'; } }
  if (b.dataset.do === 'dup') { const { id, el, n, s, wave, busy, ...c } = t; addTrack({ ...c, fx: t.fx && JSON.parse(JSON.stringify(t.fx)) }); $('#fxSheet').close(); }
  if (b.dataset.do === 'voice') { t.fx = JSON.parse(JSON.stringify(S.voice)); t.kind = 'vocal'; t.mic = S.upType; t.stereo = t.raw; t.raw = mono(t.raw); openFx(t); processTrack(t); }
  if (b.dataset.do === 'split') { $('#fxSheet').close(); askSong(t.raw, t.name, t); }
});
function showInfo(t) { const i = t.info || {}, L = []; if (i.plosives) L.push(`شلت ${i.plosives} ضربة هوا`); if (i.br) L.push(`خفضت ${i.br} نفَس`); if (i.tonic != null) L.push(`${SC[S.scale].t} على سا = ${NOTE[i.tonic]}${i.auto ? ' (تلقائي)' : ''}` + (i.cents != null ? `، متوسط التصحيح ${i.cents} سنت` : '')); if (i.glides) L.push(`تركت ${i.glides} انزلاقة وزخرفة بدون تصحيح`); if (i.voiced != null && i.voiced < 15) L.push('ما قدرت أتتبع النغمة بوضوح. جرّب تسجيل أنظف وأعلى.'); $('#info').replaceChildren(...L.map(x => { const d = document.createElement('div'); d.textContent = x; return d; })); }
function drawGraph(t) {
  const cv = $('#graph'); if (!cv) return; const { g, W, H } = sizeCanvas(cv); if (!W) return; g.clearRect(0, 0, W, H); g.font = '13px "IBM Plex Sans Arabic",sans-serif'; const vals = t.G ? [...t.G.semis].filter(v => !isNaN(v)).sort((a, b) => a - b) : [];
  if (vals.length < 5) { g.fillStyle = '#b9b3c9'; g.textAlign = 'center'; g.fillText(t.G ? 'ما لقيت نغمة واضحة في التسجيل' : 'طبّق التعديلات عشان يطلع المنحنى', W / 2, H / 2); return; }
  const { semis, corr, tonic, ivs } = t.G, n = semis.length; let lo = vals[Math.floor(vals.length * .02)] - 1.5, hi = vals[Math.floor(vals.length * .98)] + 1.5; if (hi - lo < 8) { const m = (hi + lo) / 2; lo = m - 4; hi = m + 4; }
  const X = i => 40 + i / (n - 1) * (W - 50), Y = s => 10 + (hi - s) / (hi - lo) * (H - 20); g.textBaseline = 'middle'; g.textAlign = 'left';
  for (let o = Math.floor((lo - tonic) / 12) - 1; o <= Math.ceil((hi - tonic) / 12); o++) for (const iv of ivs) { const s = tonic + 12 * o + iv; if (s < lo || s > hi) continue; g.strokeStyle = iv === 0 ? 'rgba(183,155,255,.75)' : 'rgba(183,155,255,.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(40, Y(s)); g.lineTo(W - 10, Y(s)); g.stroke(); if (ivs.length <= 8 || iv === 0) { g.fillStyle = iv === 0 ? '#b79bff' : '#b9b3c9'; g.fillText(sarLabel(iv, 0), 6, Y(s)); } }
  const st = Math.max(1, Math.floor(n / W / 2)), line = (fn, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let pen = false; for (let i = 0; i < n; i += st) { const v = fn(i); if (isNaN(v)) { pen = false; continue; } if (pen) g.lineTo(X(i), Y(v)); else { g.moveTo(X(i), Y(v)); pen = true; } } g.stroke(); };
  line(i => semis[i], 'rgba(185,179,201,.8)', 1.5); if (t.pitchOn) line(i => semis[i] + corr[i], '#ff7ac6', 2.4);
}

// ---------- adding sounds ----------
const mono = b => { if (b.numberOfChannels === 1) return b; const L = b.getChannelData(0), R = b.getChannelData(1), m = new Float32Array(L.length); for (let i = 0; i < m.length; i++) m[i] = (L[i] + R[i]) / 2; return mkBuf([m]); };
const stereo = b => [b.getChannelData(0).slice(), b.getChannelData(b.numberOfChannels > 1 ? 1 : 0).slice()];
const base = f => f.name.replace(/\.[^.]+$/, '').slice(0, 40);
async function readFile(f) { say('أقرأ الملف…', 'busy'); const b = await decode(f); if (b.duration > 480) throw new Error('الملف طويل، الحد ٨ دقائق'); say(''); return b; }
const songPick = document.createElement('input'); songPick.type = 'file'; songPick.accept = 'audio/*,video/*'; songPick.id = 'songFile'; songPick.hidden = true; document.body.append(songPick);
songPick.onchange = async () => { const f = songPick.files[0]; songPick.value = ''; if (f) try { askSong(await readFile(f), base(f)); } catch (e) { say(e.message, 'err'); } };
$('#addFile').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; for (const f of fs) try { const b = await readFile(f); addTrack({ name: base(f), raw: b }); say('انضاف الصوت.', 'ok'); } catch (err) { say(err.message, 'err'); } };
$('#vocFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { const b = mono(await readFile(f)); if (b.duration < 1) throw new Error('التسجيل قصير جداً'); addVocal(b, base(f), S.upType, 0); } catch (err) { say(err.message, 'err'); } };
$('#demoBtn').onclick = () => addVocal(mkBuf([demo()]), 'صوت تجريبي', 'phone', 0);
function addVocal(raw, name, mic, off) { const pr = PRESETS[S.voice.preset] ? PRESETS[S.voice.preset][1] : PRESETS.hindi[1], t = addTrack({ name, kind: 'vocal', col: COL.vocal, raw, mic, off, fx: JSON.parse(JSON.stringify(S.voice)), rev: pr.reverb, revSize: pr.size }); if (S.autoFx) processTrack(t); else say('انحفظ التسجيل.', 'ok'); return t; }

// ---------- song: vocal removal and stems ----------
let song = null, stemW = null;
const QN = { fast: 'يحمّل ٧٩ ميجا أول مرة بس. أغنية ٤ دقايق تاخذ من دقيقة إلى كم دقيقة حسب جوالك.', high: 'أنقى، بس يحمّل ١٨٠ ميجا أول مرة ويحتاج جوال قوي ووقت أطول بكثير. الأفضل تسويها من اللابتوب.' };
const qSync = () => { $$('#qSeg button').forEach(b => b.classList.toggle('on', b.dataset.q === S.q)); $('#qNote').textContent = QN[S.q]; };
$('#qSeg').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { S.q = b.dataset.q; save(); qSync(); } }; qSync();
function askSong(buf, name, from) { song = { buf, name, from }; $('#songFileName').textContent = '♪ ' + name + ' · ' + fmt(buf.duration); $('#songSheet').showModal(); }
$('#songSheet .opts').onclick = async e => {
  const b = e.target.closest('[data-s]'); if (!b || !song) return; const { buf, name, from } = song, how = b.dataset.s; song = null; $('#songSheet').close(); if (location.hash !== '#studio') location.hash = '#studio';
  if (stemW) { say('فيه أغنية ثانية تنفصل الحين. انتظرها تخلص.', 'err'); return; }
  try {
    const m = mono(buf).getChannelData(0).slice(), k = (await run({ job: 'key', x: m }, [m.buffer])).key;
    if (how === 'full') addSong({ name, raw: buf }, from);
    else if (how === 'light') { const [L, R] = stereo(buf); const r = await run({ job: 'karaoke', L, R, amt: .9 }, [L.buffer, R.buffer]); if (r.mono) { addSong({ name, raw: buf }, from); throw new Error('الأغنية مونو، والتخفيف البسيط ما ينفع معها. جرّب «شيل صوت المغني».'); } addSong({ name: name + ' (موسيقى)', raw: mkBuf([r.L, r.R]) }, from); }
    else { const [L, R] = stereo(buf), r = await separate(L, R, how === 'four' ? 4 : 2), T = { vocals: 'صوت المغني', music: 'الموسيقى', drums: 'الطبول', bass: 'البيس', other: 'الآلات' }; r.stems.forEach((s, i) => { if (s.name === 'bass') { for (let j = 0; j < s.L.length; j++) s.L[j] = (s.L[j] + s.R[j]) / 2; } addSong({ name: T[s.name], col: COL[s.name], raw: mkBuf(s.name === 'bass' ? [s.L] : [s.L, s.R]), mute: s.name === 'vocals', kind: 'stem' }, i ? null : from); s.L = s.R = null; }); }
    songKey = k.t; tanBuf = null; buildNotes(); if (!proj.name) { proj.name = name; projLabel(); } say(`جاهزة. مفتاح الأغنية تقريباً ${NOTE[k.t]} ${k.m === 'maj' ? 'ماجور' : 'مينور'}. اضغط الزر الأحمر وغنّ.`, 'ok'); changed(true);
  } catch (err) { say(err.message, 'err'); }
};
function addSong(o, from) { if (from) tracks = tracks.filter(x => x !== from); halt(); addTrack(Object.assign({ isSong: true, vol: -4, off: from ? from.off : 0 }, o)); }
function separate(L, R, want) {
  return new Promise((res, rej) => {
    let lock = null; if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { lock = l; }).catch(() => {});
    const end = f => { if (stemW) stemW.terminate(); stemW = null; if (lock) lock.release().catch(() => {}); $('#stemStop').hidden = true; f(); };
    stemW = new Worker('stems.js'); $('#stemStop').hidden = false; $('#stemStop').onclick = () => end(() => rej(new Error('وقّفت الفصل.')));
    stemW.onmessage = e => { const d = e.data; if (d.type === 'p') say(d.msg, 'busy'); else if (d.type === 'err') end(() => rej(new Error(d.msg))); else end(() => res(d)); };
    stemW.onerror = () => end(() => rej(new Error('ما قدرت أشغّل الفصل على هذا الجهاز. جرّب «تخفيف بسيط للمغني».')));
    say('أجهّز الفصل…', 'busy'); stemW.postMessage({ L, R, mode: S.q, want }, [L.buffer, R.buffer]);
  });
}
{ const b = document.createElement('button'); b.id = 'stemStop'; b.textContent = 'وقّف الفصل'; b.hidden = true; $('#tracks').before(b); }

// ---------- recording ----------
let recOn = false, recM = null, starting = false, recTimer = null;
const MIME = () => ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
// opts: {count: beats, len: seconds or 0, backing: play tracks, metro: click through the take, done(buf)}
async function record(o) { try { await recordRun(o); } catch (e) { starting = recOn = false; clearInterval(recTimer); document.body.classList.remove('recing'); if (recM && recM.state !== 'inactive') { recM.onstop = null; recM.stop(); recM.stream.getTracks().forEach(t => t.stop()); } halt(); liveOff(); $('#recBtn').classList.remove('on'); $('#countdown').hidden = true; say('ما قدرت أبدأ التسجيل: ' + e.message, 'err'); } }
async function recordRun(o) {
  if (recOn || starting) return; starting = true; const c = ctx(); halt(); stopPrev(); if (live.on) liveOff(); let st;
  try { st = await getMic(); } catch (e) { say(micMsg(e), 'err'); starting = false; return; }
  const mime = MIME(), chunks = [], nodes = [], bt = 60 / S.bpm, C = o.count * bt, from = o.from || 0; recM = new MediaRecorder(st, mime ? { mimeType: mime, audioBitsPerSecond: 192000 } : {});
  recM.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const started = new Promise(r => { recM.onstart = r; }); recM.start(250); const t0 = c.currentTime + .02; await Promise.race([started, sleep(400)]);
  const back = o.backing && tracks.some(t => tbuf(t) && audible(t)), heard = back || o.metro || S.metro || !!tanSrc;
  const lead = .12 + Math.max(0, c.currentTime - t0), go = t0 + lead + C; for (let i = 0; i < o.count; i++) nodes.push(click(go - C + i * bt, i % 4 === 0)); if (S.metro && !o.len) { const L = Math.round(4 * bt * SR), d = new Float32Array(L); for (let k = 0; k < 4; k++) for (let i = 0; i < 1800; i++) d[Math.round(k * bt * SR) + i] = .35 * Math.sin(2 * Math.PI * (k ? 1000 : 1500) * i / SR) * Math.exp(-i / 350); const s = c.createBufferSource(); s.buffer = mkBuf([d]); s.loop = true; s.connect(bus); s.start(go); nodes.push(s); } if (o.metro) for (let i = 0; i < Math.round(o.len / bt); i++) nodes.push(click(go + i * bt, i % 4 === 0));
  if (back) play(from, go); else { P = { on: true, t0: go, pos: from }; }
  recM.onstop = async () => {
    clearInterval(recTimer); document.body.classList.remove('recing'); nodes.forEach(n => { try { n.stop(); } catch (e) { /* done */ } }); halt(); P.pos = from; recOn = false; liveOff(); st.getTracks().forEach(t => t.stop()); $('#recBtn').classList.remove('on'); $('#recBtn').setAttribute('aria-label', 'سجّل صوتك'); $('#miniWrap').hidden = true; lyrShow(false); $('#countdown').hidden = true; paint(true); if (o.skip && o.skip()) return;
    try {
      say('أجهّز التسجيل…', 'busy'); const b = mono(await decode(new Blob(chunks, { type: recM.mimeType || 'audio/webm' }))), cut = Math.max(0, Math.round((lead + C + (heard ? latencyMs() / 1000 : 0)) * SR)), all = b.getChannelData(0); let x = all.slice(cut);
      if (o.len) { const n = Math.round(o.len * SR), y = new Float32Array(n); y.set(x.subarray(0, n)); x = y; } if (x.length < SR * .5) throw new Error('التسجيل قصير جداً. جرّب مرة ثانية.'); let pk = 0; for (let i = 0; i < x.length; i += 3) pk = Math.max(pk, Math.abs(x[i])); if (pk < .003) throw new Error('ما وصلني صوت من المايك. تأكد من المايك المختار في «الأجهزة».'); say(''); await o.done(mkBuf([x]));
    } catch (e) { say(e.message, 'err'); }
  };
  recOn = true; starting = false; document.body.classList.add('recing'); $('#recBtn').classList.add('on'); $('#recBtn').setAttribute('aria-label', 'وقّف التسجيل'); say(o.msg || 'يسجّل… اضغط الزر الأحمر مرة ثانية للإيقاف');
  try { await liveOn(st); } catch (e) { /* meter only */ } $('#miniWrap').hidden = !(S.showLad && o.ladder); lyrShow(o.ladder);
  recTimer = setInterval(() => { const s = actx.currentTime - go, cd = $('#countdown'); cd.hidden = s >= 0 || !o.count; if (s < 0) cd.textContent = String(Math.min(o.count, Math.floor((s + C) / bt) + 1)); $('#time').textContent = fmt(Math.max(0, from + s)); if (o.len && s > o.len + .35 + latencyMs() / 1000) stopRec(); if (s > 480) stopRec(); }, 60);
}
function stopRec() { if (recM && recM.state === 'recording') recM.stop(); }
$('#recBtn').onclick = () => { if (recOn) { stopRec(); return; } const from = P.pos >= projDur() - .05 ? 0 : P.pos; record({ count: S.countIn ? 4 : 0, len: 0, backing: true, from, ladder: true, done: b => { addVocal(b, 'صوتي', curMic ? curMic.type : 'phone', from); if (curTab !== 'studio') location.hash = '#studio'; } }); };

// ---------- mixdown ----------
async function mixdown() {
  const d = projDur(), tail = tracks.some(t => audible(t) && (t.rev > 0 || t.echo > 0)) ? 2 : .2, c = new OfflineAudioContext(2, Math.ceil((d + tail) * SR), SR), m = c.createGain(); m.connect(c.destination);
  for (const t of tracks) { if (!tbuf(t) || !audible(t)) continue; const s = startSrc(c, t, chain(c, t, m), 0, 0); if (s && t.loop) s.stop(d); } if (tail > 1) { m.gain.setValueAtTime(1, d + tail - .4); m.gain.linearRampToValueAtTime(0, d + tail); }
  const b = await c.startRendering(); b.lufs = master(b, +$('#loud').value); return b;
}
$('#dl').onclick = async () => {
  const btn = $('#dl'); btn.disabled = true; halt();
  try { $('#dlMsg').textContent = 'أمزج الأغنية…'; await sleep(30); const wav = $('#fmtSel').value === 'wav', b = await mixdown(), f = wav ? wavBlob(b) : await encode(b), n = (proj.name || tr('اغنيتي')).replace(/[\\/:*?"<>|]/g, '-') + (wav ? '.wav' : '.mp3'); saveBlob(f, n); $('#dlMsg').textContent = `تم. تلقاها في «التنزيلات» باسم ${n}`; } catch (e) { $('#dlMsg').textContent = e.message; } btn.disabled = false;
};

// ---------- projects, kept on the phone ----------
let dbp = null; const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('vs-studio', 1); r.onupgradeneeded = () => { for (const s of ['proj', 'pcm', 'kv']) r.result.createObjectStore(s); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const idb = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const tx = d.transaction(store, mode), q = fn(tx.objectStore(store)); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error || new Error('storage')); }); };
const META = ['name', 'kind', 'col', 'useProc', 'vol', 'pan', 'mute', 'solo', 'off', 'bass', 'treb', 'rev', 'revSize', 'echo', 'loop', 'mic', 'fx', 'info', 'G', 'pitchOn', 'isSong', 'role'];
async function putBuf(b) { if (!b) return null; let id = bufId.get(b); if (id) return id; id = 'b' + Date.now().toString(36) + (uid++).toString(36); const ch = [...Array(b.numberOfChannels).keys()].map(c => { const d = b.getChannelData(c), o = new Int16Array(d.length); for (let i = 0; i < o.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(d[i] * 24000))); return o; }); await idb('pcm', 'readwrite', s => s.put({ sr: b.sampleRate, ch }, id)); bufId.set(b, id); return id; }
async function getBuf(id) { if (!id) return null; const r = await idb('pcm', 'readonly', s => s.get(id)); if (!r) return null; const b = mkBuf(r.ch.map(o => { const d = new Float32Array(o.length); for (let i = 0; i < d.length; i++) d[i] = o[i] / 24000; return d; }), r.sr); bufId.set(b, id); return b; }
let saving = Promise.resolve(), saveT = null;
function saveProj(named) {
  const p = proj, list = [...tracks]; return saving = saving.catch(() => {}).then(async () => {
    const out = []; for (const t of list) { const m = {}; for (const k of META) m[k] = t[k]; m.raw = await putBuf(t.raw); m.proc = await putBuf(t.proc); out.push(m); }
    const old = await idb('proj', 'readonly', s => s.get(p.id)); if (named) p.kept = true; await idb('proj', 'readwrite', s => s.put({ id: p.id, name: p.name, kept: p.kept || !!(old && old.kept), at: Date.now(), tracks: out, songKey, lyrics: p.lyrics || '', kar: p.kar || null, scale: S.scale, tonic: S.tonic, bpm: S.bpm }, p.id)); await idb('kv', 'readwrite', s => s.put(p.id, 'last'));
  });
}
async function sweep() { const all = await idb('proj', 'readonly', s => s.getAll()), used = new Set(all.flatMap(p => p.tracks.flatMap(t => [t.raw, t.proc]))), keys = await idb('pcm', 'readonly', s => s.getAllKeys()); await idb('pcm', 'readwrite', s => { keys.forEach(k => { if (!used.has(k)) s.delete(k); }); }); }
function changed(full) { if (full) { renderTracks(); paint(true); } clearTimeout(saveT); saveT = setTimeout(() => { if (recOn) { changed(); return; } saveProj().catch(() => toast('مساحة الجوال ما كفّت لحفظ المشروع.')); }, 1500); }
const projLabel = () => { $('#projName').textContent = proj.name || 'مشروع جديد'; };
async function loadProj(id) {
  const p = await idb('proj', 'readonly', s => s.get(id)); if (!p) return; halt(); say('أفتح المشروع…', 'busy'); const list = []; for (const m of p.tracks) { const t = { ...m, id: ++tid, raw: await getBuf(m.raw), proc: await getBuf(m.proc) }; if (t.raw) list.push(t); }
  tracks = list; proj = { id: p.id, name: p.name, kept: p.kept, lyrics: p.lyrics || '', kar: p.kar || null }; lyrLoad(); undoS.length = 0; $('#undo').disabled = true; songKey = p.songKey == null ? null : p.songKey; if (SC[p.scale]) S.scale = p.scale; S.tonic = p.tonic; S.bpm = p.bpm || 90; P.pos = 0; scaleChanged(); projLabel(); renderTracks(); paint(true); say(''); await idb('kv', 'readwrite', s => s.put(id, 'last'));
}
function newProj() { halt(); tracks = []; songKey = lastTonic = null; proj = { id: 'p' + Date.now(), name: '' }; lyrLoad(); undoS.length = 0; $('#undo').disabled = true; P.pos = 0; tanBuf = null; projLabel(); renderTracks(); paint(true); idb('kv', 'readwrite', s => s.put(proj.id, 'last')).catch(() => {}); }
async function listProj() {
  $('#pName').value = proj.name; const all = (await idb('proj', 'readonly', s => s.getAll())).filter(p => p.tracks.length).sort((a, b) => b.at - a.at);
  $('#pList').replaceChildren(...all.map(p => { const d = document.createElement('div'); d.className = 'mic'; const tx = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'); b.textContent = p.name || 'بدون اسم'; sm.textContent = new Date(p.at).toLocaleDateString(LX.date(), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); sm.dir = LX.on ? 'ltr' : 'rtl'; tx.append(b, sm); const o = document.createElement('button'), x = document.createElement('button'); o.textContent = p.id === proj.id ? 'مفتوح' : 'افتح'; o.disabled = p.id === proj.id; o.style.marginInlineStart = 'auto'; o.onclick = async () => { clearTimeout(saveT); if (tracks.length) await saveProj().catch(() => {}); await loadProj(p.id); $('#projSheet').close(); location.hash = '#studio'; }; x.textContent = 'احذف'; x.className = 'danger'; x.onclick = async () => { if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'متأكد؟'; return; } clearTimeout(saveT); await saving.catch(() => {}); await idb('proj', 'readwrite', s => s.delete(p.id)); if (p.id === proj.id) newProj(); saving = saving.catch(() => {}).then(sweep); await saving; listProj(); }; d.append(tx, o, x); return d; }));
}
$('#pSave').onclick = async () => { proj.name = $('#pName').value.trim() || proj.name || 'أغنيتي'; projLabel(); try { await saveProj(true); toast('انحفظ «' + proj.name + '»'); listProj(); } catch (e) { toast('ما قدرت أحفظ. المساحة ما تكفي.'); } };
$('#pNew').onclick = async () => { clearTimeout(saveT); if (tracks.length) await saveProj().catch(() => {}); newProj(); $('#projSheet').close(); };
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a) return; if (a.dataset.act === 'song') songPick.click(); if (a.dataset.act === 'proj') { $('#projSheet').showModal(); listProj().catch(() => { $('#pList').textContent = 'المتصفح ما سمح بالحفظ.'; }); } });
$('#addTan').onclick = () => { addTrack({ name: 'تانبورا', kind: 'tan', col: COL.tan, raw: getTan(), loop: true, vol: S.tanVol }); toast('انضافت التانبورا في الاستوديو.'); };
