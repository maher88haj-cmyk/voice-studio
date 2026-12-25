'use strict';
// Core: settings, audio context, devices, live pitch, practice, loudness and MP3.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SR = 44100;
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map(n => '⁦' + n + '⁩');
const SARGAM = ['Sa', 're', 'Re', 'ga', 'Ga', 'ma', 'Ma′', 'Pa', 'dha', 'Dha', 'ni', 'Ni'];
const SCALES = [
  ['هندي (راغات)', [['yaman', 'يمن (Yaman)', [0, 2, 4, 6, 7, 9, 11]], ['bhairav', 'بهيرو (Bhairav)', [0, 1, 4, 5, 7, 8, 11]], ['bhairavi', 'بهيرفي (Bhairavi)', [0, 1, 3, 5, 7, 8, 10]], ['kafi', 'كافي (Kafi)', [0, 2, 3, 5, 7, 9, 10]], ['khamaj', 'خماج (Khamaj)', [0, 2, 4, 5, 7, 9, 10, 11]], ['des', 'ديس (Des)', [0, 2, 4, 5, 7, 9, 10, 11]], ['bilawal', 'بيلاول (Bilawal)', [0, 2, 4, 5, 7, 9, 11]], ['asavari', 'آساوري / درباري', [0, 2, 3, 5, 7, 8, 10]], ['todi', 'تودي (Todi)', [0, 1, 3, 6, 7, 8, 11]], ['purvi', 'بورفي (Purvi)', [0, 1, 4, 6, 7, 8, 11]], ['marwa', 'مارْوا (Marwa)', [0, 1, 4, 6, 9, 11]], ['bhupali', 'بوبالي (Bhupali)', [0, 2, 4, 7, 9]], ['durga', 'دورغا (Durga)', [0, 2, 5, 7, 9]], ['malkauns', 'مالكونس (Malkauns)', [0, 3, 5, 8, 10]]]],
  ['مقامات عربية', [['rast', 'راست', [0, 2, 3.5, 5, 7, 9, 10.5]], ['bayati', 'بياتي', [0, 1.5, 3, 5, 7, 8, 10]], ['hijaz', 'حجاز', [0, 1, 4, 5, 7, 8, 10]], ['kurd', 'كرد', [0, 1, 3, 5, 7, 8, 10]], ['ajam', 'عجم (ماجور)', [0, 2, 4, 5, 7, 9, 11]], ['nahawand', 'نهاوند (مينور)', [0, 2, 3, 5, 7, 8, 10]]]],
  ['عام', [['chromatic', 'كل النوتات (كروماتيك)', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]]]]];
const SC = {}; for (const [, l] of SCALES) for (const [k, t, iv] of l) SC[k] = { t, iv };
const FX = ['denoise', 'dereverb', 'deplosive', 'breath', 'deess', 'pitch', 'eq', 'comp', 'reverb'];
const PRESETS = {
  hindi: ['هندي', { denoise: .4, dereverb: .4, deplosive: .6, breath: .6, deess: .5, pitch: .3, speed: .1, orn: true, eq: .5, eqStyle: 'warm', comp: .5, reverb: .25, size: 1.6 }],
  natural: ['طبيعي', { denoise: .4, dereverb: .3, deplosive: .5, breath: .6, deess: .4, pitch: .4, speed: .2, orn: false, eq: .4, eqStyle: 'natural', comp: .4, reverb: .1, size: 1.2 }],
  studio: ['استوديو', { denoise: .6, dereverb: .5, deplosive: .7, breath: .8, deess: .6, pitch: .7, speed: .4, orn: false, eq: .6, eqStyle: 'natural', comp: .6, reverb: .2, size: 1 }],
  stage: ['مسرح', { denoise: .4, dereverb: .3, deplosive: .5, breath: .5, deess: .5, pitch: .5, speed: .3, orn: false, eq: .5, eqStyle: 'bright', comp: .5, reverb: .45, size: 2.2 }],
  clean: ['تنظيف بس', { denoise: .6, dereverb: .5, deplosive: .7, breath: .8, deess: .5, pitch: 0, speed: .2, orn: false, eq: 0, eqStyle: 'natural', comp: 0, reverb: 0, size: 1.2 }],
};
const PROF = { phone: { denoise: .1, dereverb: .15 }, wired: { deplosive: .2, dereverb: .05 }, usb: { denoise: -.1, dereverb: -.1 }, bt: { denoise: .2, dereverb: .1 } };
const TYPE = { phone: 'مايك الجوال', wired: 'سماعة سلكية', usb: 'مايك USB خارجي', bt: 'سماعة بلوتوث' };

