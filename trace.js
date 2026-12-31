// ردیابی مکان؛ خاموش است مگر کاربر در تنظیمات روشنش کند. در دنیای خود صفحه اجرا می‌شود و فقط یادداشت می‌کند:
// سایت کی مکان را از مرورگر خواست، چه گرفت، چه مختصاتی به سرور فرستاد، سرور چه مکان‌هایی پیشنهاد داد و عکس انتخابی GPS داشت یا نه.
// گزارش فقط در حافظهٔ همین صفحه می‌ماند و جایی فرستاده نمی‌شود. مختصات تا یک رقم اعشار (حدود 10 کیلومتر) گرد می‌شود.
(() => {
  let on = false;
  try { on = localStorage.getItem('igdl-trace') === '1'; } catch { /* قاب بدون حافظه */ }
  if (!on) return;
  // قاب‌های خالی هم گزارششان را به صفحهٔ اصلی می‌دهند.
  let home = window;
  try { if (window.top !== window && window.top.document) home = window.top; } catch { /* قاب بیگانه */ }
  const log = home === window ? [] : null, start = Date.now();
  const note = (type, data) => {
    if (home !== window) { try { home.document.dispatchEvent(new home.CustomEvent('igdl-trace-note', { detail: JSON.stringify({ type, ...data, frame: true }) })); } catch { /* صفحهٔ اصلی رفته */ } return; }
    const last = log.at(-1), text = JSON.stringify({ type, ...data });
    if (last && last.text === text) { last.times++; return; }
    log.push({ text, times: 1, at: Math.round((Date.now() - start) / 1000) });
    if (log.length > 300) log.shift();
  };
  const round = v => Math.round(Number(v) * 10) / 10;
  const chosen = () => { try { return JSON.parse(localStorage.getItem('igdl-place')); } catch { return null; } };

  // ───── مکان مرورگر: همان چیزی که سایت می‌بیند ─────
  const G = globalThis.Geolocation?.prototype;
  for (const name of ['getCurrentPosition', 'watchPosition']) {
    const f = G?.[name];
    if (!f) continue;
    G[name] = new Proxy(f, { apply(t, self, [ok, bad, ...rest]) {
      note('geo-ask', { how: name });
      if (typeof ok !== 'function' || (bad != null && typeof bad !== 'function')) return Reflect.apply(t, self, [ok, bad, ...rest]);
      return Reflect.apply(t, self, [p => {
        const c = chosen(), fake = typeof c?.lat === 'number' && Math.abs(c.lat - p.coords.latitude) < 1e-6 && Math.abs(c.lon - p.coords.longitude) < 1e-6;
        note('geo-got', { fake, lat: round(p.coords.latitude), lon: round(p.coords.longitude) });
        ok(p);
      }, e => { note('geo-error', { code: e.code }); bad?.(e); }, ...rest]);
    } });
  }

  // ───── درخواست‌ها ─────
  const LAT = /^(.*_)?(lat|latitude)$/i, LON = /^(.*_)?(lng|lon|long|longitude)$/i, ZONE = /time_?zone|tz_?(offset|name)|^tz$/i, PLACE = /location|place|geo|nearby|venue/i;
  const isDirect = () => location.pathname.startsWith('/direct');
  // فقط نام و مقدار فیلدهای مکان و تایم‌زون برداشته می‌شود؛ بقیهٔ درخواست نه.
  function pick(o, out, depth = 0) {
    if (!o || typeof o !== 'object' || depth > 8) return out;
    for (const [k, v] of Object.entries(o)) {
      if (v == null || v === '') continue;
      if (LAT.test(k) || LON.test(k)) { if (Number.isFinite(Number(v))) out[k] = round(v); }
      else if (ZONE.test(k) && typeof v !== 'object') out[k] = String(v).slice(0, 40);
      else if (typeof v === 'object') pick(v, out, depth + 1);
      else if (typeof v === 'string' && v.length < 2e5 && /^\s*[[{]/.test(v)) { try { pick(JSON.parse(v), out, depth + 1); } catch { /* JSON نیست */ } }
    }
    return out;
  }
  // متنی که خود کاربر در کادر جستجوی مکان نوشته؛ بدون آن معلوم نمی‌شود پیشنهادها از متن آمده‌اند یا از حدس سرور.
  function typedIn(o, depth = 0) {
    if (!o || typeof o !== 'object' || depth > 6) return '';
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' && /^(search_?)?(query|text|term)$|^search$|^q$/i.test(k) && v) return v.slice(0, 40);
      let x = v; if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { x = JSON.parse(v); } catch { continue; } }
      const hit = typeof x === 'object' && typedIn(x, depth + 1);
      if (hit) return hit;
    }
    return '';
  }
  const pairs = x => Object.fromEntries([...x].filter(([, v]) => typeof v === 'string'));
  function bodyOf(b) {
    try {
      if (typeof b === 'string') return /^\s*[[{]/.test(b) ? JSON.parse(b) : pairs(new URLSearchParams(b));
      if (b instanceof URLSearchParams || b instanceof FormData) return pairs(b);
    } catch { /* بدنهٔ ناخوانا */ }
    return {};
  }
  function sent(url, body, headers, via) {
    if (isDirect()) return null;
    let u; try { u = new URL(url, location.href); } catch { return null; }
    if (!/(^|\.)(instagram|facebook)\.com$/.test(u.hostname)) return null;
    const b = bodyOf(body), query = pairs(u.searchParams);
    const name = String(b.fb_api_req_friendly_name || query.fb_api_req_friendly_name || headers['x-fb-friendly-name'] || '').slice(0, 80);
    const fields = pick({ query, b, headers }, {}), place = PLACE.test(u.pathname) || PLACE.test(name);
    // 0,0 یعنی سایت مکانی نداشته است
    const coords = Object.keys(fields).some(k => LAT.test(k) && fields[k] !== 0) || Object.keys(fields).some(k => LON.test(k) && fields[k] !== 0);
    const typed = /LocationSearch|location_search/.test(name + u.pathname) ? typedIn({ query, b }) : '';
    if (!place && !Object.keys(fields).length) return null;
    const r = { where: u.hostname.replace(/^www\./, '') + u.pathname.replace(/\d{5,}/g, 'N').slice(0, 100), name, fields, via, ...(typed ? { typed } : {}) };
    note('sent', r);
    return place || coords ? { ...r, coords } : null;
  }
  // نام چند مکان اول در جواب؛ نشان می‌دهد سرور شما را کجا می‌داند.
  function places(o, out = [], n = { left: 20000 }) {
    if (!o || typeof o !== 'object' || out.length >= 5 || n.left-- < 0) return out;
    const lat = o.lat ?? o.latitude, lon = o.lng ?? o.longitude ?? o.lon;
    if (typeof o.name === 'string' && (lat != null || o.address !== undefined || o.location_id || o.external_id || o.facebook_places_id)) out.push(o.name.slice(0, 60) + (lat != null && lon != null ? ` (${round(lat)}, ${round(lon)})` : ''));
    for (const v of Object.values(o)) places(v, out, n);
    return out;
  }
  function answered(req, text) {
    let list = [];
    for (const part of [text.replace(/^for \(;;\);/, ''), ...text.split('\n')]) { try { list = places(JSON.parse(part)); } catch { /* تکهٔ ناقص */ } if (list.length) break; }
    note('answer', { where: req.where, name: req.name, coords: req.coords, typed: req.typed, places: [...new Set(list)] });
  }
  const lower = h => { try { return Object.fromEntries([...new Headers(h || {})]); } catch { return {}; } };

  const X = XMLHttpRequest.prototype, open = X.open, send = X.send, setHeader = X.setRequestHeader, info = new WeakMap();
  X.open = function (method, url) { info.set(this, { url: String(url), headers: {} }); return open.apply(this, arguments); };
  X.setRequestHeader = function (k, v) { const i = info.get(this); if (i) i.headers[String(k).toLowerCase()] = String(v); return setHeader.apply(this, arguments); };
  X.send = function (body) {
    try {
      const i = info.get(this), req = i && sent(i.url, body, i.headers, 'xhr');
      if (req) this.addEventListener('load', () => { try { answered(req, this.responseType === '' || this.responseType === 'text' ? this.responseText : JSON.stringify(this.response)); } catch { /* فقط خواندن */ } });
    } catch { /* ردیابی نباید جلوی سایت را بگیرد */ }
    return send.apply(this, arguments);
  };
  const nativeFetch = window.fetch;
  window.fetch = function (input, init) {
    let req = null;
    try { req = sent(input?.url || String(input), init?.body, { ...lower(input?.headers), ...lower(init?.headers) }, 'fetch'); } catch { /* همان */ }
    const p = nativeFetch.apply(this, arguments);
    if (req) p.then(r => r.clone().text()).then(x => answered(req, x)).catch(() => {});
    return p;
  };
  const beacon = Navigator.prototype.sendBeacon;
  if (beacon) Navigator.prototype.sendBeacon = function (url, body) { try { sent(url, body, {}, 'beacon'); } catch { /* همان */ } return beacon.apply(this, arguments); };

  // ───── GPS داخل عکس ─────
  // بخش Exif را در اول فایل پیدا می‌کند؛ هم برای JPEG و هم HEIC کار می‌کند.
  function gpsOf(buffer) {
    const v = new DataView(buffer), bytes = new Uint8Array(buffer);
    for (let i = 0; i + 14 < bytes.length; i++) {
      if (bytes[i] !== 0x45 || bytes[i + 1] !== 0x78 || bytes[i + 2] !== 0x69 || bytes[i + 3] !== 0x66 || bytes[i + 4] || bytes[i + 5]) continue;
      const t = i + 6, le = bytes[t] === 0x49;
      if (v.getUint16(t + 2, le) !== 42) continue;
      const entries = at => { const m = new Map(); for (let k = 0, n = v.getUint16(at, le); k < n; k++) { const e = at + 2 + k * 12; m.set(v.getUint16(e, le), e); } return m; };
      const gps = entries(t + v.getUint32(t + 4, le)).get(0x8825);
      if (!gps) return null;
      const g = entries(t + v.getUint32(gps + 8, le));
      const read = (tag, ref, minus) => {
        if (!g.has(tag)) return NaN;
        const at = t + v.getUint32(g.get(tag) + 8, le), q = k => v.getUint32(at + k * 8, le) / (v.getUint32(at + k * 8 + 4, le) || 1);
        return (q(0) + q(1) / 60 + q(2) / 3600) * (g.has(ref) && String.fromCharCode(bytes[g.get(ref) + 8]) === minus ? -1 : 1);
      };
      const lat = read(2, 1, 'S'), lon = read(4, 3, 'W');
      return Number.isFinite(lat) && Number.isFinite(lon) ? { lat: round(lat), lon: round(lon) } : null;
    }
    return null;
  }
  async function files(list) {
    for (const f of [...(list || [])].slice(0, 10)) {
      let gps = null;
      try { gps = gpsOf(await f.slice(0, 1 << 20).arrayBuffer()); } catch { /* Exif خراب */ }
      note('file', { kind: String(f.type || '').slice(0, 30), gps });
    }
  }
  window.addEventListener('change', e => { if (e.target?.type === 'file') files(e.target.files); }, true);
  window.addEventListener('drop', e => { files(e.dataTransfer?.files); }, true);

  if (home !== window) return;
  document.addEventListener('igdl-trace-note', e => { try { const { type, ...d } = JSON.parse(e.detail); note(String(type), d); } catch { /* پیام نامعتبر */ } });
  document.addEventListener('igdl-trace-ask', async () => {
    const c = chosen(), countries = new Set();
    let permission = '';
    try { permission = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch { /* پشتیبانی نمی‌شود */ }
    for (const s of document.scripts) for (const m of s.textContent.matchAll(/\\*"(?:viewer_)?country_code\\*"\s*:\s*\\*"([A-Z]{2})\\*"/g)) if (countries.size < 5) countries.add(m[1]);
    const state = { zone: Intl.DateTimeFormat().resolvedOptions().timeZone, chosenZone: c?.zone || '', spot: typeof c?.lat === 'number' ? { lat: round(c.lat), lon: round(c.lon) } : null, permission, countries: [...countries], seconds: Math.round((Date.now() - start) / 1000) };
    document.dispatchEvent(new CustomEvent('igdl-trace-answer', { detail: JSON.stringify({ state, log: log.map(x => ({ ...JSON.parse(x.text), at: x.at, times: x.times })) }) }));
  });
})();
