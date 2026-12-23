// نوار شناور و پنجره‌ها داخل Shadow DOM هستند تا استایل اینستاگرام رویشان اثر نگذارد.
(() => {
  const CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0}
.root{--bg:#16211f;--line:#33443f;--fg:#f3f6f1;--dim:#a9b8b1;--go:#f2b632;--goText:#1d1703;--bad:#ff9a84;
 font:500 14px/1.6 Vazirmatn,"Segoe UI",Tahoma,system-ui,sans-serif;color:var(--fg)}
.bar{position:fixed;inset-block-end:92px;right:20px;z-index:2147483646;display:flex;flex-direction:column;gap:6px;width:max-content;max-width:min(270px,calc(100vw - 40px));
 background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:8px;box-shadow:0 8px 28px #0006}
.bar:empty,.bar.off{display:none}
.bar.inline{position:absolute;inset:auto;z-index:1;flex-direction:row;direction:rtl;align-items:center;gap:8px;max-width:none;padding:0;background:none;border:0;box-shadow:none;border-radius:0;white-space:nowrap}
.bar.inline .icon{width:44px;height:var(--h,44px);border-radius:12px;background:#f0f2f5;color:#0c1014;font-weight:700}
.bar.inline button.icon:hover{background:#dfe3e8}
.dark .bar.inline .icon{background:#25292e;color:#f5f5f5}.dark .bar.inline button.icon:hover{background:#363b42}
.bar.inline .icon.mutual{background:#dff5e7;color:#0d6b3a}.bar.inline .icon.they{background:#e0edff;color:#1552a8}.bar.inline .icon.you{background:#fde5e0;color:#b02a14}
.dark .bar.inline .icon.mutual{background:#163d28;color:#a5e8c1}.dark .bar.inline .icon.they{background:#182f52;color:#b3d1ff}.dark .bar.inline .icon.you{background:#4a211a;color:#ffc4b8}
.icon.wait svg{animation:pulse .8s infinite alternate}@keyframes pulse{to{opacity:.3}}
.bar.story{flex-direction:column;gap:8px;padding:0;width:44px;background:none;border:0;border-radius:0;box-shadow:none}
.bar.story .icon{border-radius:12px;background:#2b2b2be6;color:#fff;font-weight:700}.bar.story button.icon:hover{background:#484848}
.bar.story .icon.alert{background:#6b2a1f;color:#ffe3dc}.bar.story .icon.alert:hover{background:#85382b}
.bar.story .icon::after{top:50%;left:calc(100% + 8px);transform:translateY(-50%);width:max-content;max-width:240px;white-space:pre-line;text-align:start}
.icon i{position:absolute;top:-5px;right:-5px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:#f2b632;color:#1d1703;font:700 12px/19px system-ui,sans-serif;text-align:center}
@media(prefers-reduced-motion:reduce){.icon.wait svg{animation:none}}
.icon{position:relative;padding:0!important;width:44px;height:44px;display:grid!important;place-items:center;overflow:visible}
.icon svg{width:24px;height:24px}
.icon::after{content:attr(data-tip);position:absolute;top:calc(100% + 8px);left:50%;transform:translateX(-50%);background:#0c1014;color:#fff;border-radius:8px;padding:4px 10px;font-size:13px;font-weight:500;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .1s}
.icon:hover::after,.icon:focus-visible::after{opacity:1}
button{font:inherit;color:var(--fg);background:#24332f;border:0;border-radius:9px;padding:7px 14px;cursor:pointer;text-align:start}
button:hover{background:#30433d}button.go{background:var(--go);color:var(--goText);font-weight:700}button.go:hover{background:#ffc94f}
button:disabled{opacity:.6;cursor:progress}
button:focus-visible,a:focus-visible,.icon:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.note{padding:4px 8px;color:var(--dim)}
a{color:var(--fg);text-decoration:none;direction:ltr;unicode-bidi:isolate}a:hover{text-decoration:underline}
.toast{position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:2147483647;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 18px;max-width:calc(100vw - 32px);box-shadow:0 8px 28px #0006}
.toast.bad{border-color:var(--bad)}
.shade{position:fixed;inset:0;z-index:2147483646;background:#000a;display:grid;place-items:center;padding:16px}
.panel{background:var(--bg);border:1px solid var(--line);border-radius:16px;width:min(560px,100%);max-height:85vh;display:flex;flex-direction:column}
.head{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--line)}.head b{flex:1;font-size:16px}
.body{overflow:auto;scrollbar-width:none;padding:16px;display:flex;flex-direction:column;gap:12px}.body::-webkit-scrollbar{display:none}
.avatar{display:block;width:100%;max-height:62vh;object-fit:contain;border-radius:12px}.body>small{color:var(--dim);text-align:center}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px}
.cell{position:relative;padding:0;overflow:hidden;aspect-ratio:4/5;background:#24332f}
.cell.now{outline:3px solid var(--go);outline-offset:2px}.cell.now span{background:var(--go);color:var(--goText);font-weight:700}
.cell img{width:100%;height:100%;object-fit:cover;display:block}
.cell span{position:absolute;inset:auto 0 0 0;padding:3px 8px;background:#16211fdd;font-size:13px;text-align:center}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.row small{color:var(--dim);font-size:13px}.row small.hid{color:var(--bad)}
.story-row{display:flex;gap:12px;align-items:flex-start}.story-row>img,.story-row>span{width:54px;height:96px;flex:none;border-radius:8px;object-fit:cover;background:#24332f}.story-row>div{display:flex;flex-direction:column;gap:4px}

.info{display:flex;flex-direction:column;gap:2px}.info h3{margin-bottom:4px}
.fact{display:grid;grid-template-columns:120px minmax(0,1fr) 34px;gap:10px;align-items:start;padding:5px 0;border-top:1px solid var(--line)}
.fact>span{color:var(--dim);padding-top:3px}.fact>div{padding-top:3px;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.root[dir=rtl] .fact>div{text-align:right}
.fact a{color:#8ec5ff}.fact a[href*="/explore/tags/"]{unicode-bidi:plaintext}
.fact>button{width:34px;height:34px;padding:0;display:grid;place-items:center;background:none;color:var(--dim)}.fact>button:hover{background:#30433d;color:var(--fg)}
.fact svg{width:18px;height:18px}
@media(max-width:460px){.fact{grid-template-columns:88px minmax(0,1fr) 34px}}
h3{font-size:14px;color:var(--dim);font-weight:600}`;

  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'on') n.addEventListener('click', v);
      else if (k === 'class') n.className = v;
      else n[k] = v;
    }
    n.append(...kids.filter(k => k != null && k !== false));
    return n;
  };

  const host = document.createElement('igdl-ui');
  const shadow = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS);
  shadow.adoptedStyleSheets = [sheet];
  const root = el('div', { class: 'root' });
  const bar = el('div', { class: 'bar off' });
  root.append(bar);
  shadow.append(root);
  // کلیک‌ها و کلیدها به خود صفحه نرسند (مثلاً استوری جلو نرود).
  for (const ev of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'keydown', 'keyup']) host.addEventListener(ev, e => e.stopPropagation());

  const dir = () => { root.dir = SD.cfg.lang === 'fa' ? 'rtl' : 'ltr'; root.lang = SD.cfg.lang; };
  const mount = () => { dir(); if (!host.isConnected) document.documentElement.append(host); };

  let toastTimer;
  function toast(text, bad) {
    mount();
    root.querySelector('.toast')?.remove();
    clearTimeout(toastTimer);
    const n = el('div', { class: 'toast' + (bad ? ' bad' : ''), textContent: text });
    n.setAttribute('role', bad ? 'alert' : 'status');
    root.append(n);
    toastTimer = setTimeout(() => n.remove(), bad ? 6000 : 3500);
  }

  const clearToast = () => { clearTimeout(toastTimer); root.querySelector('.toast')?.remove(); };
  function closePanel() { root.querySelector('.shade')?.remove(); }
  function panel(title, headButton, ...body) {
    mount();
    closePanel();
    const x = el('button', { textContent: SD.t('close'), on: closePanel });
    const box = el('div', { class: 'panel' }, el('div', { class: 'head' }, el('b', { textContent: title }), headButton, x), el('div', { class: 'body' }, ...body));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', title);
    const shade = el('div', { class: 'shade' }, box);
    shade.addEventListener('click', e => { if (e.target === shade) closePanel(); });
    shade.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });
    root.append(shade);
    x.focus();
  }

  SD.ui = { el, bar, mount, toast, clearToast, panel, closePanel, host };
})();