const VFX = FX.filter(f => f !== 'reverb');
// ---------- settings ----------
const S = { scale: 'chromatic', tonic: 'auto', oct: 0, tanVol: -12, micId: '', latency: null, autoProf: true, upType: 'phone', countIn: true, metro: false, showLad: true, autoFx: true, best: {}, bpm: 90, pack: 'base', q: 'fast', uname: 'مهيار', look: {}, voice: null };
function fxOf(k) { const p = PRESETS[k][1], f = { preset: k, on: {}, v: {}, speed: p.speed, orn: p.orn, eqStyle: p.eqStyle }; for (const x of VFX) { f.on[x] = p[x] > 0; f.v[x] = p[x] || PRESETS.natural[1][x] || .4; } return f; }
try { const sv = JSON.parse(localStorage.getItem('vs-app') || 'null'); if (sv) for (const k in S) if (sv[k] !== undefined) S[k] = sv[k]; } catch (e) { /* storage blocked */ }
S.look = Object.assign({ style: 'dj', shape: 'square', pal: 'violet', amp: 1, spin: .6, size: 1 }, S.look);
if (!S.voice || !S.voice.on) S.voice = fxOf('hindi');
if (S.uname === 'ماهر') S.uname = 'مهيار'; // name changed by the owner
if (!SC[S.scale]) S.scale = 'chromatic';
const save = () => { try { localStorage.setItem('vs-app', JSON.stringify(S)); } catch (e) { /* ignore */ } };
const pct = v => Math.round(v * 100) + '٪', dbf = v => (v > 0 ? '+' : '') + v + ' dB', msf = v => v + ' ms';
const fmt = s => (s < 0 ? '-' : '') + Math.floor(Math.abs(s) / 60) + ':' + String(Math.floor(Math.abs(s) % 60)).padStart(2, '0');
const dbl = d => 10 ** (d / 20);
let toastT = null;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3500); }
const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
let sayT = 0;
function say(m, k = '', el = '#status') { const s = $(el); s.textContent = m; s.className = 'status ' + k; if (el === '#status') { clearTimeout(sayT); if (k === 'ok') sayT = setTimeout(() => { s.textContent = ''; }, 8000); const q = $('#djMsg'); for (const x of [q, $('#kMsg')]) { x.textContent = m; x.className = 'status ' + k; } } }

// ---------- worker (one job at a time) ----------
const worker = new Worker('engine.js');
let job = null, lane = Promise.resolve();
worker.onmessage = e => { const d = e.data; if (d.type === 'p') { say(d.msg, 'busy'); return; } const j = job; job = null; if (!j) return; if (d.type === 'err') j.rej(new Error(d.msg)); else j.res(d); };
worker.onerror = e => { const j = job; job = null; if (j) j.rej(new Error('صار خطأ في المعالجة: ' + (e.message || ''))); };
function run(msg, tr) { const p = lane.then(() => new Promise((res, rej) => { job = { res, rej }; worker.postMessage(msg, tr || []); })); lane = p.catch(() => {}); return p; }

const scaleOpts = SCALES.map(([g, l]) => `<optgroup label="${g}">${l.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</optgroup>`).join('');
const tonicOpts = '<option value="auto">تلقائي</option>' + NOTE.map((n, i) => `<option value="${i}">${n}</option>`).join('');
$$('.scaleSel').forEach(s => { s.innerHTML = scaleOpts; });
$$('.tonicSel').forEach(s => { s.innerHTML = tonicOpts; });
function sync() {
  $$('.scaleSel').forEach(s => { s.value = S.scale; }); $$('.tonicSel').forEach(s => { s.value = String(S.tonic); }); $$('.octSel').forEach(s => { s.value = String(S.oct); });
  $$('.tanVol').forEach(s => { s.value = S.tanVol; }); $$('.tanVolOut').forEach(s => { s.textContent = dbf(S.tanVol); });
  for (const k of ['autoProf', 'countIn', 'showLad', 'autoFx', 'metro']) $('#' + k).checked = S[k]; $('#upType').value = S.upType; $('#bpm').value = S.bpm; buildNotes();
}
const scaleHooks = [];
function scaleChanged() { save(); sync(); tanBuf = null; restartTan(); showBest(); scaleHooks.forEach(f => f()); }
$$('.scaleSel').forEach(s => s.addEventListener('change', () => { S.scale = s.value; scaleChanged(); }));
$$('.tonicSel').forEach(s => s.addEventListener('change', () => { S.tonic = s.value === 'auto' ? 'auto' : +s.value; scaleChanged(); }));
$$('.octSel').forEach(s => s.addEventListener('change', () => { S.oct = +s.value; scaleChanged(); }));
$$('.tanVol').forEach(s => s.addEventListener('input', () => { S.tanVol = +s.value; $$('.tanVolOut').forEach(o => { o.textContent = dbf(S.tanVol); }); if (tanGain) tanGain.gain.value = dbl(S.tanVol); save(); }));
for (const k of ['autoProf', 'countIn', 'showLad', 'autoFx', 'metro']) $('#' + k).onchange = e => { S[k] = e.target.checked; save(); };
$('#upType').onchange = e => { S.upType = e.target.value; save(); };

