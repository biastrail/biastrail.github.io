// Bias Trail — 静态地图站。数据：data/units.json（免费部分）+ data/<id>.pack（付费部分，AES-GCM 加密）。
// 付款后 Creem 跳回 /#unlock=<unitId>.<key>，key 存在本机 localStorage，用来解密 pack。
const $ = (id) => document.getElementById(id);
// 中文界面（11-29：抖音来的流量要看得懂）：浏览器语言是中文、或 ?lang=zh 时切中文；地点名和说明用 data/zh.json 翻好的 name_zh / what_zh
const ZH = new URLSearchParams(location.search).get('lang') === 'zh' || (!new URLSearchParams(location.search).get('lang') && /^zh/i.test(navigator.language || ''));
const UNIT_ZH = { mysinful: '我的有罪之人' };
const L = ZH ? {
  search: '搜你的团或剧', approx: '大致位置', watch: '▶ 看视频', at: (t) => ` · 从 ${t} 开始`, source: '来源', dir: '导航',
  more: (n, u) => `🔒 还有 ${n} 个${u}打卡地`, moreBig: (u) => `个${u}打卡地还没解锁`, cta: (pr) => `全部解锁 · ${pr} 一次买断`,
  unlocked: (n, u) => `已解锁 · 全部 ${n} 个${u}打卡地`, title: 'Bias Trail — 爱豆去过的地方，一搜就有',
} : {
  search: 'Search your group or drama', approx: 'Approximate area', watch: '▶ Watch', at: (t) => ' at ' + t, source: 'Source', dir: 'Directions',
  more: (n, u) => `🔒 ${n} more ${u} places`, moreBig: (u) => `more ${u} places`, cta: (pr) => `Unlock all · ${pr} once`,
  unlocked: (n, u) => `Unlocked · all ${n} ${u} places`, title: null,
};
const uName = (u) => (ZH && UNIT_ZH[u.id]) || u.name;
const pName = (p) => (ZH && p.name_zh) || p.name_en;
const pWhat = (p) => (ZH && p.what_zh) || p.what;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const fmtT = (t) => (t == null ? '' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
const ytUrl = (p) => `https://www.youtube.com/watch?v=${p.yt}${p.t != null ? `&t=${p.t}s` : ''}`;
const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
const gmaps0 = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name_ko || p.name_en, p.addr].filter(Boolean).join(' '))}`; // 按店名+地址搜，打开的是带名字、照片、评价的地点卡，不是一个光秃秃的坐标
const gmaps = (p) => (ZH && (p.country || 'KR') === 'KR') ? `https://map.naver.com/p/search/${encodeURIComponent([p.name_ko || p.name_en, p.addr].filter(Boolean).join(' '))}` : gmaps0(p);

