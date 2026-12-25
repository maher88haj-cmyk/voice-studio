'use strict';
// Photo, install, offline worker, main loop, start-up.
async function setPhoto() { try { const b = await idb('kv', 'readonly', s => s.get('photo')); if (b) { photo.src = URL.createObjectURL(b); return; } } catch (e) { /* no storage */ } photo.src = 'photo.jpg'; }
$('#photoFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const bm = await createImageBitmap(f), s = Math.min(bm.width, bm.height), c = document.createElement('canvas'); c.width = c.height = Math.min(900, s); const k = c.width; c.getContext('2d').drawImage(bm, (bm.width - s) / 2, (bm.height - s) * .35, s, s, 0, 0, k, k); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); photo.src = URL.createObjectURL(b); await idb('kv', 'readwrite', st => st.put(b, 'photo')); } catch (err) { toast('ما قدرت أفتح الصورة. جرّب صورة JPG أو PNG.'); }
};
$('#photoReset').onclick = async () => { photo.src = 'photo.jpg'; try { await idb('kv', 'readwrite', s => s.delete('photo')); } catch (e) { /* ignore */ } };

let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch (e) { /* ignore */ } deferred = null; $('#installBtn').hidden = true; };
if ('serviceWorker' in navigator && window.isSecureContext && !inFrame) {
  // The worker adds the headers that let stem separation use several CPU cores; one reload applies them.
  let used = false; for (const k of ['pointerdown', 'keydown', 'change']) addEventListener(k, () => { used = true; }, { capture: true, once: true }); // never reload over someone's work
  const again = () => { if (!used && !crossOriginIsolated && !recOn && !tracks.length && !sessionStorage.getItem('vs-iso')) { sessionStorage.setItem('vs-iso', '1'); location.reload(); } };
  // a new version shows itself: at once when nothing has been touched, otherwise behind a button
  let had = !!navigator.serviceWorker.controller; const fresh = () => { if (!had) { had = true; again(); return; } if (!used && !recOn && !tracks.length) location.reload(); else $('#newVer').hidden = false; };
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { if (navigator.serviceWorker.controller) again(); const look = () => { if (!document.hidden) r.update().catch(() => {}); }; document.addEventListener('visibilitychange', look); setInterval(look, 6e5); }).catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', fresh);
  $('#newVerGo').onclick = () => { if (recOn || DJ.rec) { toast('وقّف التسجيل أول.'); return; } location.reload(); };
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

function loop(ms) {
  if (live.on && actx) {
    const s = livePitch(); live.recent.push(s); if (live.recent.length > 3) live.recent.shift(); const v = live.recent.filter(x => x != null).sort((a, b) => a - b); live.cur = v.length >= 2 ? v[Math.floor(v.length / 2)] : null;
    const t = performance.now(); live.hist.push({ t, s: live.cur }); while (live.hist.length && t - live.hist[0].t > 4200) live.hist.shift();
  }
  exTick(); if (curTab === 'home') drawOrb($('#orb'), ms); if (curTab === 'practice') { drawLadder($('#ladder'), false); updateReadout(); } if (curTab === 'home' && !$('#miniWrap').hidden) drawLadder($('#ladder2'), true); if (curTab === 'compose') beatTick();
  if (curTab === 'dj') djDraw(); rngTick(); paint(); kTick(); requestAnimationFrame(loop);
}
let rzT = null; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { drawWaves(); drawRoll(); if (fxT) drawGraph(fxT); }, 150); });
sync(); lookSync(); showTab(); showBest(); updateDevLine(); updateOut(); refreshDevices(); renderTracks(); setPhoto(); requestAnimationFrame(loop);
(async () => { try { const id = await idb('kv', 'readonly', s => s.get('last')); if (id && !tracks.length) await loadProj(id); saving = saving.catch(() => {}).then(sweep); await saving; } catch (e) { /* first run or storage blocked */ } })();