// ---------- tabs ----------
const TABS = ['dj', 'sing', 'home', 'studio', 'compose', 'practice', 'devices'];
let curTab = 'home';
function showTab() {
  const h = location.hash.slice(1), t = TABS.includes(h) ? h : 'home'; const was = curTab; if (t !== was) { scrollTo(0, 0); for (const x of ['#status', '#djMsg', '#kMsg']) if ($(x).classList.contains('ok')) $(x).textContent = ''; } curTab = t; document.body.classList.toggle('dj', t === 'dj'); document.body.classList.toggle('sing', t === 'sing'); $$('.apps a').forEach(a => { const on = a.hash === (t === 'dj' || t === 'sing' ? '#' + t : '#home'); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); if (t === 'dj' && was !== 'dj') djEnter(); if (was === 'dj' && t !== 'dj') djLeave(); if (t === 'sing' && was !== 'sing') singEnter(); if (was === 'sing' && t !== 'sing') singLeave();
  TABS.forEach(x => $('#' + x).classList.toggle('on', x === t));
  $$('.tabs a').forEach(a => { a.classList.toggle('on', a.dataset.tab === t); if (a.dataset.tab === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (t === 'devices') updateOut(); if (t === 'studio') drawWaves(); if (t === 'compose') drawRoll();
}
addEventListener('hashchange', showTab);

// ---------- audio ----------
let actx = null, bus = null, meter = null, songKey = null, lastTonic = null;
function ctx() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)(); bus = actx.createGain(); const lim = actx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = .002; lim.release.value = .12;
    meter = actx.createAnalyser(); meter.fftSize = 2048; meter.smoothingTimeConstant = .35; bus.connect(lim); lim.connect(meter); meter.connect(actx.destination);
  }
  if (actx.state === 'suspended') actx.resume(); return actx;
}
async function decode(file) { const ab = await file.arrayBuffer(); const c = new OfflineAudioContext(2, 1, SR); try { return await c.decodeAudioData(ab); } catch (e) { throw new Error('ما قدرت أقرأ الملف. جرّب ملف ثاني (MP3 أو M4A أو WAV أو MP4).'); } }
const saTonic = () => S.tonic === 'auto' ? (songKey != null ? songKey : lastTonic == null ? 1 : lastTonic) : S.tonic;
const saMidi = () => 48 + saTonic() + 12 * S.oct;
function tone(m, when, dur, vol = 0.16) {
  const c = ctx(), f = 440 * 2 ** ((m - 69) / 12), g = c.createGain(), lp = c.createBiquadFilter(), o1 = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain();
  lp.type = 'lowpass'; lp.frequency.value = Math.min(4000, f * 6); o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = f; o2.frequency.value = f * 1.003; g2.gain.value = 0.35;
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(bus);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + 0.04); g.gain.setValueAtTime(vol, when + Math.max(0.05, dur - 0.08)); g.gain.linearRampToValueAtTime(0, when + dur);
  o1.start(when); o2.start(when); o1.stop(when + dur + 0.02); o2.stop(when + dur + 0.02);
  return [o1, o2];
}
function click(when, hi) { const c = ctx(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = hi ? 1500 : 1000; g.gain.setValueAtTime(0.5, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.05); o.connect(g); g.connect(c.destination); o.start(when); o.stop(when + 0.06); return o; }

// ---------- tanpura ----------
let tanBuf = null, tanSrc = null, tanGain = null;
function makeTan() {
  const sr = 22050, C = 4.8, n = Math.round(sr * C), out = new Float32Array(n), sa = 130.81 * 2 ** (saTonic() / 12) * (S.oct ? 2 : 1), iv = SC[S.scale].iv;
  const first = iv.includes(7) ? 7 : iv.includes(5) ? 5 : 11, strs = [sa * 2 ** ((first - 12) / 12), sa, sa, sa / 2], len = Math.round(sr * 5.6);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  strs.forEach((f0, p) => {
    const st = Math.round(p * 1.2 * sr), f = f0 * (1 + (rnd() - .5) * .0015);
    for (let k = 1; k <= 26 && k * f < 6000; k++) {
      const ph = 2 * Math.PI * k * f / sr, base = 1 / k ** 0.75; let a = rnd() * 6.28;
      for (let i = 0; i < len; i += 64) {
        const t = i / sr, cen = 2 + 9 * Math.min(1, t / 2.2), jaw = Math.exp(-((k - cen) ** 2) / 6), env = base * Math.exp(-t / 2.4) * (0.35 + 1.4 * jaw) * Math.min(1, t / 0.006 + 0.02);
        for (let j = i; j < Math.min(len, i + 64); j++) { out[(st + j) % n] += env * Math.sin(a); a += ph; }
      }
    }
  });
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) out[i] *= 0.5 / m;
  const b = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 1 }); b.copyToChannel(out, 0); return b;
}
const getTan = () => tanBuf || (tanBuf = makeTan());
function startTan() { const c = ctx(); stopTan(); tanGain = c.createGain(); tanGain.gain.value = dbl(S.tanVol); tanSrc = c.createBufferSource(); tanSrc.buffer = getTan(); tanSrc.loop = true; tanSrc.connect(tanGain); tanGain.connect(bus); tanSrc.start(); $$('.tanBtn').forEach(b => { b.textContent = '■ وقّف التانبورا'; }); setTimeout(updateOut, 400); }
function stopTan() { if (tanSrc) { try { tanSrc.stop(); } catch (e) { /* already stopped */ } tanSrc = null; } $$('.tanBtn').forEach(b => { b.textContent = '▶ تانبورا'; }); }
function restartTan() { if (tanSrc) startTan(); buildNotes(); }
$$('.tanBtn').forEach(b => { b.onclick = () => tanSrc ? stopTan() : startTan(); });

