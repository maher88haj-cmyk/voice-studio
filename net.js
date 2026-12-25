'use strict';
// Songs from the internet: Audius (free songs, usable in the decks), live radio, and the official YouTube / SoundCloud players.
const NET = { tab: 'songs', kind: null, pick: null, el: null, frame: null, hls: null, vol: .8, req: 0, dj: true };
const AUD = 'https://api.audius.co/v1/tracks/', APPQ = 'app_name=webplayer', RADIO = ['de1', 'de2', 'fi1'];
const nsay = (m, k = '') => say(m, k, '#netMsg'), https = u => /^https:\/\//i.test(u || '');
const getJson = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('http ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
const NOFF = 'ما قدرت أوصل للموقع. تأكد من النت وجرّب مرة ثانية.';

// ---------- player (stays while you move between pages) ----------
function netStop() {
  if (NET.hls) { NET.hls.destroy(); NET.hls = null; } if (NET.el) { const a = NET.el; NET.el = null; a.pause(); a.removeAttribute('src'); a.load(); }
  if (NET.frame) { NET.frame.remove(); NET.frame = null; } NET.kind = NET.pick = null; $('#netPlay').hidden = true; netMark();
}
function netMark() { $$('#netList [data-p]').forEach(b => { const on = b.dataset.p === NET.pick; b.textContent = on ? '■' : '▶'; b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'وقّف' : 'اسمع'); }); }
function netShow(kind, pick, name, note, href) { netStop(); NET.kind = kind; NET.pick = pick; $('#netName').textContent = name; $('#netNote').textContent = note; const a = $('#netOpen'); a.hidden = !href; if (href) a.href = href; $('#netPlay').hidden = false; netMark(); }
function netVol() {
  const v = NET.vol; if (NET.el) NET.el.volume = v; const w = NET.frame && NET.frame.contentWindow; if (!w) return;
  if (NET.kind === 'yt') { w.postMessage(JSON.stringify({ event: 'listening', id: 1 }), 'https://www.youtube.com'); w.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [Math.round(v * 100)] }), 'https://www.youtube.com'); }
  if (NET.kind === 'sc') w.postMessage(JSON.stringify({ method: 'setVolume', value: Math.round(v * 100) }), 'https://w.soundcloud.com');
}
const loadHls = () => window.Hls ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.light.min.js'; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = () => rej(new Error(NOFF)); document.head.append(s); });
async function netAudio(kind, pick, name, note, url, hls) {
  netShow(kind, pick, name, note, null); const a = NET.el = new Audio(); a.volume = NET.vol; let dead = false; nsay('أوصّل…', 'busy');
  const fail = () => { if (dead || NET.el !== a) return; dead = true; netStop(); nsay(kind === 'radio' ? 'هذي الإذاعة ما ترد الحين. جرّب غيرها.' : NOFF, 'err'); toast('ما اشتغل: ' + name); };
  const wd = setTimeout(() => { if (!a.currentTime) fail(); }, 15000);
  a.onplaying = () => { clearTimeout(wd); if (NET.el === a) nsay('شغّال: ' + name, 'ok'); }; a.onended = () => { if (NET.el === a) netStop(); };
  try {
    if (hls && !a.canPlayType('application/vnd.apple.mpegurl')) { await loadHls(); if (NET.el !== a) return; if (!Hls.isSupported()) return fail(); const h = NET.hls = new Hls(); h.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) fail(); }); h.loadSource(url); h.attachMedia(a); } else { a.onerror = fail; a.src = url; }
    await a.play();
  } catch (e) { if (e.name !== 'AbortError') fail(); }
}
function netFrame(kind, src, name, href) {
  netShow(kind, 'link', name, 'صوت هذا المشغّل ما يدخل في تسجيل البرنامج ولا في الديكات.', href);
  const f = NET.frame = document.createElement('iframe'); f.title = name; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.setAttribute('credentialless', ''); f.className = kind; f.src = src; f.onload = () => { for (const t of [300, 1500, 3500]) setTimeout(() => { if (NET.frame === f) netVol(); }, t); }; $('#netBox').append(f); scrollTo({ top: 0 });
}
$('#netStop').onclick = netStop; $('#netVol').oninput = e => { NET.vol = +e.target.value; netVol(); };

