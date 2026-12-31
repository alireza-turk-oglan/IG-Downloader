(async () => {
  await SD.loadCfg();
  const form = document.getElementById('f'), msg = document.getElementById('msg');
  const FIELDS = [['lang', 's_lang'], ['folder', 's_folder'], ['askCarousel', 's_ask'], ['buttons', 's_buttons'], ['follow', 's_follow'], ['mentions', 's_mentions'], ['info', 's_info'], ['direct', 's_direct']];

  // SD.cfg پیش‌نویس است؛ تا «ذخیره» زده نشود چیزی اعمال نمی‌شود.
  let saved = { ...SD.cfg }, savedPlace = (await chrome.storage.local.get('ipPlace')).ipPlace;
  let ipPlace = savedPlace, ipState = '';
  let ipSeen = null; // جواب‌های همین بررسی، همراه IP؛ فقط تا بسته شدن این پنجره می‌ماند
  const actions = document.getElementById('actions');
  const dirty = () => ipPlace !== savedPlace || Object.keys(SD.DEFAULTS).some(k => SD.cfg[k] !== saved[k]);

  // کشورها و تایم‌زون‌هایشان از دادهٔ خود مرورگر
  const COUNTRIES = new Map(), letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], real = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
  for (const a of letters) for (const b of letters) {
    const l = new Intl.Locale('und-' + a + b), zones = (l.getTimeZones ? l.getTimeZones() : l.timeZones) || [];
    if (zones.length && real.of(a + b) && l.region === a + b) COUNTRIES.set(a + b, zones.filter(SD.isZone));
  }
  const countryOf = cfg => !cfg.placeZone ? '' : COUNTRIES.get(cfg.placeCountry)?.includes(cfg.placeZone) ? cfg.placeCountry : [...COUNTRIES].find(([, z]) => z.includes(cfg.placeZone))?.[0] || '';
  const make = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const say = (key, bad) => { msg.textContent = SD.t(key); msg.className = bad ? 'bad' : ''; };

  function placeRows() {
    const line = (key, hint, input) => make('label', {}, make('span', { textContent: SD.t(key) }, ...(hint ? [make('small', { textContent: SD.t(hint) })] : [])), input);
    const mode = make('select', { name: 'place' }, ...['off', 'ip', 'manual'].map(v => new Option(SD.t('p_' + v), v)));
    mode.value = SD.cfg.place;
    const rows = [line('s_place', 's_placeHint', mode)];
    if (SD.cfg.place === 'manual') {
      const code = countryOf(SD.cfg), names = new Intl.DisplayNames(SD.cfg.lang, { type: 'region' });
      const list = [...COUNTRIES.keys()].map(c => [names.of(c), c]).sort((a, b) => a[0].localeCompare(b[0], SD.cfg.lang));
      const country = make('select', { name: 'placeCountry' }, new Option(SD.t('noCountry'), ''), ...list.map(([text, c]) => new Option(text, c)));
      country.value = code;
      rows.push(line('s_country', '', country));
      const zones = code ? COUNTRIES.get(code) : SD.cfg.placeZone ? [SD.cfg.placeZone] : [];
      if (zones.length) {
        const zone = make('select', { name: 'placeZone', dir: 'ltr' }, ...zones.map(z => new Option(z, z)));
        zone.value = SD.cfg.placeZone;
        rows.push(line('s_zone', '', zone));
      }
      rows.push(line('s_spot', 's_spotHint', make('input', { name: 'placeSpot', type: 'text', dir: 'ltr', value: SD.cfg.placeSpot, placeholder: '52.52, 13.405' })));
    }
    if (SD.cfg.place === 'ip') {
      const answers = (ipSeen || ipPlace?.answers || []), good = answers.filter(a => a.zone), ips = new Set(good.map(a => a.ip).filter(Boolean));
      const text = a => [a.label, a.zone].filter(Boolean).join(' - ');
      const status = ipState ? SD.t(ipState) : new Set(good.map(a => a.zone)).size > 1 ? SD.t('ipDiffer') : good.length ? '' : ipPlace ? text(ipPlace) : '';
      if (status) rows.push(make('p', { className: 'note' }, make('b', { textContent: status, dir: 'auto' })));
      if (ipState !== 'ipWait') rows.push(...answers.map(a => {
        const pick = make('input', { type: 'radio', name: 'placeSource', value: a.source, checked: ipPlace?.source === a.source, disabled: !a.zone });
        const from = make('small', { textContent: `\u2066${[a.source, a.ip].filter(Boolean).join(' - ')}\u2069` });
        return make('label', { className: 'answer' }, pick, make('span', {}, make('bdi', { textContent: a.zone ? text(a) : SD.t('ipNone') }), from));
      }));
      if (ips.size > 1) rows.push(make('p', { className: 'note', textContent: SD.t('ipRoutes') }));
      rows.push(make('p', { className: 'note', textContent: [good.length > 1 && SD.t('ipPick'), SD.t('ipNote')].filter(Boolean).join(' ') }),
        make('button', { type: 'button', textContent: SD.t('ipCheck'), disabled: ipState === 'ipWait', onclick: checkIp }));
    }
    const trace = make('input', { type: 'checkbox', name: 'trace', checked: SD.cfg.trace });
    rows.push(line('s_trace', 's_traceHint', trace));
    if (saved.trace) rows.push(make('button', { type: 'button', textContent: SD.t('tr_show'), onclick: showTrace }));
    if (report) rows.push(make('pre', { textContent: report, dir: SD.cfg.lang === 'fa' ? 'rtl' : 'ltr' }), make('button', { type: 'button', textContent: SD.t('tr_copy'), onclick: () => navigator.clipboard.writeText(report).then(() => say('copied'), () => say('copyFailed', true)) }));
    return rows;
  }

  // ───── گزارش ردیابی مکان ─────
  let report = '';
  function traceText({ state: s, log }) {
    const t = SD.t, at = p => `\u2066${p.lat}, ${p.lon}\u2069`, ltr = x => `\u2066${x}\u2069`;
    const typed = x => x.typed ? ` - ${t('tr_typed')}: \u2068${x.typed}\u2069` : '';
    const what = x => {
      if (x.type === 'geo-ask') return t('tr_ask');
      if (x.type === 'geo-got') return `${t(x.fake ? 'tr_fake' : 'tr_real')}: ${at(x)}`;
      if (x.type === 'geo-error') return `${t('tr_error')} (${x.code})`;
      if (x.type === 'sent') return `${t('tr_sent')}: ${ltr([x.where, x.name, Object.entries(x.fields).map(([k, v]) => `${k}=${v}`).join(' ')].filter(Boolean).join(' | '))}${typed(x)}`;
      if (x.type === 'answer') return `${t('tr_answer')} (${t(x.coords ? 'tr_with' : 'tr_without')}${typed(x)}): ${ltr(x.places.join('; ') || '-')}`;
      if (x.type === 'file') return `${t('tr_file')} ${ltr(x.kind)}: ${x.gps ? `${t('tr_gps')} ${at(x.gps)}` : t('tr_noGps')}`;
      return ltr(x.type);
    };
    return [`IG Downloader ${chrome.runtime.getManifest().version} - ${SD.t('p_' + saved.place)}`,
      `${t('tr_zone')}: ${ltr(s.zone)}`, `${t('tr_spot')}: ${s.spot ? at(s.spot) : t('tr_noSpot')}`, `${t('tr_perm')}: ${ltr(s.permission || '?')}`,
      ...(s.countries.length ? [`${t('tr_country')}: ${ltr(s.countries.join(', '))}`] : []), '',
      ...(log.length ? log.map(x => `${ltr(x.at + 's')} ${what(x)}${x.frame ? ' [iframe]' : ''}${x.times > 1 ? ` ×${x.times}` : ''}`) : [t('tr_empty')])].join('\n');
  }
  async function showTrace() {
    const tabs = await chrome.tabs.query({ url: 'https://www.instagram.com/*' });
    const got = (await Promise.all(tabs.map(x => chrome.tabs.sendMessage(x.id, { type: 'trace' }, { frameId: 0 }).catch(() => null)))).filter(Boolean);
    report = got.map(traceText).join('\n\n──────\n\n');
    render();
    if (report) msg.textContent = ''; else say('tr_none', true);
  }

  let checking = 0;
  async function checkIp() {
    const my = ++checking;
    ipState = 'ipWait'; msg.textContent = ''; render();
    const r = await chrome.runtime.sendMessage({ type: 'place', preview: true, source: SD.cfg.placeSource }).catch(() => null);
    if (my !== checking) return; // در این فاصله لغو شده
    ipSeen = r?.answers || null;
    ipState = r?.best ? '' : 'ipFail';
    if (r?.best) choose(r.best);
    render(); status();
  }
  // جواب یک سرویس را در پیش‌نویس می‌گذارد؛ IP همراهش نمی‌رود.
  function choose(source) {
    const clean = ({ ip, ...a }) => a, answers = (ipSeen || ipPlace?.answers || []).map(clean), a = answers.find(x => x.source === source);
    if (a?.zone) ipPlace = { ...a, at: Date.now(), answers };
  }
  function status() {
    const on = dirty();
    for (const b of actions.children) b.disabled = !on || (b.name === 'save' && ipState === 'ipWait');
    if (on) say('unsaved'); else if (msg.textContent === SD.t('unsaved')) msg.textContent = '';
  }
  async function save() {
    if (SD.cfg.place === 'manual' && SD.cfg.placeSpot && !SD.readSpot(SD.cfg.placeSpot)) { say('badSpot', true); form.elements.placeSpot.focus(); return; }
    const place = ipPlace !== savedPlace || Object.keys(SD.cfg).some(k => (k.startsWith('place') || k === 'trace') && SD.cfg[k] !== saved[k]);
    await chrome.storage.local.set({ cfg: SD.cfg, ...(ipPlace && ipPlace !== savedPlace ? { ipPlace } : {}) });
    saved = { ...SD.cfg }; savedPlace = ipPlace;
    if (!saved.trace) report = '';
    render(); status(); say(place ? 'refresh' : 's_saved');
  }
  function cancel() {
    checking++;
    SD.cfg = { ...saved }; ipPlace = savedPlace; ipSeen = null; ipState = '';
    render(); status(); say('canceled');
  }

  function render() {
    document.documentElement.lang = SD.cfg.lang;
    document.documentElement.dir = SD.cfg.lang === 'fa' ? 'rtl' : 'ltr';
    form.replaceChildren(...FIELDS.map(([key, text, hint]) => {
      const label = document.createElement('label'), span = document.createElement('span'), v = SD.cfg[key];
      span.textContent = SD.t(text);
      if (hint) { const s = document.createElement('small'); s.textContent = SD.t(hint); span.append(s); }
      let input;
      if (key === 'lang') { input = document.createElement('select'); input.append(new Option('فارسی', 'fa'), new Option('English', 'en')); input.value = v; }
      else {
        input = document.createElement('input');
        input.type = typeof v === 'boolean' ? 'checkbox' : typeof v === 'number' ? 'number' : 'text';
        if (input.type === 'checkbox') input.checked = v; else input.value = v;
        if (input.type === 'number') { input.min = 0; input.step = 1; }
        if (key === 'folder') input.dir = 'ltr';
      }
      input.name = key;
      label.append(span, input);
      return label;
    }), ...placeRows());
    actions.replaceChildren(make('button', { type: 'button', name: 'save', textContent: SD.t('save'), onclick: save }), make('button', { type: 'button', name: 'cancel', textContent: SD.t('cancel'), onclick: cancel }));
    for (const b of actions.children) b.disabled = !dirty() || (b.name === 'save' && ipState === 'ipWait');
  }

  function edit({ name, type, checked, value }) {
    if (name === 'placeSource') { SD.cfg.placeSource = value; return choose(value); }
    SD.cfg[name] = type === 'checkbox' ? checked : value.trim();
    if (name === 'placeCountry') SD.cfg.placeZone = COUNTRIES.get(value)?.[0] || '';
  }
  // نوشته‌ها همان لحظهٔ تایپ در پیش‌نویس می‌روند تا دکمهٔ ذخیره روشن شود.
  form.addEventListener('input', e => { if (e.target.type === 'text') { edit(e.target); status(); } });
  form.addEventListener('change', e => {
    const { name, value } = e.target;
    edit(e.target);
    if (name === 'place' && value === 'ip') return checkIp();
    if (name === 'place') { checking++; ipState = ''; }
    if (['lang', 'place', 'placeCountry'].includes(name)) { render(); form.elements[name].focus(); }
    status();
  });
  form.addEventListener('submit', e => { e.preventDefault(); if (dirty()) save(); });
  render();
})();