// ---------- devices ----------
const inFrame = (() => { try { return window.top !== window; } catch (e) { return true; } })();
let mics = [], curMic = null, micGranted = false;
function classify(label) {
  const l = (label || '').toLowerCase();
  if (/bluetooth|\bbt\b|airpods|buds|hands-?free|\bsco\b|a2dp/.test(l)) return 'bt';
  if (/usb/.test(l)) return 'usb';
  if (/headset|wired|earphone|headphone|3\.5|aux|line in/.test(l)) return 'wired';
  return 'phone';
}
function pickMic() {
  if (S.micId && mics.some(d => d.deviceId === S.micId)) return S.micId;
  if (!mics.length) return '';
  const real = mics.filter(d => !['default', 'communications'].includes(d.deviceId));
  const pool = real.length ? real : mics;
  return (pool.find(d => ['wired', 'usb'].includes(classify(d.label))) || pool.find(d => classify(d.label) === 'phone') || pool[0]).deviceId;
}
async function refreshDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const before = new Map(mics.map(d => [d.deviceId, d]));
  const all = await navigator.mediaDevices.enumerateDevices();
  mics = all.filter(d => d.kind === 'audioinput' && d.label !== undefined);
  if (micGranted && before.size) {
    for (const d of mics) if (!before.has(d.deviceId) && d.label) toast('تم توصيل: ' + TYPE[classify(d.label)] + ' (' + d.label + ')');
    for (const [id, d] of before) if (!mics.some(m => m.deviceId === id) && d.label) toast('انفصل: ' + TYPE[classify(d.label)]);
  }
  renderMics(); updateOut(); updateDevLine();
}
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => refreshDevices());
function renderMics() {
  fillMics();
  const box = $('#micList');
  if (!micGranted || !mics.some(d => d.label)) { box.replaceChildren(); return; }
  $('#micHint').textContent = 'هذي المايكات اللي لقيتها. «تلقائي» يختار الأفضل لحاله ويتجنب مايك البلوتوث.';
  const chosen = pickMic(), mk = (id, title, sub, badge, bad) => {
    const lab = document.createElement('label'); lab.className = 'mic';
    const r = document.createElement('input'); r.type = 'radio'; r.name = 'mic'; r.value = id; r.checked = (S.micId || '') === id;
    r.onchange = () => { S.micId = id; save(); renderMics(); updateDevLine(); };
    const tx = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'); b.textContent = title; sm.textContent = sub; tx.append(b, sm);
    lab.append(r, tx);
    if (badge) { const bd = document.createElement('span'); bd.className = 'badge' + (bad ? ' bad' : ''); bd.textContent = badge; lab.append(bd); }
    return lab;
  };
  const rows = [mk('', 'تلقائي', 'البرنامج يختار الأفضل', '', false)];
  for (const d of mics) { const t = classify(d.label); rows.push(mk(d.deviceId, TYPE[t], d.label || 'مايك', d.deviceId === chosen ? 'المستخدم' : t === 'bt' ? 'ما ننصح فيه' : '', t === 'bt')); }
  box.replaceChildren(...rows);
  const btIn = mics.some(d => classify(d.label) === 'bt');
  if (btIn) $('#btWarn').hidden = false;
}
function outLatency() { return actx ? Math.round(((actx.outputLatency || 0) + (actx.baseLatency || 0)) * 1000) : null; }
function updateOut() {
  const ms = outLatency(), el = $('#outInfo');
  if (ms == null || !actx || actx.state !== 'running') { el.textContent = 'شغّل أي صوت (التانبورا مثلاً) وأقول لك كم تأخير السماعة.'; return; }
  const bt = ms > 120 || mics.some(d => classify(d.label) === 'bt');
  el.textContent = `تأخير الصوت في جهازك تقريباً ${ms} ms. ` + (ms > 120 ? 'هذا تأخير كبير، غالباً السماعة بلوتوث.' : 'تأخير بسيط، غالباً سماعة سلكية أو سماعة الجوال.');
  $('#btWarn').hidden = !bt;
}
function latencyMs() { return S.latency != null ? S.latency : (outLatency() || 0) + 20; }
function updateDevLine() {
  const l = $('#devLine'); l.replaceChildren();
  const id = pickMic(), d = mics.find(m => m.deviceId === id), t = curMic ? curMic.type : d && d.label ? classify(d.label) : null;
  l.append(document.createTextNode((t ? 'المايك: ' + TYPE[t] : 'المايك: يتحدد أول ما تسجّل') + ' · ' + (S.latency != null ? `التأخير المحفوظ: ${S.latency} ms` : 'ما سويت اختبار التأخير') + ' · '));
  const a = document.createElement('a'); a.href = '#devices'; a.textContent = 'الأجهزة'; l.append(a);
}
function micMsg(e) {
  if (inFrame) { $('#hostNote').hidden = false; return 'المايك مقفول هنا. افتح البرنامج من رابطك في Chrome.'; }
  if (!window.isSecureContext) return 'المايك يحتاج رابط آمن يبدأ بـ https.';
  if (e && e.name === 'NotAllowedError') return 'رفضت إذن المايك. فعّله من القفل اللي جنب الرابط في المتصفح، وجرّب مرة ثانية.';
  if (e && e.name === 'NotFoundError') return 'ما لقيت مايك في الجهاز.';
  return 'ما قدرت أشغّل المايك' + (e && e.message ? ': ' + e.message : '.');
}
async function getMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nosupport');
  const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const id = pickMic(); let st;
  try { st = await navigator.mediaDevices.getUserMedia({ audio: id ? Object.assign({ deviceId: { exact: id } }, base) : base }); }
  catch (e) { if (id && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) st = await navigator.mediaDevices.getUserMedia({ audio: base }); else throw e; }
  micGranted = true; const tr = st.getAudioTracks()[0]; curMic = { label: tr.label, type: classify(tr.label) };
  await refreshDevices();
  if (curMic.type === 'bt') toast('تنبيه: التسجيل الحين من مايك البلوتوث، والجودة بتنزل. اختر مايك الجوال من «الأجهزة».');
  return st;
}
$('#micAsk').onclick = async () => { try { const st = await getMic(); st.getTracks().forEach(t => t.stop()); ctx(); setTimeout(updateOut, 300); } catch (e) { $('#micHint').textContent = micMsg(e); } };
if (inFrame) $('#hostNote').hidden = false;

