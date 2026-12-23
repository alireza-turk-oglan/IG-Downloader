// در دنیای خود صفحه اجرا می‌شود و پاسخ‌هایی را که اینستاگرام برای نمایش پروفایل می‌گیرد فقط می‌خواند.
// تنها وضعیت فالو، مشخصات پیج، عکس پروفایل، مشخصات استوری‌ها (فایل، منشن‌ها) و در دایرکت لینک ویس و عکسِ پیام‌های روی صفحه برداشته می‌شود
// و به جایی جز همین اکستنشن نمی‌رود.
(() => {
  const seen = new Map();
  let listening = false;
  const send = list => document.dispatchEvent(new CustomEvent('igdl-seen', { detail: JSON.stringify(list) }));

  // ───── استوری ─────
  const stories = new Map(); // کلید: نام کاربری یا highlight:شناسه
  const pk = m => String(m?.pk || m?.id || '').split('_')[0];
  const isMedia = m => m && typeof m === 'object' && /^\d+$/.test(pk(m)) && (m.image_versions2?.candidates?.length || m.video_versions?.length);
  const slim = (m, user) => {
    const o = { pk: pk(m) };
    for (const k of Object.keys(m)) if (/^(code|taken_at|expiring_at|media_type|product_type|image_versions2|video_versions|caption|reel_mentions|story_.*)$/.test(k) && m[k] != null) o[k] = m[k];
    const u = m.user?.username ? m.user : user;
    if (u) o.user = { pk: String(u.pk || u.id || ''), username: u.username };
    if ('reel_mentions' in m && 'story_bloks_stickers' in m) o._mentions = true; // منشن‌ها هم در همین پاسخ بوده‌اند
    return o;
  };
  const changed = new Set();
  function keepStories(key, items) {
    if (!stories.has(key)) stories.set(key, new Map());
    const box = stories.get(key);
    for (const it of items) box.set(it.pk, { ...box.get(it.pk), ...it });
    if (stories.size > 60) stories.delete(stories.keys().next().value); // حافظه در استفادهٔ طولانی رشد نکند
    if (!listening) return;
    if (!changed.size) setTimeout(() => { for (const k of changed) if (stories.has(k)) sendStories(k); changed.clear(); }, 30); // یک پیام به‌جای چندتا
    changed.add(key);
  }
  const sendStories = key => document.dispatchEvent(new CustomEvent('igdl-stories', { detail: JSON.stringify({ key, items: [...stories.get(key).values()] }) }));
  function lookForStories(o) {
    const id = String(o.id || '');
    if (Array.isArray(o.items) && o.items.some(isMedia)) {
      const highlight = /^highlight:\d+$/.test(id);
      const list = o.items.filter(m => isMedia(m) && (highlight || m.product_type === 'story' || m.expiring_at || o.reel_type));
      const name = o.user?.username || list.find(m => m.user?.username)?.user.username;
      if (list.length && (highlight || name)) keepStories(highlight ? id : name.toLowerCase(), list.map(m => ({ ...slim(m, o.user), _list: true })));
    } else if (o.user?.username && o.expiring_at * 1000 > Date.now() && isMedia(o)) keepStories(o.user.username.toLowerCase(), [slim(o)]);
  }

  // همهٔ لینک‌های بزرگ؛ اندازه‌شان معمولاً نوشته نشده و بعداً سنجیده می‌شود.
  const picsOf = u => [u?.hd_profile_pic_url_info?.url, ...(u?.hd_profile_pic_versions || []).map(v => v?.url), u?.profile_pic_url_hd].filter(x => typeof x === 'string');

  // ───── پست، ریل و استوری کامل: تا برای دانلود و اطلاعات دوباره پرسیده نشود ─────
  const posts = new Map();
  function keepPost(m) {
    const id = pk(m), o = { ...posts.get(id) };
    for (const [k, v] of Object.entries(m)) if (v != null || !(k in o)) o[k] = v;
    posts.delete(id);
    posts.set(id, o);
    if (posts.size > 400) posts.delete(posts.keys().next().value);
  }

  // ───── مشخصات پیج: همان که اینستاگرام موقع باز شدن پروفایل می‌گیرد ─────
  const pages = new Map();
  const isPage = u => 'biography' in u || typeof u.follower_count === 'number' || typeof u.edge_followed_by?.count === 'number';
  function keepPage(u) {
    const key = u.username.toLowerCase(), o = { ...pages.get(key) };
    for (const [k, v] of Object.entries(u)) {
      if (v == null && k in o) continue; // مقدار ناقص، مقدار کامل قبلی را پاک نکند
      if (v && typeof v === 'object' && ('edges' in v || 'count' in v)) o[k] = { count: v.count }; // خود پست‌ها لازم نیست
      else o[k] = v;
    }
    pages.delete(key);
    pages.set(key, o);
    if (pages.size > 30) pages.delete(pages.keys().next().value);
  }

  function walk(root) {
    const out = [], stack = [root];
    for (let n = 0; stack.length && n < 500000; n++) {
      const o = stack.pop();
      if (!o || typeof o !== 'object') continue;
      lookForStories(o);
      if (o.taken_at > 0 && (isMedia(o) || Array.isArray(o.carousel_media))) keepPost(o);
      const f = o.friendship_status, id = String(o.pk || o.id || '');
      if (f && typeof o.username !== 'string') followChanged(id, f); // پاسخ زدن دکمهٔ Follow نام کاربری ندارد
      if (typeof o.username === 'string' && /^\d+$/.test(id)) {
        if (isPage(o)) keepPage(o);
        const them = f?.followed_by ?? o.follows_viewer, you = f?.following ?? o.followed_by_viewer;
        const pics = picsOf(o);
        if (typeof them === 'boolean' || typeof you === 'boolean' || pics.length) out.push({ id, username: o.username, them, you, pics });
      }
      for (const v of Object.values(o)) if (v && typeof v === 'object') stack.push(v);
    }
    return out;
  }
  // بعد از Follow یا Unfollow، اینستاگرام وضعیت تازه را فقط با شناسه می‌فرستد.
  function followChanged(id, f) {
    if (!/^\d+$/.test(id) || typeof f.following !== 'boolean') return;
    for (const p of pages.values()) if (String(p.pk || p.id) === id) p.friendship_status = { ...p.friendship_status, ...f };
    for (const [name, x] of seen) if (x.id === id) {
      const next = { ...x, you: f.following, them: f.followed_by ?? x.them };
      seen.set(name, next);
      if (listening) send([next]);
    }
  }
  function read(text, url = '') {
    if (typeof text !== 'string' || text.length > 8e6 || !/image_versions2|follower_count|biography|edge_followed_by|friendship_status|follows_viewer|hd_profile_pic|profile_pic_url_hd|expiring_at|highlight:|"story"/.test(text)) return;
    const found = [], target = String(url).match(/\/friendships\/(?:create|destroy)\/(\d+)/)?.[1];
    if (target) { try { const f = JSON.parse(text).friendship_status; if (f) followChanged(target, f); } catch { /* پاسخ ناقص */ } return; }
    try { found.push(...walk(JSON.parse(text.replace(/^for \(;;\);/, '')))); } catch {
      for (const l of text.split('\n')) { try { found.push(...walk(JSON.parse(l))); } catch { /* خط ناقص */ } } // پاسخ چندخطی
    }
    // مقدار ناقص، مقدار کامل قبلی را پاک نکند
    for (const x of found) { const old = seen.get(x.username) || {}; seen.set(x.username, { ...x, them: x.them ?? old.them, you: x.you ?? old.you, pics: [...new Set([...x.pics, ...(old.pics || [])])].slice(0, 8) }); }
    while (seen.size > 2000) seen.delete(seen.keys().next().value);
    if (found.length && listening) send(found.map(x => seen.get(x.username)));
  }
  // در صفحهٔ دایرکت هیچ پاسخی خوانده نمی‌شود.
  const wanted = url => !location.pathname.startsWith('/direct') && /\/graphql|\/api\/v1\/(users|friendships|feed|media|clips|discover|highlights)/.test(String(url));

  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (wanted(url)) this.addEventListener('load', () => {
      try { if (this.responseType === '' || this.responseType === 'text') read(this.responseText, url); else if (this.responseType === 'json') read(JSON.stringify(this.response), url); } catch { /* فقط خواندن */ }
    });
    return open.apply(this, arguments);
  };
  const nativeFetch = window.fetch;
  window.fetch = function (input) {
    const p = nativeFetch.apply(this, arguments);
    if (wanted(input?.url || input)) p.then(r => r.clone().text()).then(x => read(x, input?.url || input)).catch(() => {});
    return p;
  };

  // دادهٔ اولیهٔ صفحه هنگام تازه کردن، داخل تگ‌های script است.
  const scan = () => location.pathname.startsWith('/direct') || document.querySelectorAll('script[type="application/json"]').forEach(s => read(s.textContent));
  document.addEventListener('DOMContentLoaded', scan);

  document.addEventListener('igdl-hello', () => { listening = true; scan(); send([...seen.values()]); for (const k of stories.keys()) sendStories(k); });
  // کدام استوری روی صفحه است؟ از شناسه‌ای که خود اینستاگرام به تصویر یا ویدیوی وسط صفحه وصل کرده.
  // فقط شناسه‌هایی پذیرفته می‌شوند که در فهرست استوری‌های همین شخص باشند. پاسخ هم‌زمان است.
  document.addEventListener('igdl-current', e => {
    const known = new Set(JSON.parse(e.detail)), cx = innerWidth / 2, cy = innerHeight / 2;
    const match = (o, depth) => {
      const hits = new Set();
      if (!o || typeof o !== 'object' || Array.isArray(o) || o instanceof Node) return hits;
      for (const [k, v] of Object.entries(o)) {
        if ((typeof v === 'string' || typeof v === 'number') && /(^|_)(id|pk|fbid)$|(Id|ID|Pk)$/.test(k)) { const id = String(v).split('_')[0]; if (known.has(id)) hits.add(id); }
        else if (depth && v && typeof v === 'object' && k !== 'children' && !/next|prev/i.test(k)) match(v, depth - 1).forEach(x => hits.add(x));
      }
      return hits;
    };
    let answer = '';
    const nodes = [...document.querySelectorAll('video, img')].filter(n => { const r = n.getBoundingClientRect(); return r.width >= 150 && r.height >= 200 && r.left <= cx && r.right >= cx && r.top <= cy && r.bottom >= cy; });
    outer: for (const n of nodes) {
      const key = Object.keys(n).find(k => k.startsWith('__reactFiber$'));
      let f = key && n[key];
      for (let i = 0; f && i < 60; i++, f = f.return) {
        try {
          const hits = match(f.memoizedProps, 2);
          if (hits.size === 1) { answer = [...hits][0]; break outer; }
          if (hits.size > 1) break; // به سطح کل مجموعه رسیدیم
        } catch { /* ویژگی غیرقابل‌خواندن */ }
      }
    }
    document.dispatchEvent(new CustomEvent('igdl-current-answer', { detail: answer }));
  });

  // ───── دایرکت ─────
  // پاسخ‌های شبکهٔ دایرکت خوانده نمی‌شوند. فقط برای پیام‌های روی صفحه، از حافظهٔ خود سایت (Relay) لینک ویس و عکس برداشته می‌شود؛ متن پیام‌ها نه.
  const fiberOf = n => { const k = Object.keys(n).find(x => x.startsWith('__reactFiber$')); return k ? n[k] : null; };
  const isEnv = e => typeof e?.getStore === 'function';
  let relay = null;
  function findRelay(nodes) {
    try { const e = window.require('PolarisRelayEnvironmentFactory')?.defaultEnvironment; if (isEnv(e)) return e; } catch { /* از راه صفحه */ }
    for (const n of nodes) for (let f = fiberOf(n), i = 0; f && i < 2000; f = f.return, i++) {
      const p = f.memoizedProps, e = [p?.environment, p?.value?.environment].find(isEnv);
      if (e) return e;
    }
    return null;
  }
  // نزدیک‌ترین پیامی که این بخش از صفحه را ساخته؛ پیام قبلی، بعدی و نقل‌قول‌شده حساب نمی‌شوند.
  function messageId(node, get) {
    for (let f = fiberOf(node), i = 0; f && i < 30; f = f.return, i++) {
      const p = f.memoizedProps;
      if (!p || typeof p !== 'object') continue;
      const keys = Object.keys(p).filter(k => /message/i.test(k) && !/prev|next|repl|last|quot|first/i.test(k) && typeof p[k]?.__id === 'string');
      for (const k of keys.sort((a, b) => /^current/i.test(b) - /^current/i.test(a))) if (get(p[k].__id)?.content) return p[k].__id;
    }
    return '';
  }
  const field = (r, name) => { if (!r) return undefined; if (name in r) return r[name]; const k = Object.keys(r).find(x => x.startsWith(name + '(')); return k && r[k]; };
  // عکس‌های «یک بار دیدن» و «اجازهٔ بازپخش» و پیام‌های ناپدیدشونده کنار گذاشته می‌شوند: فرستنده نخواسته بمانند.
  const kept = mode => mode === 2 || /^(2|permanent|keep_?in_?chat)$/i.test(String(mode));
  function mediaOf(id, source, stats) {
    const get = x => source.get(x);
    const one = (r, name) => { const v = field(r, name); return v?.__ref ? get(v.__ref) : null; };
    const many = (r, name) => (field(r, name)?.__refs || []).map(x => x && get(x)).filter(Boolean);
    const m = get(id), c = one(m, 'content'), type = String(c?.__typename || '');
    stats.types[type || 'none'] = (stats.types[type || 'none'] || 0) + 1;
    if (Number(field(m, 'expiration_timestamp_ms')) > 0) return null;
    let list = [];
    if (type === 'SlideMessageAudiosContent') list = many(c, 'audio_attachments').map(a => ['voice', a]);
    else if (type === 'SlideMessageImageContent') list = many(c, 'attachments').map(a => ['photo', a]);
    else if (type === 'SlideMessageVideosContent') list = many(c, 'videos').map(a => ['video', a]);
    else if (type === 'SlideMessageMultiMediaContent') list = many(c, 'ordered_photo_video_attachments').map(a => [/video/i.test(a.__typename) || field(a, 'dash_manifest') ? 'video' : 'photo', a]);
    else if (/^SlideMessageRaven(Image|Video)Content$/.test(type)) {
      if (!kept(field(c, 'view_mode'))) return null;
      list = [[/Video/.test(type) ? 'video' : 'photo', one(c, 'attachment')]].filter(x => x[1]);
    } else return null;
    const items = list.map(([kind, a]) => {
      const preview = field(a, 'preview_cdn_url') || '';
      return { kind, preview, url: field(a, 'attachment_cdn_url') || field(a, 'playable_url') || (kind === 'photo' ? preview : '') };
    }).filter(x => typeof x.url === 'string' && x.url.startsWith('https://'));
    if (!items.length) { stats.missing.push(`${type}: ${list[0] ? Object.keys(list[0][1]).join(' ') : Object.keys(c).join(' ')}`.slice(0, 300)); return null; }
    return { id, items, username: senderOf(m, source), at: Number(field(m, 'timestamp_ms')) / 1000 || 0 };
  }
  // نام کاربری فرستنده؛ اگر کنار خود پیام نباشد، از بین کاربرانی که صفحه می‌شناسد با شناسه پیدا می‌شود.
  const senders = new Map();
  function senderOf(m, source) {
    const get = id => source.get(id), one = (r, name) => { const v = field(r, name); return v?.__ref ? get(v.__ref) : null; };
    const s = one(m, 'sender'), name = r => { const v = field(r, 'username'); return typeof v === 'string' ? v : ''; };
    const near = name(one(s, 'user_dict')) || name(s) || Object.values(s || {}).map(v => v?.__ref ? name(get(v.__ref)) : '').find(Boolean);
    if (near) return near;
    const ids = [field(m, 'sender_fbid'), field(s, 'igid'), field(s, 'id')].filter(Boolean).map(String), key = ids.join();
    if (key && !senders.get(key)) {
      const hit = (source.getRecordIDs?.() || []).map(get).find(r => name(r) && ['interop_messaging_user_fbid', 'pk', 'id', 'fbid_v2', 'eimu'].some(k => ids.includes(String(field(r, k)))));
      if (hit) senders.set(key, name(hit));
    }
    return senders.get(key) || String(field(s, 'name') || '');
  }
  document.addEventListener('igdl-dm', () => {
    const stats = { store: false, bubbles: 0, messages: 0, types: {}, missing: [] }, rows = new Map();
    try {
      const main = document.querySelector('main, [role="main"]') || document.body;
      let nodes = [...main.querySelectorAll('[role="article"]')];
      if (!nodes.length) nodes = [...main.querySelectorAll('[data-igd-message-actions-hidden]')];
      stats.bubbles = nodes.length;
      if (nodes.length && !isEnv(relay)) relay = findRelay(nodes.slice(0, 5));
      const source = relay?.getStore().getSource(), get = id => source.get(id);
      stats.store = !!source;
      for (const n of source ? nodes : []) {
        const id = messageId(n, get), row = id && (rows.get(id) || mediaOf(id, source, stats));
        if (id) stats.messages++;
        if (row && !rows.has(id)) { rows.set(id, row); if (n.dataset.igdlDm !== id) n.dataset.igdlDm = id; }
        else if (n.dataset.igdlDm) delete n.dataset.igdlDm;
      }
    } catch (e) { relay = null; stats.error = String(e?.message || e).slice(0, 120); }
    document.dispatchEvent(new CustomEvent('igdl-dm-answer', { detail: JSON.stringify({ rows: [...rows.values()], stats }) }));
  });

  // مشخصات یک پیج از آنچه صفحه قبلاً گرفته؛ هیچ درخواستی فرستاده نمی‌شود. پاسخ هم‌زمان است.
  const storeOf = () => findRelay([...document.querySelectorAll('header img, main img, [role="dialog"] img')].slice(0, 5))?.getStore().getSource();
  // رکورد Relay را به شکل پاسخ معمولی اینستاگرام درمی‌آورد؛ عمق و تعداد محدود است.
  function plain(source, r, depth, left = { n: 3000 }) {
    const o = {};
    const ref = x => { const y = x && depth && left.n-- > 0 && source.get(x); return y ? plain(source, y, depth - 1, left) : null; };
    for (const [k, v] of Object.entries(r)) {
      const name = k.split('(')[0];
      if (k.startsWith('__') || /comments|likers|timeline|connection/i.test(name)) continue;
      if (v?.__ref) o[name] = ref(v.__ref); else if (v?.__refs) o[name] = v.__refs.map(ref).filter(Boolean); else o[name] ??= v;
    }
    return o;
  }
  const records = source => (source?.getRecordIDs?.() || []).map(id => source.get(id)).filter(Boolean);
  document.addEventListener('igdl-page', e => {
    const username = String(e.detail).toLowerCase(), out = { user: null, whole: false, live: null };
    try {
      const source = storeOf();
      for (const r of records(source)) {
        if (typeof r.username !== 'string' || r.username.toLowerCase() !== username) continue;
        const u = plain(source, r, 2), f = u.friendship_status;
        if (isPage(u)) keepPage(u);
        if (typeof f?.following === 'boolean') out.live = { them: f.followed_by, you: f.following };
      }
    } catch { /* حافظهٔ سایت در دسترس نیست */ }
    const p = out.user = pages.get(username) || null;
    out.whole = !!p && 'biography' in p && (p.follower_count ?? p.edge_followed_by?.count) != null;
    document.dispatchEvent(new CustomEvent('igdl-page-answer', { detail: JSON.stringify(out) }));
  });
  document.addEventListener('igdl-media', e => {
    const id = String(e.detail);
    try {
      if (!posts.has(id)) {
        const source = storeOf(), r = records(source).find(x => String(x.pk || '') === id && Number(field(x, 'taken_at')) > 0);
        const m = r && plain(source, r, 4);
        if (m && (isMedia(m) || Array.isArray(m.carousel_media))) keepPost(m);
      }
    } catch { /* حافظهٔ سایت در دسترس نیست */ }
    document.dispatchEvent(new CustomEvent('igdl-media-answer', { detail: JSON.stringify(posts.get(id) || null) }));
  });

  // پرسیدن از راه ماژول خود سایت؛ فقط همین سه درخواست
  document.addEventListener('igdl-ask', async e => {
    const { kind, id } = JSON.parse(e.detail);
    const out = { kind, id };
    try {
      const get = window.require('PolarisInstapi').apiGet;
      if (kind === 'friendship' && /^\d+$/.test(id)) {
        const r = await get('/api/v1/friendships/show/{user_id}/', { path: { user_id: id } });
        Object.assign(out, { them: r?.data?.followed_by, you: r?.data?.following });
      } else if (kind === 'user' && /^\d+$/.test(id)) {
        out.user = (await get('/api/v1/users/{user_id}/info/', { path: { user_id: id } }))?.data?.user;
        out.pics = picsOf(out.user);
      } else if (kind === 'reel' && /^(highlight:)?\d+$/.test(id)) {
        const d = (await get('/api/v1/feed/reels_media/', { query: { reel_ids: id } }))?.data;
        const reel = d?.reels?.[id] || d?.reels_media?.[0];
        out.items = (reel?.items || []).filter(isMedia).map(m => slim(m, reel.user));
      } else throw new Error('bad request');
    } catch (err) { out.error = String(err?.message || err).slice(0, 80); }
    document.dispatchEvent(new CustomEvent('igdl-answer', { detail: JSON.stringify(out) }));
  });
})();
