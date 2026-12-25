'use strict';
// Line coach: which lines went off the melody, practising one line at a time, and progress over the weeks.
const HINT = { miss: 'ما غنيتها كاملة', low: 'نازل عن النغمة', high: 'طالع عن النغمة', shaky: 'النغمة مو ثابتة', ok: 'مضبوطة' };
const DR = { i: -1, first: null, now: null, buf: null, from: 0, all: false, busy: false };

// ---------- duet parts: whose line is it ----------
const partOf = i => { const d = kar() && kar().duet, n = d ? kar().lines.length : 0; return !d || d.mode === 'all' || !kSynced() ? null : d.mode === 'one' ? i % 2 : d.mode === 'four' ? Math.floor(i / 4) % 2 : i < n / 2 ? 0 : 1; };
const myLine = i => { const p = partOf(i); return p == null || p === kar().duet.me; };
const lineAt = t => { const l = kar().lines, u = t - kar().off; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].t <= u) a = m + 1; else b = m; } return a - 1; };
const myTime = t => { if (!kar().duet || partOf(0) == null) return true; const i = lineAt(t); return i < 0 ? myLine(0) : myLine(i); };

// ---------- judging one line ----------
function lineSpan(i) { const l = kar().lines, a = l[i].t + kar().off, n = l[i + 1]; return [Math.max(0, a), Math.min(n ? n.t + kar().off : a + 7, a + 12)]; }
// tr: pitch track that starts at time t0 of the song; o: how late the singer is
function lineScore(tr, dur, t0, i, o) {
  const g = kar().guide, key = kar().key, n = tr.semis.length, dt = dur / Math.max(1, n - 1), [a, b] = lineSpan(i), dv = []; let k = 0, c = 0;
  for (let j = Math.max(0, Math.ceil(a / g.dt)), e = Math.min(g.s.length, b / g.dt); j < e; j++) {
    if (g.s[j] < 0) continue; k++; const q = Math.round((j * g.dt + o - t0) / dt); if (q < 0 || q >= n || !tr.voiced[q] || isNaN(tr.semis[q])) continue;
    const d = fold12(tr.semis[q] - g.s[j] / 100 - key); dv.push(d); c += Math.abs(d) <= .5 ? 1 : Math.max(0, (2 - Math.abs(d)) / 1.5);
  }
  if (k * g.dt < .35) return null; const cl = v => Math.max(0, Math.min(1, v)), cov = dv.length / k, p = dv.length ? cl((c / dv.length - .2) / .7) : 0, v = Math.round(100 * (.7 * p + .3 * cl(cov / .8)) * Math.min(1, cl(cov / .8) * 1.15)), m = dv.sort((x, y) => x - y)[dv.length >> 1] || 0;
  return { i, v, h: cov < .4 ? 'miss' : v >= 75 ? 'ok' : m < -.6 ? 'low' : m > .6 ? 'high' : 'shaky' };
}
function lineRows(tr, dur, o) { if (!kar().guide || !kSynced()) return null; const r = kar().lines.map((l, i) => myLine(i) && l.t + kar().off < dur - 1.5 ? lineScore(tr, dur, 0, i, o || 0) : null).filter(Boolean); return r.length > 1 ? r : null; }

// ---------- list on the result page ----------
function coachUi() {
  const rows = kar().rows, box = $('#kCoach'); box.hidden = !rows; if (!rows) return; const bad = rows.filter(r => r.v < 75).sort((a, b) => a.v - b.v), show = DR.all ? rows : bad.slice(0, 4);
  $('#kCoachNote').textContent = bad.length ? `${rows.length - bad.length} من ${rows.length} جملة مضبوطة. هذي اللي تحتاج شغل:` : 'كل الجُمل مضبوطة، ما شاء الله!'; $('#kCoachAll').textContent = DR.all ? 'أصعب الجُمل بس' : 'كل الجُمل';
  $('#kRows').replaceChildren(...show.map(r => { const d = document.createElement('div'); d.className = 'song'; d.innerHTML = '<div class="si"><b dir="auto"></b><small></small></div><button>تدرّب</button>'; d.querySelector('b').textContent = kar().lines[r.i] ? kar().lines[r.i].x : ''; const s = d.querySelector('small'); s.textContent = `${r.v}٪ · ${HINT[r.h]}`; s.className = r.v >= 75 ? 'good' : r.v < 45 ? 'poor' : ''; d.querySelector('button').onclick = () => drill(r.i); return d; }));
}
$('#kCoachAll').onclick = () => { DR.all = !DR.all; coachUi(); };