// ---------- links ----------
function parseLink(text) {
  const m = String(text || '').match(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}\/[^\s]*/i); if (!m) return null; let u; try { u = new URL(/^https?:/i.test(m[0]) ? m[0] : 'https://' + m[0]); } catch (e) { return null; }
  const h = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), p = u.pathname.split('/').filter(Boolean), idOk = x => /^[\w-]{11}$/.test(x || '');
  if (h === 'youtu.be' || h === 'youtube.com' || h === 'youtube-nocookie.com') {
    const id = h === 'youtu.be' ? p[0] : u.searchParams.get('v') || (/^(shorts|live|embed)$/.test(p[0]) ? p[1] : ''), l = u.searchParams.get('list'), li = /^[\w-]{10,64}$/.test(l || '') ? l : ''; if (!idOk(id) && !li) return { bad: 'yt' };
    const q = new URLSearchParams({ autoplay: 1, playsinline: 1, enablejsapi: 1, rel: 0, origin: location.origin }); if (li) q.set('list', li);
    return { kind: 'yt', src: 'https://www.youtube.com/embed/' + (idOk(id) ? id : 'videoseries') + '?' + q, name: 'يوتيوب', href: 'https://www.youtube.com/' + (idOk(id) ? 'watch?v=' + id : 'playlist?list=' + li) };
  }
  if (h === 'on.soundcloud.com') return { bad: 'scs' };
  if (h === 'soundcloud.com' && p.length >= 1) { const c = 'https://soundcloud.com' + u.pathname; return { kind: 'sc', src: 'https://w.soundcloud.com/player/?' + new URLSearchParams({ url: c, auto_play: true, show_comments: false }), name: 'ساوندكلاود', href: c }; }
  return { bad: 'other' };
}
const LBAD = { yt: 'هذا رابط يوتيوب بدون فيديو. افتح الأغنية نفسها وانسخ رابطها.', scs: 'هذا رابط ساوندكلاود مختصر. افتحه في المتصفح، وانسخ الرابط الكامل من فوق.', other: 'هذا الموقع ما يشتغل من داخل البرنامج. ألصق رابط من يوتيوب أو ساوندكلاود.' };
function openLink(t) { const r = parseLink(t); if (!r || r.bad) { nsay(r ? LBAD[r.bad] : 'ألصق رابط الأغنية أول.', 'err'); return false; } nsay(''); if ($('#netSheet').open) $('#netSheet').close(); netFrame(r.kind, r.src, r.name, r.href); return true; }
$('#netLinkForm').onsubmit = e => { e.preventDefault(); if (openLink($('#netLink').value)) $('#netLink').value = ''; };
$('#netPaste').onclick = async () => { try { const t = await navigator.clipboard.readText(); $('#netLink').value = t.slice(0, 500); if (openLink(t)) $('#netLink').value = ''; } catch (e) { nsay('المتصفح ما سمح باللصق. اضغط مطوّل على الخانة واختر «لصق».', 'err'); $('#netLink').focus(); } };

