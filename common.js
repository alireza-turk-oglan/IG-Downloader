// تنظیمات پیش‌فرض و متن‌ها؛ بین صفحهٔ اینستاگرام و پنجرهٔ تنظیمات مشترک است.
var SD = globalThis.SD || (globalThis.SD = {});

SD.DEFAULTS = {
  lang: 'fa',          // fa | en
  folder: 'Instagram', // پوشه‌ای داخل Downloads
  askCarousel: true,   // برای پست چندتایی اول فهرست نشان داده شود
  buttons: true,       // دکمهٔ روی پست‌ها و تصاویر شبکه‌ای
  follow: true,        // وضعیت فالو بک در پروفایل
  mentions: true,      // منشن‌های استوری
  info: true,          // آیکن اطلاعات پست، استوری و پیج
  direct: true,        // دانلود ویس و عکس در دایرکت
  place: 'off',        // تایم‌زون و مکانی که اینستاگرام می‌بیند: off | ip | manual
  placeSource: '',     // سرویسی که کاربر در حالت ip انتخاب کرده؛ خالی یعنی جواب بیشتر سرویس‌ها
  trace: false,        // ردیابی اینکه سایت مکان را از کجا می‌گیرد
  placeCountry: '',    // حالت دستی، کد کشور مثل DE؛ فقط برای نمایش فهرست
  placeZone: '',       // حالت دستی، مثل Europe/Berlin
  placeSpot: ''        // حالت دستی، مثل 52.52, 13.405
};

