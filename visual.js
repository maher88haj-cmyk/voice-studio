'use strict';
// The photo tile with sound moving around it. One radius formula covers square and circle.
const PALS = { violet: ['بنفسجي وفضي', '#8b5cf6', '#e3dff0', '#5b21b6'], silver: ['فضي', '#cfcbdc', '#ffffff', '#6d6880'], red: ['خمري', '#e0405f', '#ffd9df', '#7a1230'], gold: ['ذهبي', '#e8b64c', '#fff3d1', '#8a5a12'], blue: ['أزرق', '#4c9dff', '#dcecff', '#174ea6'], green: ['أخضر', '#3ddc97', '#dcfff0', '#0f6b48'] };
const STYLES = { rings: 'حلقات', bars: 'أعمدة', liquid: 'موجة سائلة', pulse: 'نبض', sparks: 'شرارات' };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const photo = new Image(); let photoOk = false; photo.onload = () => { photoOk = true; };
const V = { rot: 0, lvl: 0, bass: 0, hit: 0, avg: 0, last: 0, waves: [], sp: [], f: new Uint8Array(1024), t: new Uint8Array(2048), f2: new Uint8Array(1024), t2: new Uint8Array(2048), sm: new Float32Array(96), w: new Float32Array(512), gap: 0 };
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
function listen(dt) {
  V.f.fill(0); V.t.fill(128); let on = false;
  if (meter && actx.state === 'running') { meter.getByteFrequencyData(V.f); meter.getByteTimeDomainData(V.t); on = true; }
  if (live.on && live.an) { live.an.getByteFrequencyData(V.f2); live.an.getByteTimeDomainData(V.t2); for (let i = 0; i < 1024; i++) V.f[i] = Math.max(V.f[i], V.f2[i]); for (let i = 0; i < 2048; i++) V.t[i] = Math.max(0, Math.min(255, V.t[i] + (V.t2[i] - 128) * 1.6)); on = true; }
  let e = 0, b = 0; if (on) { for (let i = 0; i < 2048; i += 4) { const v = (V.t[i] - 128) / 128; e += v * v; } e = Math.min(1, Math.sqrt(e / 512) * 2.6); for (let i = 1; i < 9; i++) b += V.f[i] / 255; b /= 8; }
  V.lvl += (e - V.lvl) * (e > V.lvl ? .5 : .12); V.bass += (b - V.bass) * (b > V.bass ? .6 : .15); V.avg += (e - V.avg) * .03;
  V.hit = Math.max(0, V.hit - dt * 3.2); if (e > .08 && e > V.avg * 1.45 && V.hit < .35) { V.hit = 1; V.waves.push({ a: 0 }); if (V.waves.length > 6) V.waves.shift(); }
  // steady singing has no sharp hits, so the pulse style also sends a wave at a pace set by loudness
  V.gap += dt; if (V.lvl > .06 && V.gap > .75 - .45 * V.lvl) { V.gap = 0; V.waves.push({ a: 0 }); if (V.waves.length > 8) V.waves.shift(); }
  { let q = 0; for (let i = -24; i < 24; i++) q += V.t[Math.max(0, i * 3 + 200)]; for (let i = 0; i < 512; i++) { q += V.t[(i + 24) * 3 + 200] - V.t[Math.max(0, (i - 24) * 3 + 200)]; const v = (q / 48 - 128) / 128 * 2.2; V.w[i] += (v - V.w[i]) * .35; } }
  const M = V.sm.length; for (let i = 0; i < M; i++) { const k0 = Math.floor(2 * 220 ** (i / M)), k1 = Math.max(k0 + 1, Math.floor(2 * 220 ** ((i + 1) / M))); let m = 0; for (let k = k0; k < k1 && k < 1024; k++) m = Math.max(m, V.f[k]); m /= 255; m = Math.max(0, m - .15) / .85; V.sm[i] += (m - V.sm[i]) * (m > V.sm[i] ? .55 : .14); }
}
const spec = th => { let u = ((th / (2 * Math.PI)) % 1 + 1) % 1; u = u < .5 ? u * 2 : 2 - u * 2; const p = u * (V.sm.length - 1), i = Math.floor(p), f = p - i; return V.sm[i] * (1 - f) + V.sm[Math.min(V.sm.length - 1, i + 1)] * f; };
function drawOrb(cv, ms) {
  const { g, W } = sizeCanvas(cv); if (!W) return; const L = S.look, dt = Math.min(.1, (ms - V.last) / 1000 || .016); V.last = ms; listen(dt);
  const pal = PALS[L.pal] || PALS.violet, A = pal[1], B = pal[2], D = pal[3], c = W / 2, R0 = W * .245 * L.size, pw = L.shape === 'circle' ? 2 : 6, amp = L.amp * (calm ? .4 : 1), room = W / 2 - R0 - 4;
  V.rot += dt * L.spin * (calm ? .1 : .5) * (1 + V.lvl);
  const rad = th => 1 / (Math.abs(Math.cos(th)) ** pw + Math.abs(Math.sin(th)) ** pw) ** (1 / pw);
  // Corners of the square reach further out, so ring gaps shrink there to stay on the canvas.
  const at = (th, d) => { const q = rad(th), r = R0 * q + d * (1 - .45 * (q - 1)); return [c + r * Math.cos(th), c + r * Math.sin(th)]; };
  const path = (fn, a0 = 0, a1 = 2 * Math.PI, n = 220) => { g.beginPath(); for (let i = 0; i <= n; i++) { const th = a0 + (a1 - a0) * i / n, p = at(th, fn(th)); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } };
  g.clearRect(0, 0, W, W); g.lineJoin = 'round'; g.lineCap = 'round';
  const gl = g.createRadialGradient(c, c, R0 * .7, c, c, W / 2); gl.addColorStop(0, rgba(A, .32 + .4 * V.lvl)); gl.addColorStop(.6, rgba(D, .12 + .2 * V.lvl)); gl.addColorStop(1, rgba(D, 0)); g.fillStyle = gl; g.fillRect(0, 0, W, W);
  const lim = d => Math.min(room * .92, d), st = L.style;
  if (st === 'rings') for (let k = 0; k < 4; k++) {
    const b = 12 + k * room * .2, dir = k % 2 ? -1 : 1; path(th => lim(b + amp * room * .34 * spec(th + V.rot * dir + k) * (1 - k * .13))); g.strokeStyle = rgba(k % 2 ? B : A, .75 - k * .14); g.lineWidth = k ? 1.4 : 2.4; g.stroke();
    const a0 = V.rot * dir * (1.4 - k * .2) + k * 1.7; path(() => b, a0, a0 + .9 + V.lvl, 60); g.strokeStyle = rgba(B, .9 - k * .15); g.lineWidth = 3 - k * .5; g.stroke();
  } else if (st === 'bars') { const n = 96; for (let i = 0; i < n; i++) { const th = i / n * 2 * Math.PI, v = spec(th + V.rot), a = at(th, 10), b = at(th, lim(13 + amp * room * .85 * v)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = v > .55 ? B : rgba(A, .55 + .45 * v); g.lineWidth = Math.max(2, W / 190); g.stroke(); } }
  else if (st === 'liquid') for (let k = 3; k >= 0; k--) { path(th => { const i = Math.floor((((th + V.rot * .3) / (2 * Math.PI)) % 1 + 1) % 1 * 512), u = i / 512, fade = Math.min(1, 12 * Math.min(u, 1 - u)); return lim(Math.max(3, 14 + k * room * .13 + amp * room * (.10 * Math.sin(3 * th + V.rot * 3 + k) * (.25 + V.lvl) + .10 * Math.sin(5 * th - V.rot * 2.3 + k * 2) * (.15 + V.bass) + .55 * fade * V.w[(i + k * 20) % 512] * (1 - k * .18)))); }); g.closePath(); g.fillStyle = rgba(k % 2 ? D : A, .16); g.fill(); g.strokeStyle = rgba(k ? A : B, .85 - k * .18); g.lineWidth = k ? 1.3 : 2.4; g.stroke(); }
  else if (st === 'pulse') { for (const w of V.waves) { w.a += dt * .8; const d = lim(10 + w.a * room * .95); path(() => d); g.strokeStyle = rgba(w.a < .3 ? B : A, Math.max(0, 1 - w.a)); g.lineWidth = 1 + 7 * Math.max(0, 1 - w.a) * Math.min(1.4, amp); g.stroke(); } V.waves = V.waves.filter(w => w.a < 1); path(() => 9 + amp * room * .16 * V.bass); g.strokeStyle = rgba(A, .7); g.lineWidth = 3; g.stroke(); }
  else {
    const n = calm ? 0 : Math.floor((V.lvl * 5 + V.hit * 6) * amp); for (let i = 0; i < n && V.sp.length < 260; i++) { const th = Math.random() * 6.283; V.sp.push({ th, d: 8, v: room * (.35 + Math.random() * .9) * (.6 + V.lvl), w: (Math.random() - .5) * .9 + .25 * L.spin, a: 1, s: 1 + Math.random() * 2.6, b: Math.random() < .4 }); }
    for (const p of V.sp) { p.d += p.v * dt; p.th += p.w * dt; p.a -= dt * .85; if (p.a <= 0) continue; const q = at(p.th, lim(p.d)); g.fillStyle = rgba(p.b ? B : A, Math.max(0, p.a)); g.beginPath(); g.arc(q[0], q[1], p.s * W / 420, 0, 7); g.fill(); } V.sp = V.sp.filter(p => p.a > 0 && p.d < room);
    path(th => 9 + amp * room * .2 * spec(th + V.rot)); g.strokeStyle = rgba(A, .8); g.lineWidth = 2; g.stroke();
  }
  if (st !== 'pulse') { for (const w of V.waves) w.a += dt * 1.5; V.waves = V.waves.filter(w => w.a < 1); }
  // photo tile
  const z = 1 + (calm ? 0 : .035 * V.hit * L.amp + .03 * V.bass * L.amp); g.save(); g.translate(c, c); g.scale(z, z); g.translate(-c, -c);
  path(() => 0); g.closePath(); g.save(); g.clip(); g.fillStyle = '#000'; g.fillRect(c - R0, c - R0, 2 * R0, 2 * R0); if (photoOk) { const iw = photo.naturalWidth, ih = photo.naturalHeight, s = Math.min(iw, ih); g.drawImage(photo, (iw - s) / 2, (ih - s) * .35, s, s, c - R0, c - R0, 2 * R0, 2 * R0); } g.restore();
  const fr = g.createLinearGradient(c - R0, c - R0, c + R0, c + R0); [[0, B], [.25, A], [.5, D], [.7, A], [1, '#ffffff']].forEach(([p, k]) => fr.addColorStop(p, k)); g.strokeStyle = fr; g.lineWidth = Math.max(4, W * .012); g.stroke(); g.restore();
}
// ---- look sheet
function lookSync() {
  const L = S.look; $('#vizChips').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === L.style); b.setAttribute('aria-pressed', b.dataset.v === L.style); });
  $$('#shapeSeg button').forEach(b => b.classList.toggle('on', b.dataset.sh === L.shape)); $$('#palChips button').forEach(b => b.classList.toggle('on', b.dataset.pal === L.pal));
  $$('[data-l]').forEach(r => { r.value = L[r.dataset.l]; }); $$('[data-lo]').forEach(o => { o.textContent = pct(L[o.dataset.lo]); }); $('#hello').textContent = S.uname ? 'أهلاً ' + S.uname : 'استوديو الصوت'; $('#uname').value = S.uname; save();
}
$('#vizChips').innerHTML = Object.entries(STYLES).map(([k, t]) => `<button data-v="${k}">${t}</button>`).join('');
$('#palChips').innerHTML = Object.entries(PALS).map(([k, p]) => `<button class="pal" data-pal="${k}"><i style="background:linear-gradient(135deg,${p[1]},${p[2]})"></i>${p[0]}</button>`).join('');
$('#vizChips').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { S.look.style = b.dataset.v; lookSync(); } };
$('#palChips').onclick = e => { const b = e.target.closest('[data-pal]'); if (b) { S.look.pal = b.dataset.pal; lookSync(); } };
$('#shapeSeg').onclick = e => { const b = e.target.closest('[data-sh]'); if (b) { S.look.shape = b.dataset.sh; lookSync(); } };
$$('[data-l]').forEach(r => { r.oninput = () => { S.look[r.dataset.l] = +r.value; lookSync(); }; });
$('#uname').oninput = e => { S.uname = e.target.value.trim(); const p = e.target.selectionStart; $('#hello').textContent = S.uname ? 'أهلاً ' + S.uname : 'استوديو الصوت'; save(); e.target.selectionStart = p; };
$('#lookBtn').onclick = () => $('#lookSheet').showModal();
$('#orb').onclick = () => { const k = Object.keys(STYLES); S.look.style = k[(k.indexOf(S.look.style) + 1) % k.length]; lookSync(); };
