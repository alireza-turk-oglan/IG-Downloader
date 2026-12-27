(async () => {
  await SD.loadCfg();
  const form = document.getElementById('f'), msg = document.getElementById('msg');
  const FIELDS = [['lang', 's_lang'], ['folder', 's_folder'], ['askCarousel', 's_ask'], ['buttons', 's_buttons'], ['follow', 's_follow'], ['mentions', 's_mentions'], ['info', 's_info'], ['direct', 's_direct']];

  let ipPlace = (await chrome.storage.local.get('ipPlace')).ipPlace, ipState = '';
  let ipSeen = null; // جواب‌های همین بررسی، همراه IP؛ فقط تا بسته شدن این پنجره می‌ماند
  document.getElementById('zones').append(...Intl.supportedValuesOf('timeZone').map(z => new Option('', z)));
  const make = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const say = (key, bad) => { msg.textContent = SD.t(key); msg.className = bad ? 'bad' : ''; };

  function placeRows() {
    const line = (key, hint, input) => make('label', {}, make('span', { textContent: SD.t(key) }, ...(hint ? [make('small', { textContent: SD.t(hint) })] : [])), input);
    const mode = make('select', { name: 'place' }, ...['off', 'ip', 'manual'].map(v => new Option(SD.t('p_' + v), v)));
    mode.value = SD.cfg.place;
    const rows = [line('s_place', 's_placeHint', mode)];
    if (SD.cfg.place === 'manual') {
      const zone = make('input', { name: 'placeZone', type: 'text', dir: 'ltr', value: SD.cfg.placeZone, placeholder: 'Europe/Berlin' });
      zone.setAttribute('list', 'zones');
      rows.push(line('s_zone', '', zone), line('s_spot', 's_spotHint', make('input', { name: 'placeSpot', type: 'text', dir: 'ltr', value: SD.cfg.placeSpot, placeholder: '52.52, 13.405' })));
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
    return rows;
  }
  async function checkIp() {
    ipState = 'ipWait'; msg.textContent = ''; render();
    const r = await chrome.runtime.sendMessage({ type: 'place', force: true }).catch(() => null);
    ipSeen = r?.answers || null;
    if (r?.place) { ipPlace = r.place; ipState = ''; say('refresh'); } else ipState = 'ipFail';
    render();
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
  }

  form.addEventListener('change', async e => {
    const { name, type, checked, value } = e.target;
    if (name === 'placeSource') {
      const answer = (ipPlace?.answers || []).find(a => a.source === value);
      if (!answer) return;
      SD.cfg.placeSource = value;
      ipPlace = { ...answer, at: Date.now(), answers: ipPlace.answers };
      await chrome.storage.local.set({ cfg: SD.cfg, ipPlace });
      return say('refresh');
    }
    if (name === 'placeZone' && value.trim() && !SD.isZone(value.trim())) return say('badZone', true);
    if (name === 'placeSpot' && value.trim() && !SD.readSpot(value)) return say('badSpot', true);
    SD.cfg[name] = type === 'checkbox' ? checked : type === 'number' ? Math.max(0, Math.floor(Number(value) || 0)) : value.trim();
    await chrome.storage.local.set({ cfg: SD.cfg });
    if (name === 'lang' || name === 'place' || type === 'number') render();
    if (name === 'place' && value === 'ip') return checkIp();
    say(name.startsWith('place') ? 'refresh' : 's_saved');
  });
  form.addEventListener('submit', e => e.preventDefault());
  render();
})();