// ---------- live pitch ----------
const live = { on: false, st: null, src: null, an: null, buf: null, own: false, hist: [], cur: null, recent: [] };
async function liveOn(stream) {
  if (live.on) return; const c = ctx(); const st = stream || await getMic();
  live.st = st; live.own = !stream; live.src = c.createMediaStreamSource(st); live.an = c.createAnalyser(); live.an.fftSize = 2048; live.buf = new Float32Array(2048);
  const z = c.createGain(); z.gain.value = 0; live.src.connect(live.an); live.an.connect(z); z.connect(c.destination); live.zero = z;
  live.on = true; live.hist = []; updLiveBtn();
}
function liveOff() { if (!live.on) return; try { live.src.disconnect(); live.an.disconnect(); live.zero.disconnect(); } catch (e) { /* ignore */ } if (live.own) live.st.getTracks().forEach(t => t.stop()); live.on = false; live.cur = null; updLiveBtn(); }
function updLiveBtn() { $$('.liveBtn').forEach(b => { b.textContent = live.on ? 'وقّف المايك' : 'شغّل المايك'; }); }
$$('.liveBtn').forEach(b => { b.onclick = async () => { if (live.on) { if (!EX.on) liveOff(); return; } try { await liveOn(); } catch (e) { $('#liveCents').textContent = micMsg(e); } }; });
function livePitch() {
  const an = live.an, b = live.buf; an.getFloatTimeDomainData(b);
  const sr = actx.sampleRate / 2, d = new Float32Array(1024); let ss = 0;
  for (let i = 0; i < 1024; i++) { d[i] = (b[2 * i] + b[2 * i + 1]) / 2; ss += d[i] * d[i]; }
  if (Math.sqrt(ss / 1024) < 0.006) return null;
  const tmax = Math.floor(sr / 70), tmin = Math.floor(sr / 1000), W = Math.min(1024 - tmax - 2, Math.round(sr * 0.025));
  const dn = new Float64Array(tmax + 2); let cum = 0; dn[0] = 1;
  for (let t = 1; t <= tmax + 1; t++) { let a = 0; for (let j = 0; j < W; j++) { const v = d[j] - d[j + t]; a += v * v; } cum += a; dn[t] = cum > 0 ? a * t / cum : 1; }
  let tau = -1; for (let t = tmin; t <= tmax; t++) if (dn[t] < 0.15) { tau = t; while (tau < tmax && dn[tau + 1] < dn[tau]) tau++; break; }
  if (tau < 0) return null;
  const A = dn[tau - 1], B = dn[tau], C = dn[tau + 1], den = A - 2 * B + C, sh = Math.abs(den) > 1e-12 ? Math.max(-1, Math.min(1, 0.5 * (A - C) / den)) : 0;
  const f = sr / (tau + sh); if (f < 70 || f > 1000) return null;
  return 12 * Math.log2(f / 440) + 69;
}
const pcd = (s, t) => ((s - t) % 12 + 18) % 12 - 6;
function nearestDeg(s) { const sa = saMidi(), iv = SC[S.scale].iv; let best = null; for (const v of iv.concat([12])) { const d = pcd(s, sa + v); if (!best || Math.abs(d) < Math.abs(best.d)) best = { v: v % 12, d }; } return best; }
function sizeCanvas(cv) { const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return { g, W, H }; }
const sarLabel = (v, oct) => (Number.isInteger(v) ? SARGAM[v] : SARGAM[Math.floor(v)] + '+') + (oct < 0 ? '.' : oct > 0 ? "'" : '');
function drawLadder(cv, compact) {
  const { g, W, H } = sizeCanvas(cv); if (!W || !H) return;
  g.clearRect(0, 0, W, H);
  const sa = saMidi(), lo = sa - (compact ? 3.5 : 5.5), hi = sa + (compact ? 12.5 : 13.5), Lm = 52, Rm = 34, Y = s => 10 + (hi - s) / (hi - lo) * (H - 20);
  const iv = SC[S.scale].iv;
  if (EX.on && EX.target != null) { let t = EX.target; while (t > hi) t -= 12; while (t < lo) t += 12; g.fillStyle = 'rgba(155,107,255,.18)'; g.fillRect(Lm, Y(t + 0.5), W - Lm - 6, Y(t - 0.5) - Y(t + 0.5)); }
  g.font = '14px "IBM Plex Sans Arabic",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  for (let o = -1; o <= 1; o++) for (const v of iv) {
    const s = sa + 12 * o + v; if (s < lo || s > hi) continue; const y = Y(s), isSa = v === 0;
    g.strokeStyle = isSa ? 'rgba(183,155,255,.8)' : 'rgba(183,155,255,.25)'; g.lineWidth = isSa ? 1.5 : 1; g.beginPath(); g.moveTo(Lm, y); g.lineTo(W - 6, y); g.stroke();
    g.fillStyle = isSa ? '#b79bff' : '#b9b3c9'; if (isSa || iv.length <= 8 || (H - 20) / (hi - lo) > 15) g.fillText(sarLabel(v, o), 8, y);
  }
  { const s = sa + 12, y = Y(s); if (s <= hi) { g.strokeStyle = 'rgba(183,155,255,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Lm, y); g.lineTo(W - 6, y); g.stroke(); g.fillStyle = '#b79bff'; g.fillText("Sa'", 8, y); } }
  const now = performance.now(), span = 4000, X = t => Lm + (1 - (now - t) / span) * (W - Lm - Rm);
  const fold = s => { while (s > hi + 0.5) s -= 12; while (s < lo - 0.5) s += 12; return s; };
  g.strokeStyle = 'rgba(220,216,232,.55)'; g.lineWidth = 2; g.beginPath(); let pen = false, prev = null;
  for (const p of live.hist) { if (p.s == null) { pen = false; continue; } const s = fold(p.s); if (pen && prev != null && Math.abs(s - prev) > 6) pen = false; const x = X(p.t), y = Y(s); if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; } prev = s; }
  g.stroke();
  if (live.cur != null) {
    const nd = nearestDeg(live.cur), a = Math.abs(nd.d), col = a <= 0.25 ? '#7be08a' : a <= 0.5 ? '#ffd27a' : '#ff6b8a', y = Y(fold(live.cur));
    g.fillStyle = col; g.beginPath(); g.arc(W - Rm, y, 9, 0, 7); g.fill(); g.strokeStyle = '#0b0712'; g.lineWidth = 2; g.stroke();
  } else if (!live.on) { g.fillStyle = '#b9b3c9'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('شغّل المايك وغنّ', (W + Lm) / 2, H / 2); g.direction = 'ltr'; }
}
function updateReadout() {
  if (!live.on) { $('#liveNote').textContent = '—'; return; }
  if (live.cur == null) { $('#liveNote').textContent = '…'; $('#liveCents').textContent = 'غنّ أو دندن نوتة'; return; }
  const nd = nearestDeg(live.cur), c = Math.round(nd.d * 100);
  $('#liveNote').textContent = sarLabel(nd.v, 0);
  $('#liveCents').textContent = Math.abs(c) <= 25 ? 'على النوتة تمام' : c > 0 ? `أعلى بـ ${c} سنت، نزّل شوي` : `أوطى بـ ${-c} سنت، ارفع شوي`;
}
function buildNotes() {
  const box = $('#notes'); if (!box) return; const iv = SC[S.scale].iv.concat([12]);
  box.replaceChildren(...iv.map(v => { const b = document.createElement('button'); b.textContent = v === 12 ? "Sa'" : sarLabel(v, 0); if (v % 12 === 0) b.className = 'sa'; b.onclick = () => tone(saMidi() + v, ctx().currentTime + 0.02, 0.9); return b; }));
}