// ── 漏斗统计 ─────────────────────────────────────
// 用 Zoe 自己的 Tiny Hanzi PostHog 项目（672245，不是公司的），app=biastrail-web 区分；无 SDK、不建人物档案。
// 漏斗：bt_page_view → bt_unit_selected → bt_place_opened → bt_unlock_opened → bt_checkout_clicked → bt_paid_return → bt_unlocked
// 视频简介链接带 ?src=tiktok_v1 这类来源；本地预览、拍摄模式（demo/film）标 env=test，看数据时剔除。
const PH_KEY = 'phc_sSisXsh3gXBNSZwCDwoRRTyADEJ8aNpsE7HQEt9oUXRJ', PH_HOST = 'https://us.i.posthog.com';
const qs = new URLSearchParams(location.search);
const anonId = (() => { try { let v = localStorage.getItem('bt_anon'); if (!v) { v = 'web-' + (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now()); localStorage.setItem('bt_anon', v); } return v; } catch { return 'web-' + Math.random().toString(36).slice(2); } })();
const ua = navigator.userAgent;
const baseProps = {
  app: 'biastrail-web',
  src: (qs.get('src') || qs.get('utm_source') || store.get('bt_src') || 'direct').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'direct',
  inapp: /aweme|douyin/i.test(ua) ? 'douyin' : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'tiktok' : /Instagram/i.test(ua) ? 'instagram' : /FBAN|FBAV/i.test(ua) ? 'facebook' : 'none',
  os: /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : 'other',
  lang: navigator.language || '',
  ...(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || qs.has('demo') || qs.has('film') || window.startFilm ? { env: 'test' } : {}),
};
if (qs.get('src') || qs.get('utm_source')) store.set('bt_src', baseProps.src); // 首次来源记住，付款跳回时还能对上
function track(event, props = {}) {
  const body = JSON.stringify({ api_key: PH_KEY, event, distinct_id: anonId, properties: { ...baseProps, ...props, $current_url: location.origin + location.pathname, $referrer: document.referrer || '$direct', $process_person_profile: false } });
  let sent = false;
  try { sent = navigator.sendBeacon && navigator.sendBeacon(PH_HOST + '/i/v0/e/', new Blob([body], { type: 'text/plain' })); } catch {}
  if (!sent) { try { fetch(PH_HOST + '/i/v0/e/', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body }).catch(() => {}); } catch {} }
}

let DATA = null, map = null, current = null;
const unlocked = {}; // unitId -> places[]

function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2600);
}

// ── 解锁 ─────────────────────────────────────────
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function decryptPack(unitId, keyStr) {
  const raw = b64((await (await fetch(`data/${unitId}.pack`, { cache: 'no-store' })).text()).trim());
  const key = await crypto.subtle.importKey('raw', b64(keyStr), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function tryUnlock(unitId) {
  const keys = store.get('bt_keys') || {};
  if (!keys[unitId] || unlocked[unitId]) return !!unlocked[unitId];
  try { unlocked[unitId] = await decryptPack(unitId, keys[unitId]); return true; }
  catch { delete keys[unitId]; store.set('bt_keys', keys); return false; }
}
async function readUnlockHash() {
  const m = location.hash.match(/^#unlock=([a-z0-9-]+)\.([A-Za-z0-9_-]{20,})/); // Creem 跳回时可能在后面追加参数，只认前缀
  if (!m) return null;
  const keys = store.get('bt_keys') || {}; keys[m[1]] = m[2]; store.set('bt_keys', keys);
  history.replaceState(null, '', location.pathname + location.search);
  return (await tryUnlock(m[1])) ? m[1] : null;
}

// ── 地图 ─────────────────────────────────────────
function placesOf(u) { return unlocked[u.id] ? [...u.free, ...unlocked[u.id]] : u.free; }
function geo(features) { return { type: 'FeatureCollection', features }; }
let mapReady = false;
function drawUnit(u) {
  if (!mapReady) return; // 底图还没加载完：列表先出来，地图好了再画点
  const open = placesOf(u);
  const lockedLeft = unlocked[u.id] ? [] : u.lockedDots;
  map.getSource('open').setData(geo(open.map((p, i) => ({ type: 'Feature', id: i, properties: { i, exact: p.exact ? 1 : 0 }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } }))));
  map.getSource('locked').setData(geo(lockedLeft.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }))));
  // 精确的点实心；大致位置的点空心，不冒充精确
  map.setPaintProperty('open-dots', 'circle-color', ['case', ['==', ['get', 'exact'], 1], u.color, '#ffffff']);
  map.setPaintProperty('open-dots', 'circle-stroke-color', ['case', ['==', ['get', 'exact'], 1], '#ffffff', u.color]);
  let pts = [...open.map((p) => [p.lng, p.lat]), ...lockedLeft];
  // 打开先看韩国（视频里刚看完首尔，一进来找不到会懵）；多数点在韩国时只框韩国，海外的点往外拖就能看到
  const kr = pts.filter(([x, y]) => x > 124 && x < 132 && y > 33 && y < 39);
  if (kr.length >= pts.length / 2) pts = kr;
  if (pts.length) {
    const b = pts.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(pts[0], pts[0]));
    map.fitBounds(b, { padding: { top: 170, bottom: innerWidth < 860 ? innerHeight * 0.48 : 40, left: innerWidth < 860 ? 30 : 420, right: 30 }, maxZoom: 13, duration: 900 });
  }
}

