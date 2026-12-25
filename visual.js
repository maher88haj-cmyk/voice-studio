'use strict';
// The photo with sound moving around its frame. One radius formula covers square and circle.
const PALS = { neon: ['ألوان دي جيه', '#ff8a1f', '#ffffff', '#1f6bff'], violet: ['بنفسجي وفضي', '#8b5cf6', '#e3dff0', '#5b21b6'], silver: ['فضي', '#cfcbdc', '#ffffff', '#6d6880'], red: ['خمري', '#e0405f', '#ffd9df', '#7a1230'], gold: ['ذهبي', '#e8b64c', '#fff3d1', '#8a5a12'], blue: ['أزرق', '#4c9dff', '#dcecff', '#174ea6'], green: ['أخضر', '#3ddc97', '#dcfff0', '#0f6b48'] };
// two colours of the user's choice, and a rainbow; both are painted over the finished wave as one gradient
const DUOS = [['#ff2d6f', '#22a8ff'], ['#8b5cf6', '#ff5fb0'], ['#3ddc97', '#ffd23d'], ['#ff8a1f', '#e0405f'], ['#e8b64c', '#ffffff'], ['#22d3ee', '#7c3aed']], RAIN = ['#ff3d5e', '#ff9a1f', '#ffe14d', '#3ddc84', '#22c8ff', '#7b61ff', '#ff4fd0'];
PALS.duo = ['لونين', '', '#ffffff', '']; PALS.multi = ['ملوّنة', '#ff4fd0', '#ffe14d', '#22a8ff'];
const isCol = c => /^#[0-9a-f]{6}$/i.test(c + ''); if (!isCol(S.look.c1)) S.look.c1 = DUOS[0][0]; if (!isCol(S.look.c2)) S.look.c2 = DUOS[0][1];
const palNow = () => { const L = S.look; if (L.pal === 'duo') { PALS.duo[1] = L.c1; PALS.duo[3] = L.c2; } return PALS[L.pal] || PALS.violet; };
function tint(g, W, H, cx, cy, ms) { // recolours what is already drawn, keeping its shape and transparency
  const L = S.look; let q; if (L.pal !== 'duo' && L.pal !== 'multi') return null;
  if (L.pal === 'duo') { q = g.createLinearGradient(cx - H * .7, 0, cx + H * .7, 0); q.addColorStop(.2, L.c1); q.addColorStop(.8, L.c2); }
  else { q = L.style === 'eq' || L.style === 'laser' ? g.createLinearGradient(0, 0, W, 0) : g.createConicGradient(calm ? 0 : ms / 4000, cx, cy); [...RAIN, RAIN[0]].forEach((x, i) => q.addColorStop(i / 7, x)); }
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .82; g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore(); return q;
}
const STYLES = { dj: 'موجة دي جيه', eq: 'إيكولايزر', vinyl: 'أسطوانة', ring: 'سبيكر', laser: 'ليزر' };
if (!STYLES[S.look.style]) S.look.style = 'dj';
if (!S.look.round) { S.look.round = 1; S.look.shape = 'circle'; S.look.style = 'dj'; } // the in-app frame became round; the app icon stays square
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const photo = new Image(); let photoOk = false; photo.onload = () => { photoOk = true; $('#brandPic').src = photo.src; };
const NB = 64, V = { rot: 0, lvl: 0, bass: 0, mid: 0, high: 0, hit: 0, avg: 0, last: 0, top: .15, idle: 0, acc: 0, beat: 0, hist: [], f: new Uint8Array(1024), t: new Uint8Array(2048), f2: new Uint8Array(1024), t2: new Uint8Array(2048), sm: new Float32Array(NB), pk: new Float32Array(NB) };
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const band = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += V.f[i]; return Math.max(0, s / (b - a) / 255 - .12) / .88; };
function listen(dt, ms) {
  V.f.fill(0); V.t.fill(128);
  if (V.feed) V.feed(); else if (meter && actx.state === 'running') { meter.getByteFrequencyData(V.f); meter.getByteTimeDomainData(V.t); }
  if (!V.feed && live.on && live.an) { live.an.getByteFrequencyData(V.f2); live.an.getByteTimeDomainData(V.t2); for (let i = 0; i < 1024; i++) V.f[i] = Math.max(V.f[i], V.f2[i]); for (let i = 0; i < 2048; i++) V.t[i] = Math.max(0, Math.min(255, V.t[i] + (V.t2[i] - 128) * 1.6)); }
  let p = 0; for (let i = 1100; i < 2048; i++) p = Math.max(p, Math.abs(V.t[i] - 128) / 128);
  // level follows the loudest recent moment, so quiet singing still fills the screen
  V.top = Math.max(.15, V.top * (1 - dt * .12), p); let lv = p / V.top, l = band(1, 7), m = band(7, 110), h = band(110, 560);
  V.idle = p > .012 ? 0 : V.idle + dt; const M = V.sm.length;
  if (V.idle > .6 && !calm) { // nothing playing: a soft made-up beat keeps the stage alive
    const q = ms / 1000 * 1.9, b = q % 1, k = Math.exp(-b * 5), hat = Math.exp(-((q * 2) % 1) * 7); lv = .12 + .3 * k + .06 * hat; l = .55 * k; m = .2 + .15 * Math.sin(ms / 700) ** 2; h = .3 * hat; if (b < V.beat) V.hit = .5; V.beat = b;
  }
  V.lvl += (lv - V.lvl) * (lv > V.lvl ? .7 : .2); V.bass += (l - V.bass) * (l > V.bass ? .7 : .2); V.mid += (m - V.mid) * .4; V.high += (h - V.high) * .5; V.avg += (l - V.avg) * .05;
  V.hit = Math.max(0, V.hit - dt * 4); if (V.idle < .6 && l > .3 && l > V.avg * 1.3 && V.hit < .3) V.hit = 1;
  for (let i = 0; i < M; i++) {
    let v = 0; if (V.idle > .6) v = calm ? .06 : .08 + lv * .9 * Math.exp(-i / 22) + .1 * Math.sin(ms / 400 + i * .5) ** 2; else { const a = Math.floor(2 * 220 ** (i / M)), z = Math.max(a + 1, Math.floor(2 * 220 ** ((i + 1) / M))); for (let k = a; k < z && k < 1024; k++) v = Math.max(v, V.f[k]); v = Math.max(0, v / 255 - .22) / .78; v = Math.min(1, v ** 1.4 * 1.25); }
    V.sm[i] += (v - V.sm[i]) * (v > V.sm[i] ? .7 : .18); V.pk[i] = Math.max(V.sm[i], V.pk[i] - dt * .35);
  }
  V.acc += dt * (calm ? 20 : 60); while (V.acc >= 1) { V.acc--; V.hist.unshift([lv * (.35 + .65 * Math.min(1, l * 1.5)), lv * Math.min(1, .25 + m * 1.1), lv * Math.min(1, h * 1.6), V.hit > .9 ? 1 : 0]); } if (V.hist.length > 900) V.hist.length = 900;
}
function drawOrb(cv, ms, at) { // at: a canvas of fixed size, used for the video
  const { g, W, H } = at || sizeCanvas(cv); if (!W || !H) return; const L = S.look, dt = Math.min(.1, (ms - V.last) / 1000 || .016); V.last = ms; listen(dt, ms);
  const pal = palNow(), A = pal[1], B = pal[2], D = pal[3], cx = W / 2, cy = H / 2, R0 = H * .25 * L.size, pw = L.shape === 'circle' ? 2 : 6, amp = L.amp * (calm ? .5 : 1), st = L.style, half = H / 2 - 6;
  V.rot += dt * L.spin * (calm ? .15 : 1.6);
  const rad = th => 1 / (Math.abs(Math.cos(th)) ** pw + Math.abs(Math.sin(th)) ** pw) ** (1 / pw), clampH = v => Math.min(half, v);
  const path = d => { g.beginPath(); for (let i = 0; i <= 160; i++) { const th = i / 160 * 2 * Math.PI, r = R0 * rad(th) + d; g.lineTo(cx + r * Math.cos(th), cy + r * Math.sin(th)); } g.closePath(); };
  g.clearRect(0, 0, W, H); g.lineCap = 'butt';
  const gl = g.createRadialGradient(cx, cy, R0 * .3, cx, cy, H * .52); gl.addColorStop(0, rgba(A, .25 + .45 * V.bass)); gl.addColorStop(1, rgba(D, 0)); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  if (st === 'dj') { // three-band waveform on the round frame: newest sound at the top, travelling down both sides
    const n = 96, rb = R0 + 5, room = Math.max(10, half - rb), at = (r, th) => [cx + r * Math.cos(th), cy + r * Math.sin(th)], th = (k, sd) => -Math.PI / 2 + sd * (k + .5) / n * Math.PI;
    g.lineWidth = Math.max(1.6, Math.PI * rb / n * .68); g.lineCap = 'round';
    for (const [k, col, sc] of [[0, D, 1], [1, A, .74], [2, B, .44]]) { g.strokeStyle = col; g.beginPath(); for (let q = 0; q < n; q++) { const v = V.hist[q]; if (!v) break; const h = Math.min(room, Math.max(k ? 0 : 3, v[k] * room * sc * amp)); if (h < 1) continue; for (const sd of [1, -1]) { const a = th(q, sd); g.moveTo(...at(rb, a)); g.lineTo(...at(rb + h, a)); } } g.stroke(); }
    g.fillStyle = B; for (let q = 0; q < n; q++) if (V.hist[q] && V.hist[q][3] && !(V.hist[q - 1] && V.hist[q - 1][3])) for (const sd of [1, -1]) { const [x, y] = at(rb + room * .94, th(q, sd)); g.beginPath(); g.arc(x, y, Math.max(2, R0 / 34), 0, 7); g.fill(); }
  } else if (st === 'eq') { // LED columns with falling peak lights, bass beside the photo
    const cw = Math.max(9, Math.min(18, W / 60)), n = Math.ceil(W / 2 / cw), seg = 7, rows = Math.floor((H - 8) / seg);
    for (let i = 0; i < n; i++) { const k = Math.min(NB - 1, Math.floor(i / n * NB)), on = Math.round(Math.min(1, V.sm[k] * amp) * rows), pk = Math.round(Math.min(1, V.pk[k] * amp) * rows); for (const x of [cx + i * cw + 1, cx - (i + 1) * cw + 1]) for (let r = 0; r < rows; r++) { const y = H - 4 - (r + 1) * seg, u = r / rows; g.fillStyle = r < on ? (u > .75 ? B : u > .4 ? A : rgba(A, .75)) : r === pk && pk > 0 ? B : rgba(A, .07); g.fillRect(x, y, cw - 2, seg - 2); } }
  } else if (st === 'vinyl') { // turntable: spinning record with the sound cut around its rim
    const Rv = half * .86; g.fillStyle = '#050308'; g.beginPath(); g.arc(cx, cy, Rv, 0, 7); g.fill(); g.lineWidth = 1; for (let r = R0 * 1.1; r < Rv - 2; r += 4) { g.strokeStyle = rgba(B, .07 + .05 * Math.sin(r)); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    for (const o of [0, Math.PI]) { g.fillStyle = rgba(B, .13); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Rv, V.rot + o, V.rot + o + .5); g.fill(); }
    const n = 180; for (let i = 0; i < n; i++) { const q = V.hist[i]; if (!q) break; const th = V.rot - i / n * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th), v = Math.min(1, q[0] * amp), r1 = Rv - 3, r0 = r1 - v * (Rv - R0) * .62; g.strokeStyle = q[2] > .45 ? B : A; g.lineWidth = Math.max(1.5, Rv / 75); g.beginPath(); g.moveTo(cx + r0 * c, cy + r0 * s); g.lineTo(cx + (r1 + v * half * .12) * c, cy + (r1 + v * half * .12) * s); g.stroke(); }
    g.strokeStyle = rgba(B, .5); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, Rv, 0, 7); g.stroke();
    const ax = cx + Rv * 1.22, ay = cy - Rv * .78, tx = cx + Rv * .8, ty = cy + Rv * .42 + V.bass * 3; g.strokeStyle = B; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - Rv * .04, cy + Rv * .1); g.lineTo(tx, ty); g.stroke(); g.fillStyle = A; g.beginPath(); g.arc(ax, ay, Rv * .11, 0, 7); g.fill(); g.strokeStyle = B; g.lineWidth = 2; g.stroke(); g.save(); g.translate(tx, ty); g.rotate(.75); g.fillStyle = B; g.fillRect(-6, -4, 12, 18); g.restore();
    const lw = cx - Rv * 1.42 - 10, n2 = lw > 80 ? Math.floor(Math.min(lw, 260) / 14) : 0; for (let i = 0; i < n2; i++) { const v = Math.min(1, V.sm[Math.floor(i / n2 * NB)] * amp), h = 4 + v * half * 1.3; g.fillStyle = v > .7 ? B : A; g.fillRect(cx - Rv - 30 - i * 14, cy + half * .8 - h, 9, h); g.fillRect(cx + Rv * 1.42 + i * 14, cy + half * .8 - h, 9, h); }
  } else if (st === 'ring') { // LED spectrum all around the frame
    const n = 96, sg = 6, rm = Math.max(12, half - R0 * 1.1 - 8), rows = Math.floor(rm / sg), ln = Math.max(3, R0 / 18);
    for (let i = 0; i < n; i++) { let u = i / n * 2; if (u > 1) u = 2 - u; const k = Math.min(NB - 1, Math.floor(u * NB)), th = i / n * 2 * Math.PI + Math.PI / 2, c = Math.cos(th), s = Math.sin(th), b0 = R0 * rad(th) + 9 + 4 * V.hit, on = Math.max(1, Math.round(Math.min(1, V.sm[k] * amp) * rows)), pk = Math.round(Math.min(1, V.pk[k] * amp) * rows); g.lineWidth = ln; for (let r = 0; r <= rows; r++) { if (r >= on && r !== pk) continue; const a = b0 + r * sg; g.strokeStyle = r === pk || r / rows > .7 ? B : A; g.beginPath(); g.moveTo(cx + a * c, cy + a * s); g.lineTo(cx + (a + sg - 2) * c, cy + (a + sg - 2) * s); g.stroke(); } }
    const n2 = 40, sp = (W / 2 - half - 10) / n2; if (sp > 3) for (let i = 0; i < n2; i++) { const q = V.hist[i * 2]; if (!q) break; const h = clampH(2 + q[0] * half * .55 * amp) * (1 - i / n2 * .6); g.fillStyle = rgba(A, 1 - i / n2 * .7); for (const x of [cx + half + 10 + i * sp, cx - half - 10 - i * sp - sp + 2]) g.fillRect(x, cy - h, sp - 2, 2 * h); }
  } else { // laser beams, brightness and spread follow the bands
    g.globalCompositeOperation = 'lighter'; const far = Math.hypot(W, H), n = 14; for (let i = 0; i < n; i++) { const v = [V.bass, V.mid, V.high][i % 3], col = [A, D, B][i % 3], th = i / n * 2 * Math.PI + V.rot * (i % 2 ? .25 : -.2) + Math.sin(ms / 900 + i) * .12, w = .006 + .03 * v * amp, al = Math.min(1, .12 + v * amp + .35 * V.hit); const gr = g.createRadialGradient(cx, cy, R0, cx, cy, far * .55); gr.addColorStop(0, rgba(col, al)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + far * Math.cos(th - w), cy + far * Math.sin(th - w)); g.lineTo(cx + far * Math.cos(th + w), cy + far * Math.sin(th + w)); g.fill(); }
    g.globalCompositeOperation = 'source-over'; const n2 = Math.ceil(W / 8); for (let i = 0; i < n2; i++) { const u = Math.abs(i / n2 - .5) * 2, v = Math.min(1, V.sm[Math.min(NB - 1, Math.floor(u * NB))] * amp), h = 2 + v * H * .3; g.fillStyle = rgba(v > .6 ? B : A, .9); g.fillRect(i * 8, H - h, 6, h); }
  }
  const mix = tint(g, W, H, cx, cy, ms);
  // photo tile, bumps with the kick
  const z = 1 + (calm ? 0 : Math.min(.09, (.05 * V.hit + .03 * V.bass) * L.amp)); g.save(); g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy);
  path(5); g.fillStyle = '#0b0712'; g.fill(); path(0); g.save(); g.clip(); g.fillStyle = '#000'; g.fillRect(cx - R0, cy - R0, 2 * R0, 2 * R0); if (photoOk) { const iw = photo.naturalWidth, ih = photo.naturalHeight, s = Math.min(iw, ih); g.drawImage(photo, (iw - s) / 2, (ih - s) * .35, s, s, cx - R0, cy - R0, 2 * R0, 2 * R0); } g.restore();
  const fr = g.createLinearGradient(cx - R0, cy - R0, cx + R0, cy + R0); [[0, B], [.25, A], [.5, D], [.7, A], [1, '#ffffff']].forEach(([p, k]) => fr.addColorStop(p, k)); path(0); g.strokeStyle = mix || fr; g.lineWidth = Math.max(4, H * .014); g.stroke(); g.restore();
}
// ---- look sheet
function titles() { $('#hello').textContent = S.uname ? 'أهلاً ' + S.uname : 'استوديو الصوت'; $('#brandName').textContent = S.uname || 'استوديو الصوت'; $('.apps a[href="#home"] span').textContent = 'ستيديو ' + S.uname; $('.apps a[href="#dj"] span').textContent = 'دي جي ' + S.uname; }
function lookSync() {
  const L = S.look; $('#vizChips').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === L.style); b.setAttribute('aria-pressed', b.dataset.v === L.style); });
  $$('#shapeSeg button').forEach(b => b.classList.toggle('on', b.dataset.sh === L.shape)); $$('#palChips button').forEach(b => b.classList.toggle('on', b.dataset.pal === L.pal)); $('#duoBox').hidden = L.pal !== 'duo'; $('#c1').value = L.c1; $('#c2').value = L.c2; $('#palChips [data-pal=duo] i').style.background = `linear-gradient(90deg,${L.c1} 50%,${L.c2} 50%)`; $$('#duoSets button').forEach((b, i) => b.classList.toggle('on', DUOS[i][0] === L.c1 && DUOS[i][1] === L.c2));
  $$('[data-l]').forEach(r => { r.value = L[r.dataset.l]; }); $$('[data-lo]').forEach(o => { o.textContent = pct(L[o.dataset.lo]); }); titles(); $('#uname').value = S.uname; save();
}
$('#vizChips').innerHTML = Object.entries(STYLES).map(([k, t]) => `<button data-v="${k}">${t}</button>`).join('');
$('#palChips').innerHTML = Object.entries(PALS).map(([k, p]) => `<button class="pal" data-pal="${k}"><i style="background:${k === 'multi' ? `conic-gradient(${RAIN},${RAIN[0]})` : `linear-gradient(135deg,${p[1]},${p[2]})`}"></i>${p[0]}</button>`).join('');
$('#duoSets').innerHTML = DUOS.map(([a, b], i) => `<button data-duo="${i}" aria-label="لونين ${i + 1}" style="background:linear-gradient(90deg,${a} 35%,${b} 65%)"></button>`).join('');
$('#duoSets').onclick = e => { const b = e.target.closest('[data-duo]'); if (b) { [S.look.c1, S.look.c2] = DUOS[+b.dataset.duo]; lookSync(); } };
for (const k of ['c1', 'c2']) $('#' + k).oninput = e => { S.look[k] = e.target.value; lookSync(); };
$('#vizChips').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { S.look.style = b.dataset.v; lookSync(); } };
$('#palChips').onclick = e => { const b = e.target.closest('[data-pal]'); if (b) { S.look.pal = b.dataset.pal; lookSync(); } };
$('#shapeSeg').onclick = e => { const b = e.target.closest('[data-sh]'); if (b) { S.look.shape = b.dataset.sh; lookSync(); } };
$$('[data-l]').forEach(r => { r.oninput = () => { S.look[r.dataset.l] = +r.value; lookSync(); }; });
$('#uname').oninput = e => { S.uname = e.target.value.trim(); titles(); save(); };
$('#lookBtn').onclick = () => $('#lookSheet').showModal();
$('#orb').onclick = () => { const k = Object.keys(STYLES); S.look.style = k[(k.indexOf(S.look.style) + 1) % k.length]; lookSync(); };
