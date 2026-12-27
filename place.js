// تایم‌زون و مکانی را که کاربر در تنظیمات انتخاب کرده، به‌جای مقدار واقعی به صفحهٔ اینستاگرام نشان می‌دهد.
// در دنیای خود صفحه و پیش از کدهای سایت اجرا می‌شود. تا وقتی چیزی انتخاب نشده باشد، هیچ تابعی عوض نمی‌شود.
(() => {
  const NDate = Date, NFormat = Intl.DateTimeFormat, P = Date.prototype, parseReal = Date.parse, nowReal = Date.now;
  const native = {};
  for (const k of Object.getOwnPropertyNames(P)) if (typeof P[k] === 'function') native[k] = P[k];
  const run = (name, d, args = []) => Reflect.apply(native[name], d, args);

  let zone = null, spot = null, clock = null, offsets = new Map(), installed = false;

  function set(v) {
    let z = null, s = null;
    if (v && typeof v.zone === 'string' && v.zone) try { clock = new NFormat('en-US', { timeZone: v.zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); z = v.zone; } catch { /* تایم‌زون ناشناخته */ }
    if (v && typeof v.lat === 'number' && typeof v.lon === 'number' && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180) s = { lat: v.lat, lon: v.lon, accuracy: v.accuracy > 0 ? v.accuracy : 50 };
    zone = z; spot = s; offsets = new Map();
    if ((zone || spot) && !installed) { installed = true; install(); }
  }

  // فاصلهٔ تایم‌زون از UTC در یک لحظه، به میلی‌ثانیه؛ برای هر ربع ساعت یک بار حساب می‌شود
  function offset(ts) {
    const slot = Math.floor(ts / 9e5);
    if (offsets.has(slot)) return offsets.get(slot);
    const p = {}, at = slot * 9e5;
    for (const x of clock.formatToParts(at)) p[x.type] = x.value;
    const year = p.era === 'BC' ? 1 - p.year : +p.year, d = new NDate(0);
    run('setUTCFullYear', d, [year, p.month - 1, +p.day]);
    run('setUTCHours', d, [+p.hour, +p.minute, +p.second]);
    const v = run('getTime', d) - at;
    if (offsets.size > 5000) offsets.clear();
    offsets.set(slot, v);
    return v;
  }
  // ساعت محلی ← زمان واقعی، با قاعدهٔ خود جاوااسکریپت برای تغییر ساعت تابستانی
  function toReal(wall) {
    if (!(Math.abs(wall) < 8.64e15 - 2 * 864e5)) return NaN;
    const before = offset(wall - 864e5), after = offset(wall + 864e5);
    if (offset(wall - before) === before) return wall - before;
    if (offset(wall - after) === after) return wall - after;
    return wall - before;
  }
  // تاریخی که مقدار UTC آن همان ساعت محلی است
  const shifted = d => { const t = run('getTime', d); return new NDate(Number.isNaN(t) ? NaN : t + offset(t)); };

  // متن بدون تایم‌زون به وقت محلی خوانده می‌شود؛ مقدارش از خود مرورگر گرفته و جابه‌جا می‌شود.
  const HAS_ZONE = /\d\s*Z\s*$|\b(UT|UTC|GMT|[ECMP][SD]T)\b|\d:\d{2}(:\d{2}(\.\d+)?)?\s*[+-]\d{1,2}(:?\d{2})?/i, DATE_ONLY = /^\s*([+-]\d{6}|\d{4})(-\d{2}){0,2}\s*$/;
  function parse(text) {
    const t = parseReal(text);
    if (!zone || Number.isNaN(t) || HAS_ZONE.test(text) || DATE_ONLY.test(text)) return t;
    const d = new NDate(t), wall = new NDate(0);
    run('setUTCFullYear', wall, [run('getFullYear', d), run('getMonth', d), run('getDate', d)]);
    run('setUTCHours', wall, [run('getHours', d), run('getMinutes', d), run('getSeconds', d), run('getMilliseconds', d)]);
    return toReal(run('getTime', wall));
  }

  const put = (o, k, value) => Object.defineProperty(o, k, { ...Object.getOwnPropertyDescriptor(o, k), value });
  const wrap = (o, k, apply) => { if (typeof o?.[k] === 'function') put(o, k, new Proxy(o[k], { apply })); };
  // گزینهٔ timeZone فقط وقتی اضافه می‌شود که خود سایت چیزی نخواسته باشد
  const withZone = o => o === undefined ? { timeZone: zone } : o === null || Object(o).timeZone !== undefined ? o : Object.create(Object(o), { timeZone: { value: zone, enumerable: true } });

  function install() {
    // ───── تاریخ و ساعت ─────
    const isDate = d => { try { run('getTime', d); return true; } catch { return false; } };
    const patch = (name, fn) => wrap(P, name, (f, d, args) => zone && isDate(d) ? fn(d, args) : Reflect.apply(f, d, args));
    for (const k of ['FullYear', 'Month', 'Date', 'Day', 'Hours', 'Minutes', 'Seconds', 'Milliseconds']) {
      patch('get' + k, d => run('getUTC' + k, shifted(d)));
      if (k === 'Day') continue;
      patch('set' + k, (d, args) => {
        const s = k === 'FullYear' && Number.isNaN(run('getTime', d)) ? new NDate(0) : shifted(d);
        run('setUTC' + k, s, args);
        return run('setTime', d, [toReal(run('getTime', s))]);
      });
    }
    patch('getYear', d => run('getUTCFullYear', shifted(d)) - 1900);
    patch('getTimezoneOffset', d => { const t = run('getTime', d); return Number.isNaN(t) ? NaN : -offset(t) / 6e4; });

    const two = n => String(n).padStart(2, '0');
    const day = d => { const [, w, dd, m, y] = run('toUTCString', shifted(d)).match(/^(\w+), (\d+) (\w+) (-?\d+)/); return `${w} ${m} ${dd} ${y}`; };
    const time = d => {
      const t = run('getTime', d), s = shifted(d), m = Math.trunc(offset(t) / 6e4), a = Math.abs(m);
      const name = new NFormat(undefined, { timeZone: zone, timeZoneName: 'long' }).formatToParts(t).find(x => x.type === 'timeZoneName')?.value;
      return `${two(run('getUTCHours', s))}:${two(run('getUTCMinutes', s))}:${two(run('getUTCSeconds', s))} GMT${m < 0 ? '-' : '+'}${two(Math.floor(a / 60))}${two(a % 60)}${name ? ` (${name})` : ''}`;
    };
    const text = fn => d => Number.isNaN(run('getTime', d)) ? 'Invalid Date' : fn(d);
    patch('toDateString', text(day));
    patch('toTimeString', text(time));
    patch('toString', text(d => `${day(d)} ${time(d)}`));
    for (const k of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) patch(k, (d, [l, o]) => run(k, d, [l, withZone(o)]));

    wrap(NDate, 'parse', (f, self, args) => parse(String(args[0])));
    const Fake = new Proxy(NDate, {
      apply: () => new NDate().toString(),
      construct(target, args, self) {
        if (zone && args.length > 1) args = [toReal(NDate.UTC(...args))];
        else if (zone && args.length === 1 && !(typeof args[0] === 'object' && args[0] && isDate(args[0]))) {
          const v = typeof args[0] === 'object' && args[0] ? args[0][Symbol.toPrimitive]?.('default') ?? args[0].valueOf() : args[0];
          args = [typeof v === 'string' ? parse(v) : typeof v === 'object' && v ? parse(String(v)) : v];
        }
        return Reflect.construct(target, args, self === Fake ? target : self);
      }
    });
    put(P, 'constructor', Fake);
    put(globalThis, 'Date', Fake);

    const format = args => zone ? [args[0], withZone(args[1])] : args;
    const FakeFormat = new Proxy(NFormat, {
      apply: (f, self, args) => Reflect.apply(f, self, format(args)),
      construct: (f, args, self) => Reflect.construct(f, format(args), self === FakeFormat ? f : self)
    });
    put(NFormat.prototype, 'constructor', FakeFormat);
    put(Intl, 'DateTimeFormat', FakeFormat);

    const now = globalThis.Temporal?.Now;
    if (now) {
      wrap(now, 'timeZoneId', (f, self, args) => zone || Reflect.apply(f, self, args));
      for (const k of ['zonedDateTimeISO', 'plainDateTimeISO', 'plainDateISO', 'plainTimeISO']) wrap(now, k, (f, self, args) => Reflect.apply(f, self, zone && args[0] === undefined ? [zone] : args));
    }

    // ───── مکان ─────
    // اجازهٔ مرورگر دور زده نمی‌شود: اگر کاربر اجازه نداده باشد، سایت همان «رد شد» را می‌گیرد.
    const G = globalThis.Geolocation?.prototype;
    if (!G) return;
    const nativeGet = G.getCurrentPosition, nativeWatch = G.watchPosition, nativeClear = G.clearWatch;
    const position = () => {
      const c = { latitude: spot.lat, longitude: spot.lon, accuracy: spot.accuracy, altitude: null, altitudeAccuracy: null, heading: null, speed: null };
      const coords = Object.create(globalThis.GeolocationCoordinates?.prototype ?? Object.prototype), out = Object.create(globalThis.GeolocationPosition?.prototype ?? Object.prototype);
      for (const [k, value] of Object.entries(c)) Object.defineProperty(coords, k, { value, enumerable: true });
      Object.defineProperty(coords, 'toJSON', { value: () => ({ ...c }) });
      const timestamp = nowReal();
      Object.defineProperties(out, { coords: { value: coords, enumerable: true }, timestamp: { value: timestamp, enumerable: true }, toJSON: { value: () => ({ coords: { ...c }, timestamp }) } });
      return out;
    };
    // مکان واقعی، اگر هم برسد، به سایت داده نمی‌شود. خطای 1 یعنی کاربر اجازه نداد.
    const args = (ok, bad, options) => {
      const give = real => ok(spot ? position() : real);
      return [give, e => { if (spot && e.code !== 1) give(); else bad?.(e); }, options];
    };
    const usable = (ok, bad) => spot && typeof ok === 'function' && (bad == null || typeof bad === 'function');
    put(G, 'getCurrentPosition', new Proxy(nativeGet, { apply: (f, self, a) => Reflect.apply(f, self, usable(...a) ? args(...a) : a) }));
    put(G, 'watchPosition', new Proxy(nativeWatch, { apply(f, self, a) {
      if (!usable(...a)) return Reflect.apply(f, self, a);
      // مکان انتخابی تکان نمی‌خورد؛ یک بار اعلام می‌شود و پیگیری واقعی همان‌جا تمام می‌شود.
      let told = false;
      const [give, bad, options] = args(...a);
      const stop = () => queueMicrotask(() => Reflect.apply(nativeClear, self, [id]));
      const id = Reflect.apply(f, self, [p => { if (!told) { told = true; stop(); give(p); } }, e => { if (e.code === 1) bad(e); else if (!told) { told = true; stop(); bad(e); } }, options]);
      return id;
    } }));
  }

  // مقدار آخر در localStorage همین سایت می‌ماند، چون تنها راهی است که پیش از کدهای سایت و بدون انتظار خوانده می‌شود.
  try { set(JSON.parse(localStorage.getItem('igdl-place'))); } catch { /* قاب بدون حافظه یا مقدار خراب */ }
  document.addEventListener('igdl-place', e => { try { set(JSON.parse(e.detail)); } catch { /* پیام نامعتبر */ } });
})();