// ---------- exercises ----------
const EX = { on: false, seq: [], T0: 0, dur: .8, mode: 'after', res: [], samples: [], nodes: [], target: null, idx: -1 };
function exSeq(type, ivs) {
  const sc = ivs.concat([12]), n = sc.length; let idx = [];
  if (type === 'scale') idx = [...Array(n).keys(), ...[...Array(n - 1).keys()].reverse()];
  else { const k = type === 'al3' ? 3 : 4; for (let i = 0; i + k <= n; i++) for (let j = 0; j < k; j++) idx.push(i + j); for (let i = n - 1; i - k + 1 >= 0; i--) for (let j = 0; j < k; j++) idx.push(i - j); }
  return idx.map(i => sc[i]);
}
const exKey = () => S.scale + ':' + $('#exType').value;
function showBest() { const b = S.best[exKey()]; $('#exBest').textContent = b != null ? `أفضل نتيجة لك هنا: ${b}٪` : ''; }
$('#exType').onchange = showBest;
$('#exBtn').onclick = async () => {
  if (EX.on) { exStop(false); return; }
  try { await liveOn(); } catch (e) { $('#exScore').textContent = ''; $('#liveCents').textContent = micMsg(e); return; }
  const c = ctx(); EX.seq = exSeq($('#exType').value, SC[S.scale].iv); EX.dur = +$('#exSpeed').value; EX.mode = $('#exMode').value;
  EX.res = EX.seq.map(() => null); EX.samples = EX.seq.map(() => []); EX.T0 = c.currentTime + 0.8; EX.nodes = []; EX.on = true; EX.idx = -1;
  const step = EX.mode === 'after' ? 2 * EX.dur : EX.dur;
  EX.seq.forEach((v, i) => { EX.nodes.push(...tone(saMidi() + v, EX.T0 + i * step, EX.dur * 0.95)); });
  $('#exProg').replaceChildren(...EX.seq.map(v => { const i = document.createElement('i'); i.textContent = v === 12 ? "S'" : sarLabel(v, 0).slice(0, 3); return i; }));
  $('#exScore').textContent = ''; $('#exBtn').textContent = 'وقّف التمرين';
};
function exTick() {
  if (!EX.on) return;
  const t = actx.currentTime - EX.T0, d = EX.dur, step = EX.mode === 'after' ? 2 * d : d, n = EX.seq.length, i = Math.floor(t / step);
  if (i >= n) { exStop(true); return; }
  const dots = $('#exProg').children;
  if (i >= 0 && i !== EX.idx) { if (EX.idx >= 0) exScoreNote(EX.idx); EX.idx = i; for (let k = 0; k < dots.length; k++) dots[k].classList.toggle('now', k === i); }
  EX.target = i >= 0 ? saMidi() + EX.seq[i] : null;
  if (i < 0) return;
  const local = t - i * step, ws = EX.mode === 'after' ? d + 0.25 * d : 0.25 * d, we = EX.mode === 'after' ? 2 * d : d;
  if (local >= ws && local <= we) EX.samples[i].push(live.cur);
}
function exScoreNote(i) {
  if (EX.res[i] != null) return; const s = EX.samples[i], v = s.filter(x => x != null), tgt = saMidi() + EX.seq[i];
  const acc = v.length < 3 ? 0 : v.filter(x => Math.abs(pcd(x, tgt)) < 0.35).length / v.length; EX.res[i] = acc;
  const dot = $('#exProg').children[i]; if (dot) { dot.classList.remove('now'); dot.classList.add(acc >= .7 ? 'g' : acc >= .4 ? 'm' : 'b'); }
}
function exStop(done) {
  if (EX.idx >= 0) exScoreNote(EX.idx);
  for (const o of EX.nodes) { try { o.stop(); } catch (e) { /* ignore */ } }
  EX.on = false; EX.target = null; $('#exBtn').textContent = 'ابدأ التمرين';
  if (done) {
    const r = EX.res.filter(x => x != null), sc = Math.round(r.reduce((a, b) => a + b, 0) / Math.max(1, r.length) * 100);
    $('#exScore').textContent = `دقتك: ${sc}٪ ` + (sc >= 85 ? '— ممتاز' : sc >= 60 ? '— زين، كمّل تمرين' : '— خذها أبطأ وركّز على Sa');
    if (S.best[exKey()] == null || sc > S.best[exKey()]) { S.best[exKey()] = sc; save(); }
    showBest();
  }
}

