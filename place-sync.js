// انتخاب کاربر را از تنظیمات اکستنشن به place.js می‌رساند و در حالت خودکار، تازه بودن مکانِ IP را بررسی می‌کند.
(async () => {
  const KEY = 'igdl-place';
  function trace(on) {
    try { if (on) localStorage.setItem('igdl-trace', '1'); else localStorage.removeItem('igdl-trace'); } catch { /* حافظهٔ سایت بسته است */ }
  }
  // گزارش ردیابی را از صفحه می‌گیرد و به پنجرهٔ تنظیمات می‌دهد.
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg?.type !== 'trace' || sender.id !== chrome.runtime.id) return;
    const end = v => { clearTimeout(timer); document.removeEventListener('igdl-trace-answer', on); reply(v); };
    const on = e => { try { end(JSON.parse(e.detail)); } catch { end(null); } };
    const timer = setTimeout(() => end(null), 1500);
    document.addEventListener('igdl-trace-answer', on);
    document.dispatchEvent(new CustomEvent('igdl-trace-ask'));
    return true;
  });
  async function sync(opening) {
    const cfg = await SD.loadCfg(), { ipPlace } = await chrome.storage.local.get('ipPlace');
    trace(cfg.trace);
    const next = JSON.stringify(SD.placeOf(cfg, ipPlace));
    try {
      if ((localStorage.getItem(KEY) ?? 'null') === next) return;
      if (next === 'null') localStorage.removeItem(KEY); else localStorage.setItem(KEY, next);
      // کدهای اول صفحه شاید مقدار قبلی را دیده باشند؛ یک بار از نو باز می‌شود. دفعهٔ بعد مقدار آماده است و تکرار نمی‌شود.
      if (opening && (localStorage.getItem(KEY) ?? 'null') === next) return location.reload();
    } catch { /* حافظهٔ سایت بسته است */ }
    document.dispatchEvent(new CustomEvent(KEY, { detail: next }));
  }
  chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && (ch.cfg || ch.ipPlace)) sync(); });
  await sync(true);
  if (SD.cfg.place === 'ip') chrome.runtime.sendMessage({ type: 'place' }).catch(() => {});
})();
