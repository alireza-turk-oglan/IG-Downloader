// انتخاب کاربر را از تنظیمات اکستنشن به place.js می‌رساند و در حالت خودکار، تازه بودن مکانِ IP را بررسی می‌کند.
(async () => {
  const KEY = 'igdl-place';
  async function sync(opening) {
    const cfg = await SD.loadCfg(), { ipPlace } = await chrome.storage.local.get('ipPlace');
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
  try { localStorage.removeItem('igdl-trace'); } catch { /* ردیابی نسخهٔ 1.3 دیگر نیست */ }
  await sync(true);
  if (SD.cfg.place === 'ip') chrome.runtime.sendMessage({ type: 'place' }).catch(() => {});
})();
