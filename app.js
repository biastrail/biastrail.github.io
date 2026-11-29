// Bias Trail — 11-29 重做（她：「我们那个简直不能看，使劲大改」）。照 Jeo.onggg 的小工具（2 万赞）：
// 首页 = 照片卡片墙（成员在这里的那张图）；按 团 → 成员 → 类别 → 区域 筛；点开 = 杂志式详情卡（大图、同款成员、类型、地址、区域、从第几秒看）；
// 收藏（本机）、导航 App 选择（Naver/Kakao/Google/Apple/高德/百度）、同成员的其他地点；地图是一个切换视图。
// 数据：data/units.json（免费部分）+ data/<id>.pack（付费部分，AES-GCM；付款后 /#unlock=<id>.<key>）。
const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const ZH = qs.get('lang') === 'zh' || (!qs.get('lang') && /^zh/i.test(navigator.language || ''));
const UNIT_ZH = { mysinful: '我的有罪之人', bts: '防弹 BTS' };
const L = ZH ? {
  all: '全部', kinds: { all: '全部', eat: '吃喝', see: '景点', film: '取景地', other: '其他' }, allArea: '全部地区', places: (n) => `${n} 个打卡地`,
  saved: '我收藏的', none: '这里还没有地点', noneSaved: '还没收藏，点开一个地点按 ♡', mast: 'BIAS TRAIL', sub: '— 爱豆同款打卡 —',
  name: '地点', who: '同款', type: '类型', addr: '地址', area: '区域', when: '时间', watch: (t, many) => `▶ 看${many ? '他们' : '他'}在这里${t ? '（从 ' + t + ' 开始）' : ''}`,
  source: '出处', fav: '♡ 收藏', faved: '♥ 已收藏', go: '导航过去', navT: '用哪个地图导航？', more: (m) => `${m} 的其他地点`, near: '附近还有',
  approx: '（大致位置）', types: { restaurant: '餐厅', cafe: '咖啡厅', bakery: '面包店', bar: '酒吧', attraction: '景点', landmark: '地标', nature: '自然', park: '公园', street: '街道', museum: '美术馆/博物馆', gallery: '画廊', temple: '寺庙', beach: '海边', hotel: '酒店', filming: '取景地', station: '车站', studio: '影棚', shop: '店铺', company: '公司', office: '办公楼', other: '其他' },
  lock: (n, u) => `🔒 还有 ${n} 个${u}打卡地`, moreBig: (u) => `个${u}打卡地还没解锁`, cta: (pr) => `全部解锁 · ${pr} 一次买断`, unlocked: (n, u) => `已解锁 · 全部 ${n} 个${u}打卡地`,
  title: 'Bias Trail — 爱豆去过的地方，一搜就有', map: '🗺', list: '▦', savedToast: '已收藏', unsavedToast: '已取消收藏',
} : {
  all: 'All', kinds: { all: 'All', eat: 'Eat', see: 'See', film: 'Filmed', other: 'Other' }, allArea: 'All areas', places: (n) => `${n} places`,
  saved: 'Saved', none: 'No places here yet', noneSaved: 'Nothing saved yet — open a place and tap ♡', mast: 'BIAS TRAIL', sub: '— go where they went —',
  name: 'Place', who: 'Who', type: 'Type', addr: 'Address', area: 'Area', when: 'When', watch: (t) => `▶ Watch them here${t ? ' (from ' + t + ')' : ''}`,
  source: 'Source', fav: '♡ Save', faved: '♥ Saved', go: 'Take me there', navT: 'Open in which map?', more: (m) => `More ${m} places`, near: 'Nearby',
  approx: ' (approx.)', types: {},
  lock: (n, u) => `🔒 ${n} more ${u} places`, moreBig: (u) => `more ${u} places`, cta: (pr) => `Unlock all · ${pr} once`, unlocked: (n, u) => `Unlocked · all ${n} ${u} places`,
  title: null, map: '🗺', list: '▦', savedToast: 'Saved', unsavedToast: 'Removed',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const uName = (u) => (ZH && UNIT_ZH[u.id]) || u.name;
const pName = (p) => (ZH && p.name_zh) || p.name_en;
const pWhat = (p) => (ZH && p.what_zh) || p.what;
const pArea = (p) => (ZH ? p.area_zh : p.area_en) || '';
const fmtT = (t) => (t == null ? '' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
const ytUrl = (id, t) => `https://www.youtube.com/watch?v=${id}${t != null ? `&t=${t}s` : ''}`;
const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
const KIND_ICON = { eat: '🍽', see: '📍', film: '🎬', other: '✨' };
const key = (p) => p.name_en;

// ── 漏斗统计（Zoe 自己的 Tiny Hanzi PostHog 项目 672245，不是公司的）────────────
const PH_KEY = 'phc_sSisXsh3gXBNSZwCDwoRRTyADEJ8aNpsE7HQEt9oUXRJ', PH_HOST = 'https://us.i.posthog.com';
const anonId = (() => { try { let v = localStorage.getItem('bt_anon'); if (!v) { v = 'web-' + (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now()); localStorage.setItem('bt_anon', v); } return v; } catch { return 'web-' + Math.random().toString(36).slice(2); } })();
const ua = navigator.userAgent;
const baseProps = {
  app: 'biastrail-web', ui: 'v2',
  src: (qs.get('src') || qs.get('utm_source') || store.get('bt_src') || 'direct').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || 'direct',
  inapp: /aweme|douyin/i.test(ua) ? 'douyin' : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'tiktok' : /Instagram/i.test(ua) ? 'instagram' : /FBAN|FBAV/i.test(ua) ? 'facebook' : 'none',
  os: /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : 'other',
  lang: navigator.language || '',
  ...(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || qs.has('demo') || qs.has('film') ? { env: 'test' } : {}),
};
if (qs.get('src') || qs.get('utm_source')) store.set('bt_src', baseProps.src);
function track(event, props = {}) {
  const body = JSON.stringify({ api_key: PH_KEY, event, distinct_id: anonId, properties: { ...baseProps, ...props, $current_url: location.origin + location.pathname, $referrer: document.referrer || '$direct', $process_person_profile: false } });
  let sent = false;
  try { sent = navigator.sendBeacon && navigator.sendBeacon(PH_HOST + '/i/v0/e/', new Blob([body], { type: 'text/plain' })); } catch {}
  if (!sent) { try { fetch(PH_HOST + '/i/v0/e/', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body }).catch(() => {}); } catch {} }
}

let DATA = null, map = null, mapReady = false;
const S = { unit: null, member: null, kind: 'all', area: '', saved: false, view: 'grid' };
const unlocked = {};
const favs = new Set(store.get('bt_favs') || []);
function toast(msg) { const el = $('toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }

// ── 解锁 ─────────────────────────────────────────
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function decryptPack(unitId, keyStr) {
  const raw = b64((await (await fetch(`data/${unitId}.pack`, { cache: 'no-store' })).text()).trim());
  const k = await crypto.subtle.importKey('raw', b64(keyStr), 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, k, raw.slice(12))));
}
async function tryUnlock(unitId) {
  const keys = store.get('bt_keys') || {};
  if (!keys[unitId] || unlocked[unitId]) return !!unlocked[unitId];
  try { unlocked[unitId] = await decryptPack(unitId, keys[unitId]); return true; } catch { delete keys[unitId]; store.set('bt_keys', keys); return false; }
}
async function readUnlockHash() {
  const m = location.hash.match(/^#unlock=([a-z0-9-]+)\.([A-Za-z0-9_-]{20,})/); if (!m) return null;
  const keys = store.get('bt_keys') || {}; keys[m[1]] = m[2]; store.set('bt_keys', keys);
  history.replaceState(null, '', location.pathname + location.search);
  return (await tryUnlock(m[1])) ? m[1] : null;
}
const placesOf = (u) => (unlocked[u.id] ? [...u.free, ...unlocked[u.id]] : u.free);
const allPlaces = () => DATA.units.flatMap((u) => placesOf(u).map((p) => ({ ...p, _u: u.id })));

// ── 筛选 ─────────────────────────────────────────
function filtered() {
  let ps = S.saved ? allPlaces().filter((p) => favs.has(key(p))) : placesOf(S.unit).map((p) => ({ ...p, _u: S.unit.id }));
  if (S.saved) return ps;
  if (S.member) ps = ps.filter((p) => p.members.includes(S.member));
  if (S.kind !== 'all') ps = ps.filter((p) => p.kind === S.kind);
  if (S.area) ps = ps.filter((p) => pArea(p) === S.area);
  // 有成员照片的排前面（第一屏就要看到「他在这里」）
  return ps.map((p, i) => [p, i]).sort((a, b) => (b[0].photo ? 1 : 0) - (a[0].photo ? 1 : 0) || a[1] - b[1]).map((x) => x[0]);
}
const membersOf = (u) => { const c = {}; for (const p of placesOf(u)) for (const m of p.members) if (m !== u.name) c[m] = (c[m] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).map((x) => x[0]); };

// ── 渲染 ─────────────────────────────────────────
function img(p, cls) {
  if (p.photo) return `<img class="${cls}" loading="lazy" src="${esc(p.photo)}" alt="">`;
  if (p.yt) return `<img class="${cls} yt" loading="lazy" src="${ytThumb(p.yt)}" alt="">`;
  return '';
}
function renderTop() {
  $('units').innerHTML = DATA.units.map((u) => `<button class="chip" data-u="${u.id}" aria-pressed="${!S.saved && S.unit?.id === u.id}"><span class="dot" style="background:${u.color}"></span>${esc(uName(u))}</button>`).join('');
  const ms = S.saved ? [] : membersOf(S.unit);
  $('members').hidden = !ms.length;
  $('members').innerHTML = `<button class="chip" data-m="" aria-pressed="${!S.member}">${L.all}</button>` + ms.map((m) => `<button class="chip" data-m="${esc(m)}" aria-pressed="${S.member === m}">${esc(m)}</button>`).join('');
  $('kinds').innerHTML = Object.entries(L.kinds).map(([k, v]) => `<button data-k="${k}" aria-pressed="${S.kind === k}">${v}</button>`).join('');
  const base = S.saved ? [] : placesOf(S.unit).filter((p) => (!S.member || p.members.includes(S.member)) && (S.kind === 'all' || p.kind === S.kind));
  const ac = {}; for (const p of base) ac[pArea(p)] = (ac[pArea(p)] || 0) + 1;
  $('area').innerHTML = `<option value="">${L.allArea}</option>` + Object.entries(ac).sort((a, b) => b[1] - a[1]).map(([a, n]) => `<option value="${esc(a)}" ${S.area === a ? 'selected' : ''}>${esc(a)} · ${n}</option>`).join('');
  $('area').hidden = S.saved; $('kinds').hidden = S.saved;
  $('favBtn').setAttribute('aria-pressed', S.saved); $('favN').textContent = favs.size || '';
  $('viewBtn').textContent = S.view === 'map' ? L.list : L.map;
  document.documentElement.style.setProperty('--topH', document.querySelector('.top').offsetHeight + 'px');
}
function renderGrid() {
  const ps = filtered();
  const u = S.unit, left = !S.saved && !unlocked[u.id] ? u.total - u.free.length : 0;
  $('grid').innerHTML = (ps.length ? `<div class="count">${S.saved ? L.saved + ' · ' : ''}${L.places(ps.length)}</div>` : `<div class="empty">${S.saved ? L.noneSaved : L.none}</div>`)
    + ps.map((p) => `<button class="card" data-k="${esc(key(p))}" data-u="${p._u}">${img(p, 'ph')}<div class="meta"><div class="t">${esc(pName(p))}</div><div class="w">${esc(pWhat(p))}</div><div class="a">📍 ${esc(pArea(p))}<span class="who">${esc(p.members.filter((m) => !/^(BTS|Stray Kids|SEVENTEEN)$/.test(m)).slice(0, 2).join(' · '))}</span></div></div></button>`).join('')
    + (left > 0 ? `<button class="lockcard" data-unlock>${esc(L.lock(left, uName(u)))}</button>` : '');
  if (S.view === 'map') drawMap(ps);
}
function render() { renderTop(); renderGrid(); }

// ── 详情（杂志卡）─────────────────────────────────
const find = (k, uid) => (uid ? placesOf(DATA.units.find((u) => u.id === uid)) : allPlaces()).find((p) => key(p) === k);
function openDetail(p, uid) {
  track('bt_place_opened', { unit: uid, place: p.name_en, has_photo: !!p.photo });
  const u = DATA.units.find((x) => x.id === uid);
  const who = p.members.filter((m) => m !== u.name);
  const others = placesOf(u).filter((q) => key(q) !== key(p) && (who.length ? q.members.some((m) => who.includes(m)) : true)).sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0)).slice(0, 12);
  const vid = p.photo_src && /youtu/.test(p.photo_src) ? p.photo_src : p.yt ? ytUrl(p.yt, p.t) : null;
  const vt = p.photo_src && /youtu/.test(p.photo_src) ? p.photo_t : p.t;
  const type = (ZH && L.types[p.cat]) || p.cat;
  $('detailBody').innerHTML = `
    <div class="dhead"><button class="back" data-back aria-label="Back">‹</button><div class="ttl">${esc(pName(p))}</div><span style="width:38px"></span></div>
    <article class="mag">
      <div class="mast">${L.mast}</div><div class="sub">${L.sub}</div><hr>
      ${p.photo ? `<img class="hero" src="${esc(p.photo)}" alt="">` : p.yt ? `<img class="hero yt" src="${ytThumb(p.yt)}" alt="">` : ''}
      <dl>
        <dt>${L.name}</dt><dd>${esc(pName(p))}${p.name_ko && p.name_ko !== pName(p) ? `<br><span style="color:var(--ink3);font-weight:600">${esc(p.name_ko)}</span>` : ''}</dd>
        <dt>${L.who}</dt><dd>${esc((who.length ? who : [u.name]).join(' · '))}</dd>
        <div class="rule"></div>
        <dt>${L.type}</dt><dd>${esc(type)}</dd>
        <dt>${L.area}</dt><dd>${esc(pArea(p))}</dd>
        ${p.addr ? `<dt>${L.addr}</dt><dd>${esc(p.addr)}${p.exact ? '' : L.approx}</dd>` : ''}
        ${p.when ? `<dt>${L.when}</dt><dd>${esc(p.when)}</dd>` : ''}
      </dl>
      <div class="what">${esc(pWhat(p))}</div>
      ${vid ? `<a class="watch" target="_blank" rel="noopener" href="${esc(vid)}">${esc(L.watch(vt != null ? fmtT(vt) : '', who.length !== 1))}</a>` : p.src ? `<a class="cap" target="_blank" rel="noopener" href="${esc(p.src)}">${L.source} ↗</a>` : ''}
    </article>
    ${others.length ? `<section class="sec"><h3>${esc(L.more(who.length ? who.slice(0, 2).join(' · ') : uName(u)))}</h3><div class="hscroll">${others.map((q) => `<button class="mini" data-k="${esc(key(q))}" data-u="${uid}">${q.photo ? `<img src="${esc(q.photo)}" loading="lazy" alt="">` : q.yt ? `<img src="${ytThumb(q.yt)}" loading="lazy" alt="">` : `<span class="noph">${KIND_ICON[q.kind]}</span>`}<div>${esc(pName(q))}</div></button>`).join('')}</div></section>` : ''}
    <div class="dbar"><button class="fav" data-fav="${esc(key(p))}" aria-pressed="${favs.has(key(p))}">${favs.has(key(p)) ? L.faved : L.fav}</button><button class="go" data-nav="${esc(key(p))}" data-u="${uid}">${L.go}</button></div>`;
  $('detail').hidden = false; $('detailBody').scrollTop = 0;
  history.pushState({ d: 1 }, '');
}
function closeDetail() { $('detail').hidden = true; }

