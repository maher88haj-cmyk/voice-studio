'use strict';
// DJ page: two decks, mixer, beat sync, automix list, pads, live mic and set recording.
const DJ = { ready: null, on: false, x: .5, am: false, amLen: 8, mixing: false, songs: [], takes: [], pads: {}, tab: 'mix', edit: false, clr: false, mic: null, rec: null };
const mkDeck = id => ({ id, song: null, p: 0, t: 0, v: 0, on: false, rate: 1, key: 0, lock: true, vol: 1, eq: [0, 0, 0], filt: 0, fx: {}, wet: .5, loop: null, cues: [], sync: false, stems: false, sg: [1, 1], cue: 0, n: null, load: 0 });
const DK = { A: mkDeck('A'), B: mkDeck('B') }, other = d => d === DK.A ? DK.B : DK.A, decks = [DK.A, DK.B];
let ddb = null; const djdb = () => ddb || (ddb = new Promise((res, rej) => { const r = indexedDB.open('vs-dj', 1); r.onupgradeneeded = () => { for (const s of ['songs', 'pads', 'takes']) r.result.createObjectStore(s); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const djs = async (st, mode, fn) => { const d = await djdb(); return new Promise((res, rej) => { const tx = d.transaction(st, mode), q = fn(tx.objectStore(st)); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error || new Error('مساحة الجهاز ما كفّت.')); }); };
const dsay = (m, k = '') => say(m, k), ramp = (p, v, d = .02) => { const t = actx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, d); };

// ---------- sound graph ----------
function djInit() {
  return DJ.ready || (DJ.ready = (async () => {
    const c = ctx(); if (!c.audioWorklet) throw new Error('هذا المتصفح قديم. حدّث Chrome وجرّب مرة ثانية.'); await c.audioWorklet.addModule('deck-worklet.js'); const G = DJ.g = {};
    G.music = c.createGain(); G.duck = c.createGain(); G.mic = c.createGain(); G.pads = c.createGain(); G.duck.connect(G.music); G.pads.connect(G.music); G.music.connect(bus); G.mic.connect(bus);
    G.rv = c.createConvolver(); G.rv.normalize = false; G.rv.buffer = ir(2.2, c.sampleRate); G.rv.connect(G.duck);
    // the singer hears the music late, so the recording holds the music back by the same time
    G.hold = c.createDelay(1); G.recMix = c.createMediaStreamDestination(); G.recMic = c.createMediaStreamDestination(); G.lim = c.createDynamicsCompressor(); G.lim.threshold.value = -4; G.lim.knee.value = 3; G.lim.ratio.value = 16; G.lim.attack.value = .002; G.lim.release.value = .12; G.music.connect(G.hold); G.hold.connect(G.lim); G.mic.connect(G.lim); G.lim.connect(G.recMix); G.mic.connect(G.recMic);
    for (const d of decks) {
      const n = d.n = { w: new AudioWorkletNode(c, 'deck', { numberOfInputs: 0, outputChannelCount: [2] }) }, bi = (t, f, q) => { const b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; if (q) b.Q.value = q; return b; };
      n.lo = bi('lowshelf', 220); n.md = bi('peaking', 1000, .6); n.hi = bi('highshelf', 4000); n.bb = bi('lowshelf', 110); n.lp = bi('lowpass', 21000, 1); n.hp = bi('highpass', 10, 1); n.gate = c.createGain(); n.vol = c.createGain(); n.x = c.createGain(); n.an = c.createAnalyser(); n.an.fftSize = 512;
      n.fl = c.createDelay(.03); n.fl.delayTime.value = .004; n.flw = c.createGain(); n.flw.gain.value = 0; n.lfo = c.createOscillator(); n.lfo.frequency.value = .25; n.lfg = c.createGain(); n.lfg.gain.value = .003; n.lfo.connect(n.lfg); n.lfg.connect(n.fl.delayTime); n.lfo.start(); n.flf = c.createGain(); n.flf.gain.value = .55; n.fl.connect(n.flf); n.flf.connect(n.fl);
      n.es = c.createGain(); n.es.gain.value = 0; n.ed = c.createDelay(2); n.ed.delayTime.value = .375; n.ef = c.createGain(); n.ef.gain.value = .55; n.ed.connect(n.ef); n.ef.connect(n.ed); n.es.connect(n.ed); n.ed.connect(G.duck); n.rs = c.createGain(); n.rs.gain.value = 0; n.rs.connect(G.rv);
      let q = n.w; for (const k of ['lo', 'md', 'hi', 'bb', 'lp', 'hp', 'gate', 'vol']) { q.connect(n[k]); q = n[k]; } n.gate.connect(n.fl); n.fl.connect(n.flw); n.flw.connect(n.vol); n.vol.connect(n.an); n.vol.connect(n.x); n.x.connect(G.duck); n.x.connect(n.es); n.x.connect(n.rs);
      n.w.port.onmessage = e => { const m = e.data; if (m.end) { d.on = false; d.v = 0; deckUi(d); return; } d.p = m.p; d.t = m.t; d.v = m.v; }; setDeck(d);
    }
    setX(DJ.x);
  })().catch(e => { DJ.ready = null; throw e; }));
}
const send = (d, m) => d.n && d.n.w.port.postMessage(m), posOf = d => d.song ? Math.min(d.song.dur, Math.max(0, d.p + (d.v && actx ? Math.min(.2, actx.currentTime - d.t) * d.v : 0))) : 0, eff = d => d.song.bpm * d.rate, beatLen = d => 60 / d.song.bpm;
function setDeck(d) {
  const n = d.n; if (!n) return; const e = v => v < 0 ? v * 38 : v * 8; ramp(n.lo.gain, e(d.eq[0])); ramp(n.md.gain, e(d.eq[1])); ramp(n.hi.gain, e(d.eq[2]));
  ramp(n.lp.frequency, d.filt < -.03 ? 20000 * 100 ** d.filt : 21000); ramp(n.hp.frequency, d.filt > .03 ? 20 * 300 ** d.filt : 10); ramp(n.vol.gain, d.vol * (d.song ? d.song.gain : 1));
  ramp(n.bb.gain, d.fx.bass ? 4 + 8 * d.wet : 0); send(d, { crush: d.fx.crush ? .15 + .85 * d.wet : 0 }); ramp(n.flw.gain, d.fx.flanger ? d.wet : 0); ramp(n.es.gain, d.fx.echo ? d.wet : 0); ramp(n.rs.gain, d.fx.reverb ? d.wet * .9 : 0); if (d.song) n.ed.delayTime.setTargetAtTime(Math.min(1.9, 60 / eff(d) * .75), actx.currentTime, .05); if (!d.fx.gate) ramp(n.gate.gain, 1, .005);
}
const xg = (x, a) => Math.cos(Math.max(0, Math.min(1, ((a ? x : 1 - x) - .5) * 2)) * Math.PI / 2);
function setX(x) { DJ.x = x; $('#xf').value = x; if (!DJ.g) return; ramp(DK.A.n.x.gain, xg(x, 1), .01); ramp(DK.B.n.x.gain, xg(x, 0), .01); }
function glideX(to, dur) { // scheduled in the audio clock so it stays smooth with the screen off
  const from = DJ.x, t = actx.currentTime, N = 48; for (const [d, a] of [[DK.A, 1], [DK.B, 0]]) { const p = d.n.x.gain; p.cancelScheduledValues(t); const c = new Float32Array(N); for (let i = 0; i < N; i++) c[i] = xg(from + (to - from) * i / (N - 1), a); p.setValueCurveAtTime(c, t, dur); } DJ.gl = { from, to, t, dur };
}

// ---------- decks ----------
async function songPcm(s) { const r = await djs('songs', 'readonly', q => q.get(s.id)); if (!r) throw new Error('ما لقيت ملف الأغنية.'); const b = await decode(r.net ? await netBlob(r.net) : r.blob); return stereo(b); }
async function scan(s, pcm) { if (s.wave) return; const [L, R] = pcm || await songPcm(s), x = new Float32Array(L.length); for (let i = 0; i < x.length; i++) x[i] = (L[i] + R[i]) / 2; const dur = x.length / SR, r = await run({ job: 'scan', x }, [x.buffer]); let e = r.wave.length / 3 - 1; while (e > 0 && r.wave[e * 3] + r.wave[e * 3 + 1] < 24) e--; Object.assign(s, { dur, bpm: r.bpm, first: r.first, wave: r.wave, gain: r.gain, key: r.key, end: e / 100 }); await keepSong(s); drawList(); }
const keepSong = async s => { const r = await djs('songs', 'readonly', q => q.get(s.id)); if (r) await djs('songs', 'readwrite', q => q.put({ ...s, blob: r.blob }, s.id)); };
async function loadDeck(d, s) {
  if (d.load) return; d.load = 1; const nm = $(`#dk${d.id} .dn`); nm.textContent = 'أجهّز…';
  try {
    await djInit(); const pcm = await songPcm(s); await scan(s, pcm); d.on = false; send(d, { play: false, load: [pcm], loop: null }, pcm.map(x => x.buffer)); d.song = s; d.p = d.v = 0; d.cue = 0; d.loop = null; d.cues = s.cues || []; d.rate = 1; d.key = 0; d.sync = false; d.stems = false; d.sg = [1, 1]; send(d, { rate: 1, key: 0, lock: d.lock, gains: [1, 1] }); setDeck(d); dsay('');
  } catch (e) { dsay(e.message, 'err'); } d.load = 0; deckUi(d); drawList();
}
function setRate(d, r) { d.rate = Math.max(.6, Math.min(1.6, r)); send(d, { rate: d.rate }); setDeck(d); deckUi(d); const o = other(d); if (o.sync && !d.sync && o.song) { const m = ratio(o, d); if (Math.abs(m - o.rate) > 1e-4) { o.rate = m; send(o, { rate: m }); setDeck(o); deckUi(o); } } }
function ratio(d, o) { let r = eff(o) / d.song.bpm; while (r > 1.45) r /= 2; while (r < .69) r *= 2; return r; }
function align(d) { const o = other(d), L = beatLen(d), Lo = beatLen(o), m = d.on ? 1 : 4, f = (v, k) => ((v % k) + k) % k, a = f((posOf(o) - o.song.first) / Lo, m), b = f((posOf(d) - d.song.first) / L, m); let q = a - b; if (q > m / 2) q -= m; if (q < -m / 2) q += m; let to = posOf(d) + q * L; if (to < 0) to += m * L; send(d, { seek: to }); d.p = to; d.t = actx.currentTime; }
function syncDeck(d, on) { const o = other(d); if (!on) { d.sync = false; deckUi(d); return true; } if (!d.song || !o.song) { toast('حط أغنية في الديكين أول.'); return false; } o.sync = false; d.sync = true; d.rate = ratio(d, o); send(d, { rate: d.rate }); if (o.on) align(d); setDeck(d); deckUi(d); deckUi(o); return true; }
function playDeck(d, on = !d.on, soft) { if (!d.song) { toast('اختر أغنية من القائمة أول.'); return; } if (on && !soft) { stopPrev(); if (P.on) halt(); if (posOf(d) >= d.song.dur - .1) { send(d, { seek: 0 }); d.p = 0; } if (d.sync && other(d).on) align(d); } d.on = on; send(d, { play: on, brake: false }); if (on) { d.t = actx.currentTime; d.v = d.rate; wake(true); } deckUi(d); }
let wl = null; function wake(on) { if (on && !wl && navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { wl = l; l.onrelease = () => { wl = null; }; }).catch(() => {}); }
function setLoop(d, b) { if (!d.song) return; if (!b || d.loop === b) { d.loop = null; send(d, { loop: null }); } else { const L = beatLen(d), s = d.song.first + Math.floor((posOf(d) - d.song.first) / L + .1) * L; d.loop = b; send(d, { loop: [Math.max(0, s), Math.min(d.song.dur, Math.max(0, s) + b * L)] }); } deckUi(d); }
function hotCue(d, i) { if (!d.song) return; if (DJ.clr) { d.cues[i] = null; } else if (d.cues[i] == null) d.cues[i] = posOf(d); else { send(d, { seek: d.cues[i] }); d.p = d.cues[i]; if (!d.on) playDeck(d, true); } d.song.cues = d.cues; keepSong(d.song).catch(() => {}); deckUi(d); }
async function stemDeck(d) {
  if (!d.song || d.load) return; if (d.stems) return; if (stemW) { toast('فيه أغنية ثانية تنفصل الحين.'); return; } d.load = 1; deckUi(d); const s = d.song;
  try { const [L, R] = await songPcm(s), r = await separate(L, R, 2); if (d.song !== s) throw new Error('تغيّرت الأغنية قبل ما يخلص الفصل.'); const g = n => { const q = r.stems.find(x => x.name === n); return [q.L, q.R]; }; send(d, { load: [g('vocals'), g('music')], keep: true }); d.stems = true; d.sg = [0, 1]; send(d, { gains: d.sg }); dsay('انفصل صوت المغني. شغّله أو اكتمه متى ما تبي.', 'ok'); } catch (e) { dsay(e.message, 'err'); } d.load = 0; deckUi(d);
}

// ---------- deck interface ----------
const FXN = { echo: 'ترديد', reverb: 'صدى', flanger: 'فلانجر', gate: 'تقطيع', crush: 'تكسير', bass: 'بيس+' };
for (const d of decks) {
  const el = $('#dk' + d.id); el.innerHTML = `<div class="dh"><i class="dl">${d.id}</i><b class="dn">اختر أغنية</b></div><canvas class="ov" aria-label="الأغنية كاملة، اضغط للتنقل"></canvas>
  <div class="dm"><span class="dt">0:00</span><b class="db">--</b></div><canvas class="jog" aria-label="أسطوانة ${d.id}، حرّكها بإصبعك للسكراتش"></canvas>
  <div class="dbt"><button data-a="cue">كيو</button><button data-a="play" class="dplay" aria-label="تشغيل ديك ${d.id}">${ic('play')}</button><button data-a="sync">سنك</button></div>
  <div class="sl"><span>السرعة</span><output data-o="rate"></output><input type="range" data-k="rate" min="-25" max="25" step="0.1" value="0" aria-label="سرعة ديك ${d.id}"></div>
  <div class="dbt k"><button data-a="k-">طبقة −</button><output data-o="key">0</output><button data-a="k+">طبقة +</button></div>`;
  $('#mx' + d.id).innerHTML = `<h3>${d.id}</h3><div class="strip"><div class="knobs">` + [['hi', 'حاد', -1, 1, 0], ['md', 'وسط', -1, 1, 0], ['lo', 'بيس', -1, 1, 0], ['filt', 'فلتر', -1, 1, 0]].map(([k, n, a, b, v]) => `<label class="knob"><input type="range" data-k="${k}" min="${a}" max="${b}" step="0.02" value="${v}"><i></i><span>${n}</span></label>`).join('') + '</div><label class="fader"><span>الصوت</span><input type="range" data-k="vol" min="0" max="1.2" step="0.02" value="1"></label><canvas class="vu" aria-hidden="true"></canvas></div>';
  $('#lp' + d.id).innerHTML = `<h3>${d.id}</h3><div class="chips">${[.5, 1, 2, 4, 8, 16].map(b => `<button data-lp="${b}">${b === .5 ? '½' : b}</button>`).join('')}</div><div class="cues">${[0, 1, 2, 3].map(i => `<button data-cue="${i}">${i + 1}</button>`).join('')}</div>`;
  $('#fx' + d.id).innerHTML = `<h3>${d.id}</h3><div class="chips">${Object.entries(FXN).map(([k, n]) => `<button data-fx="${k}">${n}</button>`).join('')}<button data-a="brake">فرملة</button></div><label class="kn"><span>القوة</span><input type="range" data-k="wet" min="0" max="1" step="0.02" value="0.5"></label><div class="chips"><button data-a="stem">شيل المغني</button><button data-a="sv" hidden>المغني</button><button data-a="sm" hidden>الموسيقى</button></div>`;
  const hit = e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; ctx();
    if (a === 'play') { if (d.brk) { d.brk = false; } playDeck(d); } if (a === 'sync') { if (d.song) syncDeck(d, !d.sync); }
    if (a === 'cue' && d.song) { if (d.on) { playDeck(d, false); send(d, { seek: d.cue }); d.p = d.cue; } else { const p = posOf(d); if (Math.abs(p - d.cue) < .05) playDeck(d, true); else { d.cue = p; toast('انحفظت نقطة البداية.'); } } }
    if ((a === 'k-' || a === 'k+') && d.song) { d.key = Math.max(-6, Math.min(6, d.key + (a === 'k+' ? 1 : -1))); send(d, { key: d.key }); deckUi(d); }
    if (a === 'brake' && d.on) { d.on = false; send(d, { play: false, brake: true }); deckUi(d); }
    if (a === 'stem') stemDeck(d); if (a === 'sv' || a === 'sm') { const i = a === 'sv' ? 0 : 1; d.sg[i] = d.sg[i] ? 0 : 1; send(d, { gains: d.sg }); deckUi(d); }
    if (b.dataset.lp) setLoop(d, +b.dataset.lp); if (b.dataset.cue) hotCue(d, +b.dataset.cue); if (b.dataset.fx) { d.fx[b.dataset.fx] = !d.fx[b.dataset.fx]; setDeck(d); deckUi(d); }
  };
  const slide = e => { const k = e.target.dataset.k, v = +e.target.value; if (!k) return; if (k === 'rate') { if (d.song) { d.sync = false; setRate(d, 1 + v / 100); } return; } if (k === 'vol' || k === 'filt' || k === 'wet') d[k] = v; else d.eq[{ lo: 0, md: 1, hi: 2 }[k]] = v; setDeck(d); };
  for (const q of ['dk', 'mx', 'lp', 'fx']) { const w = $('#' + q + d.id); w.addEventListener('click', hit); w.addEventListener('input', slide); w.addEventListener('dblclick', e => { const k = e.target.dataset && e.target.dataset.k; if (k) { e.target.value = k === 'vol' ? 1 : k === 'wet' ? .5 : 0; e.target.dispatchEvent(new Event('input', { bubbles: true })); } }); }
  el.querySelector('.ov').onclick = e => { if (!d.song) return; const r = e.target.getBoundingClientRect(), t = (e.clientX - r.left) / r.width * d.song.dur; send(d, { seek: t }); d.p = t; d.t = actx.currentTime; if (d.sync && d.on && other(d).on) align(d); };
  const j = el.querySelector('.jog'); let an = null; const ang = e => { const r = j.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  j.onpointerdown = e => { if (!d.song) return; ctx(); j.setPointerCapture(e.pointerId); an = ang(e); send(d, { scr: 0 }); }; j.onpointermove = e => { if (an == null) return; const a = ang(e); let q = a - an; if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI; an = a; send(d, { scr: q / (2 * Math.PI) * 1.8 }); }; j.onpointerup = j.onpointercancel = () => { if (an == null) return; an = null; send(d, { scr: null }); if (d.sync && d.on && other(d).on) setTimeout(() => align(d), 60); };
}
function deckUi(d) {
  const e = $('#dk' + d.id), q = s => e.querySelector(s), s = d.song; q('.dn').textContent = d.load ? 'لحظة…' : s ? s.name : 'اختر أغنية'; q('.db').textContent = s ? eff(d).toFixed(1) + ' BPM' : '--'; const p = q('.dplay'); p.innerHTML = ic(d.on ? 'pause' : 'play'); p.classList.toggle('on', d.on); q('[data-a=sync]').classList.toggle('on', d.sync); q('[data-k=rate]').value = (d.rate - 1) * 100; q('[data-o=rate]').textContent = ((d.rate - 1) * 100).toFixed(1) + '%'; q('[data-o=key]').textContent = (d.key > 0 ? '+' : '') + d.key;
  $$(`#lp${d.id} [data-lp]`).forEach(b => b.classList.toggle('on', +b.dataset.lp === d.loop)); $$(`#lp${d.id} [data-cue]`).forEach((b, i) => { b.classList.toggle('on', d.cues[i] != null); b.textContent = d.cues[i] != null ? fmt(d.cues[i]) : i + 1; }); $$(`#fx${d.id} [data-fx]`).forEach(b => b.classList.toggle('on', !!d.fx[b.dataset.fx]));
  const f = $('#fx' + d.id); f.querySelector('[data-a=stem]').hidden = d.stems; f.querySelector('[data-a=stem]').disabled = !!d.load || !s; for (const [a, i] of [['sv', 0], ['sm', 1]]) { const b = f.querySelector(`[data-a=${a}]`); b.hidden = !d.stems; b.classList.toggle('on', !!d.sg[i]); }
}
// knobs answer to every habit: turn, drag up/right or down/left, tap the side you want, wheel, arrow keys; double click returns to the middle
let knobTold = false;
const KNOBS = $$('.knob').map(l => {
  const r = l.querySelector('input'), i = l.querySelector('i'), cap = l.querySelector('span'), name = cap.textContent, s = r.max - r.min; let g = null, ct = 0;
  const put = v => { if (Math.abs(v) < s * .025) v = 0; r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }, ang = e => { const b = i.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return [Math.atan2(x, -y) * 180 / Math.PI, Math.hypot(x, y)]; };
  r.addEventListener('input', () => { const v = Math.round(r.value * 100); cap.textContent = (v > 0 ? '+' : '') + v; clearTimeout(ct); ct = setTimeout(() => { cap.textContent = name; }, 900); if (!knobTold && !DK[l.closest('#mxA') ? 'A' : 'B'].song) { knobTold = true; toast('شغّل أغنية في الديك عشان تسمع الفرق.'); } });
  i.onpointerdown = e => { if (e.button) return; e.preventDefault(); const [a, d] = ang(e); g = { x: e.clientX, y: e.clientY, v: +r.value, a, d, sum: 0, mode: '', moved: false }; i.setPointerCapture(e.pointerId); };
  i.onpointermove = e => {
    if (!g) return; const [a, d] = ang(e), dx = e.clientX - g.x, dy = e.clientY - g.y; let q = a - g.a; if (q > 180) q -= 360; if (q < -180) q += 360; g.a = a; if (d > 5) g.sum += q; if (Math.hypot(dx, dy) > 4) g.moved = true; if (!g.moved) return;
    if (!g.mode && g.d > 9 && Math.abs(g.sum) > 30) g.mode = d / g.d < 1.1 && d / g.d > .7 ? 'turn' : 'line'; // a circle keeps its distance from the middle, a straight line does not
    put(g.v + (g.mode === 'turn' ? g.sum / 270 : (dx - dy) / 140) * s);
  };
  i.onpointerup = () => { if (g && !g.moved && g.d > 9) put(+r.min + (Math.max(-135, Math.min(135, g.a)) + 135) / 270 * s); g = null; }; i.onpointercancel = () => { g = null; };
  i.ondblclick = () => put(+r.defaultValue); i.onclick = e => e.preventDefault(); i.addEventListener('wheel', e => { e.preventDefault(); put(+r.value - Math.sign(e.deltaY || e.deltaX) * s * .05); }, { passive: false });
  return { r, i, v: null };
});
$('#xf').oninput = e => { DJ.mixing = false; DJ.gl = null; setX(+e.target.value); }; $('#xf').ondblclick = () => setX(.5);
$('#djSeg').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; DJ.tab = b.dataset.t; $$('#djSeg button').forEach(x => x.classList.toggle('on', x === b)); $$('[data-dt]').forEach(x => { x.hidden = x.dataset.dt !== DJ.tab; }); };
$('#cueClr').onchange = e => { DJ.clr = e.target.checked; };

// ---------- drawing ----------
function art(d, k, id, W, H, paint) { const o = d.art || (d.art = {}); if (o[k] && o[k].id === id) return o[k].cv; const cv = document.createElement('canvas'), z = Math.min(2, devicePixelRatio || 1); cv.width = Math.ceil(W * z); cv.height = Math.ceil(H * z); const g = cv.getContext('2d'); g.scale(z, z); paint(g); o[k] = { id, cv }; return cv; }
function djDraw() {
  if (document.body.classList.contains('full')) fullUi();
  for (const k of KNOBS) if (k.v !== k.r.value) { k.v = k.r.value; const u = (k.v - k.r.min) / (k.r.max - k.r.min); k.i.style.setProperty('--a', u * 270 - 135 + 'deg'); k.i.style.setProperty('--f', Math.min(u, .5) * 270 + 'deg'); k.i.style.setProperty('--t', Math.max(u, .5) * 270 + 'deg'); }
  if (DJ.gl) { const g = DJ.gl, u = Math.min(1, (actx.currentTime - g.t) / g.dur); DJ.x = g.from + (g.to - g.from) * u; $('#xf').value = DJ.x; if (u >= 1) DJ.gl = null; }
  const pal = palNow(), col = [pal[3], pal[1], pal[2]], cv = $('#djWave'), { g, W, H } = sizeCanvas(cv); if (!W) return; g.clearRect(0, 0, W, H); const h = H / 2, sec = Math.min(8, Math.max(4, W / 110));
  decks.forEach((d, i) => {
    const y = i * h + h / 2, m = h / 2 - 5, s = d.song; if (s && s.wave) { const p = posOf(d), dt = sec * d.rate; for (let k = 0; k < 3; k++) { g.fillStyle = col[k]; g.beginPath(); for (let x = 0; x < W; x += 2) { const a = Math.floor((p + (x / W - .5) * dt) * 100), b = Math.max(a + 1, Math.floor((p + ((x + 2) / W - .5) * dt) * 100)); if (a < 0 || a >= s.wave.length / 3) continue; let v = 0; for (let z = a; z < b; z++) v = Math.max(v, s.wave[z * 3 + k] || 0); const q = v / 255 * m * [1, .75, .5][k]; if (q > .5) g.rect(x, y - q, 2, 2 * q); } g.fill(); }
      const L = beatLen(d), b0 = Math.ceil((p - dt / 2 - s.first) / L); for (let b = b0; ; b++) { const x = ((s.first + b * L - p) / dt + .5) * W; if (x > W) break; g.fillStyle = b % 4 ? 'rgba(255,255,255,.3)' : '#ff4d6d'; g.fillRect(x, i * h + 1, 1.5, b % 4 ? 5 : 9); g.fillRect(x, (i + 1) * h - (b % 4 ? 6 : 10), 1.5, b % 4 ? 5 : 9); }
    } else { g.fillStyle = '#b9b3c9'; g.font = '14px "IBM Plex Sans Arabic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i ? 'ديك B فاضي' : 'ديك A فاضي', W / 2, y); }
  }); g.fillStyle = '#3a2d52'; g.fillRect(0, h - .5, W, 1); g.fillStyle = '#ff4d6d'; g.fillRect(W / 2 - 1, 0, 2, H);
  for (const d of decks) {
    const e = $('#dk' + d.id), s = d.song, p = posOf(d); const tx = s ? fmt(p) + ' / ' + fmt(s.dur) : '0:00'; if (d.tx !== tx) e.querySelector('.dt').textContent = d.tx = tx; 
    { const { g, W, H } = sizeCanvas(e.querySelector('.ov')); g.clearRect(0, 0, W, H); if (s && W) { const a = art(d, 'ov', [s.id, W, H, pal[1]].join(), W, H, q => { const n = s.wave.length / 3; for (let x = 0; x < W; x += 2) { const i = Math.floor(x / W * n), v = Math.max(s.wave[i * 3], s.wave[i * 3 + 1]) / 255 * (H - 4); q.fillStyle = pal[1]; q.fillRect(x, (H - v) / 2, 1.5, Math.max(1, v)); } }), px = p / s.dur * W; g.globalAlpha = .4; g.drawImage(a, 0, 0, W, H); g.globalAlpha = 1; g.save(); g.beginPath(); g.rect(px, 0, W, H); g.clip(); g.drawImage(a, 0, 0, W, H); g.restore(); d.cues.forEach(q => { if (q != null) { g.fillStyle = '#ffd27a'; g.fillRect(q / s.dur * W, 0, 2, H); } }); g.fillStyle = '#fff'; g.fillRect(px - 1, 0, 2, H); } }
    { const { g, W, H } = sizeCanvas(e.querySelector('.jog')), r = Math.min(W, H) / 2 - 3; if (r > 0) { const D = 2 * r, a = art(d, 'jog', [D, photo.src, photoOk, pal[2]].join(), D, D, q => { q.translate(r, r); q.fillStyle = '#050308'; q.beginPath(); q.arc(0, 0, r, 0, 7); q.fill(); q.strokeStyle = rgba(pal[2], .1); for (let z = r * .5; z < r; z += 4) { q.beginPath(); q.arc(0, 0, z, 0, 7); q.stroke(); } q.fillStyle = rgba(pal[2], .12); for (const o of [0, Math.PI]) { q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, r, o, o + .5); q.fill(); } q.save(); q.beginPath(); q.arc(0, 0, r * .46, 0, 7); q.clip(); if (photoOk) q.drawImage(photo, -r * .46, -r * .46, r * .92, r * .92); q.restore(); q.fillStyle = pal[2]; q.fillRect(-1.5, -r, 3, r * .22); }); g.clearRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(p / 1.8 * 2 * Math.PI); g.drawImage(a, -r, -r, D, D); g.restore(); g.strokeStyle = d.on ? pal[1] : '#3a2d52'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); } }
    const vu = $('#mx' + d.id + ' .vu'); if (vu.clientWidth) { const { g, W, H } = sizeCanvas(vu), b = new Float32Array(512); if (d.n) d.n.an.getFloatTimeDomainData(b); let m = 0; for (const v of b) m = Math.max(m, Math.abs(v)); d.vu = Math.max(m, (d.vu || 0) * .92); g.clearRect(0, 0, W, H); const n = Math.floor(H / 6); for (let i = 0; i < n; i++) { g.fillStyle = i / n < d.vu ? i / n > .85 ? '#ff4d6d' : i / n > .65 ? '#ffd27a' : '#7be08a' : '#2a2038'; g.fillRect(0, H - 4 - i * 6, W, 4); } }
  }
}