// ---------- free songs ----------
const WORDS = [['خليجي', 'khaliji'], ['عربي', 'arabic'], ['عربية', 'arabic'], ['عود', 'oud'], ['هندي', 'hindi'], ['هندية', 'hindi'], ['بوليوود', 'bollywood'], ['طرب', 'tarab'], ['ريمكس', 'remix'], ['حبيبي', 'habibi'], ['راب', 'rap'], ['حزين', 'sad'], ['موسيقى', 'instrumental'], ['بنجابي', 'punjabi'], ['شرقي', 'oriental']];
const CHIPS = [['', 'الأشهر'], ['arabic remix', 'ريمكس عربي'], ['arabic', 'عربي'], ['habibi', 'حبيبي'], ['oud', 'عود'], ['hindi', 'هندي'], ['bollywood', 'بوليوود'], ['punjabi', 'بنجابي'], ['house', 'هاوس'], ['afrobeat', 'أفرو']];
const toEn = q => q.split(/\s+/).map(w => { const k = w.replace(/^ال/, ''), m = WORDS.find(([a]) => a === k || a === w); return m ? m[1] : w; }).join(' ');
$('#netChips').replaceChildren(...CHIPS.map(([q, t]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { $('#netQ').value = q ? tr(t) : ''; findSongs(q, b); }; return b; }));
async function findSongs(q, chip) {
  const me = ++NET.req, L = $('#netList'); $$('#netChips button').forEach(b => b.classList.toggle('on', b === chip)); L.replaceChildren(); nsay('أدوّر…', 'busy');
  try {
    const ask = async s => ((await getJson(AUD + (s ? 'search?query=' + encodeURIComponent(s) + '&' : 'trending?') + 'limit=40&' + APPQ)).data || []).filter(t => t && t.id && t.user && t.is_streamable !== false && !t.is_stream_gated && !t.is_delete && !t.is_unlisted);
    let r = await ask(q); const en = toEn(q); if (en !== q) { const more = await ask(en), have = new Set(r.map(t => t.id)); r = r.concat(more.filter(t => !have.has(t.id))); }
    if (me !== NET.req) return; if (!NET.dj) r.sort((a, b) => !!b.is_downloadable - !!a.is_downloadable); L.replaceChildren(...r.map(songRow)); netMark(); nsay(r.length ? '' : 'ما لقيت شي بهذا الاسم. جرّب كلمة ثانية، أو شغّلها من يوتيوب.');
  } catch (e) { if (me === NET.req) nsay(NOFF, 'err'); }
}
const streamOf = t => AUD + encodeURIComponent(t.id) + '/stream?' + APPQ;
function songRow(t) {
  const r = document.createElement('div'), name = String(t.title).trim(), long = t.duration > 900, free = !!t.is_downloadable; r.className = 'song net';
  r.innerHTML = '<img alt="" width="44" height="44" loading="lazy"><div class="si"><b dir="auto"></b><small dir="auto"></small></div><button data-p></button>' + (NET.dj ? '<button data-l="A" aria-label="حطها في الديك A">A</button><button data-l="B" aria-label="حطها في الديك B">B</button><button data-add aria-label="أضفها لقائمة أغانيك">＋</button>' : '<button data-sing>غنّ عليها</button>');
  const im = r.querySelector('img'), art = t.artwork && t.artwork['150x150']; const none = () => { const i = document.createElement('i'); i.textContent = '♪'; im.replaceWith(i); }; if (https(art)) { im.onerror = none; im.src = art; } else none();
  r.querySelector('b').textContent = name; r.querySelector('small').textContent = fmt(t.duration) + ' · ' + t.user.name; r.querySelector('[data-p]').dataset.p = 'a' + t.id;
  r.querySelectorAll('[data-l],[data-add],[data-sing]').forEach(b => { if (long || (b.dataset.sing !== undefined && (!free || t.duration > 480))) { b.disabled = true; b.title = long || free ? 'الأغنية طويلة' : 'صاحبها ما سمح بتنزيلها'; } });
  r.onclick = async e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if ('p' in b.dataset) { if (NET.pick === b.dataset.p) { netStop(); nsay(''); } else netAudio('song', b.dataset.p, name, t.user.name, streamOf(t), false); return; }
    ctx(); b.disabled = true;
    try {
      if ('sing' in b.dataset) { nsay('أجيب الأغنية…', 'busy'); const buf = await decode(await netBlob(streamOf(t))); netStop(); nsay(''); $('#netSheet').close(); if (curTab === 'sing') await karPick(buf, name.slice(0, 80), t.user.name); else askSong(buf, name.slice(0, 40)); return; }
      const d = b.dataset.l && DK[b.dataset.l]; if (d && d.load) throw new Error('الديك مشغول. انتظر ثانية.'); if (d && d.on) throw new Error('الديك ' + d.id + ' شغّال الحين. وقّفه أو اختر الثاني.'); nsay('أجيب الأغنية…', 'busy'); const s = await addNet(t, name); if (NET.pick === 'a' + t.id) netStop();
      if (d) { await loadDeck(d, s); if (d.song !== s) throw new Error('ما قدرت أفتح هذي الأغنية. جرّب غيرها.'); nsay('جاهزة في الديك ' + d.id + '.', 'ok'); }
      else { await scan(s); nsay('انضافت لقائمة أغانيك.', 'ok'); }
    } catch (err) { nsay(err.message, 'err'); } finally { b.disabled = false; }
  };
  return r;
}
// Songs stay on the internet: the list remembers only the address, and a few recent ones are held in memory.
const netMem = new Map();
async function netBlob(u) {
  if (netMem.has(u)) return netMem.get(u); let b; try { const r = await fetch(u); if (!r.ok) throw 0; b = await r.blob(); } catch (e) { throw new Error('هذي أغنية من النت، وما قدرت أجيبها. تأكد من النت.'); }
  netMem.set(u, b); while (netMem.size > 6) netMem.delete(netMem.keys().next().value); return b;
}
async function addNet(t, name) {
  const id = 'net' + t.id, old = DJ.songs.find(s => s.id === id); if (old) return old; const s = { id, name: name.slice(0, 60), net: streamOf(t) }; await netBlob(s.net);
  await djs('songs', 'readwrite', q => q.put({ ...s }, id)); const again = DJ.songs.find(x => x.id === id); if (again) return again; DJ.songs.push(s); order(); drawList(); return s;
}

