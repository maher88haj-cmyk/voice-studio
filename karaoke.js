'use strict';
// Karaoke: pick a song, moving lyrics, live pitch against the singer's melody, score, voice styles, share.
// Every performance is a normal studio project (proj.kar holds the lyrics, the melody guide and the score).
const K = { step: 'pick', busy: false, stage: '', orig: {}, segs: [], idx: -1, pts: 0, n: 0, good: 0, sung: 0, lock: null, file: null, old: [], seen: 0, si: 0, req: 0 };
const kar = () => proj.kar, role = r => tracks.find(t => t.role === r), mine = () => tracks.filter(t => t.role === 'me').pop();
const kSynced = () => !!(kar() && kar().lines.length && kar().lines[0].t != null);
function kStep(s) { K.step = s; $$('#sing [data-k]').forEach(d => { d.hidden = d.dataset.k !== s; }); if (s === 'pick') kList(); if (s === 'prep') kPrep(); if (s === 'done') kResult(); if (s === 'drill') drillUi(); scrollTo(0, 0); }
const kBusy = on => { K.busy = on; $$('#sing [data-k=prep] button,#sing [data-k=prep] input').forEach(b => { if (!['kStemStop', 'kFind', 'kUse', 'kHindi', 'kTitle', 'kArtist'].includes(b.id) && !b.closest('#kHits')) b.disabled = on; }); };