// ── 界面 ─────────────────────────────────────────
function renderChips() {
  $('chips').innerHTML = DATA.units.map((u) => `<button class="chip" data-u="${u.id}" aria-pressed="${current?.id === u.id}"><span class="dot" style="background:${u.color}"></span>${esc(uName(u))}</button>`).join('');
}
function renderPanel(u) {
  const open = placesOf(u);
  const left = unlocked[u.id] ? 0 : u.total - u.free.length;
  $('panel').hidden = false;
  $('panelBody').innerHTML = `<div class="unit-h">${esc(uName(u))} · ${u.total}</div>`
    + open.map((p, i) => `<button class="row" data-p="${i}">${p.yt ? `<img class="thumb" loading="lazy" src="${ytThumb(p.yt)}" alt="">` : `<span class="thumb"></span>`}<span style="min-width:0;flex:1"><div class="t">${esc(pName(p))}</div><div class="s">${esc(pWhat(p))}</div></span></button>`).join('')
    + (left > 0 ? `<button class="lockrow" data-unlock>${esc(L.more(left, uName(u)))}</button>` : '');
}
function selectUnit(u, via) {
  if (via) track('bt_unit_selected', { unit: u.id, via });
  current = u; renderChips(); drawUnit(u); renderPanel(u);
  store.set('bt_last', u.id);
}
function openSheet(html) { $('sheetBody').innerHTML = html; $('sheet').hidden = false; }
function closeSheet() { $('sheet').hidden = true; }
function showPlace(p) {
  track('bt_place_opened', { unit: current?.id, place: p.name_en, free: !unlocked[current?.id] });
  openSheet(`${p.yt ? `<img class="card-img" src="${ytThumb(p.yt)}" alt="">` : ''}
    <div class="card-t">${esc(pName(p))}</div>
    ${p.name_ko ? `<div class="card-ko">${esc(p.name_ko)}</div>` : ''}
    ${p.exact ? '' : `<div class="card-ko">${L.approx}${p.addr ? ' · ' + esc(p.addr) : ''}</div>`}
    <div class="card-what">${esc(pWhat(p))}</div>
    <div class="btns">
      ${p.yt ? `<a class="btn primary" target="_blank" rel="noopener" href="${ytUrl(p)}">${L.watch}${p.t != null ? L.at(fmtT(p.t)) : ''}</a>` : p.src ? `<a class="btn primary" target="_blank" rel="noopener" href="${esc(p.src)}">${L.source}</a>` : ''}
      <a class="btn" target="_blank" rel="noopener" href="${gmaps(p)}">${L.dir}</a>
    </div>`);
}
function showUnlock(u, via) {
  track('bt_unlock_opened', { unit: u.id, via: via || 'other' });
  const left = u.total - u.free.length;
  const ready = !!u.checkout;
  openSheet(`<div class="big">${left}</div>
    <div class="big-l">${esc(L.moreBig(uName(u)))}</div>
    <a class="cta" data-checkout="${u.id}" ${ready ? `href="${esc(u.checkout)}"` : 'aria-disabled="true"'}>${esc(L.cta(u.price))}</a>`);
}

// ── 搜索 ─────────────────────────────────────────
function findUnit(q) {
  q = q.trim().toLowerCase(); if (!q) return null;
  return DATA.units.find((u) => [u.name, ...u.aliases].some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase())));
}