// ---------- radio ----------
async function radioApi(q) { let er; for (const h of RADIO) try { return await getJson(`https://${h}.api.radio-browser.info/json/stations/search?${q}`); } catch (e) { er = e; } throw er; }
async function findRadio() {
  const me = ++NET.req, L = $('#netList'), n = $('#netRQ').value.trim(), c = $('#netCountry').value; L.replaceChildren(); nsay('أدوّر…', 'busy');
  try {
    const q = new URLSearchParams({ hidebroken: true, is_https: true, order: 'clickcount', reverse: true, limit: 80 }); if (n) q.set('name', n); if (c) q.set('countrycode', c);
    const seen = new Set(), all = (await radioApi(q)).filter(s => https(s.url_resolved) && s.name && !seen.has(s.name.trim()) && seen.add(s.name.trim())); if (me !== NET.req) return;
    L.replaceChildren(...all.map(s => { const r = document.createElement('div'), nm = s.name.trim().slice(0, 70); r.className = 'song net'; r.innerHTML = '<div class="si"><b dir="auto"></b><small></small></div><button data-p></button>'; r.querySelector('b').textContent = nm; r.querySelector('small').textContent = (s.tags || '').split(',').filter(Boolean).slice(0, 3).join(' · ') || s.country; const b = r.querySelector('button'); b.dataset.p = 'r' + s.stationuuid; b.onclick = () => { if (NET.pick === b.dataset.p) { netStop(); nsay(''); } else netAudio('radio', b.dataset.p, nm, 'إذاعة مباشرة، وصوتها ما يدخل في تسجيل البرنامج.', s.url_resolved, !!s.hls || /\.m3u8(\?|$)/i.test(s.url_resolved)); }; return r; })); netMark(); nsay(all.length ? '' : 'ما لقيت إذاعة. جرّب دولة ثانية أو اسم ثاني.');
  } catch (e) { if (me === NET.req) nsay(NOFF, 'err'); }
}

// ---------- sheet ----------
function netTab(t) { NET.tab = t; NET.req++; $$('#netSeg button').forEach(b => b.classList.toggle('on', b.dataset.nt === t)); $$('#netSheet [data-np]').forEach(d => { d.hidden = d.dataset.np !== t; }); $('#netList').replaceChildren(); nsay(''); if (t === 'songs') findSongs($('#netQ').value.trim(), $('#netQ').value.trim() ? null : $('#netChips button')); if (t === 'radio') findRadio(); }
function openNet(tab) { NET.dj = curTab === 'dj'; $('#netWhy').textContent = NET.dj ? 'اضغط A أو B تنزل الأغنية في الديك، وتتحكم فيها مثل أغاني جهازك.' : '«غنّ عليها» تشتغل بس مع الأغاني اللي سمح أصحابها بتنزيلها.'; $('#netSheet').showModal(); netTab(tab || NET.tab); }
$('#netSeg').onclick = e => { const b = e.target.closest('[data-nt]'); if (b) netTab(b.dataset.nt); };
$('#netFind').onsubmit = e => { e.preventDefault(); findSongs($('#netQ').value.trim(), null); }; $('#netRFind').onsubmit = e => { e.preventDefault(); findRadio(); }; $('#netCountry').onchange = findRadio;
document.addEventListener('click', e => { if (e.target.closest('[data-net]')) openNet(); });
$('#netVol').value = NET.vol;
// "Share" from the YouTube app to the installed program lands here.
(() => { const q = new URLSearchParams(location.search), t = [q.get('url'), q.get('text'), q.get('title')].filter(Boolean).join(' '); if (!t) return; history.replaceState(null, '', location.pathname + '#dj'); addEventListener('load', () => { showTab(); if (!openLink(t)) { const m = $('#netMsg').textContent; openNet('link'); nsay(m, 'err'); } }, { once: true }); })();