// ---------- song list and automix ----------
const PL = $('#djList');
function drawList() {
  $('#djEmpty').hidden = !!DJ.songs.length; $('#amRow').hidden = DJ.songs.length < 2; PL.replaceChildren(...DJ.songs.map((s, i) => { const r = document.createElement('div'); r.className = 'song' + (decks.some(d => d.song === s) ? ' now' : ''); r.innerHTML = '<div class="si"><b></b><small></small></div><button data-l="A">A</button><button data-l="B">B</button><button data-m="-1" aria-label="ارفعها في القائمة">▲</button><button data-m="1" aria-label="نزّلها في القائمة">▼</button><button data-x class="danger" aria-label="احذفها من القائمة">✕</button>'; r.querySelector('b').textContent = s.name; r.querySelector('small').textContent = (s.net ? 'من النت · ' : '') + (s.bpm ? `${fmt(s.dur)} · ${Math.round(s.bpm)} BPM · ${NOTE[s.key.t]} ${s.key.m === 'maj' ? 'ماجور' : 'مينور'}` : 'بانتظار التحليل…'); r.onclick = async e => { const b = e.target.closest('button'); if (!b) return; ctx(); if (b.dataset.l) loadDeck(DK[b.dataset.l], s); if (b.dataset.m) { const j = i + +b.dataset.m; if (DJ.songs[j]) { [DJ.songs[i], DJ.songs[j]] = [DJ.songs[j], s]; order(); drawList(); } } if ('x' in b.dataset) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'أكيد؟'; return; } DJ.songs.splice(DJ.songs.indexOf(s), 1); await djs('songs', 'readwrite', q => q.delete(s.id)); order(); drawList(); } }; return r; }));
}
const order = () => { try { localStorage.setItem('vs-dj', JSON.stringify(DJ.songs.map(s => s.id))); } catch (e) { /* storage blocked */ } };
$('#djFiles').onchange = async e => {
  const fs = [...e.target.files]; e.target.value = ''; const add = [], bad = [];
  for (const f of fs) { const s = { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: base(f) }; try { await djs('songs', 'readwrite', q => q.put({ ...s, blob: f }, s.id)); DJ.songs.push(s); add.push(s); } catch (err) { dsay('مساحة الجهاز ما كفّت لإضافة الأغنية.', 'err'); break; } } order(); drawList();
  for (const s of add) try { await scan(s); } catch (err) { bad.push(s.name); DJ.songs = DJ.songs.filter(x => x !== s); djs('songs', 'readwrite', q => q.delete(s.id)).catch(() => {}); order(); drawList(); continue; } if (bad.length) dsay('ما قدرت أقرأ: ' + bad.join('، ') + '. جرّب ملف MP3 أو M4A.', 'err'); else if (add.some(s => s.wave)) dsay('الأغاني جاهزة.', 'ok');
};
const nextSong = s => { const i = DJ.songs.indexOf(s); return DJ.songs[i + 1] || ($('#amLoop').checked ? DJ.songs[0] : null); };
$('#amBtn').onclick = async () => { if (DJ.am) { DJ.am = false; amUi(); return; } if (!DJ.songs.length) return; ctx(); DJ.am = true; amUi(); if (!decks.some(d => d.on)) { const d = DK.A; if (!d.song) await loadDeck(d, DJ.songs[0]); setX(0); playDeck(d, true); } };
const amUi = () => { $('#amBtn').textContent = DJ.am ? 'وقّف المكس التلقائي' : 'شغّلهم ورا بعض'; $('#amBtn').classList.toggle('pri', !DJ.am); };
$('#amLen').onchange = e => { DJ.amLen = +e.target.value; };
async function amTick() {
  if (!DJ.am || DJ.amBusy) return; const d = decks.filter(q => q.on).sort((a, b) => (a === DK.A ? DJ.x : 1 - DJ.x) - (b === DK.A ? DJ.x : 1 - DJ.x))[0]; if (!d) { if (!decks.some(q => q.load)) { DJ.am = false; amUi(); } return; } const o = other(d); if (o.on) return; const nx = nextSong(d.song); if (!nx) return; DJ.amBusy = true;
  try {
    if (o.song !== nx || (o.used && o.song === nx)) { await loadDeck(o, nx); o.used = false; o.lead = Math.min(8, nx.first); if (o.lead > .05) { send(o, { seek: o.lead }); o.p = o.lead; } }
    const left = (d.song.end - posOf(d)) / d.rate; if (d.on && !o.on && left <= DJ.amLen + .2) { const q = ratio(o, d); if (Math.abs(q - 1) < .13) syncDeck(o, true); d.sync = false; playDeck(o, true); const len = Math.max(1, Math.min(DJ.amLen, left)); glideX(o === DK.A ? 0 : 1, len); dsay(`أمزج «${o.song.name}»…`); setTimeout(() => { playDeck(d, false); d.used = true; dsay(''); if (o.sync) { o.sync = false; } deckUi(o); }, len * 1000 + 300); }
  } catch (e) { dsay(e.message, 'err'); } DJ.amBusy = false;
}
setInterval(() => { amTick(); // gate effect is scheduled a little ahead, locked to the beat
  if (!DJ.g) return; for (const d of decks) if (d.fx.gate && d.on && d.song) { const L = 60 / eff(d) / 4, p = (posOf(d) - d.song.first) / d.rate, t0 = actx.currentTime; let k = Math.ceil(p / L); d.gk = Math.max(d.gk || 0, t0); for (let t = t0 + k * L - p; t < t0 + .4; t += L, k++) { if (t < d.gk + .001) continue; d.gk = t; d.n.gate.gain.setTargetAtTime(k % 2 ? 1 - d.wet : 1, t, .004); } }
  for (const k in LPS) { const u = DJ.pads[k]; if (u && u.src && !u.blob && u.bpm) { const r = loopBpm(k) / u.bpm; if (r > .7 && r < 1.45) u.src.playbackRate.value = r; } }
  if (DJ.mic) { let m = 0; const b = live.buf; if (live.an) { live.an.getFloatTimeDomainData(b); for (const v of b) m = Math.max(m, Math.abs(v)); } if (m > .06) DJ.talk = performance.now(); ramp(DJ.g.duck.gain, $('#mDuck').checked && performance.now() - (DJ.talk || -9e9) < 700 ? .35 : 1, .08); $('#micLvl').value = Math.min(1, m * 1.4); }
}, 100);

