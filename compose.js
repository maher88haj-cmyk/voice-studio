'use strict';
// Compose: hum to melody, rhythms, mouth-beat loops.
const M = { tr: null, notes: [], undo: [], sel: -1, tonic: 0, inst: 'oud', quant: false, beat: 'maqsum', group: 'ar', mouth: null };
const INSTN = { oud: 'عود', qanun: 'قانون', ney: 'ناي', violin: 'كمان', sitar: 'سيتار', harmonium: 'هارمونيوم', piano: 'بيانو', pad: 'سنث ناعم' };
const GROUPS = { in: 'هندي', ar: 'عربي وخليجي', md: 'حديث' };
// "-" is a rest and "." after a hit makes it soft. div = steps per beat.
const BEATS = {
  teentaal: ['in', 'تين تال (١٦)', 2, 'dha dhin dhin dha dha dhin dhin dha dha tin tin na na dhin dhin dha'], keherwa: ['in', 'كهروا (٨)', 2, 'dha ge na ti na ke dhi na'], dadra: ['in', 'دادرا (٦)', 2, 'dha dhi na dha tu na'], rupak: ['in', 'روباك (٧)', 2, 'tin tin na dhi na dhi na'], jhaptal: ['in', 'جهب تال (١٠)', 2, 'dhi na dhi dhi na ti na dhi dhi na'],
  maqsum: ['ar', 'مقسوم', 2, 'D T K. T D K. T K.'], baladi: ['ar', 'بلدي', 2, 'D D K. T D K. T K.'], saidi: ['ar', 'صعيدي', 2, 'D T K. D D K. T K.'], malfuf: ['ar', 'ملفوف', 4, 'D K. K. T K. K. T K.'], ayub: ['ar', 'أيوب', 4, 'D - - K D - T -'], samai: ['ar', 'سماعي ثقيل (١٠)', 2, 'D - - T - D D T - -'], khaliji: ['ar', 'خليجي', 4, 'D K. K. D K. K. T K.'],
  pop: ['md', 'بوب', 4, 'k,h - h - s,h - h - k,h - h,k - s,h - h -'], hiphop: ['md', 'هيب هوب', 4, 'k,h - h - s,h - h k. h - k,h - s,h - h -'], trap: ['md', 'تراب', 4, 'b,h - h - h - h h. c,h - h b h h. h -'], house: ['md', 'هاوس', 4, 'k - o - k,c - o - k - o - k,c - o -'], reggaeton: ['md', 'ريغيتون', 4, 'k,h - h s h,k - s,h - k,h - h s h,k - s,h -'],
};
const parseB = k => BEATS[k][3].split(' ').map(x => x === '-' ? [] : x.split(','));
const setBpm = v => { S.bpm = Math.max(50, Math.min(180, Math.round(v) || 90)); $('#bpm').value = S.bpm; save(); };
$('#bpm').onchange = e => { setBpm(+e.target.value); if (beatOn) playBeat(); if (M.quant) drawRoll(); };
let taps = []; $('#tap').onclick = () => { const n = performance.now(); taps = taps.filter(x => n - x < 2500).concat(n).slice(-6); click(ctx().currentTime, taps.length === 1); if (taps.length > 2) { setBpm(60000 / ((n - taps[0]) / (taps.length - 1))); } };
$('#cSeg').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; $$('#cSeg button').forEach(x => x.classList.toggle('on', x === b)); $$('[data-cp]').forEach(p => { p.hidden = p.dataset.cp !== b.dataset.c; }); stopBeat(); drawRoll(); };
const askRemix = () => tracks.length && toast('انضاف للأغنية. تلقاه في «الاستوديو».');

