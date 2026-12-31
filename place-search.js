// جستجوی مکان هنگام ساخت پست: سایت مکان مرورگر را نمی‌خواهد و مختصات 0,0 می‌فرستد.
// اگر کاربر مکانی انتخاب کرده باشد، همان به‌جای 0,0 می‌رود تا پیشنهادها از اطراف آن باشند. هیچ درخواست دیگری عوض نمی‌شود.
(() => {
  const spot = () => { try { const p = JSON.parse(localStorage.getItem('igdl-place')); return typeof p?.lat === 'number' && typeof p.lon === 'number' ? p : null; } catch { return null; } };
  const empty = v => v == null || Number(v) === 0;
  function fill(o, p, depth = 0) {
    if (!o || typeof o !== 'object' || depth > 6) return false;
    let done = false;
    for (const [a, b] of [['latitude', 'longitude'], ['lat', 'lng'], ['lat', 'lon']]) {
      if (!(a in o) || !(b in o) || !empty(o[a]) || !empty(o[b])) continue;
      const text = typeof o[a] === 'string'; // نوع مقدار همان که بود بماند
      o[a] = text ? String(p.lat) : p.lat; o[b] = text ? String(p.lon) : p.lon;
      done = true;
    }
    for (const v of Object.values(o)) done = fill(v, p, depth + 1) || done;
    return done;
  }
  function rewrite(body) {
    const p = typeof body === 'string' || body instanceof URLSearchParams ? spot() : null;
    if (!p) return body;
    try {
      const form = new URLSearchParams(body);
      if (!/LocationSearch/.test(form.get('fb_api_req_friendly_name') || '')) return body;
      const variables = JSON.parse(form.get('variables'));
      if (!fill(variables, p)) return body;
      form.set('variables', JSON.stringify(variables));
      return typeof body === 'string' ? form.toString() : form;
    } catch { return body; }
  }
  const send = XMLHttpRequest.prototype.send, nativeFetch = window.fetch;
  XMLHttpRequest.prototype.send = function (body) { return arguments.length ? send.call(this, rewrite(body)) : send.call(this); };
  window.fetch = function (input, init) { return init?.body ? nativeFetch.call(this, input, { ...init, body: rewrite(init.body) }) : nativeFetch.apply(this, arguments); };
})();
