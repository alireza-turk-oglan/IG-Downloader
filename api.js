// گفتگو با همان API داخلی که خود سایت اینستاگرام استفاده می‌کند. همهٔ درخواست‌ها فقط به www.instagram.com می‌روند.
(() => {
  const WEB_APP_ID = '936619743392459';
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  class ApiError extends Error {
    constructor(kind, detail = '') { super(kind); this.kind = kind; this.detail = detail; }
  }

  const cookie = name => (document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')) || [])[1] || '';

  async function call(path, body) {
    const headers = { 'x-ig-app-id': WEB_APP_ID, 'x-requested-with': 'XMLHttpRequest', 'x-csrftoken': cookie('csrftoken') };
    const where = path.split('?')[0].replace('/api/v1/', '');
    try {
      const claim = sessionStorage.getItem('www-claim-v2');
      if (claim) headers['x-ig-www-claim'] = claim;
    } catch { /* دسترسی به sessionStorage اختیاری است */ }
    const init = { headers, credentials: 'include' };
    if (body) {
      init.method = 'POST';
      init.body = new URLSearchParams(body);
    }
    let res;
    try { res = await fetch('https://www.instagram.com' + path, init); } catch { throw new ApiError('e_net', where); }
    if (res.status === 429) throw new ApiError('e_limit');
    let data = null;
    try { data = await res.json(); } catch { /* پاسخ HTML یعنی صفحهٔ ورود یا خطا */ }
    const msg = String(data?.message || '');
    if (/checkpoint|challenge/i.test(msg)) throw new ApiError('e_check');
    if (/wait a few minutes/i.test(msg)) throw new ApiError('e_limit');
    if (res.status === 401 || data?.require_login || /login_required/.test(msg)) throw new ApiError('e_login');
    if (res.status === 404) throw new ApiError('e_missing', `${where} 404`);
    if (!data) throw new ApiError(/\/accounts\/login/.test(res.url) ? 'e_login' : 'e_missing', `${where} ${res.status} html`);
    if (!res.ok || data.status === 'fail') throw new ApiError('e_missing', `${where} ${res.status} ${msg}`.trim());
    return data;
  }

  // کد کوتاه داخل لینک، همان شناسهٔ عددی پست در مبنای 64 است.
  function codeToId(code) {
    const c = code.length > 28 ? code.slice(0, -28) : code; // کد پست‌های خصوصی 28 نویسهٔ اضافه دارد
    let id = 0n;
    for (const ch of c) {
      const i = ALPHABET.indexOf(ch);
      if (i < 0) throw new ApiError('e_missing');
      id = id * 64n + BigInt(i);
    }
    return id.toString();
  }

  const biggest = list => (list || []).reduce((a, b) => (!a || (b.width || 0) * (b.height || 0) > (a.width || 0) * (a.height || 0)) ? b : a, null);
  const pkOf = m => String(m.pk || m.id || '').split('_')[0];

  function toFiles(media) {
    const parts = media.carousel_media?.length ? media.carousel_media : [media];
    return parts.map((p, i) => {
      const video = biggest(p.video_versions);
      const image = biggest(p.image_versions2?.candidates);
      const best = video || image;
      const smallest = (p.image_versions2?.candidates || []).reduce((a, b) => (!a || b.width < a.width) && b.width >= 150 ? b : a, null);
      return best && {
        names: [...(p.image_versions2?.candidates || []), ...(p.video_versions || [])].map(c => c.url),
        url: best.url, video: !!video, thumb: (smallest || image)?.url || '',
        username: media.user?.username || 'unknown', takenAt: media.taken_at || p.taken_at || 0,
        code: media.code || pkOf(media), index: parts.length > 1 ? i + 1 : 0
      };
    }).filter(Boolean);
  }


  // جوابی که یک بار گرفته شده تا 6 ساعت (تا وقتی صفحه تازه نشود) دوباره پرسیده نمی‌شود؛ لینک فایل‌ها بعداً منقضی می‌شوند.
  function memory() {
    const box = new Map();
    return {
      get(k) { const x = box.get(k); return x && Date.now() - x.at < 6 * 3600e3 ? x.v : null; },
      set(k, v) { box.delete(k); box.set(k, { v, at: Date.now() }); if (box.size > 200) box.delete(box.keys().next().value); return v; }
    };
  }
  const asked = memory(), askedPages = memory(), avatars = memory();

  // دادهٔ خود صفحه؛ بدون درخواست و با پاسخ هم‌زمان
  function fromTab(name, detail) {
    let out = null;
    const on = e => { try { out = JSON.parse(e.detail); } catch { /* پیام نامعتبر */ } };
    document.addEventListener(name + '-answer', on);
    document.dispatchEvent(new CustomEvent(name, { detail }));
    document.removeEventListener(name + '-answer', on);
    return out;
  }
  // آیا دادهٔ صفحه برای دانلود کافی است؟ همهٔ بخش‌های آلبوم، خود ویدیو و عکس با اندازهٔ کامل باید در آن باشد.
  function whole(m) {
    if (!m?.user?.username) return false;
    const parts = m.carousel_media;
    if (m.media_type === 8 || parts) return Array.isArray(parts) && parts.length > 0 && parts.length >= (m.carousel_media_count || 0) && parts.every(sharp);
    return sharp(m) && (m.media_type !== 2 || !!m.product_type);
  }
  function sharp(p) {
    if (p.media_type === 2) return !!p.video_versions?.length;
    const best = biggest(p.image_versions2?.candidates);
    return !!best && (best.width || 0) >= Math.min(p.original_width || 1080, 1080) * 0.95;
  }
  const pageMedia = id => { const m = fromTab('igdl-media', id); return m && pkOf(m) === id ? m : null; };
  async function media(id) {
    const known = asked.get(id);
    if (known) return known;
    const mine = pageMedia(id);
    if (whole(mine)) return mine;
    const d = await call(`/api/v1/media/${id}/info/`);
    if (!d.items?.[0]) throw new ApiError('e_missing');
    return asked.set(id, d.items[0]);
  }

  // این خطاها با امتحان کردن راه دیگر حل نمی‌شوند و تلاش بیشتر محدودیت را بدتر می‌کند.
  const fatal = e => ['e_limit', 'e_login', 'e_check'].includes(e?.kind);
  const attempt = async (fn, trail) => {
    try { return await fn(); } catch (e) { trail?.push(e.detail || e.message); if (fatal(e)) throw e; return null; }
  };

  // آنچه خود صفحه دربارهٔ کاربران بارگذاری کرده است (از observer.js)
  const seen = new Map();
  document.addEventListener('igdl-seen', e => {
    let list = [];
    try { list = JSON.parse(e.detail); } catch { return; }
    for (const x of list) if (/^\d+$/.test(x?.id) && typeof x.username === 'string') seen.set(x.username.toLowerCase(), x);
    SD.onSeen?.();
  });
  const pageStories = new Map();
  document.addEventListener('igdl-stories', e => {
    try { const d = JSON.parse(e.detail); if (typeof d.key === 'string' && Array.isArray(d.items)) { pageStories.delete(d.key); pageStories.set(d.key, d.items); if (pageStories.size > 60) pageStories.delete(pageStories.keys().next().value); } } catch { return; }
    SD.onStories?.();
  });
  document.dispatchEvent(new CustomEvent('igdl-hello'));
  // ویس و عکسِ پیام‌های دایرکت که الان روی صفحه‌اند؛ پاسخ هم‌زمان است
  function directMedia() {
    let out = null;
    const on = e => { try { out = JSON.parse(e.detail); } catch { /* پیام نامعتبر */ } };
    document.addEventListener('igdl-dm-answer', on);
    document.dispatchEvent(new CustomEvent('igdl-dm'));
    document.removeEventListener('igdl-dm-answer', on);
    return out;
  }
  // مشخصات پیج از دادهٔ خود صفحه، بدون درخواست
  const pageProfile = username => fromTab('igdl-page', username) || { user: null, whole: false, live: null };
  const askPage = (kind, id) => new Promise(done => {
    const end = v => { clearTimeout(timer); document.removeEventListener('igdl-answer', on); done(v); };
    const on = e => { try { const v = JSON.parse(e.detail); if (v.id === id && v.kind === kind) end(v); } catch { /* پیام نامعتبر */ } };
    const timer = setTimeout(() => end({ error: 'timeout' }), 6000);
    document.addEventListener('igdl-answer', on);
    document.dispatchEvent(new CustomEvent('igdl-ask', { detail: JSON.stringify({ kind, id }) }));
  });

  const profileInfo = async username =>
    (await call(`/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`)).data?.user;

  // شناسهٔ عددی کاربر: سه راه مستقل
  const userCache = new Map();
  async function user(username, trail) {
    const key = username.toLowerCase();
    if (userCache.has(key)) return userCache.get(key);
    const known = pageProfile(username).user;
    let id = seen.get(key)?.id || [known?.pk, known?.id].find(x => /^\d+$/.test(x)) || (await attempt(() => profileInfo(username), trail))?.id;
    if (!id) id = await attempt(async () => { // از کد صفحهٔ خود پروفایل
      const res = await fetch(`https://www.instagram.com/${encodeURIComponent(username)}/`, { credentials: 'include' });
      const html = res.ok ? await res.text() : '';
      return (html.match(/profilePage_(\d+)/) || html.match(/"profile_id":"(\d+)"/) || [])[1];
    });
    if (!id) id = await attempt(async () => {
      const d = await call(`/api/v1/web/search/topsearch/?context=user&query=${encodeURIComponent(username)}`);
      const u = d.users?.find(x => x.user?.username?.toLowerCase() === key)?.user;
      return u?.pk || u?.id;
    }, trail);
    if (!id) throw new ApiError('e_missing', `id of ${username}`);
    const out = { id: String(id) };
    userCache.set(key, out);
    return out;
  }

  const pause = ms => new Promise(r => setTimeout(r, ms));
  const page = (owner, list, extra) => call(`/api/v1/friendships/${owner}/${list}/?count=50&search_surface=follow_list_page${extra}`);
  const has = (d, pk) => d.users.some(u => String(u.pk || u.id) === pk);

  // آیا کاربر pk در فهرست فالوورها/فالوینگ‌های owner هست؟ null یعنی جواب قابل اعتماد نبود.
  const inList = (owner, list, username, pk, trail) => attempt(async () => {
    const d = await page(owner, list, '&query=' + encodeURIComponent(username));
    if (!Array.isArray(d.users)) { trail.push(`${list}: no users`); return null; }
    if (has(d, pk)) return true;
    if (d.should_limit_list_of_followers) { trail.push(`${list}: limited`); return null; }
    const q = username.toLowerCase();
    if (d.users.every(u => `${u.username} ${u.full_name || ''}`.toLowerCase().includes(q))) return false;
    // نتیجه‌های نامربوط: یا جستجو تقریبی است یا نادیده گرفته شده. با فهرست بدون جستجو مقایسه می‌شود.
    const plain = await page(owner, list, '');
    if (!Array.isArray(plain.users)) return null;
    if (has(plain, pk)) return true;
    const ids = x => x.users.map(u => u.pk || u.id).join();
    if (ids(plain) !== ids(d)) return false;
    trail.push(`${list}: search ignored`);
    return null;
  }, trail);

  // آخرین راه: ورق زدن فهرست Following طرف، حداکثر 6 صفحه
  const scanFollowing = (owner, pk, trail) => attempt(async () => {
    let max = '';
    for (let i = 0; i < 6; i++) {
      const d = await page(owner, 'following', max && '&max_id=' + encodeURIComponent(max));
      if (!Array.isArray(d.users)) return null;
      if (has(d, pk)) return true;
      if (!d.next_max_id) {
        if (d.users.length || max) return !d.should_limit_list_of_followers && !d.should_limit_list_of_following ? false : null;
        trail.push('following: empty');
        return null;
      }
      max = String(d.next_max_id);
      await pause(700);
    }
    trail.push('following: too long');
    return null;
  }, trail);

  // خودکار فقط دادهٔ صفحه خوانده می‌شود. ask یعنی کاربر خودش «دوباره» را زده و می‌شود از اینستاگرام پرسید.
  async function friendship(username, ask) {
    const me = cookie('ds_user_id'), key = username.toLowerCase(), trail = [];
    if (!me) throw new ApiError('e_login');
    let followsYou = null, youFollow = null;
    const take = (them, you) => {
      if (followsYou === null && typeof them === 'boolean') followsYou = them;
      if (youFollow === null && typeof you === 'boolean') youFollow = you;
    };
    try {
      // دادهٔ صفحه ممکن است کمی دیرتر برسد.
      for (let i = 0; i < 25 && typeof seen.get(key)?.them !== 'boolean' && seen.get(key)?.id !== me; i++) {
        if (i % 5 === 4) { const p = pageProfile(username); if (String(p.user?.pk || p.user?.id || '') === me) return { self: true }; if (typeof p.live?.them === 'boolean') { take(p.live.them, p.live.you); break; } }
        await pause(100);
      }
      const s = seen.get(key);
      if (s?.id === me) return { self: true };
      take(s?.them, s?.you);
      if (followsYou !== null) return { followsYou, youFollow };
      trail.push(s ? 'page: no followed_by' : 'page: no data');
      if (!ask) throw new ApiError('e_page');

      const { id } = await user(username, trail);
      if (id === me) return { self: true };
      const d = await attempt(() => call(`/api/v1/friendships/show/${id}/`), trail);
      take(d?.followed_by, d?.following);
      if (d && followsYou === null) trail.push('show: no followed_by');
      if (followsYou === null) {
        const a = await askPage('friendship', id);
        take(a.them, a.you);
        if (followsYou === null) trail.push('site module: ' + (a.error || 'no followed_by'));
      }
      if (followsYou === null) {
        const p = await attempt(() => profileInfo(username), trail);
        take(p?.follows_viewer, p?.followed_by_viewer);
      }
      if (followsYou === null) take(await inList(me, 'followers', username, id, trail), null);
      if (followsYou === null) take(await scanFollowing(id, me, trail), null);
      if (youFollow === null) take(null, await inList(me, 'following', username, id, trail));
      if (followsYou === null) throw new ApiError('e_missing');
      return { followsYou, youFollow };
    } catch (e) {
      e.trail = trail;
      throw e;
    }
  }

  // ───── استوری: چند منبع مستقل که روی هم ریخته می‌شوند ─────
  function currentId(ids) {
    let out = '';
    const on = e => { out = String(e.detail || ''); };
    document.addEventListener('igdl-current-answer', on);
    document.dispatchEvent(new CustomEvent('igdl-current', { detail: JSON.stringify(ids) }));
    document.removeEventListener('igdl-current-answer', on);
    return ids.includes(out) ? out : '';
  }
  const storyKey = w => w.highlight ? 'highlight:' + w.highlight : w.username.toLowerCase();
  const fromPage = w => (pageStories.get(storyKey(w)) || []).filter(i => w.highlight || !i.expiring_at || i.expiring_at * 1000 > Date.now());

  function merge(...lists) {
    const all = new Map();
    for (const it of lists.flat()) {
      const id = pkOf(it), old = all.get(id);
      if (!old) { all.set(id, { ...it }); continue; }
      const next = { ...it, ...old };
      for (const k of Object.keys(next)) {
        if (/^(reel_mentions|story_)/.test(k) && (Array.isArray(old[k]) || Array.isArray(it[k]))) next[k] = [...(old[k] || []), ...(it[k] || [])];
        else if (next[k] == null) next[k] = it[k];
      }
      if (!old.video_versions?.length && it.video_versions?.length) next.video_versions = it.video_versions;
      if (!old.user?.username && it.user) next.user = it.user;
      all.set(id, next);
    }
    const out = [...all.values()];
    // ترتیب هایلایت‌ها را صاحبش تعیین می‌کند؛ فقط استوری‌های عادی بر اساس زمان چیده می‌شوند.
    return out.every(i => i.expiring_at && i.expiring_at * 1000 > Date.now()) ? out.sort((a, b) => (a.taken_at || 0) - (b.taken_at || 0)) : out;
  }

  const reelItems = r => (r?.items || []).map(it => ({ ...it, user: it.user?.username ? it.user : r.user }));

  // درخواست مستقیم؛ فقط برای کامل کردن دادهٔ صفحه. خطاها در trail می‌مانند.
  async function requestStories(w, trail) {
    let current = null, reelId = w.highlight ? 'highlight:' + w.highlight : null;
    if (w.pk) current = await attempt(() => media(w.pk), trail);
    if (!reelId) {
      const u = current?.user;
      reelId = String(u?.pk || u?.id || fromPage(w)[0]?.user?.pk || (await attempt(() => user(w.username, trail), trail))?.id || '');
    }
    let list = [];
    if (reelId) {
      list = await attempt(async () => {
        const d = await call(`/api/v1/feed/reels_media/?reel_ids=${encodeURIComponent(reelId)}`);
        return reelItems(d.reels?.[reelId] || d.reels_media?.[0]);
      }, trail) || [];
      if (!list.length) {
        const a = await askPage('reel', reelId);
        list = a.items || [];
        if (!list.length) trail.push('stories module: ' + (a.error || 'empty'));
      }
      if (!list.length && !w.highlight) {
        list = await attempt(async () => reelItems((await call(`/api/v1/feed/user/${reelId}/story/`)).reel), trail) || [];
        if (!list.length) trail.push('user story: empty');
      }
    }
    return merge(list, current ? [current] : []);
  }

  // منشن‌ها از دادهٔ خود استوری خوانده می‌شوند، نه از تصویر؛ پس پنهان بودن زیر استیکر یا هم‌رنگ بودن با زمینه فرقی نمی‌کند.
  function mentions(item) {
    const found = new Map();
    const add = (username, name, hidden, caption) => {
      if (!username) return;
      const key = username.toLowerCase(), old = found.get(key);
      if (!old) found.set(key, { username, name: name || '', hidden, caption });
      else { old.hidden = old.hidden || hidden; old.caption = old.caption && caption; old.name = old.name || name || ''; }
    };
    const isHidden = m => {
      if (m.is_hidden === 1 || m.is_hidden === true) return true;
      const w = Number(m.width), h = Number(m.height), x = Number(m.x), y = Number(m.y);
      if (w > 0 && h > 0 && (w < 0.06 || h < 0.012)) return true;
      return [x, y].some(v => Number.isFinite(v) && (v < 0 || v > 1));
    };
    for (const m of item.reel_mentions || []) add(m.user?.username, m.user?.full_name, isHidden(m), false);
    // استیکرهای تازه، منشن را در عمق متفاوتی نگه می‌دارند؛ همهٔ بخش‌های story_ گشته می‌شود.
    const dig = (o, sticker, depth = 0) => {
      if (!o || typeof o !== 'object' || depth > 8) return;
      if (o.ig_mention?.username) add(o.ig_mention.username, o.ig_mention.full_name, isHidden(sticker), false);
      for (const v of Object.values(o)) dig(v, sticker, depth + 1);
    };
    for (const k of Object.keys(item)) if (k.startsWith('story_') && Array.isArray(item[k])) for (const s of item[k]) dig(s, s || {});
    const text = item.caption?.text || '';
    for (const m of text.matchAll(/(?<![\w.])@([A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?)/g)) add(m[1], '', false, true);
    return [...found.values()];
  }

  // عکس را بار می‌کند و اندازهٔ واقعی‌اش را می‌گوید
  const measure = url => new Promise(done => {
    const img = new Image(), end = w => { clearTimeout(timer); done({ url, width: w }); };
    const timer = setTimeout(() => end(0), 10000);
    img.onload = () => end(img.naturalWidth);
    img.onerror = () => end(0);
    img.src = url;
  });
  // بزرگ‌ترین عکس پروفایلی که اینستاگرام می‌دهد. به اندازهٔ نوشته‌شده اعتماد نمی‌شود؛ خود عکس‌ها سنجیده می‌شوند.
  // shown عکس کوچک خود صفحه و آخرین راه است.
  async function avatar(username, shown) {
    const key = username.toLowerCase(), known = avatars.get(key);
    if (known) return known;
    const trail = [], tested = new Set();
    let best = null;
    const test = async (source, urls) => {
      const fresh = [...new Set(urls.filter(u => typeof u === 'string' && u.startsWith('https://') && !tested.has(u)))];
      fresh.forEach(u => tested.add(u));
      const sizes = await Promise.all(fresh.map(measure));
      for (const p of sizes) if (p.width && (!best || p.width > best.width)) best = p;
      trail.push(`${source}: ${sizes.map(p => p.width || 'failed').join(', ') || 'none'}`);
    };
    const picsOf = u => [u?.hd_profile_pic_url_info?.url, ...(u?.hd_profile_pic_versions || []).map(v => v?.url), u?.profile_pic_url_hd, u?.profile_pic_url];
    const enough = () => best?.width >= 600;

    let error = null;
    try {
      await test('page', [...(seen.get(key)?.pics || []), ...picsOf(pageProfile(username).user)]);
      // لینکی که خود صفحه برای نسخهٔ بزرگ داده و اندازه‌ای در آن نوشته نشده، همان بزرگ‌ترین نسخه است
      const hd = pageProfile(username).user?.hd_profile_pic_url_info?.url;
      const page = best?.width >= 320 || (!!best && !!hd && !/s\d{2,4}x\d{2,4}/.test(hd));
      const id = page || enough() ? null : (await attempt(() => user(username, trail), trail))?.id;
      if (id) {
        await test('user info', picsOf((await attempt(() => call(`/api/v1/users/${id}/info/`), trail))?.user));
        if (!enough()) {
          const a = await askPage('user', id);
          if (a.error) trail.push('user module: ' + a.error);
          await test('user module', a.pics || []);
        }
      }
      if (!page && !enough()) await test('web profile', picsOf(await attempt(() => profileInfo(username), trail)));
    } catch (e) { error = e; }
    if (!(best?.width > 150)) await test('shown', [shown]);
    if (!best) throw error || new ApiError('e_missing', trail.at(-1));
    return avatars.set(key, { ...best, trail });
  }

  // همهٔ مشخصات عمومی یک پیج. اول دادهٔ خود صفحه؛ اگر نبود یا ناقص بود، درخواست.
  async function profile(username) {
    const key = username.toLowerCase(), known = askedPages.get(key);
    let mine = pageProfile(username);
    for (let i = 0; i < 12 && !mine.whole && !known; i++) { await pause(200); mine = pageProfile(username); }
    if (mine.whole) return { user: mine.user, partial: false };
    if (known) return { user: known, partial: false };
    try { return { user: askedPages.set(key, await requestProfile(username)), partial: false }; } catch (e) {
      if (mine.user) return { user: mine.user, partial: true };
      throw e;
    }
  }
  async function requestProfile(username) {
    const trail = [], id = (await attempt(() => user(username, trail), trail))?.id;
    const full = u => u?.username?.toLowerCase() === username.toLowerCase() ? u : null; // هرگز پیج دیگری نشان داده نشود
    const found = (id && full((await attempt(() => call(`/api/v1/users/${id}/info/`), trail))?.user))
      || (id && full((await askPage('user', id)).user))
      || full(await attempt(() => profileInfo(username), trail));
    if (!found) throw new ApiError('e_missing', trail.at(-1));
    return found;
  }

  const knows = username => typeof seen.get(username.toLowerCase())?.them === 'boolean';
  // بعد از زدن Follow یا Unfollow: وضعیت تازه‌ای که اینستاگرام به خود صفحه داده است. اگر نرسید، null.
  async function changed(username, before) {
    const key = username.toLowerCase(), old = seen.get(key);
    const take = x => typeof x?.them === 'boolean' && typeof x.you === 'boolean' ? { followsYou: x.them, youFollow: x.you } : null;
    for (let i = 0; i < 15; i++) {
      const now = seen.get(key);
      if (take(now) && (now !== old || now.you !== before)) return take(now);
      await pause(200);
    }
    return take(pageProfile(username).live);
  }

  SD.api = { directMedia, avatar, profile, knows, changed, codeToId, toFiles, media, pageMedia, friendship, currentId, fromPage, requestStories, merge, mentions, pkOf, ApiError };
})();