// ---------- melody ----------
const scaleList = () => SCALES.slice(0, 2).flatMap(g => g[1]).map(([k, , iv]) => [k, iv]);
const humIvs = () => SC[S.scale].iv;
async function analyseHum(buf) {
  const x = buf.getChannelData(0).slice(); const r = await run({ job: 'hum', x, scales: scaleList() }, [x.buffer]); if (!r.fits.length) throw new Error('ما سمعت لحن واضح. دندن أعلى وأطول شوي، وجرّب مرة ثانية.');
  M.tr = r.tr; M.fits = r.fits; S.scale = r.fits[0].key; S.tonic = r.fits[0].t; $('#humOut').hidden = false; scaleChanged(); say('طلّعت لحنك. اختر الآلة واسمعه.', 'ok');
}
async function reNotes() { if (!M.tr) return; const r = await run({ job: 'hum', tr: M.tr, ivs: humIvs(), tonic: saTonic() }); M.notes = r.notes; M.undo = []; M.sel = -1; if (!M.notes.length) say('ما لقيت نوتات واضحة. جرّب مقام ثاني أو دندن مرة ثانية.', 'err'); drawFits(); drawRoll(); }
scaleHooks.push(() => { if (M.tr) reNotes().catch(e => say(e.message, 'err')); });
function drawFits() { $('#fits').replaceChildren(...(M.fits || []).map(f => { const b = document.createElement('button'); b.textContent = `${SC[f.key].t} · ${NOTE[f.t]}`; b.className = f.key === S.scale && f.t === saTonic() ? 'on' : ''; b.onclick = () => { S.scale = f.key; S.tonic = f.t; scaleChanged(); }; return b; })); }
const recBtnText = (b, on, a, z) => { b.textContent = on ? z : a; };
$('#humBtn').onclick = async () => { if (recOn) { stopRec(); return; } await record({ count: S.countIn ? 4 : 0, len: 0, backing: true, ladder: false, msg: 'أسمعك… دندن اللحن، واضغط الزر لما تخلص', done: analyseHum }); watchRec($('#humBtn'), 'ابدأ الدندنة'); };
function watchRec(b, label) { if (!recOn) return; b.textContent = 'وقّف'; const t = setInterval(() => { if (!recOn) { clearInterval(t); b.textContent = label; } }, 150); }
$('#humFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { await analyseHum(mono(await readFile(f))); } catch (err) { say(err.message, 'err'); } };
$('#humFromVoc').onclick = async () => { const t = [...tracks].reverse().find(x => x.kind === 'vocal'); if (t) try { await analyseHum(t.raw); } catch (e) { say(e.message, 'err'); } };
function finalNotes() { if (!M.quant) return M.notes; const q = 60 / S.bpm / 4; return M.notes.map(n => { const t = Math.round(n.t / q) * q; return { ...n, t, d: Math.max(q, Math.round((n.t + n.d) / q) * q - t) }; }); }
$('#quant').onchange = e => { M.quant = e.target.checked; drawRoll(); };
let rollBox = null;
function drawRoll() {
  const cv = $('#roll'); if (!cv.clientWidth || !M.notes.length) { rollBox = null; if (cv.clientWidth) { const { g, W, H } = sizeCanvas(cv); g.clearRect(0, 0, W, H); } return; } const { g, W, H } = sizeCanvas(cv), ns = finalNotes(), end = Math.max(...ns.map(n => n.t + n.d)), lo = Math.min(...ns.map(n => n.m)) - 1.5, hi = Math.max(...ns.map(n => n.m)) + 1.5, X = t => 44 + t / end * (W - 54), h = Math.max(8, Math.min(18, (H - 16) / (hi - lo) * .85)), Y = m => 8 + (hi - m) / (hi - lo) * (H - 16);
  g.clearRect(0, 0, W, H); g.font = '13px "IBM Plex Sans Arabic",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; const sa = saTonic(); for (let o = 0; o < 11; o++) for (const v of humIvs()) { const m = sa + 12 * o + v; if (m < lo || m > hi) continue; g.fillStyle = v === 0 ? 'rgba(183,155,255,.8)' : 'rgba(183,155,255,.18)'; g.fillRect(44, Y(m), W - 50, 1); if (hi - lo < 20 || v === 0) { g.fillStyle = v === 0 ? '#b79bff' : '#b9b3c9'; g.fillText(sarLabel(v, 0), 6, Y(m)); } }
  if (M.quant) { g.fillStyle = 'rgba(255,255,255,.09)'; for (let t = 0; t < end; t += 60 / S.bpm) g.fillRect(X(t), 0, 1, H); }
  rollBox = ns.map((n, i) => { const r = [X(n.t), Y(n.m) - h / 2, Math.max(4, X(n.t + n.d) - X(n.t) - 1.5), h]; g.fillStyle = i === M.sel ? '#ffffff' : '#9b6bff'; g.beginPath(); g.roundRect(r[0], r[1], r[2], r[3], 4); g.fill(); return r; });
}
$('#roll').onclick = e => { if (!rollBox) return; const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let b = -1, bd = 30; rollBox.forEach((q, i) => { const dx = Math.max(q[0] - x, 0, x - q[0] - q[2]), dy = Math.max(q[1] - y, 0, y - q[1] - q[3]), d = Math.hypot(dx, dy); if (d < bd) { bd = d; b = i; } }); M.sel = b; if (b >= 0) tone(M.notes[b].m, ctx().currentTime + .02, .4); drawRoll(); };
$('#noteEd').onclick = e => {
  const a = e.target.dataset.n; if (!a) return; if (a === 'undo') { if (M.undo.length) { M.notes = M.undo.pop(); M.sel = -1; drawRoll(); } return; } if (M.sel < 0) { toast('اضغط على نوتة في الرسم أول.'); return; }
  M.undo.push(M.notes.map(n => ({ ...n }))); if (a === 'del') { M.notes.splice(M.sel, 1); M.sel = -1; } else { const n = M.notes[M.sel], sa = saTonic(), all = []; for (let o = 0; o < 11; o++) for (const v of humIvs()) all.push(sa + 12 * o + v); n.m = a === '1' ? all.find(m => m > n.m + .01) ?? n.m : all.reverse().find(m => m < n.m - .01) ?? n.m; tone(n.m, ctx().currentTime + .02, .4); } drawRoll();
};
$('#insts').innerHTML = Object.entries(INSTN).map(([k, n]) => `<button data-i="${k}" class="${k === M.inst ? 'on' : ''}">${n}</button>`).join('');
const render = async () => { if (!M.notes.length) throw new Error('ما فيه نوتات. دندن اللحن أول.'); const r = await run({ job: 'melody', notes: finalNotes(), inst: M.inst }); say(''); return mkBuf([r.y]); };
$('#insts').onclick = async e => { const b = e.target.closest('[data-i]'); if (!b) return; M.inst = b.dataset.i; $$('#insts button').forEach(x => x.classList.toggle('on', x === b)); ctx(); try { preview(await render()); } catch (err) { say(err.message, 'err'); } };
$('#addMel').onclick = async () => { try { stopPrev(); addTrack({ name: 'لحن ' + INSTN[M.inst], kind: 'melody', col: COL.melody, raw: await render(), rev: .15, vol: -3 }); askRemix(); } catch (e) { say(e.message, 'err'); } };

// ---------- rhythms ----------
let beatOn = null;
$('#gSeg').innerHTML = Object.entries(GROUPS).map(([k, n]) => `<button data-g2="${k}">${n}</button>`).join('');
function drawBeats() { $$('#gSeg button').forEach(b => b.classList.toggle('on', b.dataset.g2 === M.group)); $('#beats').innerHTML = Object.entries(BEATS).filter(([, b]) => b[0] === M.group).map(([k, b]) => `<button data-b="${k}" class="${k === M.beat ? 'on' : ''}">${b[1]}</button>`).join(''); $('#beatView').innerHTML = parseB(M.beat).map(t => `<i class="${t.length && !t[0].endsWith('.') ? 'f' : ''}">${t.length ? t[0].replace('.', '') : ''}</i>`).join(''); }
const beatBuf = async () => { const b = BEATS[M.beat], st = parseB(M.beat), r = await run({ job: 'beat', steps: st, stepDur: 60 / S.bpm / b[2], reps: st.length <= 8 ? 4 : 2 }); return mkBuf([r.y]); };
async function playBeat() { ctx(); try { const b = await beatBuf(); preview(b, true); beatOn = { t0: actx.currentTime, st: 60 / S.bpm / BEATS[M.beat][2], n: parseB(M.beat).length }; $('#beatPlay').textContent = 'وقّف الإيقاع'; } catch (e) { say(e.message, 'err'); } }
function stopBeat() { if (!beatOn) return; beatOn = null; stopPrev(); $('#beatPlay').textContent = 'اسمع الإيقاع'; $$('#beatView i').forEach(i => i.classList.remove('now')); }
$('#gSeg').onclick = e => { const b = e.target.closest('[data-g2]'); if (!b) return; M.group = b.dataset.g2; M.beat = Object.keys(BEATS).find(k => BEATS[k][0] === M.group); drawBeats(); if (beatOn) playBeat(); };
$('#beats').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; M.beat = b.dataset.b; drawBeats(); playBeat(); };
$('#beatPlay').onclick = () => beatOn ? stopBeat() : playBeat();
$('#addBeat').onclick = async () => { try { const b = await beatBuf(); stopBeat(); addTrack({ name: 'إيقاع ' + BEATS[M.beat][1].replace(/ \(.*/, ''), kind: 'beat', col: COL.beat, raw: b, loop: true, vol: -4 }); askRemix(); } catch (e) { say(e.message, 'err'); } };
function beatTick() { if (beatOn && !prevSrc) { stopBeat(); return; } if (!beatOn) return; const i = Math.floor((actx.currentTime - beatOn.t0) / beatOn.st) % beatOn.n; $$('#beatView i').forEach((x, k) => x.classList.toggle('now', k === i)); }

// ---------- mouth beat loops ----------
$('#mBtn').onclick = async () => {
  if (recOn) { stopRec(); return; } stopBeat(); const bars = +$('#mBars').value, len = bars * 4 * 60 / S.bpm;
  await record({ count: 4, len, backing: true, from: 0, metro: !tracks.some(t => t.loop && audible(t)), msg: `سجّل على العدّ. بيوقف لحاله بعد ${bars * 4} عدّات`, done: async b => {
    const d = b.getChannelData(0), f = Math.round(.006 * SR); for (let i = 0; i < f; i++) { d[i] *= i / f; d[d.length - 1 - i] *= i / f; } let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= .8 / pk;
    M.mouth = b; $('#mDrum').hidden = false; const t = addTrack({ name: 'كبّوس', kind: 'mouth', col: COL.mouth, raw: b, loop: true, vol: -3 }); $('#mInfo').textContent = `انضاف «${t.name}» ويتكرر لحاله. سجّل واحد ثاني فوقه، أو عدّل عليه من «الاستوديو».`; play(0); } });
  watchRec($('#mBtn'), 'سجّل مقطع');
};
$('#mDrum').onclick = async () => { if (!M.mouth) return; try { const x = M.mouth.getChannelData(0).slice(), st = 60 / S.bpm / 4, r = await run({ job: 'mouth', x, step: st }, [x.buffer]); if (!r.hits) throw new Error('ما لقيت ضربات واضحة. سجّل ضربات أقوى مثل «بُم تس كا».'); const y = await run({ job: 'beat', steps: r.steps, stepDur: st, reps: 1 }); addTrack({ name: 'طبول من فمي', kind: 'beat', col: COL.beat, raw: mkBuf([y.y]), loop: true, vol: -4 }); $('#mInfo').textContent = `حوّلت ${r.hits} ضربة لطبول. اكتم مسار الكبّوس لو تبي الطبول لحالها.`; play(0); } catch (e) { say(e.message, 'err'); } };
drawBeats();