// ---------- 1. pick ----------
async function karPick(buf, name, artist) {
  if (stemW) { say('فيه أغنية ثانية تنفصل الحين. انتظرها تخلص.', 'err'); return; }
  clearTimeout(saveT); if (tracks.length) await saveProj().catch(() => {}); newProj(); proj.name = name; projLabel();
  proj.kar = { title: name, artist: artist || '', lines: [], off: 0, key: 0, segs: [], guide: null, score: null }; K.orig = { music: buf, vox: null }; K.segs = []; K.file = null;
  addSong({ name: 'الموسيقى', raw: buf, role: 'music' }); if (location.hash !== '#sing') location.hash = '#sing'; kStep('prep'); say('');
  const m = mono(buf).getChannelData(0).slice(), id = proj.id; run({ job: 'key', x: m }, [m.buffer]).then(r => { if (proj.id === id) { songKey = r.key.t; tanBuf = null; buildNotes(); changed(); } }).catch(() => {}); kAuto();
}
$('#kFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { await karPick(await readFile(f), base(f), ''); } catch (err) { say(err.message, 'err'); } };
async function kList() {
  histUi();
  const L = DJ.songs.filter(s => !s.net), row = (t, sub, btn, fn) => { const d = document.createElement('div'); d.className = 'song'; d.innerHTML = '<div class="si"><b dir="auto"></b><small></small></div><button></button>'; d.querySelector('b').textContent = t; d.querySelector('small').textContent = sub; const b = d.querySelector('button'); b.textContent = btn; b.onclick = fn; return d; };
  $('#kMine').hidden = !L.length; $('#kSongs').replaceChildren(...L.map(s => row(s.name, s.dur ? fmt(s.dur) : '', 'غنّ', async () => { try { say('أقرأ الملف…', 'busy'); const [a, b] = await songPcm(s); if (a.length > 480 * SR) throw new Error('الملف طويل، الحد ٨ دقائق'); await karPick(mkBuf([a, b]), s.name, ''); } catch (e) { say(e.message, 'err'); } })));
  let all = []; try { all = (await idb('proj', 'readonly', s => s.getAll())).filter(p => p.kar && (p.kar.score || p.kar.ready) && p.tracks.length).sort((a, b) => b.at - a.at); } catch (e) { /* storage blocked */ }
  $('#kPast').hidden = !all.length; $('#kOld').replaceChildren(...all.map(p => row(p.name, p.kar.score ? '★'.repeat(p.kar.score.stars) + ' · ' + p.kar.score.total : 'جاهزة للغناء', p.kar.score ? 'افتح' : 'غنّ', async () => { if (K.busy) return; K.busy = true; clearTimeout(saveT); if (tracks.length) await saveProj().catch(() => {}); if (p.id !== proj.id) await loadProj(p.id); K.busy = false; kOpen(); say(''); kStep(kar().score ? 'done' : 'prep'); })));
}
function kOpen() { const m = role('music'), v = role('vox'); K.orig = { music: m && m.raw, vox: v && v.raw, base: kar().key }; K.segs = kar().segs || []; K.file = null; kScript(kar()); } // after reopening, the saved key is the new starting point

// ---------- 2. prepare ----------
function kPrep() {
  const k = kar(); if (!k) { kStep('pick'); return; } $('#kTitle').value = $('#kSong').textContent = k.title; $('#kArtist').value = k.artist; $('#kKey').textContent = (k.key > 0 ? '+' : '') + k.key; $('#kOff').value = k.off; $('#kOffV').textContent = k.off.toFixed(1) + ' ث';
  const v = role('vox'); $('#kStem').hidden = !!v; $('#kStemNote').textContent = v ? (kar().guide ? 'صوت المغني انشال، وتطلع لك نغمته وأنت تغني.' : 'صوت المغني انشال.') : 'تطلع لك الموسيقى لحالها، ونغمة المغني على الشاشة، والدرجة تصير أدق. أول مرة يحمّل ٧٩ ميجا.'; $('#kHelpL').hidden = !v; if (v) $('#kHelp').checked = !v.mute;
  const n = k.lines.length; $('#kLyrNote').textContent = !n ? 'ما فيه كلمات للحين.' : kSynced() ? `الكلمات جاهزة ومتزامنة، ${n} سطر.` : `الكلمات جاهزة بس مو متزامنة، ${n} سطر.`; $('#kOffL').hidden = !kSynced(); $('#kSync').hidden = !n || kSynced(); $('#kResync').hidden = !kSynced(); const hi = k.lines.some(l => l.o != null); $('#kHindi').hidden = !hi; $('#kHindi').textContent = k.hindi ? 'اعرضها بحروف إنجليزية' : 'اعرضها بالحروف الهندية'; $('#kText').value = k.lines.map(l => l.x).join('\n'); duetPrep();
}
$('#kTitle').onchange = e => { kar().title = proj.name = e.target.value.trim() || kar().title; projLabel(); changed(); }; $('#kArtist').onchange = e => { kar().artist = e.target.value.trim(); changed(); };
$('#kOff').oninput = e => { kar().off = +e.target.value; $('#kOffV').textContent = kar().off.toFixed(1) + ' ث'; changed(); }; $('#kHelp').onchange = e => { const v = role('vox'); if (v) { v.mute = !e.target.checked; v.vol = -16; live1(); changed(true); } };
$('#kBack').onclick = () => { if (!K.busy) { halt(); say(''); kStep('pick'); } };
// lyrics
const clean1 = s => s.replace(/\.(mp3|m4a|wav)$/i, '').replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/official|lyrics?|video|audio|\bhd\b|\bhq\b|\b\d{3}k(bps)?\b|حصري[اًا]*|كلمات/gi, ' ').replace(/^\s*\d+[\s._-]+/, '').replace(/[_|]+/g, ' ').replace(/\s+/g, ' ').trim();
function parseLrc(s) { const o = []; for (const l of String(s).split(/\r?\n/)) { const ts = [...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)], x = l.replace(/\[[^\]]*\]/g, '').replace(/<\d+:[^>]*>/g, '').trim(); for (const m of ts) if (x) o.push({ t: +m[1] * 60 + +m[2].replace(':', '.'), x: x.slice(0, 200) }); } return o.sort((a, b) => a.t - b.t).slice(0, 400); }
const parsePlain = s => String(s).split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 400).map(x => ({ t: null, x: x.slice(0, 200) }));
// x is what the singer sees, o keeps the original Hindi letters
function kScript(k) { for (const l of k.lines) { if (l.o == null && HINDI.test(l.x)) l.o = l.x; if (l.o != null) l.x = k.hindi ? l.o : roman(l.o); } }
function kSet(lines) { kar().lines = lines; kScript(kar()); proj.lyrics = lines.map(l => l.x).join('\n'); lyrLoad(); changed(); kPrep(); }
// The artist box may hold the uploader's name, so a search with no result is repeated with the title alone, then with its parts.
async function kLook(k) {
  const t = clean1(k.title), qs = [clean1(k.title + ' ' + k.artist), t, clean1(t.replace(/\b(cover|remix|slowed|reverb|lofi|lo-fi|acoustic|unplugged|karaoke|instrumental|version|full song|song|ft\.?|feat\.?)\b.*$/i, '')), ...t.split(/\s+[-–—~:]\s+/).reverse()]; let bad = null, met = false;
  for (const q of [...new Set(qs)].filter(q => q.length > 1).slice(0, 5)) for (let go = 0; go < 2; go++) {
    try { const j = await getJson('https://lrclib.net/api/search?q=' + encodeURIComponent(q)); if (!Array.isArray(j)) throw new Error('busy'); met = true; const r = j.filter(x => !x.instrumental && (x.syncedLyrics || x.plainLyrics)); if (r.length) return r; break; } catch (e) { bad = e; await sleep(800); }
  }
  if (!met && bad) throw bad; return [];
}
async function kTake(sets) { // lyrics chosen or typed by hand are placed on the voice too
  const k = kar(), was = K.busy; if (!K.orig.vox || was) { k.off = 0; k.auto = 0; kSet(sets[0].lines); return; } kBusy(true); try { await kPlace(sets, k); if (proj.kar === k) say(k.auto === 2 ? 'جاهزة! الكلمات راكبة على صوت المغني.' : 'جاهزة، بس توقيت الكلمات تقريبي في هذه الأغنية.', 'ok'); } finally { kBusy(false); if (K.step === 'prep') kPrep(); }
}
async function kFind(auto) {
  const k = kar(), me = ++K.req, q = clean1(k.title), box = $('#kHits'), D = K.orig.music ? K.orig.music.duration : 0; box.replaceChildren(); if (!q) return; $('#kFindMsg').textContent = 'أدوّر على الكلمات…';
  try {
    const r = (await kLook(k)).sort((a, b) => !!b.syncedLyrics - !!a.syncedLyrics || Math.abs(a.duration - D) - Math.abs(b.duration - D)).slice(0, 8);
    if (me !== K.req || proj.kar !== k) return; const use = async x => { $('#kFindMsg').textContent = ''; box.replaceChildren(); await kTake([{ near: !!x.syncedLyrics && Math.abs(x.duration - D) < 3, lines: linesOf(x) }]); };
    if (auto && r[0] && r[0].syncedLyrics && Math.abs(r[0].duration - D) < 3) { use(r[0]); return; }
    $('#kFindMsg').textContent = r.length ? 'اختر أغنيتك. الأقرب لطول ملفك أول:' : 'ما لقيت كلمات بهذا الاسم. عدّل الاسم فوق، أو ألصق الكلمات بنفسك.';
    box.replaceChildren(...r.map(x => { const d = document.createElement('div'); d.className = 'song net'; d.innerHTML = '<div class="si"><b dir="auto"></b><small dir="auto"></small></div><button>اختر</button>'; d.querySelector('b').textContent = roman(x.trackName); d.querySelector('small').textContent = `${fmt(x.duration)} · ${x.artistName}`; if (x.syncedLyrics) { const s = document.createElement('span'); s.className = 'badge'; s.textContent = 'متزامنة'; d.querySelector('button').before(s); } d.querySelector('button').onclick = () => use(x); return d; }));
  } catch (e) { if (me === K.req) $('#kFindMsg').textContent = NOFF; }
}
$('#kHindi').onclick = () => { const k = kar(); k.hindi = !k.hindi; kSet(k.lines); };
$('#kFind').onclick = () => kFind(false); $('#kUse').onclick = () => { const s = $('#kText').value, l = parseLrc(s), o = kar().lines; if (l.length) { kTake([{ near: true, lines: l }]); return; } const n = parsePlain(s); if (kSynced() && n.length === o.length) n.forEach((x, i) => { x.t = o[i].t; }); n.forEach((x, i) => { if (o[i] && o[i].x === x.x && o[i].o != null) x.o = o[i].o; }); if (n.length > 1 && n[0].t == null && K.orig.vox) { kTake([{ near: false, lines: n }]); return; } kSet(n); toast('انحفظت الكلمات.'); };
$('#kSync').onclick = $('#kResync').onclick = () => kStage('sync');
// singer removal, melody guide and key
// everything a picked song needs, in one go: lyrics, music without the singer, and every line on the singer's own time
let earW = null, earN = 0;
function ear(m, tx) {
  if (!earW) earW = new Worker('listen.js'); const n = ++earN; return new Promise((res, rej) => { earW.onmessage = e => { const d = e.data; if (d.type === 'p') { if (K.busy) say(d.msg, 'busy'); return; } if (d.n !== n) return; d.type === 'err' ? rej(new Error(d.msg)) : res(d); }; earW.onerror = () => { earW.terminate(); earW = null; rej(new Error('worker')); }; earW.postMessage({ ...m, n }, tx || []); });
}
const linesOf = x => x.syncedLyrics ? parseLrc(x.syncedLyrics) : parsePlain(x.plainLyrics);
async function kFit(sets) { // sets: [{ lines, near }] ; returns the best one with its new times
  const vox = K.orig.vox; sets = sets.filter(s => s.lines.length > 1); if (!vox || !sets.length) return null; const id = proj.id + ':' + vox.length, m = { id, sets: sets.map(s => ({ near: s.near, lines: s.lines.map(l => ({ t: l.t, x: l.o || l.x })) })) };
  let r = await ear(m); if (r.type === 'need') { const n = Math.ceil(vox.duration * 16000), o = new OfflineAudioContext(1, n, 16000), s = o.createBufferSource(); s.buffer = mono(vox); s.connect(o.destination); s.start(); const x = (await o.startRendering()).getChannelData(0).slice(); r = await ear({ ...m, x }, [x.buffer]); }
  return { sure: r.sure, lines: sets[r.i].lines.map((l, i) => ({ ...l, t: Math.max(0, Math.round(r.t[i] * 100) / 100) })) };
}
async function kPlace(sets, k) { // puts lyrics on the voice; without a voice they stay as they came
  let r = null; if (K.orig.vox) try { r = await kFit(sets); } catch (e) { console.warn('timing', e.message); } if (proj.kar !== k) return null; if (!r && !sets.length) return null; const near = sets.find(s => s.near) || sets[0]; k.off = 0; k.auto = r ? (r.sure ? 2 : 1) : 0; kSet(r ? r.lines : near.lines); return r;
}
async function kAuto() {
  const k = kar(), D = K.orig.music.duration, look = kLook(k).catch(() => null); K.auto = true; say('أجهّز أغنيتك…', 'busy'); const cut = await kSplit(); K.auto = false; if (proj.kar !== k) return; const hits = await look; if (proj.kar !== k) return; kBusy(true);
  try {
    const near = x => Math.abs(x.duration - D) < 3, L = (hits || []).filter(x => x.syncedLyrics).sort((a, b) => Math.abs(a.duration - D) - Math.abs(b.duration - D)).slice(0, 5), S = (L.length ? L : (hits || []).slice(0, 2)).map(x => ({ near: near(x) && !!x.syncedLyrics, lines: linesOf(x) })).filter(s => s.lines.length > 1);
    if (S.length) await kPlace(S, k); if (proj.kar !== k) return; const voice = !!K.orig.vox;
    if (!S.length) { say(hits ? 'ما لقيت كلمات لهذه الأغنية. تقدر تغني بدونها، أو تكتب اسمها الصحيح تحت.' : 'ما قدرت أجيب الكلمات. تأكد من النت، أو غنّ بدونها.', 'err'); $('#kMore').open = true; }
    else if (k.auto === 2) say('جاهزة! الكلمات راكبة على صوت المغني.', 'ok'); else say(voice ? 'جاهزة، بس توقيت الكلمات تقريبي في هذه الأغنية.' : cut || 'جاهزة. الكلمات على توقيتها الأصلي.', voice || !cut ? 'ok' : 'err');
  } finally { if (proj.kar === k) { kBusy(false); if (K.orig.vox || k.lines.length) { k.ready = true; proj.kept = true; changed(); } if (K.step === 'prep') kPrep(); } }
}
$('#kStem').onclick = async () => { const bad = await kSplit(); if (bad || !kar() || !kar().lines.length) return; kBusy(true); const k = kar(); await kPlace([{ near: true, lines: k.lines }], k); kBusy(false); say('جاهزة! الكلمات راكبة على صوت المغني.', 'ok'); if (K.step === 'prep') kPrep(); };
async function kSplit() { // returns a message when it did not work
  let bad = ''; if (stemW) { say('فيه أغنية ثانية تنفصل الحين. انتظرها تخلص.', 'err'); return 'فيه أغنية ثانية تنفصل الحين. انتظرها تخلص.'; } const id = proj.id; halt(); kBusy(true); $('#kStemStop').hidden = false;
  try {
    const [L, R] = stereo(K.orig.music), r = await separate(L, R, 2); if (proj.id !== id) return 'x'; const by = n => r.stems.find(s => s.name === n), m = by('music'), v = by('vocals'); K.orig = { music: mkBuf([m.L, m.R]), vox: mkBuf([v.L, v.R]) };
    const x = mono(K.orig.vox).getChannelData(0).slice(), n = x.length; say('أطلّع نغمة المغني…', 'busy'); const g = await run({ job: 'hum', x }, [x.buffer]); kar().guide = packGuide(g.tr, n / SR); kar().segs = K.segs = toSegs(g.tr, n / SR); const clear = K.segs.reduce((a, s) => a + s.t1 - s.t0, 0) > Math.max(3, n / SR * .04); if (!clear) { kar().guide = null; kar().segs = K.segs = []; }
    const mt = role('music'); mt.raw = K.orig.music; addTrack({ name: 'صوت المغني', kind: 'stem', col: COL.vocals, raw: K.orig.vox, mute: true, vol: -16, isSong: true, role: 'vox' }); if (kar().key) await kApplyKey(); if (!K.auto) say(clear ? 'جاهزة. البس السماعة وابدأ الغناء.' : 'انشال الصوت، بس ما لقيت نغمة واضحة للمغني. الدرجة بتقيس ثبات نغمتك.', 'ok'); changed(true);
  } catch (e) { bad = e.message; say(bad, 'err'); } $('#kStemStop').hidden = true; kBusy(false); if (K.step === 'prep') kPrep(); return bad;
}
$('#kStemStop').onclick = () => { const b = $('#stemStop'); if (!b.hidden) b.click(); };
function packGuide(tr, dur) { const n = tr.semis.length, s = new Int16Array(n); for (let i = 0; i < n; i++) s[i] = tr.voiced[i] && !isNaN(tr.semis[i]) ? Math.round(tr.semis[i] * 100) : -1; return { dt: dur / Math.max(1, n - 1), s }; }
function toSegs(tr, dur) {
  const n = tr.semis.length, dt = dur / Math.max(1, n - 1), o = []; let c = null, off = 0; const end = () => { if (c && c.t1 - c.t0 > .09) o.push({ t0: c.t0, t1: c.t1, m: c.sum / c.k }); c = null; };
  for (let i = 0; i < n; i++) { const v = tr.voiced[i] && !isNaN(tr.semis[i]), s = tr.semis[i]; if (!v) { if (c && i * dt - c.t1 > .06) end(); continue; } if (c && Math.abs(s - c.sum / c.k) > .75) { if (++off > 3) { end(); off = 0; } else continue; } else off = 0; if (!c) c = { t0: i * dt, t1: i * dt, sum: 0, k: 0 }; c.t1 = i * dt; c.sum += s; c.k++; } end(); return o;
}
const guideAt = t => { const g = kar().guide; if (!g) return null; const v = g.s[Math.round(t / g.dt)]; return v > 0 ? v / 100 + kar().key : null; };
async function kApplyKey() { const rel = kar().key - (K.orig.base || 0); for (const [r, b] of [['music', K.orig.music], ['vox', K.orig.vox]]) { const t = role(r); if (!t || !b) continue; if (!rel) { t.raw = b; continue; } const ch = stereo(b), y = (await run({ job: 'stretch', chs: ch, tempo: 1, semis: rel }, ch.map(c => c.buffer))).chs; t.raw = mkBuf(y); } if (songKey != null && K.k0 !== kar().key) tanBuf = null; changed(true); }
let keyT = null; const kKey = d => { const k = kar(), v = Math.max(-6, Math.min(6, k.key + d)); if (v === k.key) return; if (songKey != null) songKey = ((songKey + v - k.key) % 12 + 12) % 12; k.key = v; kPrep(); clearTimeout(keyT); keyT = setTimeout(async () => { halt(); kBusy(true); try { await kApplyKey(); say('تغيّرت الطبقة.', 'ok'); } catch (e) { say(e.message, 'err'); } kBusy(false); }, 700); };
$('#kUp').onclick = () => kKey(1); $('#kDn').onclick = () => kKey(-1); $('#kHear').onclick = () => { clearTimeout(K.ht); if (P.on) { halt(); return; } stopTan(); play(Math.min(30, projDur() / 3)); K.ht = setTimeout(() => { if (!K.stage && K.step === 'prep') halt(); }, 12000); };