// ---------- pads ----------
// five sets of twelve; the last four of each new set are loops that follow the speed of the playing deck
const LPS = {
  inl1: [100, 2, 'dha ge na ti na ke dhi na'], inl2: [110, 2, 'dha dhi na dha tu na'], inl3: [100, 4, 'dha - na na - na dha - dha - na na - na dhin -'], inl4: [105, 4, 'k,dha h. na ti s,na h. ke k dhi k na h. s,na h. tu ti'],
  khl1: [95, 4, 'D K. K. D K. K. T K.'], khl2: [120, 4, 'D,k K. T K. D K. T,c K. D K. T K. D D. T,c K.'], khl3: [90, 4, 'D - K. T - K. D K. D - T - K. T T. K.'], khl4: [100, 4, 'c - c. c - c. c - c - c. c c. - c c.'],
  hpl1: [90, 4, 'k,h - h - s,h - h k. h - k,h - s,h - h -'], hpl2: [72, 4, 'b,h h. h h. h h. h h c,h h. h b h h. h h'], hpl3: [71, 4, 'b,h - h h. h - s,h - h b h - h - c,h b'], hpl4: [80, 4, 'k,h. - h. - s,h. - h. k. - h. k - s,h. - h. h.'],
  ell1: [124, 4, 'k - o - k,c - o - k - o - k,c - o h.'], ell2: [132, 4, 'k,h. h. o h. k h. o h. k,h. h. o h. k,c h. o c.'], ell3: [140, 4, 'k,h - h - h - h k s,c,h - h - h k. h h.'], ell4: [172, 4, 'k,h - h - s,h - h k. h - k,h - s,h - h h.'],
};
const PACKS = {
  base: ['أساسي', { horn: 'بوق', siren: 'صفارة', zagh: 'زغروطة', clap: 'تصفيق', kick: 'كيك', doum: 'دُم', tak: 'تك', roll: 'رول', scratch: 'سكراتش', laser: 'ليزر', riser: 'صعود', boom: 'انفجار' }],
  ind: ['هندي', { in1: 'دها', in2: 'نا', in3: 'غي', in4: 'تين', in5: 'سيتار', in6: 'سيتار طالع', in7: 'هارمونيوم', in8: 'ناي', inl1: 'كهروا', inl2: 'دادرا', inl3: 'دول هندي', inl4: 'بوليوود' }],
  khl: ['خليجي', { kh1: 'دُم قوي', kh2: 'طق', kh3: 'صك', kh4: 'كف', kh5: 'عود', kh6: 'عود نازل', kh7: 'قانون', kh8: 'كمان', khl1: 'خليجي', khl2: 'خليجي سريع', khl3: 'طبول هادية', khl4: 'كفوف' }],
  hip: ['هيب هوب', { hp1: '808', hp2: 'سنير', hp3: 'كلاب', hp4: 'هات', hp5: '808 نازل', hp6: 'بيانو', hp7: 'ضربة', hp8: 'خدش', hpl1: 'بوم باب', hpl2: 'تراب', hpl3: 'دريل', hpl4: 'لوفاي' }],
  elc: ['إلكتروني', { el1: 'كيك قوي', el2: 'سنير حاد', el3: 'هات مفتوح', el4: 'ووبل', el5: 'ليد', el6: 'كورد', el7: 'سحبة', el8: 'دروب', ell1: 'هاوس', ell2: 'تكنو', ell3: 'دبستب', ell4: 'درم آند بيس' }],
};
const packKeys = () => Object.keys(PACKS[S.pack][1]);
const PADN = Object.assign({}, ...Object.values(PACKS).map(p => p[1])); if (!PACKS[S.pack]) S.pack = 'base';
$('#padPacks').innerHTML = Object.entries(PACKS).map(([k, p]) => `<button data-pk="${k}">${p[0]}</button>`).join('');
const isLoop = k => { const u = DJ.pads[k] || {}; return u.loop !== undefined ? u.loop : !!LPS[k]; };
// one or two seconds of work per set, done while nobody waits
let warmN = 0; async function warm() { const me = ++warmN; for (const k of packKeys()) { if (me !== warmN || curTab !== 'dj') return; try { await padBuf(k); } catch (e) { return; } } }
function pickPack(k) { S.pack = k; save(); $('#pads').innerHTML = packKeys().map((x, i) => `<button data-pad="${x}" style="--c:${['#ff4d6d', '#ff9f43', '#ffd27a', '#7be08a', '#4cc9f0', '#9b6bff'][(i + (i >> 2)) % 6]}"></button>`).join(''); $$('#padPacks button').forEach(b => b.classList.toggle('on', b.dataset.pk === k)); padUi(); }
$('#padPacks').onclick = e => { const b = e.target.closest('[data-pk]'); if (b) { pickPack(b.dataset.pk); warm(); } };
const padUi = () => $$('#pads button').forEach(b => { const u = DJ.pads[b.dataset.pad]; b.textContent = u && u.name || PADN[b.dataset.pad]; b.classList.toggle('mine', !!(u && u.name)); b.classList.toggle('ed', DJ.edit); b.classList.toggle('lp', isLoop(b.dataset.pad)); b.classList.toggle('on', !!(u && u.src)); });
// the speed loops should run at: the louder playing deck, halved or doubled to stay near the loop's own speed
const beatDeck = () => decks.filter(d => d.on && d.song).sort((a, b) => (a === DK.A ? DJ.x : 1 - DJ.x) - (b === DK.A ? DJ.x : 1 - DJ.x))[0];
function loopBpm(k) { const d = beatDeck(), own = LPS[k][0]; if (!d) return own; let v = eff(d); while (v > own * 1.42) v /= 2; while (v < own * .71) v *= 2; return v; }
async function padBuf(k) {
  const u = DJ.pads[k] || (DJ.pads[k] = {}); if (u.blob) { if (!u.buf) u.buf = await decode(u.blob); return u; }
  if (LPS[k]) { const v = loopBpm(k); if (!u.buf || Math.abs(v / u.bpm - 1) > .02) { const [, div, pat] = LPS[k], st = pat.split(' ').map(x => x === '-' ? [] : x.split(',')); u.buf = mkBuf([(await run({ job: 'beat', steps: st, stepDur: 60 / v / div, reps: st.length < 9 ? 4 : 2 })).y]); u.bpm = v; } return u; }
  if (!u.buf) u.buf = mkBuf([(await run({ job: 'pad', k })).y]); return u;
}
function loopStart(k) { // on the next beat of the deck, or of a loop that is already running
  const now = actx.currentTime, d = beatDeck(); if (d) { const L = 60 / eff(d), p = (posOf(d) - d.song.first) / d.rate, w = Math.ceil(p / L) * L - p; return now + (w < .008 ? w + L : w); } const o = Object.values(DJ.pads).find(u => u.src && u.at && u.bpm); if (!o) return now; const L = 60 / o.bpm; return o.at + Math.ceil(Math.max(0, now - o.at) / L) * L;
}
async function hitPad(k) {
  try {
    await djInit(); const u0 = DJ.pads[k]; if (u0 && u0.src) { try { u0.src.stop(); } catch (e) { /* ended */ } u0.src = null; if (isLoop(k)) { padLit(k, false); return; } }
    const lp = isLoop(k), u = await padBuf(k); if (u.src) return; const s = actx.createBufferSource(), grid = lp && LPS[k] && !u.blob; s.buffer = u.buf; s.loop = lp; if (grid) s.playbackRate.value = loopBpm(k) / u.bpm; s.connect(DJ.g.pads); u.at = grid ? loopStart(k) : 0; s.start(u.at); u.src = s; padLit(k, true); s.onended = () => { if (u.src === s) { u.src = null; padLit(k, false); } };
  } catch (e) { dsay(e.message, 'err'); }
}
const padLit = (k, on) => { const b = $(`[data-pad=${k}]`); if (b) b.classList.toggle('on', on); }, padsOff = () => { for (const k in DJ.pads) { const u = DJ.pads[k]; if (u.src) { try { u.src.stop(); } catch (e) { /* ended */ } u.src = null; padLit(k, false); } } }; let padK = null;
$('#pads').onpointerdown = e => { const b = e.target.closest('[data-pad]'); if (!b) return; if (!DJ.edit) hitPad(b.dataset.pad); };
$('#pads').onclick = e => { const b = e.target.closest('[data-pad]'); if (!b) return; if (e.detail === 0 && !DJ.edit) { hitPad(b.dataset.pad); return; } if (DJ.edit) { padK = b.dataset.pad; const u = DJ.pads[padK] || {}; $('#padTitle').textContent = 'الزر: ' + (u.name || PADN[padK]); $('#padLoop').checked = isLoop(padK); $('#padSheet').showModal(); } };
$('#padEdit').onclick = () => { DJ.edit = !DJ.edit; $('#padEdit').textContent = DJ.edit ? 'خلصت التعديل' : 'غيّر الأصوات'; padUi(); }; $('#padVol').oninput = e => { if (DJ.g) ramp(DJ.g.pads.gain, +e.target.value); };
async function setPad(k, blob, name) { const u = { blob, name, loop: $('#padLoop').checked }, was = DJ.pads[k]; if (was && was.src) try { was.src.stop(); } catch (e) { /* ended */ } await decode(blob).then(b => { u.buf = b; }); DJ.pads[k] = u; await djs('pads', 'readwrite', s => s.put({ blob, name, loop: u.loop }, k)); padUi(); $('#padSheet').close(); toast('انحط الصوت على الزر.'); }
$('#padFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { await setPad(padK, f, base(f).slice(0, 14)); } catch (err) { toast(err.message); } };
$('#padRec').onclick = async () => { const b = $('#padRec'); if (DJ.pr) { DJ.pr.stop(); return; } try { const own = !DJ.mic, st = own ? await getMic() : DJ.mic.st, m = MIME(), r = new MediaRecorder(st, m ? { mimeType: m } : {}), ch = []; r.ondataavailable = e => ch.push(e.data); r.onstop = async () => { DJ.pr = null; b.textContent = 'سجّل بصوتك'; if (own) st.getTracks().forEach(t => t.stop()); try { await setPad(padK, new Blob(ch, { type: r.mimeType }), 'صوتي'); } catch (err) { toast(err.message); } }; r.start(); DJ.pr = r; b.textContent = 'وقّف التسجيل'; setTimeout(() => { if (DJ.pr === r) r.stop(); }, 15000); } catch (e) { toast(micMsg(e)); } };
$('#padLoop').onchange = async e => { const u = DJ.pads[padK] || (DJ.pads[padK] = {}); u.loop = e.target.checked; await djs('pads', 'readwrite', s => s.put({ blob: u.blob, name: u.name, loop: u.loop }, padK)); };
$('#padReset').onclick = async () => { { const u = DJ.pads[padK]; if (u && u.src) try { u.src.stop(); } catch (e) { /* ended */ } } DJ.pads[padK] = {}; await djs('pads', 'readwrite', s => s.delete(padK)); padUi(); $('#padSheet').close(); };

// ---------- microphone ----------
function fillMics() { $$('.micSel').forEach(s => { const o = [new Option('المايك: تلقائي', '')]; for (const d of mics) { if (!d.deviceId) continue; const t = classify(d.label); o.push(new Option((t === 'phone' && !/Android|iPhone|iPad|Mobile/.test(navigator.userAgent) ? 'مايك الجهاز' : TYPE[t]) + (d.label ? ' · ' + d.label.slice(0, 34) : ''), d.deviceId)); } s.replaceChildren(...o); s.value = mics.some(d => d.deviceId === S.micId) ? S.micId : ''; }); }
$$('.micSel').forEach(s => { s.onpointerdown = () => { if (!micGranted && !s.asked) { s.asked = 1; getMic().then(st => { st.getTracks().forEach(t => t.stop()); fillMics(); }).catch(e => toast(micMsg(e))); } }; s.onchange = async () => { S.micId = s.value; save(); renderMics(); updateDevLine(); fillMics(); if (DJ.mic) { micStop(); await micStart(); } }; });
async function micStart() {
  await djInit(); if (live.on) liveOff(); const st = await getMic(), c = actx, m = DJ.mic = { st, src: c.createMediaStreamSource(st), hp: c.createBiquadFilter(), cp: c.createDynamicsCompressor(), g: c.createGain(), es: c.createGain(), ed: c.createDelay(1), ef: c.createGain(), rs: c.createGain() }; m.hp.type = 'highpass'; m.hp.frequency.value = 90; m.cp.threshold.value = -22; m.cp.ratio.value = 4; m.ed.delayTime.value = .28; m.ef.gain.value = .4; m.rv = c.createConvolver(); m.rv.normalize = false; m.rv.buffer = DJ.g.rv.buffer;
  m.src.connect(m.hp); m.hp.connect(m.cp); m.cp.connect(m.g); m.g.connect(DJ.g.mic); m.g.connect(m.es); m.es.connect(m.ed); m.ed.connect(m.ef); m.ef.connect(m.ed); m.ed.connect(DJ.g.mic); m.g.connect(m.rs); m.rs.connect(m.rv); m.rv.connect(DJ.g.mic); micSet(); st.getAudioTracks()[0].onended = () => { if (DJ.mic === m) { micStop(); dsay('انفصل المايك.', 'err'); } }; await liveOn(st); fillMics(); micUi(); if ((outLatency() || 0) < 120 && curMic.type === 'phone') toast('البس سماعة عشان ما يصير صفير.');
}
function micStop() { const m = DJ.mic; if (!m) return; DJ.mic = null; if (live.on) liveOff(); for (const k in m) if (m[k].disconnect) m[k].disconnect(); m.st.getTracks().forEach(t => t.stop()); ramp(DJ.g.duck.gain, 1, .1); $('#micLvl').value = 0; micUi(); }
const micSet = () => { const m = DJ.mic; if (!m) return; ramp(m.g.gain, +$('#mVol').value); ramp(m.es.gain, +$('#mEcho').value); ramp(m.rs.gain, +$('#mRev').value * .8); }, micUi = () => { $('#mOn').textContent = DJ.mic ? 'اقفل المايك' : 'افتح المايك'; $('#mOn').classList.toggle('live', !!DJ.mic); };
$('#mOn').onclick = async () => { if (DJ.mic) { micStop(); return; } $('#mOn').disabled = true; try { await micStart(); } catch (e) { DJ.mic = null; dsay(micMsg(e), 'err'); } $('#mOn').disabled = false; }; for (const k of ['mVol', 'mEcho', 'mRev']) $('#' + k).oninput = micSet;

// ---------- recording the set ----------
$('#djRec').onclick = async () => {
  if (DJ.rec) { DJ.rec.stop(); return; } const how = $('#recHow').value; try { await djInit(); if (how !== 'mix' && !DJ.mic) await micStart(); } catch (e) { dsay(micMsg(e), 'err'); return; }
  DJ.g.hold.delayTime.value = DJ.mic ? Math.min(.9, latencyMs() / 1000) : 0; const list = how === 'both' ? ['mix', 'mic'] : [how], t0 = performance.now(), rs = list.map(k => { const m = MIME(), r = new MediaRecorder((k === 'mix' ? DJ.g.recMix : DJ.g.recMic).stream, m ? { mimeType: m, audioBitsPerSecond: 256000 } : {}), ch = []; r.ondataavailable = e => { if (e.data.size) ch.push(e.data); }; r.onstop = async () => { const n = new Date(), tk = { id: 't' + Date.now() + k, kind: k, name: (k === 'mix' ? 'مكس ' : 'صوتي ') + n.toLocaleString(LX.date(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), dur: (performance.now() - t0) / 1000, blob: new Blob(ch, { type: r.mimeType }), at: Date.now() }; DJ.takes.unshift(tk); drawTakes(); try { await djs('takes', 'readwrite', s => s.put({ ...tk, url: undefined }, tk.id)); dsay('انحفظ التسجيل تحت.', 'ok'); } catch (e) { dsay('التسجيل موجود بس ما انحفظ، المساحة ما كفّت. نزّله الحين.', 'err'); } }; r.start(1000); return r; });
  const iv = setInterval(() => { $('#djRecT').textContent = fmt((performance.now() - t0) / 1000); }, 500); DJ.rec = { stop() { clearInterval(iv); rs.forEach(r => r.stop()); DJ.rec = null; $('#djRec').textContent = 'ابدأ التسجيل'; $('#djRec').classList.remove('live'); $('#djRecT').textContent = ''; } }; $('#djRec').textContent = 'وقّف التسجيل'; $('#djRec').classList.add('live');
};
function drawTakes() {
  $('#takes').replaceChildren(...DJ.takes.map(t => { const d = document.createElement('div'); d.className = 'take'; d.innerHTML = '<b></b><audio controls preload="none"></audio><div class="row"><button data-q="mp3">نزّل MP3</button><button data-q="st">أضفه لـ ستيديو</button><button data-q="x" class="danger">احذف</button></div>'; d.querySelector('b').textContent = t.name + ' · ' + fmt(t.dur); d.querySelector('audio').src = t.url || (t.url = URL.createObjectURL(t.blob));
    d.onclick = async e => { const b = e.target.closest('[data-q]'); if (!b) return; const q = b.dataset.q, nm = tr(t.name).replace(/[\\/:*?"<>|]/g, '-'); if (q === 'x') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'متأكد؟'; return; } DJ.takes = DJ.takes.filter(x => x !== t); await djs('takes', 'readwrite', s => s.delete(t.id)); drawTakes(); return; } b.disabled = true; try { if (q === 'mp3') { if (t.dur > 900) { saveBlob(t.blob, nm + (t.blob.type.includes('mp4') ? '.m4a' : '.webm')); toast('التسجيل طويل، فنزّلته بصيغته الأصلية.'); } else { dsay('أحوّله MP3…', 'busy'); const bf = await decode(t.blob); saveBlob(await encode(bf), nm + '.mp3'); dsay('تم. تلقاه في «التنزيلات».', 'ok'); } } else { if (t.dur > 480) throw new Error('ستيديو يقبل لين ٨ دقايق.'); const bf = await decode(t.blob); if (t.kind === 'mic') addVocal(mono(bf), 'صوتي من الدي جي', curMic ? curMic.type : S.upType, 0); else addTrack({ name: t.name, raw: bf }); toast('انضاف في ستيديو.'); } } catch (err) { dsay(err.message, 'err'); } b.disabled = false; }; return d; }));
}
// ---------- page switching, keys, start-up ----------
// everything on one landscape screen
async function djFull(on) {
  document.body.classList.toggle('full', on); document.body.classList.remove('lib'); if (on) { scrollTo(0, 0); warm(); }
  if (on) { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); DJ.fs = true; } catch (e) { DJ.fs = false; } try { await screen.orientation.lock('landscape'); } catch (e) { /* computers and iPhone */ } if (!document.body.classList.contains('full') && document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  else { try { screen.orientation.unlock(); } catch (e) { /* not supported */ } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); DJ.fs = false; }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && DJ.fs) djFull(false); });
$('#djFull').onclick = () => { ctx(); djFull(true); }; $('#fOut').onclick = () => djFull(false); $('#fLib').onclick = () => document.body.classList.toggle('lib'); $('#fMic').onclick = () => $('#mOn').click(); $('#fRec').onclick = () => $('#djRec').click();
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('full') && !document.querySelector('dialog[open]')) { if (document.body.classList.contains('lib')) document.body.classList.remove('lib'); else djFull(false); } });
document.addEventListener('pointerdown', e => { if (document.body.classList.contains('lib') && !e.target.closest('.djlib,#fLib,dialog')) document.body.classList.remove('lib'); });
function fullUi() { const r = $('#fRec'), t = DJ.rec ? '● ' + ($('#djRecT').textContent || '0:00') : 'تسجيل', m = $('#fMic'), on = !!DJ.mic; if (DJ.ft !== t) { DJ.ft = t; r.textContent = t; r.classList.toggle('live', !!DJ.rec); } if (DJ.fm !== on) { DJ.fm = on; m.classList.toggle('live', on); } }
function djEnter() { warm();  if (P.on && !recOn) halt(); stopTan(); stopPrev(); fillMics(); }
function djLeave() { if (DJ.rec) { toast('تسجيل الدي جي لسه شغال.'); return; } decks.forEach(d => { if (d.on) playDeck(d, false); }); padsOff(); if (document.body.classList.contains('full')) djFull(false); DJ.am = false; amUi(); if (DJ.mic) micStop(); }
addEventListener('keydown', e => { if (curTab !== 'dj' || e.repeat || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey) return; const k = e.code, m = { KeyQ: () => playDeck(DK.A), KeyW: () => $('#dkA [data-a=cue]').click(), KeyE: () => $('#dkA [data-a=sync]').click(), KeyP: () => playDeck(DK.B), KeyO: () => $('#dkB [data-a=cue]').click(), KeyI: () => $('#dkB [data-a=sync]').click() }; if (m[k]) { ctx(); m[k](); e.preventDefault(); } const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'].indexOf(k); if (n >= 0) hitPad(packKeys()[n]); });
decks.forEach(deckUi); pickPack(S.pack); amUi(); drawList();
(async () => { try { const all = await djs('songs', 'readonly', s => s.getAll()), ord = JSON.parse(localStorage.getItem('vs-dj') || '[]'); DJ.songs = all.map(({ blob, ...s }) => s).sort((a, b) => (ord.indexOf(a.id) + 1 || 1e6) - (ord.indexOf(b.id) + 1 || 1e6)); const ks = await djs('pads', 'readonly', s => s.getAllKeys()), vs = await djs('pads', 'readonly', s => s.getAll()); ks.forEach((k, i) => { DJ.pads[k] = vs[i]; }); DJ.takes = (await djs('takes', 'readonly', s => s.getAll())).map(t => ({ ...t, url: undefined })).sort((a, b) => b.at - a.at); drawList(); padUi(); drawTakes(); } catch (e) { /* storage blocked */ } })();