// ---------- latency test ----------
$('#latBtn').onclick = async () => {
  const c = ctx(); let st;
  try { st = await getMic(); } catch (e) { say(micMsg(e), 'err', '#latInfo'); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
  const r = new MediaRecorder(st, mime ? { mimeType: mime } : {}), chunks = [], N = 8, beat = 0.6;
  r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  $('#latBtn').disabled = true; $('#latRes').textContent = '';
  r.start(100); const tr = c.currentTime, t0 = tr + 0.6;
  for (let i = 0; i < N; i++) click(t0 + i * beat, i === 0);
  say('صفّق مع كل نقرة…', 'busy', '#latInfo');
  await sleep((0.6 + N * beat + 0.8) * 1000);
  await new Promise(res => { r.onstop = res; r.stop(); }); st.getTracks().forEach(t => t.stop());
  try {
    const b = await decode(new Blob(chunks, { type: r.mimeType })), x = b.getChannelData(0), B = 88, nb = Math.floor(x.length / B), env = new Float32Array(nb);
    for (let i = 0; i < nb; i++) { let m = 0; for (let j = i * B; j < i * B + B; j++) m = Math.max(m, Math.abs(x[j])); env[i] = m; }
    const sorted = Float32Array.from(env).sort(), floor = sorted[Math.floor(nb / 2)], peak = sorted[nb - 1], thr = Math.max(floor * 8, peak * 0.2);
    const on = []; let last = -1e9; for (let i = 0; i < nb; i++) if (env[i] > thr && (i - last) * B / SR > 0.15) { on.push(i * B / SR); last = i; }
    const d = [];
    for (let i = 1; i < N; i++) { const e = (t0 - tr) + i * beat, m = on.find(o => o > e - 0.1 && o < e + 0.5); if (m != null) d.push(m - e); }
    if (d.length < 4) throw new Error('ما سمعت التصفيق زين. صفّق أقوى وقريب من الجوال، وجرّب مرة ثانية.');
    d.sort((a, b) => a - b); const ms = Math.max(-100, Math.min(600, Math.round(d[Math.floor(d.length / 2)] * 1000)));
    S.latency = ms; save(); $('#latRes').textContent = ms + ' ms'; say('انحفظ. كل تسجيل مع اللحن بيتعوّض فيه هالتأخير لحاله.', 'ok', '#latInfo'); updateDevLine();
  } catch (e) { say(e.message, 'err', '#latInfo'); }
  $('#latBtn').disabled = false;
};

// ---------- demo singer ----------
function demo() {
  const sa = 138.59, notes = [[0, .8, .25], [2, .7, -.35], [4, .9, .3], ['g', 4, 7, .55], [7, 1, -.2], [6, .6, .4], [4, 1, -.3], ['b', .45], [2, .7, .35], [0, 1.4, -.25]];
  const parts = []; let seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
  for (const nt of notes) {
    if (nt[0] === 'b') { const n = Math.round(nt[1] * SR), y = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const w = rnd(); lp += 0.35 * (w - lp); y[i] = (w - lp) * 0.05 * Math.sin(Math.PI * i / n); } parts.push(y); continue; }
    let a, b, dur; if (nt[0] === 'g') { a = nt[1]; b = nt[2]; dur = nt[3]; } else { a = b = nt[0] + nt[2]; dur = nt[1]; }
    const n = Math.round(dur * SR), y = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, u = t / dur, s = a + (b - a) * (u * u * (3 - 2 * u)) + (nt[0] === 'g' ? 0 : 0.2 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / 0.3)), f = sa * 2 ** (s / 12); ph += 2 * Math.PI * f / SR;
      let v = 0; for (let k = 1; k <= 12; k++) { const fk = k * f, fm = Math.exp(-(((fk - 700) / 300) ** 2)) + 0.7 * Math.exp(-(((fk - 1150) / 250) ** 2)) + 0.3 * Math.exp(-(((fk - 2600) / 400) ** 2)); v += Math.sin(k * ph) * (0.15 / k + fm * 0.5 / k); }
      y[i] = v * 0.25 * Math.min(1, t / 0.04) * Math.min(1, (dur - t) / 0.06);
    }
    parts.push(y);
  }
  const tot = parts.reduce((s, p) => s + p.length, 0) + SR * 0.4, out = new Float32Array(tot); let pos = Math.round(SR * 0.2); for (const p of parts) { out.set(p, pos); pos += p.length; }
  let lp = 0; for (let i = 0; i < tot; i++) { lp += 0.2 * (rnd() - lp); out[i] += lp * 0.012; }
  return out;
}