// ---------- 3. stage ----------
function kStage(mode) {
  K.stage = mode; K.idx = -2; K.pts = K.n = K.good = 0; K.seen = 0; K.si = 0; document.body.classList.add('kon'); $('#kStage').hidden = false; $('#kSt').textContent = kar().title; $('#kPts').textContent = mode !== 'sync' && kar().guide ? '0' : ''; $('#kWord').textContent = mode === 'sync' ? 'اضغط «هنا» أول ما يبدأ كل سطر.' : ''; $('#kTap').hidden = mode !== 'sync'; $('#kLane').hidden = mode === 'sync';
  const L = $('#kLines'); L.classList.toggle('free', mode === 'sing' && !kSynced()); L.replaceChildren(...(kar().lines.length ? kar().lines : [{ x: mode === 'sing' ? tr('غنّ وشوف نغمتك فوق.') : '' }]).map(l => { const d = document.createElement('div'), sp = document.createElement('span'); sp.textContent = l.x; d.append(sp); d.dir = 'auto'; d.className = /[\u0590-\u08ff]/.test(l.x) ? 'r' : 'l'; return d; })); [...L.children].forEach((d, i) => d.classList.toggle('mate', !myLine(i))); L.scrollTop = 0;
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { K.lock = l; }).catch(() => {}); stopTan(); netStop(); if (mode === 'sync') play(0); else if (mode === 'drill') dRec(); else kSing();
}
// a take being replaced is only muted until the new one is safely recorded
const kReplace = l => { K.old = l; l.forEach(t => { t.mute = true; }); kStage('sing'); };
function kUnstage() { K.old.forEach(t => { t.mute = false; }); K.stage = ''; document.body.classList.remove('kon'); $('#kStage').hidden = true; if (K.lock) { K.lock.release().catch(() => {}); K.lock = null; } }
async function kSing() {
  const D = projDur(); K.sung = D; await record({ count: 4, len: D, backing: true, from: 0, ladder: false, msg: ' ', skip: () => { if (K.sung >= 5) return false; say(''); toast('غنّيت أقل من ٥ ثواني، فما انحفظت.'); return true; }, done: kDone }); if (!recOn) kUnstage(); else K.ran = true;
}
$('#kGo').onclick = () => { if (!K.busy) kReplace(tracks.filter(t => t.role === 'me')); };
$('#kStop').onclick = () => { if (K.stage === 'sync') { kSyncEnd(); return; } if (!recOn) return; K.sung = posNow(); stopRec(); };
$('#kTap').onclick = () => { const l = kar().lines; if (!P.on) return; if (!K.si) K.tm = []; K.tm[K.si] = Math.max(0, posNow() - .12); K.si++; if (K.si >= l.length) kSyncEnd(); };
function kSyncEnd() { halt(); P.pos = 0; const l = kar().lines, n = K.si; kUnstage(); if (n < 2) { if (l.length > 1) { toast('ما تغيّر شي. اضغط «هنا» مع كل سطر.'); return; } } const gap = n > 1 ? (K.tm[n - 1] - K.tm[0]) / (n - 1) : 4; kar().off = 0; if (n) kSet(l.map((x, i) => ({ ...x, t: i < n ? K.tm[i] : K.tm[n - 1] + gap * (i - n + 1) }))); toast('تزامنت الكلمات.'); }
addEventListener('keydown', e => { if (K.stage === 'sync' && e.code === 'Space' && !e.repeat) { e.preventDefault(); $('#kTap').click(); } });
const fold12 = d => ((d % 12) + 18) % 12 - 6;
function kTick() {
  if (K.step === 'done' && curTab === 'sing' && !K.stage) { const d = projDur(), p = posNow(); if (K.pl !== P.on) { K.pl = P.on; $('#kPlay').innerHTML = ic(P.on ? 'pause' : 'play'); } if (P.on) $('#kSeek').value = d ? p / d * 1000 : 0; $('#kTime').textContent = fmt(p) + ' / ' + fmt(d); }
  if (!K.stage) return; if (K.stage !== 'sync' && K.ran && !recOn) { K.ran = false; kUnstage(); return; } if (K.stage === 'sync' && !P.on) { kSyncEnd(); return; }
  const on = P.on, t = on ? posNow() : 0, D = projDur(), k = kar(), L = $('#kLines'), ls = k.lines; $('#kClock').textContent = fmt(t) + ' / ' + fmt(D);
  if (K.stage === 'sync') { if (K.idx !== K.si) { K.idx = K.si; kMark(L, K.si); } return; }
  if (kSynced()) { const u = t - k.off; let i = -1; while (i + 1 < ls.length && ls[i + 1].t <= u) i++; if (i !== K.idx) { K.idx = i; kMark(L, i); if (partOf(0) != null) $('#kWord').textContent = myLine(Math.max(0, i)) ? 'دورك' : mateName(); } if (i >= 0) { const e = i + 1 < ls.length ? ls[i + 1].t : ls[i].t + 5, q = Math.min(1, (u - ls[i].t) / Math.min(e - ls[i].t, 8)); L.children[i].style.setProperty('--p', Math.round(q * 100) + '%'); } const nx = ls[i + 1], w = nx ? nx.t - u : 0; $('#kWait').textContent = nx && w > 0 && w < 60 && (i < 0 ? w > 1 : w < 5 && nx.t - ls[i].t > 9) ? '♪ ' + Math.ceil(w) : ''; }
  else if (ls.length && D) { L.scrollTop = Math.max(0, t / D * L.scrollHeight - L.clientHeight / 2); }
  const now = performance.now(); if (recOn && on && now - K.seen > 90) {
    K.seen = now; const g = guideAt(t - latencyMs() / 1000); if (g != null && myTime(t)) { K.n++; if (live.cur != null) { const a = Math.abs(fold12(live.cur - g)); if (a < 1) { K.good++; K.pts += a < .5 ? 10 : 5; $('#kPts').textContent = K.pts; } } if (K.n >= 25) { const r = K.good / K.n; $('#kWord').textContent = r > .75 ? 'ممتاز!' : r > .5 ? 'حلو!' : r > .25 ? 'قريب، كمّل' : 'اسمع النغمة وقرّب منها'; K.n = K.good = 0; } }
  }
  if (k.guide && K.segs.length) kLane(t); else drawLadder($('#kLane'), true);
}
function kMark(L, i) { [...L.children].forEach((d, j) => { d.classList.toggle('now', j === i); d.classList.toggle('past', j < i); if (j !== i) d.style.removeProperty('--p'); }); const d = L.children[Math.max(0, Math.min(i, L.children.length - 1))]; if (d) L.scrollTo({ top: d.offsetTop - L.clientHeight * .38, behavior: 'smooth' }); }
function kLane(t) {
  const { g, W, H } = sizeCanvas($('#kLane')); if (!W) return; g.clearRect(0, 0, W, H); const S0 = K.segs, key = kar().key, span = 6, x0 = W * .3, X = u => x0 + (u - t) / span * W;
  if (K.rng !== S0) { const v = S0.map(s => s.m).sort((a, b) => a - b); K.rng = S0; K.lo = v[Math.floor(v.length * .03)] - 3; K.hi = v[Math.floor(v.length * .97)] + 3; if (K.hi - K.lo < 12) { const m = (K.hi + K.lo) / 2; K.lo = m - 6; K.hi = m + 6; } }
  const Y = m => 8 + (K.hi - Math.max(K.lo, Math.min(K.hi, m))) / (K.hi - K.lo) * (H - 16), h = Math.max(8, (H - 16) / (K.hi - K.lo)); g.fillStyle = 'rgba(201,196,216,.25)'; g.fillRect(x0, 0, 2, H);
  const lat = latencyMs() / 1000, cur = live.cur, gm = guideAt(t - lat);
  for (const s of S0) { const a = X(s.t0), b = X(s.t1); if (b < 0 || a > W) continue; const hit = cur != null && s.t0 <= t && s.t1 >= t - lat && Math.abs(fold12(cur - s.m - key)) < .8; if (hit) s.hit = t; g.fillStyle = s.hit != null && s.hit <= t ? '#7be08a' : s.t1 < t ? 'rgba(155,107,255,.35)' : '#9b6bff'; g.beginPath(); g.roundRect(a, Y(s.m) - h / 2, Math.max(5, b - a), h, h / 2); g.fill(); }
  if (cur != null) { const ref = gm != null ? gm - key : (K.lo + K.hi) / 2; const m = ref + fold12(cur - key - ref); g.fillStyle = gm != null && Math.abs(fold12(cur - gm)) < .8 ? '#7be08a' : '#ffd27a'; g.beginPath(); g.arc(x0, Y(m), 9, 0, 7); g.fill(); g.strokeStyle = '#0b0712'; g.lineWidth = 2; g.stroke(); }
}