// ---------- practice page ----------
function drill(i) { halt(); stopPrev(); const r = kar().rows.find(x => x.i === i); Object.assign(DR, { i, first: r ? r.v : null, now: null, buf: null }); say(''); kStep('drill'); }
function drillUi() {
  const l = kar() && kar().lines[DR.i]; if (!l) { kStep(kar() && kar().score ? 'done' : 'pick'); return; } const n = DR.now; $('#dLine').textContent = l.x; $('#dVal').textContent = (n ? n.v : DR.first == null ? 0 : DR.first) + '٪';
  $('#dHint').textContent = n ? (n.v >= 85 ? 'ممتاز! ضبطتها.' : HINT[n.h]) + (DR.first != null ? ` · كانت ${DR.first}٪` : '') : 'اسمع المغني، وبعدها غنّها لحالها.'; $('#dHear').hidden = !role('vox'); $('#dMine').hidden = $('#dPut').hidden = !DR.buf; $('#dPut').disabled = DR.busy;
  $('#dSing').textContent = n ? 'مرة ثانية' : 'غنّها'; $('#dNext').hidden = !(kar().rows || []).some(r => r.v < 75 && r.i !== DR.i);
}
const cutBuf = (b, a, z) => { const s = Math.max(0, Math.round(a * SR)), e = Math.min(b.length, Math.round(z * SR)); return mkBuf([...Array(b.numberOfChannels).keys()].map(c => { const d = b.getChannelData(c).slice(s, Math.max(e, s + 64)), f = Math.min(800, d.length >> 1); for (let i = 0; i < f; i++) { d[i] *= i / f; d[d.length - 1 - i] *= i / f; } return d; })); };
$('#dHear').onclick = () => { const v = role('vox'), [a, b] = lineSpan(DR.i); if (v) preview(cutBuf(v.raw, a - .2, b + .1)); };
$('#dMine').onclick = () => { const [a, b] = lineSpan(DR.i); if (DR.buf) preview(cutBuf(DR.buf, a - .2 - DR.from, b + .2 - DR.from)); };
$('#dBack').onclick = () => { stopPrev(); say(''); kStep('done'); };
$('#dNext').onclick = () => { const L = kar().rows.filter(r => r.v < 75 && r.i !== DR.i).sort((a, b) => a.v - b.v); if (L.length) drill(L[0].i); };
$('#dSing').onclick = () => { stopPrev(); K.old = tracks.filter(t => t.role === 'me' && !t.mute); K.old.forEach(t => { t.mute = true; }); kStage('drill'); };
async function dRec() { // a short take with a little music before the line
  const [a, b] = lineSpan(DR.i), from = Math.max(0, a - 2.5); DR.take = null;
  await record({ count: a - from < 1.5 ? 4 : 0, len: b - from + .6, backing: true, from, ladder: false, msg: ' ', done: async buf => {
    const old = K.old; kUnstage(); K.old = []; old.forEach(t => { t.mute = false; }); say('أسمع جملتك…', 'busy'); const x = buf.getChannelData(0).slice(), r = await run({ job: 'hum', x }, [x.buffer]); let best = null;
    for (let o = -.3; o <= .301; o += .05) { const s = lineScore(r.tr, buf.duration, from, DR.i, o); if (s && (!best || s.v > best.v)) best = s; }
    DR.now = best; DR.buf = buf; DR.from = from; say(''); if (K.step === 'drill') drillUi();
  } }); if (!recOn) { kUnstage(); K.old = []; } else K.ran = true;
}
// puts the practised line into the song in place of the old one, then judges the whole take again
$('#dPut').onclick = async () => {
  const t = mine(); if (!t || !DR.buf || DR.busy) return; DR.busy = true; $('#dPut').disabled = true; stopPrev(); halt(); const id = proj.id, i = DR.i;
  try {
    snap(); const [a, b] = lineSpan(i), y = t.raw.getChannelData(0), n = DR.buf.getChannelData(0), s = Math.max(0, Math.round((a - .12 - t.off) * SR)), e = Math.round((b - .04 - t.off) * SR), sh = Math.round((t.off - DR.from) * SR), out = new Float32Array(Math.max(y.length, e)), F = 1100; out.set(y);
    for (let k = s; k < e; k++) { const w = Math.min(1, (k - s) / F, (e - k) / F), v = n[k + sh] || 0; out[k] = out[k] * (1 - w) + v * w; }
    t.raw = mkBuf([out]); t.wave = null; K.file = null; say('أركّب الجملة في أغنيتك…', 'busy'); await processTrack(t); const x = out.slice(), r = await run({ job: 'hum', x }, [x.buffer]); if (proj.id !== id) return;
    kar().score = t.score = kScore(r.tr, out.length / SR); kar().rows = lineRows(r.tr, out.length / SR, kar().score.o); changed(true); say('انحطت الجملة في أغنيتك، والدرجة تحدّثت.', 'ok'); if (K.step === 'drill') kStep('done');
  } catch (err) { say(err.message, 'err'); } finally { DR.busy = false; $('#dPut').disabled = false; }
};