// 导航 App 选择（照竞品：Naver / Kakao / Google / Apple / 高德 / 百度）
function navSheet(p) {
  track('bt_nav_opened', { place: p.name_en });
  const q = encodeURIComponent(p.name_ko || p.name_en), nm = encodeURIComponent(pName(p)), { lat, lng } = p;
  const kr = (p.country || 'KR') === 'KR';
  const apps = [
    kr && [ZH ? 'Naver 地图' : 'Naver Map', '#03c75a', `https://map.naver.com/p/search/${encodeURIComponent([p.name_ko || p.name_en, p.addr].filter(Boolean).join(' '))}`],
    kr && [ZH ? 'Kakao 地图' : 'Kakao Map', '#fee500', `https://map.kakao.com/link/map/${q},${lat},${lng}`],
    ['Google' + (ZH ? ' 地图' : ' Maps'), '#4285f4', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name_ko || p.name_en, p.addr].filter(Boolean).join(' '))}`],
    ['Apple' + (ZH ? ' 地图' : ' Maps'), '#999', `https://maps.apple.com/?q=${nm}&ll=${lat},${lng}`],
    [ZH ? '高德地图' : 'Amap', '#ff8a00', `https://uri.amap.com/marker?position=${lng},${lat}&name=${nm}&coordinate=wgs84&callnative=1`],
    [ZH ? '百度地图' : 'Baidu Maps', '#2932e1', `https://api.map.baidu.com/marker?location=${lat},${lng}&title=${nm}&content=${nm}&output=html&coord_type=wgs84&src=biastrail`],
  ].filter(Boolean);
  openSheet(`<div class="sh-t">${L.navT}</div><div class="sh-s">${esc(pName(p))}${p.addr ? ' · ' + esc(p.addr) : ''}</div><div class="navs">${apps.map(([n, c, h]) => `<a target="_blank" rel="noopener" href="${h}" data-navapp="${esc(n)}"><i style="background:${c}"></i>${esc(n)}</a>`).join('')}</div>`);
}
function openSheet(html) { $('sheetBody').innerHTML = html; $('sheet').hidden = false; }
function closeSheet() { $('sheet').hidden = true; }
function showUnlock(u) {
  track('bt_unlock_opened', { unit: u.id });
  const left = u.total - u.free.length;
  openSheet(`<div class="big">${left}</div><div class="big-l">${esc(L.moreBig(uName(u)))}</div><a class="cta" data-checkout="${u.id}" ${u.checkout ? `href="${esc(u.checkout)}"` : 'aria-disabled="true"'}>${esc(L.cta(u.price))}</a>`);
}