SD.TEXT = {
  fa: {
    download: 'دانلود', downloadReel: 'دانلود ریل', downloadPost: 'دانلود پست', downloadStory: 'دانلود این استوری',
    avatar: 'مشاهدهٔ عکس پروفایل', avatarSmall: 'اینستاگرام نسخهٔ بزرگ‌تری از این عکس نداد. اگر برای همه همین‌طور است، از این پنجره اسکرین‌شات بفرستید.', avatarOf: name => `عکس پروفایل ${name}`, choose: 'انتخاب از فهرست', one: 'دانلود همین', current: n => `روی صفحه (${n})`, all: 'دانلود همه', allStories: 'دانلود همهٔ استوری‌ها',
    close: 'بستن', working: 'در حال دریافت…', saved: n => `${n} فایل ذخیره شد`,
    failed: (ok, bad) => `${ok} فایل ذخیره شد، ${bad} فایل ناموفق بود`,
    mutual: 'فالوی دوطرفه', theyOnly: 'شما را فالو کرده، شما فالو نکرده‌اید', youOnly: 'فالو بک نداده است', none: 'هیچ‌کدام همدیگر را فالو نکرده‌اید', followUnknown: 'وضعیت فالو نامشخص', storyError: 'اطلاعات استوری نیامد (دلیل)', retry: 'تلاش دوباره', why: 'برای دیدن دلیل کلیک کنید', report: 'هیچ راهی جواب نداد. اگر تکرار شد، از همین پنجره اسکرین‌شات بفرستید.', checking: 'بررسی فالو…',
    mentions: n => `منشن‌ها: ${n}`, noMentions: 'بدون منشن', mentionTitle: 'منشن‌های این استوری', mentionAllTitle: 'منشن‌های همهٔ استوری‌ها', mentionsAll: n => `منشن‌های همهٔ استوری‌ها: ${n}`, showAll: 'منشن‌های بقیهٔ استوری‌ها', allMentions: 'کنار هر تصویر، کسانی آمده‌اند که در همان استوری منشن شده‌اند.', hidden: 'مخفی یا بسیار ریز', caption: 'در کپشن',
    thisStory: 'همین استوری', storyOf: (n, all) => `استوری ${n} از ${all}`, unknownStory: 'معلوم نشد کدام استوری روی صفحه است. کنار هر تصویر، کسانی آمده‌اند که در همان استوری منشن شده‌اند.',
    e_login: 'اول وارد حساب اینستاگرام شوید.', e_limit: 'اینستاگرام موقتاً درخواست‌ها را محدود کرده است. مدتی بعد دوباره امتحان کنید.',
    e_missing: 'محتوا پیدا نشد یا به آن دسترسی ندارید.', e_check: 'اینستاگرام تأیید حساب می‌خواهد. صفحه را تازه کنید و پیامش را ببینید.',
    e_net: 'ارتباط با اینستاگرام برقرار نشد.', e_page: 'صفحه این اطلاعات را نفرستاده است. با زدن «دوباره»، یک بار از اینستاگرام پرسیده می‌شود.', askMentions: 'منشن‌ها در دادهٔ صفحه نیست. برای پرسیدن از اینستاگرام کلیک کنید', e_reload: 'اکستنشن به‌روز شده است. صفحه را تازه کنید.',
    s_lang: 'زبان', s_folder: 'پوشه داخل Downloads',
    s_ask: 'انتخاب عکس‌ها در پست چندتایی', s_buttons: 'دکمهٔ دانلود روی پست‌ها',
    s_follow: 'نمایش وضعیت فالو بک', s_mentions: 'نمایش منشن‌های استوری', s_info: 'آیکن اطلاعات', s_direct: 'دانلود ویس و عکس در دایرکت',
    s_place: 'تایم‌زون و مکان', s_placeHint: 'چیزی که سایت اینستاگرام می‌بیند', p_off: 'واقعی', p_ip: 'از روی IP', p_manual: 'دستی',
    s_zone: 'تایم‌زون', s_spot: 'مکان', s_spotHint: 'عرض و طول جغرافیایی. خالی یعنی مکان واقعی', s_trace: 'ردیابی مکان', s_traceHint: 'برای پیدا کردن اینکه سایت مکان را از کجا می‌گیرد', tr_show: 'نمایش گزارش', tr_copy: 'کپی گزارش',
    tr_none: 'گزارشی نیست. صفحهٔ اینستاگرام را تازه کنید، تا مرحلهٔ مکان پیش بروید و بدون بستن آن تب برگردید.',
    tr_state: 'وضعیت', tr_zone: 'تایم‌زونی که سایت می‌بیند', tr_spot: 'مکان انتخابی', tr_noSpot: 'تنظیم نشده؛ سایت با اجازهٔ شما مکان واقعی را می‌گیرد', tr_perm: 'اجازهٔ مکان در مرورگر', tr_country: 'کشوری که سرور در صفحه نوشته', tr_empty: 'هنوز چیزی دربارهٔ مکان ثبت نشده.',
    tr_ask: 'سایت مکان را از مرورگر خواست', tr_fake: 'سایت مکان انتخابی شما را گرفت', tr_real: 'سایت مکان واقعی مرورگر را گرفت', tr_error: 'مرورگر مکان نداد', tr_sent: 'فرستاده شد', tr_answer: 'پیشنهاد سرور', tr_with: 'با مختصات', tr_without: 'بدون مختصات', tr_typed: 'متن جستجو', tr_file: 'فایل انتخابی', tr_gps: 'GPS دارد', tr_noGps: 'GPS ندارد',
    s_country: 'کشور', noCountry: 'تایم‌زون واقعی', save: 'ذخیره', cancel: 'لغو', unsaved: 'تغییرات هنوز ذخیره نشده‌اند.', canceled: 'تغییرات لغو شد.', badSpot: 'مکان را مثل \u206652.52, 13.405\u2069 بنویسید.',
    ipNote: 'این سرویس‌ها آی‌پی شما را می‌بینند. IP شما عوض نمی‌شود.', ipDiffer: 'سرویس‌ها هم‌نظر نیستند. جواب درست را انتخاب کنید.', ipPick: 'از این به بعد، جواب سرویسی که انتخاب کنید استفاده می‌شود.',
    ipRoutes: 'سرویس‌ها IP یکسانی ندیدند. شاید VPN همهٔ اتصال‌ها را پوشش نمی‌دهد یا IPv6 روشن است.', ipNone: 'جواب نداد', ipCheck: 'بررسی دوبارهٔ IP', ipWait: 'در حال بررسی IP…', ipFail: 'مکان از روی IP پیدا نشد. اینترنت یا VPN را بررسی کنید.', refresh: 'ذخیره شد. صفحهٔ اینستاگرام را تازه کنید.',
    dmVoice: 'دانلود ویس', dmPhoto: 'دانلود عکس', dmVideo: 'دانلود ویدیو', dmMany: 'دانلود فایل‌های این پیام', dmBroken: 'دانلود در دایرکت آماده نشد (دلیل)', cover: 'دانلود کاور', sound: 'دانلود صدا (MP3)', notMp3: 'به MP3 تبدیل نشد؛ فایل اصلی ذخیره شد.',
    info: 'اطلاعات', infoPost: 'اطلاعات پست', infoReel: 'اطلاعات ریل', infoStory: 'اطلاعات استوری', infoPage: 'اطلاعات پیج', copy: 'کپی', copyAll: 'کپی همه', copyRaw: 'کپی دادهٔ خام (JSON)', copied: 'کپی شد', copyFailed: 'کپی نشد. متن را انتخاب کنید و Ctrl+C بزنید.', partial: 'اینستاگرام جزئیات کامل را نداد؛ این‌ها از دادهٔ خود صفحه است.', s_saved: 'ذخیره شد'
  },
  en: {
    download: 'Download', downloadReel: 'Download reel', downloadPost: 'Download post', downloadStory: 'Download this story',
    avatar: 'View profile picture', avatarSmall: "Instagram didn't give a larger version of this picture. If this happens for everyone, send a screenshot of this window.", avatarOf: name => `Profile picture of ${name}`, choose: 'Choose from list', one: 'Download this one', current: n => `On screen (${n})`, all: 'Download all', allStories: 'Download all stories',
    close: 'Close', working: 'Loading…', saved: n => `Saved ${n} file${n === 1 ? '' : 's'}`,
    failed: (ok, bad) => `Saved ${ok}, failed ${bad}`,
    mutual: 'You follow each other', theyOnly: "Follows you, you don't follow back", youOnly: "Doesn't follow you back", none: 'Neither follows the other', followUnknown: 'Follow status unknown', storyError: "Couldn't load story data (why?)", retry: 'Try again', why: 'Click to see why', report: 'None of the methods worked. If this keeps happening, send a screenshot of this window.', checking: 'Checking follow…',
    mentions: n => `Mentions: ${n}`, noMentions: 'No mentions', mentionTitle: 'Mentions in this story', mentionAllTitle: 'Mentions in all stories', mentionsAll: n => `Mentions in all stories: ${n}`, showAll: 'Mentions in the other stories', allMentions: 'Next to each picture are the people mentioned in that story.', hidden: 'Hidden or tiny', caption: 'In caption',
    thisStory: 'This story', storyOf: (n, all) => `Story ${n} of ${all}`, unknownStory: "Couldn't tell which story is showing. Next to each picture are the people mentioned in that story.",
    e_login: 'Log in to Instagram first.', e_limit: 'Instagram is limiting requests for now. Try again later.',
    e_missing: "Not found, or you don't have access.", e_check: 'Instagram wants you to verify your account. Refresh the page to see its message.',
    e_net: "Couldn't reach Instagram.", e_page: "The page didn't include this. Try again asks Instagram once.", askMentions: "Mentions aren't in the page's data. Click to ask Instagram", e_reload: 'The extension was updated. Refresh this page.',
    s_lang: 'Language', s_folder: 'Folder inside Downloads',
    s_ask: 'Choose photos in multi-item posts', s_buttons: 'Download buttons on posts',
    s_follow: 'Show follow-back status', s_mentions: 'Show story mentions', s_info: 'Info icon', s_direct: 'Downloads in Direct',
    s_place: 'Time zone and location', s_placeHint: 'What the Instagram site sees', p_off: 'Real', p_ip: 'From my IP', p_manual: 'Manual',
    s_zone: 'Time zone', s_spot: 'Location', s_spotHint: 'Latitude and longitude, like 52.52, 13.405. Empty means your real location', s_trace: 'Location trace', s_traceHint: 'Find out where the site gets your location', tr_show: 'Show report', tr_copy: 'Copy report',
    tr_none: 'No report. Refresh Instagram, go as far as the location step, then come back without closing that tab.',
    tr_state: 'State', tr_zone: 'Time zone the site sees', tr_spot: 'Chosen location', tr_noSpot: 'not set; with your permission the site gets the real one', tr_perm: 'Browser location permission', tr_country: 'Country the server wrote in the page', tr_empty: 'Nothing about location recorded yet.',
    tr_ask: 'Site asked the browser for location', tr_fake: 'Site got your chosen location', tr_real: 'Site got the real browser location', tr_error: 'Browser gave no location', tr_sent: 'Sent', tr_answer: 'Server suggested', tr_with: 'with coordinates', tr_without: 'without coordinates', tr_typed: 'search text', tr_file: 'Chosen file', tr_gps: 'has GPS', tr_noGps: 'no GPS',
    s_country: 'Country', noCountry: 'Real time zone', save: 'Save', cancel: 'Cancel', unsaved: "Changes aren't saved yet.", canceled: 'Changes discarded.', badSpot: 'Write the location like 52.52, 13.405.',
    ipNote: "These services see your IP address. Your IP itself doesn't change.", ipDiffer: 'The services disagree. Choose the right answer.', ipPick: 'From now on, the service you choose is used.',
    ipRoutes: "The services didn't all see the same IP. Your VPN may not cover every connection, or IPv6 may be on.", ipNone: 'No answer', ipCheck: 'Check IP again', ipWait: 'Checking IP…', ipFail: "Couldn't find a location for this IP. Check your connection or VPN.", refresh: 'Saved. Refresh the Instagram page.',
    dmVoice: 'Download voice message', dmPhoto: 'Download photo', dmVideo: 'Download video', dmMany: 'Download files in this message', dmBroken: "Downloads in Direct aren't ready (why?)", cover: 'Download cover', sound: 'Download audio (MP3)', notMp3: "Couldn't convert to MP3; the original file was saved.",
    info: 'Info', infoPost: 'Post info', infoReel: 'Reel info', infoStory: 'Story info', infoPage: 'Page info', copy: 'Copy', copyAll: 'Copy all', copyRaw: 'Copy raw data (JSON)', copied: 'Copied', copyFailed: "Couldn't copy. Select the text and press Ctrl+C.", partial: "Instagram didn't return full details; these come from the page's own data.", s_saved: 'Saved'
  }
};