// ── 拍视频用：?demo=search|map|card0|lock 直接打开到某个画面（不影响正常访问）──
function runDemo() {
  const d = new URLSearchParams(location.search).get('demo'); if (!d || !current) return;
  if (d === 'search') { $('q').value = current.name; $('panel').hidden = true; }
  if (d === 'map') $('panel').hidden = true;
  if (d.startsWith('card')) { const p = placesOf(current)[+d.slice(4) || 0]; map.jumpTo({ center: [p.lng, p.lat - 0.004], zoom: 14.5 }); showPlace(p); }
  if (d === 'lock') showUnlock(current, 'demo');
  setTimeout(() => { window.__ready = true; }, 2500); // 等底图瓦片画完
}

// ── 启动 ─────────────────────────────────────────
async function start() {
  if (ZH) { document.documentElement.lang = 'zh-CN'; $('q').placeholder = L.search; document.title = L.title; }
  DATA = await (await fetch('data/units.json', { cache: 'no-store' })).json();
  map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty', center: [40, 28], zoom: 1.2, attributionControl: { compact: true } });
  map.on('load', () => {
  map.addSource('open', { type: 'geojson', data: geo([]) });
  map.addSource('locked', { type: 'geojson', data: geo([]) });
  map.addLayer({ id: 'locked-dots', type: 'circle', source: 'locked', paint: { 'circle-radius': 5, 'circle-color': '#b8b2c2', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  map.addLayer({ id: 'open-dots', type: 'circle', source: 'open', paint: { 'circle-radius': 7, 'circle-color': '#6d3cff', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });
  map.on('click', 'open-dots', (e) => showPlace(placesOf(current)[e.features[0].properties.i]));
  map.on('click', 'locked-dots', () => showUnlock(current, 'dot'));
  for (const l of ['open-dots', 'locked-dots']) { map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; }); }
  mapReady = true; if (current) drawUnit(current);
  runDemo();
  if (window.startFilm) setTimeout(window.startFilm, 300);
  });

  track('bt_page_view');
  for (const u of DATA.units) await tryUnlock(u.id);
  const justUnlocked = await readUnlockHash();
  const first = DATA.units.find((u) => u.id === (justUnlocked || new URLSearchParams(location.search).get('u') || store.get('bt_last'))) || DATA.units[0];
  selectUnit(first);
  if (justUnlocked) track('bt_unlocked', { unit: justUnlocked });
  if (justUnlocked) toast(L.unlocked(first.total, uName(first)));
  // 付款后跳回 ?paid=<单位>：解锁链接在 Dodo 交付的文件和收据邮件里（不放进网页，防止被抄）
  const paid = new URLSearchParams(location.search).get('paid');
  if (paid) track('bt_paid_return', { unit: paid, already: !!unlocked[paid] });
  if (paid && !unlocked[paid]) {
    const pu = DATA.units.find((x) => x.id === paid);
    openSheet(`<div class="big">Thank you!</div><div class="big-l">Your ${esc(pu ? pu.name : '')} unlock link is in your receipt email and on the payment success page. Open it on this device to see every place.</div>`);
  }

  $('chips').addEventListener('click', (e) => { const b = e.target.closest('[data-u]'); if (b) selectUnit(DATA.units.find((u) => u.id === b.dataset.u), 'chip'); });
  $('panelBody').addEventListener('click', (e) => {
    if (e.target.closest('[data-unlock]')) return showUnlock(current, 'list');
    const r = e.target.closest('[data-p]'); if (!r) return;
    const p = placesOf(current)[+r.dataset.p];
    if (mapReady) map.flyTo({ center: [p.lng, p.lat], zoom: 15, duration: 700 });
    showPlace(p);
  });
  $('q').addEventListener('input', (e) => { const u = findUnit(e.target.value); if (u && u !== current) selectUnit(u, 'search'); });
  $('sheet').addEventListener('click', (e) => { const c = e.target.closest('[data-checkout]'); if (c && c.getAttribute('href')) track('bt_checkout_clicked', { unit: c.dataset.checkout }); if (e.target === $('sheet') || e.target.closest('[data-close]')) closeSheet(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
}
start();