// ── 地图视图 ──────────────────────────────────────
const geo = (f) => ({ type: 'FeatureCollection', features: f });
let mapPs = [];
function drawMap(ps) {
  mapPs = ps;
  if (!map) {
    map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty', center: [127, 37.5], zoom: 6, attributionControl: { compact: true } });
    map.on('load', () => {
      map.addSource('p', { type: 'geojson', data: geo([]) });
      map.addLayer({ id: 'p', type: 'circle', source: 'p', paint: { 'circle-radius': 7, 'circle-color': ['get', 'c'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });
      map.on('click', 'p', (e) => { const p = mapPs[e.features[0].properties.i]; openDetail(p, p._u); });
      map.on('mouseenter', 'p', () => (map.getCanvas().style.cursor = 'pointer')); map.on('mouseleave', 'p', () => (map.getCanvas().style.cursor = ''));
      mapReady = true; drawMap(mapPs);
    });
    return;
  }
  if (!mapReady) return;
  map.resize();
  const col = (uid) => DATA.units.find((u) => u.id === uid)?.color || '#6d3cff';
  map.getSource('p').setData(geo(ps.map((p, i) => ({ type: 'Feature', properties: { i, c: col(p._u) }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } }))));
  let pts = ps.map((p) => [p.lng, p.lat]); if (!pts.length) return;
  const kr = pts.filter(([x, y]) => x > 124 && x < 132 && y > 33 && y < 39); if (kr.length >= pts.length / 2) pts = kr;
  const b = pts.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(pts[0], pts[0]));
  map.fitBounds(b, { padding: 50, maxZoom: 14, duration: 600 });
}