// ---------- progress ----------
const HIST = () => Array.isArray(S.hist) ? S.hist : (S.hist = []);
function histAdd() { const s = kar().score; HIST().push({ d: Date.now(), n: kar().title, v: s.total, g: s.guided ? 1 : 0 }); if (S.hist.length > 400) S.hist.splice(0, S.hist.length - 400); save(); }
function histSong() { const L = HIST().filter(h => h.n === kar().title && h.g === (kar().score.guided ? 1 : 0)); $('#kBest').hidden = L.length < 2; if (L.length > 1) $('#kBest').textContent = `غنيتها ${L.length} مرات · أول مرة ${L[0].v} · أحسن درجة ${Math.max(...L.map(h => h.v))}`; }
function histUi() {
  const L = HIST(), now = Date.now(), W = []; for (const h of L) { const w = Math.floor((now - h.d) / 6048e5); if (w >= 0 && w < 6) (W[w] = W[w] || []).push(h.v); } const ks = Object.keys(W).map(Number); $('#kProg').hidden = !ks.length; if (!ks.length) return;
  $('#kWeeks').replaceChildren(...ks.map(w => { const v = Math.round(W[w].reduce((a, b) => a + b, 0) / W[w].length), d = document.createElement('div'); d.className = 'kbar'; d.innerHTML = '<span></span><meter min="0" max="100"></meter><span></span>'; d.children[0].textContent = w === 0 ? 'هذا الأسبوع' : w === 1 ? 'الأسبوع الماضي' : `قبل ${w} أسابيع`; d.children[1].value = v; d.children[2].textContent = v; return d; }));
  const by = {}; for (const h of L) if (h.g) (by[h.n] = by[h.n] || []).push(h.v); const up = Object.entries(by).filter(([, v]) => v.length > 1 && Math.max(...v) > v[0]).map(([n, v]) => [n, v[0], Math.max(...v)]).sort((a, b) => b[2] - b[1] - a[2] + a[1]).slice(0, 3);
  $('#kUps').replaceChildren(...up.map(([n, a, b]) => { const d = document.createElement('div'); d.className = 'song'; d.innerHTML = '<div class="si"><b dir="auto"></b></div><span dir="ltr"></span>'; d.querySelector('b').textContent = n; d.querySelector('span').textContent = a + ' → ' + b; return d; }));
}