// ---------- reverb, loudness ----------
const irCache = {};
function ir(size, SR = 44100) {
  const key = size.toFixed(1) + '@' + SR; if (irCache[key]) return irCache[key];
  const n = Math.round(SR * Math.min(Math.max(size, .3), 4)), b = new AudioBuffer({ length: n + Math.round(SR * .03), sampleRate: SR, numberOfChannels: 2 });
  [16, 22].forEach((pd, ch) => {
    const d = new Float32Array(b.length), o = Math.round(SR * pd / 1000); let lp = 0, hpx = 0, hpy = 0, e = 0; const al = 1 - Math.exp(-2 * Math.PI * 3500 / SR), ah = Math.exp(-2 * Math.PI * 250 / SR);
    for (let i = 0; i < n; i++) { const t = i / SR, r = (Math.random() * 2 - 1) * Math.exp(-6.9078 * t / size) * Math.min(1, t / .004); lp += al * (r - lp); const k = Math.min(1, t / (size * .6)), v = (1 - k) * r + k * lp, h = ah * (hpy + v - hpx); hpx = v; hpy = h; d[o + i] = h; e += h * h; }
    const s = 1 / Math.sqrt(e || 1); for (let i = 0; i < d.length; i++) d[i] *= s; b.copyToChannel(d, ch);
  });
  return irCache[key] = b;
}
function biq(kind, f0, g, q) {
  const A = 10 ** (g / 40), w0 = 2 * Math.PI * f0 / SR, cw = Math.cos(w0), sw = Math.sin(w0), al = sw / (2 * q), sq = 2 * Math.sqrt(A) * al; let b, a;
  if (kind === 'hp') { b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]; a = [1 + al, -2 * cw, 1 - al]; }
  else { b = [A * ((A + 1) + (A - 1) * cw + sq), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - sq)]; a = [(A + 1) - (A - 1) * cw + sq, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - sq]; }
  return [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
}
function lufs(buf) {
  const B = Math.round(SR * 0.1), nb = Math.floor(buf.length / B), sums = new Float64Array(nb), k1 = biq('hs', 1681.97, 4, .7072), k2 = biq('hp', 38.14, 0, .5);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch); let z1 = 0, z2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < nb * B; i++) {
      const v = d[i], o = k1[0] * v + z1; z1 = k1[1] * v - k1[3] * o + z2; z2 = k1[2] * v - k1[4] * o;
      const p = k2[0] * o + y1; y1 = k2[1] * o - k2[3] * p + y2; y2 = k2[2] * o - k2[4] * p;
      sums[Math.floor(i / B)] += p * p;
    }
  }
  const bl = []; for (let i = 0; i + 4 <= nb; i++) { const z = (sums[i] + sums[i + 1] + sums[i + 2] + sums[i + 3]) / (4 * B); bl.push(z); }
  const L = z => -0.691 + 10 * Math.log10(z + 1e-12), abs = bl.filter(z => L(z) > -70); if (!abs.length) return -70;
  const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10, g = abs.filter(z => L(z) > rel);
  return L(g.reduce((a, b) => a + b, 0) / Math.max(1, g.length));
}
function limiter(buf, ceil) {
  const chs = [...Array(buf.numberOfChannels).keys()].map(c => buf.getChannelData(c)), n = buf.length, B = 64, nb = Math.ceil(n / B), bm = new Float32Array(nb), g = new Float32Array(nb);
  for (let b = 0; b < nb; b++) { let m = 0; for (const d of chs) for (let i = b * B; i < Math.min(n, b * B + B); i++) { const a = Math.abs(d[i]); if (a > m) m = a; } bm[b] = m; }
  const rel = 1 - Math.exp(-B / (0.08 * SR)); let cur = 1;
  for (let b = 0; b < nb; b++) { const pk = Math.max(bm[b], bm[b + 1] || 0, bm[b + 2] || 0), r = pk > ceil ? ceil / pk : 1; cur = r < cur ? r : cur + (1 - cur) * rel; if (cur > r) cur = r; g[b] = cur; }
  for (let b = nb - 2; b >= 0; b--) g[b] = Math.min(g[b], g[b + 1] + (1 - g[b + 1]) * 0.35);
  for (const d of chs) for (let i = 0; i < n; i++) { const p = i / B - 0.5, b = Math.max(0, Math.min(nb - 1, Math.floor(p))), fr = Math.max(0, Math.min(1, p - b)); d[i] *= b + 1 < nb ? g[b] * (1 - fr) + g[b + 1] * fr : g[b]; }
  let m = 0; for (const d of chs) for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > m) m = a; }
  if (m > ceil) for (const d of chs) for (let i = 0; i < n; i++) d[i] *= ceil / m;
}
function master(buf, target) {
  const L = lufs(buf); if (L <= -69) return L; const gain = Math.min(dbl(target - L), 30);
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= gain; }
  limiter(buf, 0.891); return lufs(buf);
}

// ---------- MP3 ----------
function loadLame() { return window.lamejs ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js'; s.onload = res; s.onerror = () => rej(new Error('ما قدرت أحمّل محوّل MP3. تأكد من الإنترنت.')); document.head.append(s); }); }
async function encode(b, kbps = 192, one = false) {
  await loadLame(); const enc = new lamejs.Mp3Encoder(one ? 1 : 2, SR, kbps), L = b.getChannelData(0), R = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0), n = L.length, BL = 1152, parts = [];
  const i16 = (a, s, e) => { const o = new Int16Array(e - s); for (let i = s; i < e; i++) { const v = Math.max(-1, Math.min(1, a[i])); o[i - s] = v < 0 ? v * 32768 : v * 32767; } return o; };
  for (let s = 0, k = 0; s < n; s += BL, k++) { const e = Math.min(n, s + BL), out = one ? enc.encodeBuffer(i16(L, s, e)) : enc.encodeBuffer(i16(L, s, e), i16(R, s, e)); if (out.length) parts.push(new Uint8Array(out)); if (k % 300 === 0) { $('#dlMsg').textContent = 'أحوّل لـ MP3… ' + Math.round(s / n * 100) + '٪'; await sleep(0); } }
  const f = enc.flush(); if (f.length) parts.push(new Uint8Array(f)); return new Blob(parts, { type: 'audio/mpeg' });
}
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