// ── 启动 ─────────────────────────────────────────
async function start() {
  if (ZH) { document.documentElement.lang = 'zh-CN'; document.title = L.title; }
  DATA = await (await fetch('data/units.json', { cache: 'no-store' })).json();
  track('bt_page_view');
  for (const u of DATA.units) await tryUnlock(u.id);
  const just = await readUnlockHash();
  S.unit = DATA.units.find((u) => u.id === (just || qs.get('u') || store.get('bt_last'))) || DATA.units[0];
  render();
  if (just) { track('bt_unlocked', { unit: just }); toast(L.unlocked(S.unit.total, uName(S.unit))); }
  const paid = qs.get('paid'); if (paid) track('bt_paid_return', { unit: paid, already: !!unlocked[paid] });
  // 截图用（?demo=1&m=Jimin&k=eat&area=…&saved=1&view=map&p=<name_en>&nav=1）：直接打开到某个画面，统计里标 env=test
  if (qs.has('demo')) {
    if (qs.get('m')) S.member = qs.get('m'); if (qs.get('k')) S.kind = qs.get('k'); if (qs.get('area')) S.area = qs.get('area');
    if (qs.get('fav')) { qs.get('fav').split('|').forEach((k) => favs.add(k)); }
    if (qs.has('saved')) S.saved = true;
    if (qs.get('view') === 'map') { S.view = 'map'; $('mapView').hidden = false; }
    render();
    const dp = qs.get('p') && allPlaces().find((x) => x.name_en === qs.get('p'));
    if (dp) { openDetail(dp, dp._u); if (qs.get('scroll')) setTimeout(() => { $('detailBody').scrollTop = +qs.get('scroll'); }, 300); if (qs.has('nav')) navSheet(dp); }
  }

  document.body.addEventListener('click', (e) => {
    const t = e.target;
    const ub = t.closest('#units [data-u]'); if (ub) { S.unit = DATA.units.find((u) => u.id === ub.dataset.u); S.member = null; S.area = ''; S.kind = 'all'; S.saved = false; store.set('bt_last', S.unit.id); track('bt_unit_selected', { unit: S.unit.id, via: 'chip' }); render(); scrollTo(0, 0); return; }
    const mb = t.closest('[data-m]'); if (mb) { S.member = mb.dataset.m || null; S.area = ''; track('bt_member_selected', { unit: S.unit.id, member: S.member }); render(); return; }
    const kb = t.closest('#kinds [data-k]'); if (kb) { S.kind = kb.dataset.k; S.area = ''; render(); return; }
    if (t.closest('#favBtn')) { S.saved = !S.saved; render(); scrollTo(0, 0); return; }
    if (t.closest('#viewBtn')) { S.view = S.view === 'map' ? 'grid' : 'map'; $('mapView').hidden = S.view !== 'map'; track('bt_view', { view: S.view }); render(); return; }
    if (t.closest('[data-unlock]')) return showUnlock(S.unit);
    const card = t.closest('.card[data-k], .mini[data-k]'); if (card) { const p = find(card.dataset.k, card.dataset.u); if (p) openDetail({ ...p, _u: card.dataset.u }, card.dataset.u); return; }
    if (t.closest('[data-back]')) { history.back(); return; }
    const fb = t.closest('[data-fav]'); if (fb) { const k = fb.dataset.fav; favs.has(k) ? favs.delete(k) : favs.add(k); store.set('bt_favs', [...favs]); const on = favs.has(k); fb.setAttribute('aria-pressed', on); fb.textContent = on ? L.faved : L.fav; toast(on ? L.savedToast : L.unsavedToast); track('bt_fav', { place: k, on }); renderTop(); return; }
    const nb = t.closest('[data-nav]'); if (nb) { const p = find(nb.dataset.nav, nb.dataset.u); if (p) navSheet(p); return; }
    const na = t.closest('[data-navapp]'); if (na) track('bt_nav_app', { app: na.dataset.navapp });
    const c = t.closest('[data-checkout]'); if (c && c.getAttribute('href')) track('bt_checkout_clicked', { unit: c.dataset.checkout });
    if (t === $('sheet') || t.closest('[data-close]')) closeSheet();
  });
  $('area').addEventListener('change', (e) => { S.area = e.target.value; renderGrid(); });
  addEventListener('popstate', () => { closeSheet(); closeDetail(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('sheet').hidden) closeSheet(); else if (!$('detail').hidden) history.back(); } });
  addEventListener('resize', () => renderTop());
}
start();
