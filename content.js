(async () => {
  await SD.loadCfg();
  const { api, ui, t } = SD;
  const { el } = ui;
  const say = e => {
    const lost = !chrome.runtime?.id || /context invalidated/i.test(e?.message || '');
    ui.toast(t(lost ? 'e_reload' : e?.kind || 'e_net') + (!lost && e?.detail ? ` [${e.detail}]` : ''), true);
    if (!e?.kind) console.warn('[IG Downloader]', e);
  };

  // ───── صفحهٔ فعلی ─────
  const RESERVED = new Set(['explore', 'reels', 'reel', 'p', 'tv', 'stories', 'direct', 'accounts', 'about', 'legal', 'developer', 'web', 'challenge', 'your_activity', 'notifications', 'archive', 'emails', 'session', 'press', 'privacy', 'terms', 'directory', 'popular', 'api', 'graphql']);
  function where(path = location.pathname) {
    let m;
    if ((m = path.match(/^\/direct\/t\/([^/]+)/))) return { type: 'direct', key: m[1] };
    if ((m = path.match(/^\/stories\/highlights\/(\d+)/))) return { type: 'story', key: 'h' + m[1], highlight: m[1] };
    if ((m = path.match(/^\/stories\/([\w.]+)(?:\/(\d+))?/))) return { type: 'story', key: 'u' + m[1], username: m[1], pk: m[2] };
    if ((m = path.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]{5,})/)) && !(m[1] === 'reels' && m[2] === 'audio')) return { type: 'post', code: m[2], reel: m[1] !== 'p' };
    if (/^\/reels\/?$/.test(path)) return { type: 'post', code: null, reel: true }; // آدرس ریلز چند لحظه بعد کامل می‌شود
    if ((m = path.match(/^\/([\w.]+)(?:\/(reels|tagged|saved|reposts))?\/?$/)) && !RESERVED.has(m[1])) return { type: 'profile', username: m[1], tab: m[2] };
    return { type: 'other' };
  }

  // ───── ذخیرهٔ فایل ─────
  const clean = s => String(s).trim().replace(/[^\p{L}\p{N}_.-]+/gu, '_').replace(/^\.+/, '_').replace(/\.+$/, '');
  const KIND_NAMES = { posts: 'post', reels: 'reel', stories: 'story', highlights: 'highlight', profile: 'profile', covers: 'cover', sounds: 'sound' };
  // تاریخ و ساعت شمسی به وقت همین کامپیوتر، با رقم انگلیسی: 1405-10-02_14-06-46
  const shamsi = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function stamp(seconds) {
    const p = Object.fromEntries(shamsi.formatToParts(new Date(seconds * 1000)).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}_${p.hour}-${p.minute}-${p.second}`;
  }
  // نام فایل: پیج_نوع_تاریخ_ساعت و برای آلبوم، شمارهٔ عکس. زمان، زمان انتشار است (برای عکس پروفایل، زمان دانلود).
  function fileName(f, kind, force) {
    let ext = force || (new URL(f.url).pathname.match(/\.(mp4|jpe?g|png|webp|heic|ogg|opus|m4a|mp3|aac|wav)$/i) || [])[1] || (f.video ? 'mp4' : f.audio ? 'm4a' : 'jpg');
    if (!force && f.audio && /^mp4$/i.test(ext)) ext = 'm4a'; // فقط صداست؛ با این پسوند در پخش‌کنندهٔ موسیقی باز می‌شود
    const user = clean(f.username), when = f.takenAt ? stamp(f.takenAt) : 'nodate';
    const name = [user, f.kind || KIND_NAMES[kind] || kind, when, f.index && String(f.index).padStart(2, '0')].filter(Boolean).join('_');
    return [user, kind, `${name}.${ext.toLowerCase()}`].join('/');
  }
  // خروجی: تعداد فایل‌های موفق و ناموفق. حداکثر سه دانلود هم‌زمان.
  async function save(files, kind) {
    const queue = [...files];
    let ok = 0, bad = 0, original = false;
    await Promise.all([0, 1, 2].map(async () => {
      for (let f; (f = queue.shift());) {
        // صدا به MP3 تبدیل می‌شود؛ کاور و فایل‌های دایرکت هم از راه خود اکستنشن ذخیره می‌شوند تا نامشان عوض نشود.
        const own = f.audio || kind === 'covers' || kind === 'direct';
        const r = await chrome.runtime.sendMessage({ type: 'download', ...(own ? { urls: f.sources || [f.url], mp3: !!f.audio, name: fileName(f, kind, f.audio && 'mp3'), fallback: fileName(f, kind) } : { url: f.url, name: fileName(f, kind) }) });
        if (r?.original) { original = true; console.warn('[IG Downloader] mp3:', r.why); }
        if (r?.ok) ok++; else bad++;
      }
    }));
    return { ok, bad, original };
  }
  async function saveAndTell(files, kind) {
    ui.toast(t('working'));
    const { ok, bad, original } = await save(files, kind);
    ui.toast(bad ? t('failed', ok, bad) : original ? t('notMp3') : t('saved', ok), bad > 0 || original);
    return !bad;
  }
  const kindOf = m => m.product_type === 'clips' ? 'reels' : 'posts';

  function picker(files, kind, title = t('choose'), current = -1) {
    const guard = fn => async e => {
      const b = e.currentTarget; b.disabled = true;
      try { await fn(); } catch (err) { say(err); } finally { b.disabled = false; }
    };
    const head = document.createDocumentFragment();
    if (current >= 0) head.append(el('button', { class: 'go', textContent: t('one'), on: guard(() => saveAndTell([files[current]], kind)) }));
    head.append(el('button', { class: current >= 0 ? '' : 'go', textContent: t('all'), on: guard(() => saveAndTell(files, kind)) }));
    ui.panel(title, head,
      el('div', { class: 'grid' }, ...files.map((f, i) =>
        el('button', { class: 'cell' + (i === current ? ' now' : ''), on: guard(() => saveAndTell([f], kind)) },
          f.thumb && el('img', { src: f.thumb, alt: '' }), el('span', { textContent: `${i === current ? t('current', i + 1) : `${t('download')} ${i + 1}`}${f.video ? ' ▶' : ''}` })))));
  }

  async function showAvatar(username) {
    const shown = [...document.querySelectorAll('header img')].find(i => i.offsetWidth >= 60 && /^https:/.test(i.src))?.src;
    ui.toast(t('working'));
    const { url, width, trail } = await api.avatar(username, shown);
    ui.clearToast();
    if (where().username !== username) return; // در این فاصله صفحه عوض شده
    const file = { url, username, code: 'profile', takenAt: Date.now() / 1000, index: 0 };
    const size = el('small'), img = el('img', { class: 'avatar', alt: t('avatarOf', username) });
    size.dir = 'ltr';
    img.addEventListener('load', () => { size.textContent = `${img.naturalWidth} × ${img.naturalHeight}`; });
    img.src = url;
    const save = el('button', { class: 'go', textContent: t('download'), on: async () => {
      save.disabled = true;
      try { await saveAndTell([file], 'profile'); } catch (e) { say(e); } finally { save.disabled = false; }
    } });
    ui.panel(t('avatarOf', `\u2068@${username}\u2069`), save, img, size,
      ...(width < 320 ? [el('p', { class: 'note', textContent: t('avatarSmall') }), ...trail.map(x => { const p = el('small', { textContent: x }); p.dir = 'ltr'; return p; })] : []));
  }

  // کدام عکس آلبوم الان دیده می‌شود؟ اسلایدهای کناری هم در صفحه‌اند ولی قاب آلبوم آن‌ها را بریده است.
  function visibleArea(node) {
    let { left, right, top, bottom } = node.getBoundingClientRect();
    for (let p = node.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX === 'visible') continue;
      const b = p.getBoundingClientRect();
      left = Math.max(left, b.left); right = Math.min(right, b.right); top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom);
    }
    return Math.max(0, right - left) * Math.max(0, bottom - top);
  }
  function currentSlide(files, code, scope) {
    let best = -1, area = 0, blob = 0;
    for (const n of (scope || document).querySelectorAll('img, video')) {
      const size = visibleArea(n);
      if (size < 20000) continue;
      const names = [n.currentSrc, n.src, n.poster].filter(u => u && !u.startsWith('blob:')).map(base);
      const i = files.findIndex(f => f.names.some(u => names.includes(base(u))));
      if (i >= 0 && size > area) { best = i; area = size; }
      if (i < 0 && n.tagName === 'VIDEO') blob = Math.max(blob, size);
    }
    if (best >= 0 && area > blob * 0.6) return best;
    // ویدیوی بدون نام فایل: شمارهٔ داخل آدرس، یا تنها ویدیوی آلبوم
    const n = where().code === code ? Number(new URLSearchParams(location.search).get('img_index')) : 0;
    if (n >= 1 && n <= files.length) return n - 1;
    const videos = files.flatMap((f, i) => f.video ? [i] : []);
    return blob && videos.length === 1 ? videos[0] : -1;
  }

  async function readPost(code) {
    const id = api.codeToId(code), m = await api.media(id);
    if (api.pkOf(m) !== id && m.code?.slice(0, 11) !== code.slice(0, 11)) throw new api.ApiError('e_missing', 'wrong post'); // هرگز پست دیگری ذخیره یا نمایش داده نشود
    return m;
  }

  // ───── پنجرهٔ اطلاعات ─────
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); ui.toast(t('copied')); } catch { ui.toast(t('copyFailed'), true); }
  }
  // کاور و صدای ویدیو. صدا از خود ویدیو گرفته می‌شود: اول نسخهٔ فقط‌صدا که سبک‌تر است، بعد فایل کامل.
  function extraFiles(m) {
    const one = api.toFiles(m)[0], out = [];
    if (!one || m.carousel_media?.length) return out;
    const cover = one.video && api.toFiles({ ...m, video_versions: null })[0];
    if (cover) out.push([t('cover'), cover, 'covers']);
    if (one.video && m.has_audio !== false) {
      const light = [...String(m.video_dash_manifest || '').matchAll(/<Representation\b[^>]*mimeType="audio\/[^>]*>[\s\S]*?<BaseURL>([^<]+)<\/BaseURL>/g)].map(x => x[1].replace(/&amp;/g, '&'));
      out.push([t('sound'), { ...one, sources: [...light, one.url], video: false, audio: true }, 'sounds']);
    }
    return out;
  }
  // نام‌های کاربری، هشتگ‌ها و آدرس‌های داخل متن را لینک می‌کند؛ ایمیل‌ها دست نمی‌خورند.
  const LINKS = /(?<![\p{L}\p{N}_.@/])@([A-Za-z0-9_](?:[A-Za-z0-9_.]{0,28}[A-Za-z0-9_])?)|(?<![\p{L}\p{N}_&/])#([\p{L}\p{N}\p{M}_\u200c]+)|https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]،؛؟»]/gu;
  const outLink = (href, textContent) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent });
  function linkify(text) {
    const out = [];
    let end = 0;
    for (const m of text.matchAll(LINKS)) {
      const href = m[1] ? `https://www.instagram.com/${m[1]}/` : m[2] ? `https://www.instagram.com/explore/tags/${encodeURIComponent(m[2])}/` : m[0];
      out.push(text.slice(end, m.index), outLink(href, m[0]));
      end = m.index + m[0].length;
    }
    return [...out, text.slice(end)].filter(x => x !== '');
  }
  function infoPanel(title, sections, raw, partial) {
    const extras = raw.taken_at ? extraFiles(raw).map(([label, file, kind]) => button(label, () => saveAndTell([file], kind))) : [];
    const fact = ({ label, value, href }) => {
      const v = el('div', { dir: 'auto' }, ...(href ? [outLink(href, value)] : linkify(value)));
      const b = el('button', { title: `${t('copy')}: ${label}`, on: () => copy(value) }, icon('copy'));
      b.setAttribute('aria-label', b.title);
      return el('div', { class: 'fact' }, el('span', { textContent: label }), v, b);
    };
    ui.panel(title, el('button', { class: 'go', textContent: t('copyAll'), on: () => copy(SD.info.asText(sections)) }),
      partial && el('p', { class: 'note', textContent: t('partial') }),
      extras.length > 0 && el('div', { class: 'row' }, ...extras),
      ...sections.map(s => el('section', { class: 'info' }, el('h3', { textContent: s.title }), ...s.rows.map(fact))),
      el('button', { textContent: t('copyRaw'), on: () => copy(JSON.stringify(raw, (k, v) => k[0] === '_' ? undefined : v, 2)) }));
  }
  // تا رسیدن پاسخ، ممکن است کاربر به صفحهٔ دیگری رفته باشد؛ آن‌وقت پنجره باز نمی‌شود.
  async function withPage(load, show) {
    const key = pageKey(where());
    ui.toast(t('working'));
    const data = await load();
    ui.clearToast();
    if (pageKey(where()) === key) show(data);
  }
  const showPostInfo = code => withPage(() => readPost(code), m => infoPanel(t(m.product_type === 'clips' ? 'infoReel' : 'infoPost'), SD.info.media(m), m));
  const showPageInfo = username => withPage(() => api.profile(username), ({ user, partial }) => infoPanel(t('infoPage'), SD.info.profile(user), user, partial));
  // استوری کامل معمولاً در دادهٔ صفحه هست؛ فقط اگر نبود پرسیده می‌شود.
  const showStoryInfo = item => withPage(async () => {
    const id = api.pkOf(item);
    let full = api.pageMedia(id);
    if (!full) try { full = await api.media(id); } catch (e) { if (e.kind !== 'e_missing' && e.kind !== 'e_net') throw e; }
    return { m: full && api.pkOf(full) === id ? { ...item, ...Object.fromEntries(Object.entries(full).filter(([, v]) => v != null)), user: { ...item.user, ...full.user } } : item, partial: !full };
  }, ({ m, partial }) => infoPanel(t('infoStory'), SD.info.media(m, { story: true }), m, partial));

  async function savePost(code, scope) {
    const m = await readPost(code);
    const files = api.toFiles(m);
    if (!files.length) throw new api.ApiError('e_missing');
    if (files.length > 1 && SD.cfg.askCarousel) picker(files, kindOf(m), t('choose'), currentSlide(files, code, scope));
    else await saveAndTell(files, kindOf(m));
  }

  // ───── استوری ─────
  const storyCache = new Map(); // کلید صفحه ← { items, done, trail, error }
  const storyState = w => {
    if (!storyCache.has(w.key)) storyCache.set(w.key, { items: [], trail: [], at: Date.now() });
    return storyCache.get(w.key);
  };
  const storyItems = w => api.merge(api.fromPage(w), storyState(w).items);
  // پرسیدن از اینستاگرام؛ فقط با کلیک کاربر و یک بار برای هر مجموعه
  function askStories(w) {
    const s = storyState(w);
    if (s.done) return Promise.resolve();
    s.trail = []; s.error = null;
    return s.busy ||= api.requestStories(w, s.trail).then(items => { s.items = api.merge(s.items, items); s.done = items.length > 0; }, e => { s.error = e; }).finally(() => { s.busy = null; });
  }
  async function moreStories(w, show) {
    ui.toast(t('working'));
    await askStories(w);
    ui.clearToast();
    if (pageKey(where()) !== pageKey(w)) return;
    draw();
    const s = storyState(w), items = storyItems(w);
    if (s.error || !s.done) { const e = s.error || new api.ApiError('e_missing'); e.trail = s.trail; if (!items.length) return report(t('storyError'), e, () => moreStories(w, show)); say(e); }
    show?.(items, currentItem(items, w));
  }
  // آخرین راه: خود تصویری که روی صفحه است
  function onScreen(w) {
    const cx = innerWidth / 2, cy = innerHeight / 2;
    const at = [...document.querySelectorAll('video, img')].filter(n => { const r = n.getBoundingClientRect(); return r.width >= 150 && r.height >= 250 && r.left <= cx && r.right >= cx && r.top <= cy && r.bottom >= cy; });
    const video = at.find(n => n.tagName === 'VIDEO'), node = video || at[0], src = node?.currentSrc || node?.src || '';
    if (!/^https:\/\/[^/]*(cdninstagram\.com|fbcdn\.net)\//.test(src)) return null; // ویدیوی blob قابل ذخیره نیست
    const v = [{ url: src, width: node.naturalWidth || node.videoWidth || 1, height: node.naturalHeight || node.videoHeight || 1 }];
    return { pk: w.pk || w.key, user: { username: w.username || 'highlight' }, ...(video ? { video_versions: v } : { image_versions2: { candidates: v } }) };
  }
  const base = u => { try { return new URL(u, location.href).pathname.split('/').pop(); } catch { return ''; } };
  // نوار پیشرفت بالای استوری: به تعداد استوری‌ها تکه دارد و فقط تکهٔ در حال نمایش نیمه‌پر است.
  function fromProgress(items) {
    const box = findCard()?.getBoundingClientRect();
    if (!box) return null;
    for (const row of document.querySelectorAll('div')) {
      if (row.childElementCount !== items.length) continue;
      const r = row.getBoundingClientRect();
      if (!r.height || r.height > 14 || r.width < box.width * 0.6 || r.left < box.left - 4 || r.right > box.right + 4 || r.top < box.top - 4 || r.top > box.top + 60) continue;
      const fill = [...row.children].map(seg => {
        const w = seg.getBoundingClientRect().width;
        return w ? Math.max(0, ...[...seg.querySelectorAll('*')].map(n => n.getBoundingClientRect()).filter(q => q.height).map(q => q.width / w)) : 0;
      });
      const partial = fill.flatMap((f, i) => f > 0.005 && f < 0.995 ? [i] : []);
      if (partial.length === 1) return items[partial[0]];
    }
    return null;
  }
  // چند نشانهٔ مستقل، از دقیق‌ترین: شناسهٔ داخل آدرس، شناسهٔ وصل‌شده به تصویر، نام فایل، نوار پیشرفت
  function currentItem(items, w) {
    const byUrl = w.pk && items.find(i => api.pkOf(i) === w.pk);
    if (byUrl) return byUrl;
    if (w.pk) return null; // آدرس استوری را گفته ولی هنوز در فهرست نیست
    if (items.length === 1) return items[0];
    const id = api.currentId(items.map(api.pkOf));
    if (id) return items.find(i => api.pkOf(i) === id);
    const cx = innerWidth / 2, cy = innerHeight / 2, names = new Set();
    for (const n of document.querySelectorAll('img, video')) {
      const r = n.getBoundingClientRect();
      if (r.width < 150 || r.height < 250 || r.left > cx || r.right < cx || r.top > cy || r.bottom < cy) continue;
      for (const u of [n.currentSrc, n.src, n.poster]) if (u && !u.startsWith('blob:') && !u.startsWith('data:')) names.add(base(u));
    }
    names.delete('');
    const hits = items.filter(i => [...(i.image_versions2?.candidates || []), ...(i.video_versions || [])].some(c => names.has(base(c.url))));
    return hits.length === 1 ? hits[0] : fromProgress(items);
  }

  const profileLink = m => el('a', { href: `https://www.instagram.com/${encodeURIComponent(m.username)}/`, target: '_blank', rel: 'noopener', textContent: '@' + m.username });
  const mentionRow = m => el('div', { class: 'row' }, profileLink(m), m.name && el('small', { textContent: m.name }), m.hidden && el('small', { class: 'hid', textContent: t('hidden') }), m.caption && el('small', { textContent: t('caption') }));
  // اگر استوری فعلی معلوم باشد فقط منشن‌های همان؛ بقیه با دکمه. هر استوری با تصویر کوچکش نشان داده می‌شود.
  function mentionPanel(items, cur, everything = !cur) {
    const blocks = [];
    if (everything) {
      blocks.push(el('p', { class: 'note', textContent: t(cur ? 'allMentions' : 'unknownStory') }));
      items.forEach((it, i) => {
        const ms = api.mentions(it), thumb = api.toFiles(it)[0]?.thumb;
        if (ms.length) blocks.push(el('div', { class: 'story-row' }, thumb ? el('img', { src: thumb, alt: '' }) : el('span'),
          el('div', {}, el('h3', { textContent: t('storyOf', i + 1, items.length) + (it === cur ? ` - ${t('thisStory')}` : '') }), ...ms.map(mentionRow))));
      });
      if (blocks.length === 1) blocks[0].textContent = t('noMentions');
    } else {
      const ms = api.mentions(cur);
      blocks.push(...(ms.length ? ms.map(mentionRow) : [el('p', { class: 'note', textContent: t('noMentions') })]));
      if (items.some(i => i !== cur && api.mentions(i).length)) blocks.push(el('button', { textContent: t('showAll'), on: () => mentionPanel(items, cur, true) }));
    }
    ui.panel(t(everything ? 'mentionAllTitle' : 'mentionTitle'), null, ...blocks);
  }

  // ───── نوار شناور ─────
  const button = (label, fn, main) => el('button', {
    textContent: label, class: main ? 'go' : '',
    on: async e => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { say(err); } finally { b.disabled = false; } }
  });
  const PERSON = 'M5.5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M3 20c0-3.3 2.6-6 6-6s6 2.7 6 6';
  const SHAPES = {
    down: ['M12 4v11m0 0 5-5m-5 5-5-5M5 20h14'],
    stack: ['M7 3h11a3 3 0 0 1 3 3v11', 'M3 10a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z', 'M10 10.5v6.5m0 0 2.5-2.5M10 17l-2.5-2.5'],
    at: ['M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0', 'M16 8v5.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1'],
    mutual: [PERSON, 'm16 9 2 2 4-4'],
    they: [PERSON, 'M22 8.5h-6m0 0L18.5 6M16 8.5 18.5 11'],
    you: [PERSON, 'm17 6.5 4 4m0-4-4 4'],
    none: [PERSON, 'M16.5 8.5h5'],
    avatar: ['M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3', 'M9.5 9.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M7.5 17c0-2.2 2-3.5 4.5-3.5s4.5 1.3 4.5 3.5'],
    info: ['M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0', 'M12 11v6M12 7.2v.01'],
    copy: ['M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z', 'M4 15V4a1 1 0 0 1 1-1h11'],
    ask: [PERSON, 'M17 6.6a2 2 0 1 1 3 1.7c-.7.5-1 .9-1 1.7M19 12.9v.01'],
    wait: [PERSON]
  };
  function icon(name = 'down') {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    for (const d of SHAPES[name]) {
      const p = document.createElementNS(ns, 'path');
      for (const [k, v] of Object.entries({ d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v);
      s.append(p);
    }
    return s;
  }
  const iconButton = (name, label, fn) => {
    const b = button('', fn);
    b.className = 'icon';
    b.dataset.tip = label;
    b.setAttribute('aria-label', label);
    b.append(icon(name));
    return b;
  };
  // نشانه‌ای که فقط اطلاع می‌دهد و کلیک ندارد
  const sign = (name, label, text) => {
    const n = el('span', { class: 'icon ' + name, tabIndex: 0 }, text ?? icon(name));
    n.dataset.tip = label;
    n.setAttribute('role', 'img');
    n.setAttribute('aria-label', label);
    return n;
  };
  const followCache = new Map(), followBusy = new Map();
  let myName = (await chrome.storage.local.get('myName')).myName || ''; // تا در پروفایل خودتان چیزی چشمک نزند
  function askFollow(username, ask) {
    if (!followBusy.has(username)) followBusy.set(username, (async () => {
      let f;
      try { f = await api.friendship(username, ask); } catch (e) { f = { error: e }; }
      if (f.self) chrome.storage.local.set({ myName: myName = username });
      else if (!f.error && myName === username) chrome.storage.local.set({ myName: myName = '' });
      followCache.set(username, f);
      followBusy.delete(username);
      setTimeout(() => followCache.delete(username), f.error ? 10 * 60e3 : 5 * 60e3);
    })());
    return followBusy.get(username);
  }
  const followReport = (username, e) => report(t('followUnknown'), e, () => { followCache.delete(username); askFollow(username, true); draw(); });
  function report(title, e, retry) {
    const again = el('button', { class: 'go', textContent: t('retry'), on: () => { ui.closePanel(); retry(); } });
    const lines = (e.trail || []).map(x => { const p = el('p', { textContent: x }); p.dir = 'ltr'; return p; });
    ui.panel(title, again, el('p', { textContent: t(e.kind || 'e_net') }), el('p', { class: 'note', textContent: t('report') }), ...lines, el('small', { textContent: 'v' + chrome.runtime.getManifest().version }));
  }
  let serial = 0, storyId = null;
  let drawnFor = ''; // نوار فقط در همان صفحه‌ای دیده می‌شود که برایش ساخته شده
  const pageKey = w => w.type === 'direct' ? 'd:' + w.key : w.type === 'story' ? 's:' + w.key : w.type === 'profile' ? 'p:' + w.username : w.type === 'post' ? 'c:' + w.code : 'o';

  async function draw() {
    const my = ++serial, w = where(), rows = [];
    const show = list => { if (my === serial) { ui.mount(); ui.bar.replaceChildren(...list.filter(Boolean)); drawnFor = pageKey(w); place(); } };

    if (w.type === 'direct') return show([...rows, dmTrouble && iconButton('ask', t('dmBroken'), () => report(t('dmBroken'), dmTrouble, () => { dmSince = 0; dmTrouble = null; draw(); }))]);
    if (w.type === 'post') return show([...rows, w.code && button(t(w.reel ? 'downloadReel' : 'downloadPost'), () => savePost(w.code), true), w.code && SD.cfg.info && button(t('info'), () => showPostInfo(w.code))]);

    if (w.type === 'profile') {
      rows.unshift(iconButton('avatar', t('avatar'), () => showAvatar(w.username)));
      if (SD.cfg.info) rows.unshift(iconButton('info', t('infoPage'), () => showPageInfo(w.username)));
      const badge = () => {
        const f = followCache.get(w.username);
        if (!f) return w.username === myName ? null : sign('wait', t('checking'));
        if (f.self) return null;
        if (f.error) {
          return iconButton('ask', `${t('followUnknown')} - ${t('why')}`, () => followReport(w.username, f.error));
        }
        return f.followsYou ? (f.youFollow ? sign('mutual', t('mutual')) : sign('they', t('theyOnly'))) : (f.youFollow ? sign('you', t('youOnly')) : sign('none', t('none')));
      };
      if (!SD.cfg.follow) return show(rows);
      show([badge(), ...rows]);
      if (!followCache.has(w.username)) {
        await askFollow(w.username);
        show([badge(), ...rows]);
      }
      return;
    }

    if (w.type === 'story') {
      if (Date.now() - storyState(w).at > 10 * 60e3) storyCache.delete(w.key);
      const items = storyItems(w), done = !!storyState(w).done; // فقط دادهٔ صفحه؛ هیچ درخواستی خودکار نمی‌رود
      if (!items.length) {
        const s = storyState(w), shot = onScreen(w), e = s.error || new api.ApiError('e_page');
        if (shot) rows.push(iconButton('down', t('downloadStory'), () => saveAndTell(api.toFiles(onScreen(w) || shot), 'stories')));
        e.trail = s.trail;
        return show([...rows, iconButton('ask', t('storyError'), () => report(t('storyError'), e, () => moreStories(w)))]);
      }
      const cur = currentItem(items, w);
      storyId = cur ? api.pkOf(cur) : null;
      const files = items.flatMap(api.toFiles);
      const kind = w.highlight ? 'highlights' : 'stories';
      if (cur) rows.push(iconButton('down', t('downloadStory'), () => saveAndTell(api.toFiles(cur), kind)));
      const listed = done || items.every(i => i._list);
      rows.push(iconButton('stack', t('allStories') + (listed ? ` (${items.length})` : ''), () => listed ? picker(files, kind, t('allStories')) : moreStories(w, all => picker(all.flatMap(api.toFiles), kind, t('allStories')))));
      if (SD.cfg.mentions) {
        const ms = cur ? api.mentions(cur) : items.flatMap(api.mentions);
        const uniq = [...new Map(ms.map(m => [m.username.toLowerCase(), m])).values()];
        // نام‌ها با رفتن موس روی آیکن دیده می‌شوند؛ کلیک، فهرست با لینک پروفایل‌ها را باز می‌کند.
        const names = uniq.slice(0, 12).map(m => `\u2068@${m.username}\u2069${m.hidden ? ` (${t('hidden')})` : ''}`);
        if (uniq.length > names.length) names.push('…');
        // اگر صفحه بخش منشن‌ها را نفرستاده باشد، «بدون منشن» گفته نمی‌شود؛ با کلیک پرسیده می‌شود.
        const sure = done || uniq.length > 0 || (cur ? [cur] : items).every(i => i._mentions);
        const b = iconButton('at', !sure ? t('askMentions') : uniq.length ? [t(cur ? 'mentions' : 'mentionsAll', uniq.length), ...names].join('\n') : t('noMentions'), () => sure ? mentionPanel(items, cur) : moreStories(w, mentionPanel));
        if (uniq.length) b.append(el('i', { textContent: uniq.length }));
        if (uniq.some(m => m.hidden)) b.classList.add('alert');
        rows.push(b);
      }
      if (cur && SD.cfg.info) rows.push(iconButton('info', t('infoStory'), () => showStoryInfo(cur)));
      return show(rows);
    }
    show(rows);
  }

  // ───── جای نوار ─────
  // در پروفایل، نوار کنار ردیف دکمه‌های Following و Message می‌نشیند. ردیف از روی اندازه‌ها پیدا می‌شود، نه نام کلاس‌ها.
  let row = null; // { wide, left, right }: خود المان‌ها
  // دکمه‌های Follow در کارت‌های «Suggested for you» هم داخل همین بخش‌اند و نباید با ردیف اصلی اشتباه شوند:
  // یا داخل کارت باریکی با عکس‌اند، یا چند دکمهٔ هم‌نام در یک خط‌اند.
  function inSuggestion({ n, b }, all, head) {
    if (all.some(o => o.n !== n && Math.abs(o.b.top - b.top) < 8 && b.width >= 90 && o.b.width >= 90 && n.textContent.trim() && o.n.textContent.trim() === n.textContent.trim())) return true;
    for (let p = n.parentElement; p && p !== head && p.getBoundingClientRect().width <= 260; p = p.parentElement) if (p.querySelector('img')) return true;
    return false;
  }
  function findRow() {
    const head = document.querySelector('main header') || document.querySelector('header');
    if (!head) return null;
    const boxes = [...head.querySelectorAll('button, [role="button"], a')].map(n => ({ n, b: n.getBoundingClientRect() }))
      .filter(({ b }) => b.height >= 28 && b.height <= 60 && b.width >= 28);
    const wide = boxes.filter(x => x.b.width >= 90 && !inSuggestion(x, boxes, head)).sort((x, y) => y.b.top - x.b.top)[0];
    if (!wide) return null;
    const line = boxes.filter(({ b }) => Math.abs(b.top - wide.b.top) < 8);
    return { wide: wide.n, left: line.reduce((x, y) => y.b.left < x.b.left ? y : x).n, right: line.reduce((x, y) => y.b.right > x.b.right ? y : x).n };
  }
  const isDark = () => {
    const c = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)?.map(Number);
    return !!c && c[3] !== 0 && c[0] + c[1] + c[2] < 200;
  };

  // کارت استوری: بزرگ‌ترین قاب عمودی دور تصویر یا ویدیوی وسط صفحه
  let card = null;
  function findCard() {
    const cx = innerWidth / 2, cy = innerHeight / 2;
    const tall = b => b.width >= 150 && b.height >= 250 && b.height <= innerHeight + 4 && b.width / b.height > 0.4 && b.width / b.height < 0.8;
    let best = null, size = 0;
    for (const m of document.querySelectorAll('video, img')) {
      const c = m.getBoundingClientRect();
      if (c.width < 150 || c.left > cx || c.right < cx || c.top > cy || c.bottom < cy) continue;
      for (let n = m; n && n !== document.body; n = n.parentElement) {
        const b = n.getBoundingClientRect();
        if (tall(b) && b.width * b.height > size) { best = n; size = b.width * b.height; }
      }
    }
    return best;
  }
  function followCard() {
    if (!card?.isConnected) card = findCard();
    if (!card) return performance.now() - steadySince > 150 && !!steadyAt; // بین دو استوری، جای قبلی می‌ماند
    const bar = ui.bar, c = card.getBoundingClientRect(), H = bar.children.length * 52 - 8;
    let x = c.right + 6;
    if (x + 44 > innerWidth - 4) x = c.right - 52; // پنجرهٔ باریک: داخل کارت
    const left = Math.round(x) + 'px', top = Math.round(Math.max(8, c.bottom - 28 - H)) + 'px';
    const at = Math.round(c.left) + ',' + Math.round(c.bottom) + ',' + Math.round(c.width);
    bar.style.inset = `${top} auto auto ${left}`;
    if (at !== steadyAt) { if (!steadyAt || bar.classList.contains('off')) steadySince = performance.now(); steadyAt = at; }
    return performance.now() - steadySince > 150;
  }

  // قاعده: نوار همیشه پنهان است، مگر جای درستش در همین صفحه قطعی باشد.
  // جای جایگزین (گوشهٔ صفحه) فقط وقتی می‌آید که محتوا 8 ثانیهٔ پیوسته حاضر باشد و جای اصلی پیدا نشود.
  let missingSince = 0, steadyAt = '', steadySince = 0;
  function place() {
    const w = where(), bar = ui.bar, fresh = drawnFor === pageKey(w);
    if (w.type === 'other' || (w.type === 'direct' && !dmTrouble)) { // اکسپلور و…: کاری نیست
      row = card = null; steadyAt = ''; missingSince = 0;
      bar.classList.add('off');
      return;
    }
    row = w.type === 'profile' && fresh ? findRow() : null;
    bar.parentNode.classList.toggle('dark', isDark());
    const dialog = !!document.querySelector('[role="dialog"]');
    const inline = !!document.querySelector('.sdg-main');
    const needsSpot = w.type === 'profile' || (w.type === 'post' && SD.cfg.buttons);
    const content = w.type === 'profile' ? document.querySelector('header') : document.querySelector('main video, main img, [role="dialog"] video, [role="dialog"] img');
    if (w.type !== 'story' && (!needsSpot || row || inline || !content || !fresh)) missingSince = 0;
    else if (w.type !== 'story') missingSince ||= Date.now();
    const lost = missingSince && Date.now() - missingSince > 8000;

    let visible;
    if (!fresh) visible = false;
    else if (w.type === 'profile') visible = row ? !dialog : lost;
    else if (w.type === 'post') visible = !inline && (lost || !SD.cfg.buttons);
    else visible = true;
    bar.classList.toggle('inline', !!row);
    bar.classList.toggle('story', w.type === 'story');
    if (w.type === 'story' && fresh) {
      const box = findCard();
      if (box) { card = box; missingSince = 0; } else if (!steadyAt) missingSince ||= Date.now();
      visible = followCard() || (!card && missingSince > 0 && Date.now() - missingSince > 8000);
    } else if (!row) { card = null; steadyAt = ''; bar.style.cssText = ''; }
    else if (!follow()) visible = false; // تا چیدمان صفحه آرام بگیرد
    bar.classList.toggle('off', !visible);
    if ((row || card) && !frame) frame = requestAnimationFrame(tick);
  }
  // نوار را به ردیف می‌چسباند. true یعنی ردیف دست‌کم 150 میلی‌ثانیه ثابت بوده است.
  function follow() {
    if (!row.wide.isConnected || !row.right.isConnected || !row.left.isConnected) return false;
    const bar = ui.bar, wide = row.wide.getBoundingClientRect(), L = row.left.getBoundingClientRect().left, R = row.right.getBoundingClientRect().right;
    if (!wide.height) return false;
    const count = bar.children.length, width = count * 44 + (count - 1) * 8, rtl = getComputedStyle(document.body).direction === 'rtl';
    let x = rtl ? L - 8 - width : R + 8, y = wide.top;
    if (x < 8 || x + width > document.documentElement.clientWidth - 8) { x = Math.max(8, L); y = wide.bottom + 6; } // پنجرهٔ باریک: زیر ردیف
    const left = Math.round(x + scrollX) + 'px', top = Math.round(y + scrollY) + 'px', at = left + top;
    if (bar.style.left !== left) bar.style.left = left;
    if (bar.style.top !== top) bar.style.top = top;
    bar.style.setProperty('--h', wide.height + 'px');
    if (at !== steadyAt) { if (!steadyAt || bar.classList.contains('off')) steadySince = performance.now(); steadyAt = at; }
    return performance.now() - steadySince > 150;
  }
  // فقط وقتی نوار کنار چیزی نشسته اجرا می‌شود و هر فریم چند اندازه می‌خواند تا از آن عقب نماند.
  let frame = 0;
  function tick() {
    frame = 0;
    if (row) {
      if (!row.wide.isConnected) { ui.bar.classList.add('off'); row = null; } // محتوا رفت؛ منتظر آدرس نمی‌مانیم
      else if (follow() && ui.bar.classList.contains('off')) place();
    }
    else if (card && drawnFor.startsWith('s:') && followCard() && ui.bar.classList.contains('off')) place();
    if ((row || card) && !frame) frame = requestAnimationFrame(tick);
  }

  // اگر روی Follow یا Following بزنید، نوشتهٔ دکمه عوض می‌شود و وضعیت دوباره خوانده می‌شود.
  let rowText = { user: '', text: '' };
  async function checkFollowChange() {
    const w = where();
    if (w.type !== 'profile' || !row || !followCache.has(w.username) || followBusy.has(w.username)) return;
    const text = row.left.textContent.trim();
    if (!text) return;
    const changed = rowText.user === w.username && rowText.text !== text;
    rowText = { user: w.username, text };
    if (!changed) return;
    const now = await api.changed(w.username, followCache.get(w.username).youFollow);
    followCache.set(w.username, now || { error: Object.assign(new api.ApiError('e_page'), { trail: ['page: no new status'] }) });
    if (where().username === w.username) draw();
  }
  addEventListener('resize', () => { place(); decorate(); });

  // ───── دکمه‌های داخل صفحه ─────
  const SAVE = 'svg:has(polygon[points^="20 21 12 13.44"]), svg:has(path[d^="M20 22a.999"]), svg[aria-label="Save"], svg[aria-label="Remove"], svg[aria-label="ذخیره"], svg[aria-label="ذخیره کردن"]';
  // نشان ذخیره را پیدا می‌کند و می‌گوید دکمه‌ها افقی‌اند (پست) یا ستونی (ریلز).
  function actions(scope) {
    for (const svg of scope.querySelectorAll(SAVE)) {
      const own = svg.closest('[role="button"], button') || svg.parentElement;
      if (!own?.offsetWidth) continue;
      const b = svg.getBoundingClientRect(), o = own.getBoundingClientRect(), cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
      // از نشان ذخیره بالا می‌رویم تا هم‌ردیفش (پست) یا ستون آیکن‌های بالایش (ریلز) پیدا شود.
      // تعداد آیکن‌ها مهم نیست: پستی که کامنت و ارسالش بسته باشد فقط لایک و ذخیره دارد.
      let group = own.parentElement, first = null, column = false;
      for (; group && group !== document.body; group = group.parentElement) {
        const others = [...group.querySelectorAll('svg')].filter(n => n !== svg && !n.closest('.sdg-btn') && !own.contains(n))
          .map(n => { const q = n.getBoundingClientRect(); return { n, x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2, w: q.width }; }).filter(q => q.w >= 14 && q.w <= 40);
        const beside = others.filter(q => Math.abs(q.y - cy) < 12 && Math.abs(q.x - cx) > 24);
        if (beside.length) { first = beside.reduce((p, q) => Math.abs(q.x - cx) > Math.abs(p.x - cx) ? q : p).n; break; }
        let y = cy;
        const chain = others.filter(q => Math.abs(q.x - cx) < 30 && q.y < cy - 20).sort((p, q) => q.y - p.y).filter(q => y - q.y < 110 && (y = q.y, true));
        if (chain.length >= 2) { first = chain.at(-1).n; column = true; break; }
      }
      if (!first) continue;
      const a = first.getBoundingClientRect(), g = group.getBoundingClientRect();
      const px = n => Math.round(n) + 'px', SIZE = 40;
      // دکمه فرزند کل ردیف است، نه قاب «ذخیره» یا «لایک»؛ وگرنه رفتن موس رویش پنجره‌های خود اینستاگرام را باز می‌کند.
      if (column) {
        const item = (first.closest('[role="button"], button') || first).getBoundingClientRect();
        return { box: group, cls: 'sdg-col', at: { top: px(item.top - g.top - SIZE - 8), left: px((a.left + a.right) / 2 - g.left - SIZE / 2), right: 'auto' } };
      }
      const top = px((o.top + o.bottom) / 2 - g.top - SIZE / 2);
      return { box: group, cls: 'sdg-row', at: a.left <= b.left ? { top, right: px(g.right - o.left), left: 'auto' } : { top, left: px(o.right - g.left), right: 'auto' } };
    }
    return null;
  }
  // دکمهٔ موجود را سر جایش نگه می‌دارد، یا اگر نیست می‌سازد
  function settle(spot, getCode, extra = '') {
    if (!spot.box.querySelector(':scope > .sdg-row, :scope > .sdg-col')) attach(spot.box, getCode, spot.cls);
    spot.box.classList.add('sdg-anchor');
    for (const b of spot.box.querySelectorAll(':scope > .sdg-row, :scope > .sdg-col')) {
      if (extra) b.classList.add(extra);
      const at = { ...spot.at };
      if (b.classList.contains('sdg-info')) { // آیکن اطلاعات: در پست کنار دانلود، در ریلز بالای آن
        const side = spot.cls === 'sdg-col' ? 'top' : at.left === 'auto' ? 'right' : 'left';
        at[side] = parseFloat(at[side]) + (side === 'top' ? -44 : 40) + 'px';
      }
      for (const [k, v] of Object.entries(at)) if (b.style[k] !== v) b.style[k] = v;
    }
  }
  const LINK = 'a[href*="/p/"], a[href*="/reel/"], a[href*="/tv/"]';
  const codeOf = a => { const w = where(new URL(a.href, location.href).pathname); return w.type === 'post' ? w.code : null; };
  function attach(box, getCode, cls) {
    box.classList.add('sdg-anchor');
    box.append(pageButton('down', t('download'), cls, getCode, (code, b) => savePost(code, b.closest('article, [role="dialog"], main'))));
    if (SD.cfg.info) box.append(pageButton('info', t('info'), cls + ' sdg-info', getCode, showPostInfo));
  }
  function pageButton(shape, label, cls, getCode, act) {
    const b = el('button', { type: 'button', class: 'sdg-btn ' + cls, title: label }, icon(shape));
    b.setAttribute('aria-label', label);
    for (const ev of ['mousedown', 'pointerdown', 'touchstart']) b.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    b.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      if (b.classList.contains('sdg-busy')) return;
      b.classList.add('sdg-busy');
      try { const code = getCode(); if (!code) throw new api.ApiError('e_missing'); await act(code, b); } catch (err) { say(err); }
      b.classList.remove('sdg-busy');
    });
    return b;
  }
  const permalink = art => [...art.querySelectorAll(LINK)].find(a => a.querySelector('time') && codeOf(a)) || null;
  // در صفحه یا پنجرهٔ یک پست، آدرس دقیق‌ترین منبع است؛ در فید، لینک زمان همان پست.
  const articleCode = art => { const w = where(), a = permalink(art); return w.type === 'post' && w.code ? w.code : a && codeOf(a); };
  // ───── دایرکت ─────
  // برای هر ویس و عکسی که در گفتگو می‌ماند یک دکمه کنار آیکن‌های خود پیام (واکنش، پاسخ، سه‌نقطه) می‌گذارد.
  // لینک‌ها هر بار تازه خوانده می‌شوند چون تاریخ انقضا دارند.
  let dmRows = new Map(), dmTrouble = null, dmSince = 0, dmAt = 0, dmTimer = 0;
  const DM_LABEL = { voice: 'dmVoice', photo: 'dmPhoto', video: 'dmVideo' };
  async function saveMessage(id) {
    const row = dmRows.get(id);
    if (!row) throw new api.ApiError('e_missing');
    const files = row.items.map((x, i) => ({ url: x.url, thumb: x.preview, names: [], video: x.kind === 'video', audio: x.kind === 'voice', kind: x.kind, username: row.username || 'direct', takenAt: row.at, code: '', index: row.items.length > 1 ? i + 1 : 0 }));
    if (files.length > 1) picker(files, 'direct'); else await saveAndTell(files, 'direct');
  }
  // کل ردیف یک پیام: بالاترین قابی که فقط همین پیام داخلش است
  function messageLine(bubble) {
    let line = bubble;
    for (let p = bubble.parentElement; p && !p.matches('main, [role="main"], body'); p = p.parentElement) {
      if (p.querySelectorAll('[role="article"], [data-igdl-dm]').length > (bubble.matches('[role="article"]') ? 1 : 1 + bubble.querySelectorAll('[role="article"]').length) || p.querySelector('textarea, [contenteditable="true"]')) break;
      line = p;
    }
    return line;
  }
  // آیکن‌های خود اینستاگرام با رفتن موس روی پیام می‌آیند؛ دکمه بعد از دورترین آیکن می‌نشیند.
  function placeMessageButton(line, bubble, b) {
    const g = line.getBoundingClientRect(), a = bubble.getBoundingClientRect(), SIZE = 32;
    const icons = [...line.querySelectorAll('svg')].filter(n => !bubble.contains(n) && !n.closest('.sdg-btn')).map(n => n.getBoundingClientRect())
      .filter(r => r.width >= 10 && r.width <= 32 && r.height >= 10 && r.bottom > a.top - 12 && r.top < a.bottom + 12);
    const bar = icons.map(r => icons.filter(q => Math.abs(q.top + q.bottom - r.top - r.bottom) < 12)).sort((x, y) => y.length - x.length)[0] || [];
    let x, y;
    if (bar.length >= 2) {
      const L = Math.min(...bar.map(r => r.left)), R = Math.max(...bar.map(r => r.right));
      x = L + R > a.left + a.right ? R + 8 : L - 8 - SIZE;
      y = (bar[0].top + bar[0].bottom) / 2;
    } else { // آیکن‌ها پیدا نشدند: کنار خود عکس یا ویس
      const m = [...bubble.querySelectorAll('img, video')].map(n => n.getBoundingClientRect()).filter(q => q.width >= 80).sort((p, q) => q.width - p.width)[0] || a;
      x = m.left + m.right < g.left + g.right ? m.right + 8 : m.left - 8 - SIZE;
      y = (m.top + m.bottom) / 2;
    }
    const left = Math.round(x - g.left - line.clientLeft) + 'px', top = Math.round(y - SIZE / 2 - g.top - line.clientTop) + 'px';
    if (b.style.left !== left) b.style.left = left;
    if (b.style.top !== top) b.style.top = top;
    b.classList.add('sdg-placed');
  }
  let hovered = null;
  document.addEventListener('pointerover', e => {
    const line = e.target instanceof Element ? e.target.closest('.sdg-line') : null;
    if (line === hovered) return;
    hovered = line;
    if (!line) return;
    const put = () => { const b = line.querySelector(':scope > .sdg-dm'), bubble = b && (line.matches('[data-igdl-dm]') ? line : line.querySelector('[data-igdl-dm]')); if (bubble && hovered === line) placeMessageButton(line, bubble, b); };
    for (const ms of [30, 120, 300]) setTimeout(put, ms); // آیکن‌ها چند لحظه بعد از موس ساخته می‌شوند
  }, { passive: true });
  function decorateDirect() {
    const wait = 600 - (Date.now() - dmAt); // نوشتن پیام هم صفحه را عوض می‌کند؛ بیشتر از این لازم نیست
    if (wait > 0) { dmTimer ||= setTimeout(() => { dmTimer = 0; if (where().type === 'direct') decorateDirect(); }, wait); return; }
    dmAt = Date.now();
    const answer = api.directMedia();
    if (!answer) return;
    dmRows = new Map(answer.rows.map(r => [r.id, r]));
    const live = new Set();
    for (const bubble of document.querySelectorAll('[data-igdl-dm]')) {
      const id = bubble.dataset.igdlDm, row = dmRows.get(id);
      if (!row) continue;
      const line = messageLine(bubble);
      let b = [...line.children].find(n => n.classList.contains('sdg-dm') && n.dataset.id === id);
      if (!b) {
        b = pageButton('down', t(row.items.length > 1 ? 'dmMany' : DM_LABEL[row.items[0].kind]), 'sdg-dm', () => id, saveMessage);
        b.dataset.id = id;
        line.classList.add('sdg-line');
        if (getComputedStyle(line).position === 'static') line.classList.add('sdg-anchor');
        line.append(b);
      }
      live.add(b);
      if (line.matches(':hover')) placeMessageButton(line, bubble, b);
    }
    document.querySelectorAll('.sdg-dm').forEach(b => { if (!live.has(b)) b.remove(); });
    // اگر اینستاگرام ساختارش را عوض کرده باشد، بعد از 10 ثانیه دلیلش نشان داده می‌شود (بدون متن پیام‌ها).
    // صفحهٔ بدون پیام (نوشتن نوت یا گفتگوی خالی) خطا نیست؛ چیزی برای دانلود ندارد.
    const s = answer.stats, bad = s.bubbles > 0 && (!s.messages || s.missing.length > 0);
    dmSince = bad ? dmSince || Date.now() : 0;
    const had = !!dmTrouble;
    dmTrouble = null;
    if (bad && Date.now() - dmSince > 10000) {
      dmTrouble = new api.ApiError('e_missing');
      dmTrouble.trail = [`store: ${s.store}, bubbles: ${s.bubbles}, messages: ${s.messages}`, JSON.stringify(s.types), ...new Set(s.missing), ...(s.error ? [s.error] : [])];
    }
    if (had !== !!dmTrouble) draw();
  }
  const waitingSince = new WeakMap();
  function decorate() {
    if (where().type === 'direct') { if (SD.cfg.direct) decorateDirect(); place(); return; }
    if (!SD.cfg.buttons) { document.querySelectorAll('.sdg-btn').forEach(b => b.remove()); return; }
    for (const art of document.querySelectorAll('article')) {
      const spot = permalink(art) && actions(art);
      if (spot) { // جای درست پیدا شد
        art.querySelectorAll(':scope > .sdg-post').forEach(b => b.remove());
        settle(spot, () => articleCode(art));
      } else if (permalink(art) && !art.querySelector('.sdg-post, .sdg-row, .sdg-col')) {
        if (!waitingSince.has(art)) waitingSince.set(art, Date.now());
        if (Date.now() - waitingSince.get(art) < 4000) continue; // شاید ردیف دکمه‌ها هنوز نیامده
        attach(art, () => articleCode(art), 'sdg-post');
      }
    }
    // صفحهٔ یک پست یا نمایشگر ریلز: کد از آدرس خوانده می‌شود، چون همیشه مورد در حال نمایش است.
    const w = where(), old = document.querySelectorAll('.sdg-main');
    if (w.type !== 'post') old.forEach(b => b.closest('article') ? b.classList.remove('sdg-main') : b.remove());
    else {
      const scope = [...document.querySelectorAll('[role="dialog"]')].pop() || document.querySelector('main') || document.body;
      const lone = [...scope.querySelectorAll(SAVE)].map(n => n.closest('[role="button"], button')?.parentElement).filter(Boolean);
      for (const box of new Set(lone)) {
        // هر ریل ستون خودش را دارد؛ از نشان ذخیره بالا می‌رویم تا همان گروه پیدا شود.
        const spot = actions(box);
        if (spot) settle(spot, () => where().code, 'sdg-main');
      }
    }
    place();
  }

  // ───── واکنش به تغییر صفحه ─────
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    setTimeout(() => { pending = false; if (!document.hidden) decorate(); }, 150);
  }).observe(document.body, { childList: true, subtree: true });

  let last = location.pathname;
  function moved() {
    if (location.pathname === last) return false;
    const before = where(last), now = where();
    last = location.pathname;
    storyId = null;
    missingSince = 0;
    if (pageKey(before) !== pageKey(now)) { card = null; steadyAt = ''; }
    place(); // پیش از هر کاری، نوار صفحهٔ قبل پنهان شود
    if (before.type !== 'post' || now.type !== 'post') ui.closePanel();
    decorate();
    draw();
    return true;
  }
  globalThis.navigation?.addEventListener('currententrychange', moved);
  // در تب پنهان هیچ کاری انجام نمی‌شود.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !moved()) decorate(); });
  setInterval(() => {
    if (document.hidden) return;
    place();
    if (moved()) return;
    checkFollowChange();
    const w = where();
    if (w.type !== 'story' || (w.pk && storyId) || drawnFor !== pageKey(w)) return; // هایلایت: آدرس ثابت می‌ماند، تصویر عوض می‌شود
    const items = storyItems(w), cur = items.length ? currentItem(items, w) : null;
    if ((cur ? api.pkOf(cur) : null) !== storyId) draw();
  }, 500);
  setInterval(() => { if (!document.hidden) decorate(); }, 2000); // تصویرهایی که دیر اندازه می‌گیرند

  chrome.storage.onChanged.addListener(async ch => {
    if (!ch.cfg) return;
    await SD.loadCfg();
    document.querySelectorAll('.sdg-btn').forEach(b => b.remove());
    decorate(); draw();
  });

  let storyTimer;
  SD.onStories = () => { clearTimeout(storyTimer); storyTimer = setTimeout(() => { if (where().type === 'story') draw(); }, 100); };
  // اگر دادهٔ صفحه بعد از یک نتیجهٔ نامشخص رسید، دوباره بررسی شود.
  SD.onSeen = () => {
    const w = where();
    if (w.type === 'profile' && followCache.get(w.username)?.error && api.knows(w.username)) { followCache.delete(w.username); draw(); }
  };

  decorate();
  draw();
})();
