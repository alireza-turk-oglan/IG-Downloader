importScripts('common.js');

// فقط فایل‌های خود اینستاگرام پذیرفته می‌شوند (ویس‌های دایرکت روی fbsbx.com هستند).
const ALLOWED = /(^|\.)(cdninstagram\.com|fbcdn\.net|fbsbx\.com)$/;
const allowed = url => { const u = new URL(url); return u.protocol === 'https:' && ALLOWED.test(u.hostname); };

// نام فایل را دوباره هنگام ذخیره هم اعلام می‌کنیم تا نام پیشنهادی سرور یا اکستنشن دیگری جایش را نگیرد.
const names = new Map(); // لینک ← نام
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  const filename = item.byExtensionId === chrome.runtime.id && names.get(item.url);
  if (filename) suggest({ filename, conflictAction: 'uniquify' });
});

// سابقهٔ دانلود نسخه‌های قبلی (برای دانلود گروهی) دیگر لازم نیست و پاک می‌شود.
chrome.runtime.onInstalled.addListener(async () => {
  const old = Object.keys(await chrome.storage.local.get()).filter(k => k.startsWith('done:'));
  if (old.length) await chrome.storage.local.remove(old);
});

async function store(url, name) {
  const cfg = await SD.loadCfg();
  const folder = String(cfg.folder || '').split(/[\\/]+/)
    .map(s => s.replace(/[<>:"|?*~\u0000-\u001f\u200e\u200f\u202a-\u202e]/g, '').trim().replace(/^\.+|\.+$/g, '')).filter(Boolean).join('/');
  const filename = (folder ? folder + '/' : '') + name;
  names.set(url, filename);
  try {
    const id = await chrome.downloads.download({ url, filename, conflictAction: 'uniquify', saveAs: false });
    // پرس‌وجوی دوره‌ای، سرویس‌ورکر را تا پایان دانلود بیدار نگه می‌دارد.
    for (let i = 0; i < 480; i++) {
      const [d] = await chrome.downloads.search({ id });
      if (!d || d.state === 'interrupted') throw new Error(d?.error || 'removed');
      if (d.state === 'complete') return;
      await new Promise(r => setTimeout(r, 500));
    }
  } finally { names.delete(url); }
}

// ───── صفحهٔ پنهان: فقط تا وقتی کاری هست باز می‌ماند ─────
let users = 0, gate = Promise.resolve();
const queued = fn => (gate = gate.then(fn, fn));
const enter = () => { users++; return queued(async () => { if (!await chrome.offscreen.hasDocument()) await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['BLOBS'], justification: 'ساخت فایل MP3 و فایل‌های دایرکت روی همین کامپیوتر' }); }); };
const leave = () => { users--; return queued(async () => { if (!users && await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument(); }); };

// msg: { url, name } یا برای صدا و دایرکت { urls, mp3, name, fallback }
async function download(msg) {
  if (!msg.urls) { if (!allowed(msg.url)) throw new Error('blocked host'); await store(msg.url, msg.name); return {}; }
  const urls = msg.urls.filter(allowed);
  if (!urls.length) throw new Error('blocked host');
  let why;
  try {
    await enter();
    const got = await chrome.runtime.sendMessage({ type: 'prepare', urls, mp3: !!msg.mp3 });
    if (!got?.url) throw new Error(got?.error || 'no answer');
    try { await store(got.url, msg.name); return {}; } finally { chrome.runtime.sendMessage({ type: 'release', url: got.url }).catch(() => {}); }
  } catch (e) { why = String(e?.message || e); } finally { await leave().catch(() => {}); }
  await store(urls[0], msg.fallback || msg.name); // فایل اصلی، بدون تبدیل
  return { original: !!msg.mp3, why };
}

// ───── تایم‌زون و مکان از روی IP ─────
// فقط وقتی کاربر حالت «از روی IP» را انتخاب کرده باشد، و حداکثر هر 5 دقیقه یک بار مگر خودش در تنظیمات بخواهد. خود IP ذخیره نمی‌شود.
// مکان IP حدسی است و سرویس‌ها گاهی با هم اختلاف دارند؛ از چندتا پرسیده می‌شود و کاربر می‌تواند یکی را انتخاب کند.
const country = code => { try { return new Intl.DisplayNames('en', { type: 'region' }).of(code); } catch { return code; } };
const SERVICES = {
  'ipinfo.io': ['https://ipinfo.io/json', d => ({ zone: d.timezone, spot: d.loc, place: [d.city, d.country && country(d.country)] })],
  'ipwho.is': ['https://ipwho.is/', d => ({ zone: d.success !== false && d.timezone?.id, spot: `${d.latitude}, ${d.longitude}`, place: [d.city, d.country] })],
  'ipapi.co': ['https://ipapi.co/json/', d => ({ zone: !d.error && d.timezone, spot: `${d.latitude}, ${d.longitude}`, place: [d.city, d.country_name] })],
  'geojs.io': ['https://get.geojs.io/v1/ip/geo.json', d => ({ zone: d.timezone, spot: `${d.latitude}, ${d.longitude}`, place: [d.city, d.country], km: d.accuracy })]
};
async function ask(source) {
  const [url, read] = SERVICES[source];
  try {
    const res = await fetch(url, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json(), { zone, spot, place, km } = read(d);
    if (typeof zone !== 'string' || !SD.isZone(zone)) throw new Error('no time zone');
    return { source, zone, ...SD.readSpot(spot), accuracy: Math.max(1, Number(km) || 20) * 1000, label: place.filter(x => typeof x === 'string' && x).join(', '), ip: typeof d.ip === 'string' ? d.ip : '' };
  } catch (e) { return { source, error: String(e?.message || e) }; }
}
// تایم‌زونی که بیشتر سرویس‌ها گفته‌اند؛ اگر مساوی بود، اولین سرویس فهرست
function common(list) {
  const votes = zone => list.filter(a => a.zone === zone).length;
  return list.reduce((best, a) => !best || votes(a.zone) > votes(best.zone) ? a : best, null);
}
let looking = null;
// برای پنجرهٔ تنظیمات: از همه می‌پرسد و چیزی ذخیره نمی‌کند؛ ذخیره با دکمهٔ خود کاربر است.
async function preview(source) {
  const answers = await Promise.all(Object.keys(SERVICES).map(ask)), good = answers.filter(a => a.zone);
  return { answers, best: (good.find(a => a.source === source) || common(good))?.source || '' };
}
async function lookup() {
  const cfg = await SD.loadCfg();
  if (cfg.place !== 'ip') return {};
  const { ipPlace } = await chrome.storage.local.get('ipPlace');
  if (ipPlace && Math.abs(Date.now() - ipPlace.at) < 5 * 60e3) return { place: ipPlace };
  if (looking) return looking;
  return looking = (async () => {
    const chosen = SERVICES[cfg.placeSource] ? cfg.placeSource : '';
    let answers = [];
    // اگر کاربر سرویسی را انتخاب کرده باشد، بررسی‌های خودکار فقط از همان می‌پرسند.
    if (chosen) answers = [await ask(chosen)];
    if (!answers.some(a => a.zone)) answers = await Promise.all(Object.keys(SERVICES).map(ask));
    const good = answers.filter(a => a.zone);
    if (!good.length) return { answers, error: 'no answer' };
    const keep = ({ ip, ...a }) => a, best = good.find(a => a.source === chosen) || common(good);
    // جواب‌های دیگر فقط تا وقتی معتبرند که جواب همین سرویس عوض نشده باشد (یعنی احتمالاً IP همان است).
    const old = ipPlace?.answers || [], same = old.some(a => a.source === best.source && a.zone === best.zone && a.label === best.label);
    const place = { ...keep(best), at: Date.now(), answers: answers.length > 1 ? answers.map(keep) : same ? old : [keep(best)] };
    await chrome.storage.local.set({ ipPlace: place });
    return { place, answers };
  })().finally(() => { looking = null; });
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'place' || sender.id !== chrome.runtime.id) return;
  (msg.preview ? preview(msg.source) : lookup()).then(reply, e => reply({ error: String(e?.message || e) }));
  return true;
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'download' || sender.id !== chrome.runtime.id) return;
  download(msg).then(r => reply({ ok: true, ...r }), e => reply({ ok: false, error: String(e?.message || e) }));
  return true;
});
