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

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== 'download' || sender.id !== chrome.runtime.id) return;
  download(msg).then(r => reply({ ok: true, ...r }), e => reply({ ok: false, error: String(e?.message || e) }));
  return true;
});