// ---------- 4. score and result ----------
function kScore(tr, dur) {
  const n = tr.semis.length, dt = dur / Math.max(1, n - 1), g = kar().guide, key = kar().key, V = i => i >= 0 && i < n && tr.voiced[i] && !isNaN(tr.semis[i]) ? tr.semis[i] : null, cl = v => Math.max(0, Math.min(1, v)); let pitch = 0, time = 0, late = 0;
  if (g) {
    const m = Math.min(g.s.length, Math.floor(dur / g.dt)), st = Math.max(1, Math.round(.02 / g.dt)), own = kar().duet ? Uint8Array.from({ length: m }, (x, i) => myTime(i * g.dt)) : null; let best = null;
    for (let o = -.3; o <= .301; o += .05) { let c = 0, a = 0, k = 0; for (let i = 0; i < m; i += st) { if (g.s[i] < 0 || own && !own[i]) continue; k++; const s = V(Math.round((i * g.dt + o) / dt)); if (s == null) continue; a++; const d = Math.abs(fold12(s - g.s[i] / 100 - key)); c += d <= .5 ? 1 : cl((2 - d) / 1.5); } if (k && (!best || c > best.c)) best = { c, a, k, o }; }
    if (!best) return kFree(tr, dur); late = best.o; pitch = best.a ? cl((best.c / best.a - .2) / .7) : 0; time = cl(best.a / best.k / .8);
  } else return kFree(tr, dur);
  return Object.assign(kTotal(pitch, time, true), { o: late });
}
function kFree(tr, dur) { // without the singer's melody only steadiness can be judged
  const s = []; for (let i = 0; i < tr.semis.length; i++) if (tr.voiced[i] && !isNaN(tr.semis[i])) s.push(tr.semis[i]); let x = 0, y = 0; for (const v of s) { x += Math.cos(2 * Math.PI * v); y += Math.sin(2 * Math.PI * v); } const c = Math.atan2(y, x) / 2 / Math.PI; let ok = 0; for (const v of s) { const d = Math.abs((((v - c) % 1) + 1.5) % 1 - .5); ok += d <= .2 ? 1 : Math.max(0, (.5 - d) / .3); }
  const cl = v => Math.max(0, Math.min(1, v)); return kTotal(s.length ? cl((ok / s.length - .6) / .35) : 0, cl(s.length / Math.max(1, tr.semis.length) / .35), false);
}
function kTotal(p, t, guided) { const total = Math.round(100 * (.7 * p + .3 * t) * Math.min(1, t * 1.15)); return { total, pitch: Math.round(p * 100), time: Math.round(t * 100), guided, stars: total >= 88 ? 5 : total >= 72 ? 4 : total >= 55 ? 3 : total >= 35 ? 2 : 1 }; }
async function kDone(b) {
  K.ran = false; kUnstage(); const end = Math.min(b.duration, K.sung); tracks = tracks.filter(x => !K.old.includes(x)); K.old = []; if (end < b.duration - .2) b = mkBuf([b.getChannelData(0).slice(0, Math.round(end * SR))]);
  say('أحسب درجتك…', 'busy'); K.file = null; const x = b.getChannelData(0).slice(), job = run({ job: 'hum', x }, [x.buffer]), t = addVocal(b, 'صوتي', curMic ? curMic.type : 'phone', 0); t.role = 'me'; if (!S.autoFx) processTrack(t);
  const r = await job; kar().score = kScore(r.tr, b.duration); t.score = kar().score; kar().rows = lineRows(r.tr, b.duration, kar().score.o); DR.all = false; histAdd(); proj.kept = true; changed(true); kStep('done');
}
function kResult() {
  const s = kar() && kar().score; if (!s) { kStep(kar() ? 'prep' : 'pick'); return; } $('#kName').textContent = kar().title; $('#kTotal').textContent = s.total; $('#kStars').textContent = '★'.repeat(s.stars) + '☆'.repeat(5 - s.stars); $('#kStars').setAttribute('aria-label', `${s.stars} من ٥ نجوم`);
  $('#kP').value = s.pitch; $('#kPv').textContent = s.pitch + '٪'; $('#kT').value = s.time; $('#kTv').textContent = s.time + '٪'; $('#kPl').textContent = s.guided ? 'النغمة' : 'ثبات النغمة'; $('#kTl').textContent = s.guided ? 'لحقت على المغني' : 'كم غنّيت';
  $('#kSay').textContent = (s.total >= 88 ? 'أداء ممتاز!' : s.total >= 72 ? 'حلو مرة!' : s.total >= 55 ? 'زين، وتقدر أحسن.' : s.total >= 35 ? 'بداية طيبة. جرّب مرة ثانية.' : 'جرّب طبقة أوطى أو أعلى، وغنّ مرة ثانية.'); $('#kNote').hidden = s.guided;
  const me = mine(), mu = role('music'); $('#kFx').innerHTML = Object.entries(PRESETS).map(([k, [n]]) => `<button data-p="${k}" class="${me && me.fx && me.fx.preset === k ? 'on' : ''}">${n}</button>`).join(''); if (me) { $('#kVm').value = me.vol; $('#kNg').value = me.off; $('#kNgV').textContent = Math.round(me.off * 1000) + ' ms'; } if (mu) $('#kVs').value = mu.vol; $('#kShare').textContent = 'شارك الأغنية'; K.duo = null; $('#kSend').textContent = 'أرسل الدويتو'; $('#kSendBox').hidden = !(kar().duet && kar().duet.me === 0); if (kar().duet) $('#kSendNote').textContent = `دورك خلص! أرسله إلى ${mateName()} عشان يكتمل الدويتو.`; histSong(); coachUi();
}
$('#kFx').onclick = e => { const b = e.target.closest('[data-p]'), t = mine(); if (!b || !t) return; const p = PRESETS[b.dataset.p][1]; t.fx = fxOf(b.dataset.p); S.voice = fxOf(b.dataset.p); save(); t.rev = p.reverb; t.revSize = p.size; K.file = null; kResult(); processTrack(t); };
$('#kPlay').onclick = () => { if (P.on) { halt(); return; } netStop(); stopTan(); stopPrev(); if (P.pos >= projDur() - .05) P.pos = 0; play(); }; $('#kSeek').oninput = e => { const p = e.target.value / 1000 * projDur(); if (P.on) play(p); else P.pos = p; };
const kEdit = () => { K.file = K.duo = null; $('#kSend').textContent = 'أرسل الدويتو'; $('#kShare').textContent = 'شارك الأغنية'; changed(); };
$('#kVm').oninput = e => { const t = mine(); if (t) { t.vol = +e.target.value; live1(); kEdit(); } }; $('#kVs').oninput = e => { const t = role('music'); if (t) { t.vol = +e.target.value; live1(); kEdit(); } };
$('#kNg').oninput = e => { const t = mine(); if (!t) return; t.off = +e.target.value; $('#kNgV').textContent = Math.round(t.off * 1000) + ' ms'; clearTimeout(t.rt); t.rt = setTimeout(replay, 250); kEdit(); };
$('#kAgain').onclick = () => { const t = mine(); halt(); kReplace(t ? [t] : []); };
$('#kDuet').onclick = () => { halt(); const t = mine(); if (t) t.name = uniq('الصوت الأول'); kReplace([]); };
$('#kNew').onclick = () => { halt(); say(''); kStep('pick'); }; $('#kEditB').onclick = () => { halt(); say(''); kStep('prep'); }; $('#kStudio').onclick = () => { location.hash = '#studio'; };
async function kMake() {
  if (K.file) return K.file; const t = mine(); if (t && t.busy) throw new Error('صوتك لسه يتجهز. انتظر شوي.'); halt(); say('أجهّز الأغنية…', 'busy'); await sleep(30); const b = await encode(await mixdown()); say('');
  return K.file = new File([b], (proj.name || tr('أغنيتي')).replace(/[\\/:*?"<>|]/g, '-') + '.mp3', { type: 'audio/mpeg' });
}
const kDo = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { if (e.name !== 'AbortError') say(e.message, 'err'); } b.disabled = false; };
$('#kSave').onclick = e => kDo(e.target, async () => { const f = await kMake(); saveBlob(f, f.name); say('تم. تلقاها في «التنزيلات».', 'ok'); });
// Sharing must follow a tap directly, so the first tap prepares the file and the second one opens the share menu.
$('#kShare').onclick = e => kDo(e.target, async () => {
  if (!K.file) { const f = await kMake(); if (navigator.canShare && navigator.canShare({ files: [f] })) { e.target.textContent = 'جاهزة، اضغط للمشاركة'; return; } saveBlob(f, f.name); say('هذا الجهاز ما يدعم المشاركة، فنزّلتها لك في «التنزيلات».', 'ok'); return; }
  await navigator.share({ files: [K.file], title: K.file.name });
});
$('#kCard').onclick = e => kDo(e.target, async () => {
  const c = document.createElement('canvas'), g = c.getContext('2d'), s = kar().score; c.width = c.height = 1080; const bg = g.createLinearGradient(0, 0, 1080, 1080); bg.addColorStop(0, '#2a1650'); bg.addColorStop(1, '#0b0712'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1080);
  if (photo.naturalWidth) { const w = photo.naturalWidth, h = photo.naturalHeight, m = Math.min(w, h); g.save(); g.beginPath(); g.arc(540, 330, 210, 0, 7); g.clip(); g.drawImage(photo, (w - m) / 2, (h - m) * .35, m, m, 330, 120, 420, 420); g.restore(); g.strokeStyle = '#c9c4d8'; g.lineWidth = 8; g.beginPath(); g.arc(540, 330, 214, 0, 7); g.stroke(); }
  g.textAlign = 'center'; g.direction = LX.on ? 'ltr' : 'rtl'; g.fillStyle = '#f3f1f8'; g.font = '800 58px Tajawal,sans-serif'; g.fillText(kar().title, 540, 640, 960); g.fillStyle = '#9b6bff'; g.font = '800 200px Tajawal,sans-serif'; g.fillText(String(s.total), 540, 840); g.fillStyle = '#ffd27a'; g.font = '80px sans-serif'; g.direction = 'ltr'; g.fillText('★'.repeat(s.stars) + '☆'.repeat(5 - s.stars), 540, 940); g.fillStyle = '#b9b3c9'; g.font = '600 38px Tajawal,sans-serif'; g.fillText(tr(S.uname || 'كاريوكي'), 540, 1020, 960);
  saveBlob(await new Promise(r => c.toBlob(r, 'image/png')), tr('درجتي') + '.png'); say('نزلت بطاقة الدرجة في «التنزيلات».', 'ok');
});
function singEnter() { if (P.on && !recOn) halt(); if (K.step === 'pick') kList(); else if (!kar()) kStep('pick'); else kStep(K.step); }
function singLeave() { if (!recOn) halt(); }
