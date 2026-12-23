(async () => {
  await SD.loadCfg();
  const form = document.getElementById('f'), msg = document.getElementById('msg');
  const FIELDS = [['lang', 's_lang'], ['folder', 's_folder'], ['askCarousel', 's_ask'], ['buttons', 's_buttons'], ['follow', 's_follow'], ['mentions', 's_mentions'], ['info', 's_info'], ['direct', 's_direct']];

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
    }));
  }

  form.addEventListener('change', async e => {
    const { name, type, checked, value } = e.target;
    SD.cfg[name] = type === 'checkbox' ? checked : type === 'number' ? Math.max(0, Math.floor(Number(value) || 0)) : value.trim();
    await chrome.storage.local.set({ cfg: SD.cfg });
    if (name === 'lang' || type === 'number') render();
    msg.textContent = SD.t('s_saved');
  });
  form.addEventListener('submit', e => e.preventDefault());
  render();
})();