SD.cfg = { ...SD.DEFAULTS };
SD.t = (key, ...args) => {
  const v = (SD.TEXT[SD.cfg.lang] || SD.TEXT.fa)[key];
  return typeof v === 'function' ? v(...args) : v;
};
// «52.52, 13.405» ← { lat, lon }؛ نامعتبر: null
SD.readSpot = text => {
  const m = String(text).match(/^\s*(-?\d+(?:\.\d+)?)\s*[,،\s]\s*(-?\d+(?:\.\d+)?)\s*$/), lat = m && Number(m[1]), lon = m && Number(m[2]);
  return m && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
};
SD.isZone = zone => { try { new Intl.DateTimeFormat('en', { timeZone: zone }); return !!zone; } catch { return false; } };
// چیزی که باید به سایت نشان داده شود؛ null یعنی مقدار واقعی
SD.placeOf = (cfg, ip) => {
  if (cfg.place === 'ip') return ip ? { zone: ip.zone, lat: ip.lat, lon: ip.lon, accuracy: ip.accuracy } : null;
  if (cfg.place !== 'manual') return null;
  const spot = SD.readSpot(cfg.placeSpot), zone = SD.isZone(cfg.placeZone) ? cfg.placeZone : '';
  return zone || spot ? { zone, ...spot } : null;
};
SD.loadCfg = async () => {
  const { cfg } = await chrome.storage.local.get('cfg');
  SD.cfg = { ...SD.DEFAULTS, ...(cfg || {}) };
  return SD.cfg;
};
