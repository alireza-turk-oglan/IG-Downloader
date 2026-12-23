// پاسخ خام اینستاگرام را به بخش‌ها و ردیف‌های خواندنی تبدیل می‌کند. فقط چیزی نمایش داده می‌شود که واقعاً در پاسخ باشد.
// خروجی هر تابع: [{ title, rows: [{ label, value, href? }] }]
(() => {
  const NAMES = {
    main: ['مشخصات', 'Details'], stats: ['آمار', 'Stats'], text: ['متن', 'Text'], people: ['افراد', 'People'], place: ['مکان', 'Location'],
    music: ['موسیقی', 'Music'], stickers: ['استیکرها', 'Stickers'], file: ['فایل', 'File'], links: ['لینک و تماس', 'Links and contact'],
    page: ['پیج', 'Page'], name: ['نام', 'Name'], type: ['نوع', 'Type'], shamsi: ['انتشار (شمسی)', 'Posted (Solar Hijri)'], miladi: ['انتشار (میلادی)', 'Posted'],
    expires: ['پایان نمایش', 'Expires'], link: ['لینک', 'Link'], likes: ['لایک', 'Likes'], comments: ['کامنت', 'Comments'], plays: ['پخش', 'Plays'], fbPlays: ['پخش در فیسبوک', 'Facebook plays'],
    shares: ['ارسال', 'Shares'], reposts: ['بازنشر', 'Reposts'], caption: ['کپشن', 'Caption'], hashtags: ['هشتگ‌ها', 'Hashtags'], mentions: ['منشن‌ها', 'Mentions'],
    alt: ['متن جایگزین عکس', 'Alt text'], tagged: ['تگ‌شده‌ها', 'Tagged'], coauthors: ['همکاران پست', 'Collaborators'], sponsors: ['همکاری تجاری با', 'Paid partnership with'],
    address: ['نشانی', 'Address'], map: ['نقشه', 'Map'], track: ['آهنگ', 'Track'], artist: ['خواننده / صاحب صدا', 'Artist'], size: ['بزرگ‌ترین اندازه', 'Largest size'], duration: ['مدت', 'Duration'], count: ['تعداد در آلبوم', 'Items in album'],
    poll: ['نظرسنجی', 'Poll'], question: ['پرسش', 'Question'], quiz: ['مسابقه', 'Quiz'], slider: ['اسلایدر', 'Slider'], countdown: ['شمارش معکوس', 'Countdown'], audience: ['مخاطب', 'Audience'],
    username: ['نام کاربری', 'Username'], id: ['شناسهٔ عددی', 'Numeric ID'], bio: ['بیو', 'Bio'], category: ['دسته', 'Category'], account: ['نوع حساب', 'Account type'], privacy: ['دسترسی', 'Privacy'], verified: ['تیک آبی', 'Verified'], pronouns: ['ضمیر', 'Pronouns'],
    sound: ['صدا', 'Sound'], bytes: ['حجم تقریبی', 'Approximate size'], uploaded: ['اندازهٔ آپلودشده', 'Uploaded size'], topLikers: ['از لایک‌کننده‌ها', 'Liked by'],
    limits: ['اجازه‌ها و برچسب‌ها', 'Permissions and labels'], reuse: ['استفادهٔ دوباره (ریمیکس)', 'Reuse (remix)'], reply: ['پاسخ به استوری', 'Story replies'], reshare: ['ارسال برای دیگران', 'Sharing'], ai: ['هوش مصنوعی', 'AI'], paid: ['همکاری تجاری', 'Paid partnership'],
    follow: ['وضعیت فالو', 'Follow status'], mine: ['تنظیم شما برای این پیج', 'Your settings for this page'], storySeen: ['این استوری را', 'You have'], mutuals: ['فالوورهای مشترک', 'Mutual followers'], threads: ['تردز', 'Threads'], lastStory: ['آخرین استوری پیج', 'Latest story of this page'], owner: ['صاحب پیج', 'Page owner'],
    posts: ['پست', 'Posts'], reels: ['ریلز', 'Reels'], followers: ['فالوور', 'Followers'], following: ['فالووینگ', 'Following'], email: ['ایمیل', 'Email'], phone: ['تلفن', 'Phone']
  };
  const WORDS = {
    photo: ['عکس', 'Photo'], video: ['ویدیو', 'Video'], album: ['آلبوم', 'Album'], reel: ['ریل', 'Reel'], story: ['استوری', 'Story'],
    hiddenCount: ['پنهان‌شده توسط صاحب پست', 'Hidden by the owner'], closed: ['بسته است', 'Turned off'], edited: ['ویرایش‌شده', 'edited'], close: ['دوستان نزدیک', 'Close friends'],
    isPrivate: ['خصوصی', 'Private'], isPublic: ['عمومی', 'Public'], allowed: ['مجاز', 'Allowed'], blocked: ['بسته', 'Off'], aiMade: ['برچسب محتوای هوش مصنوعی دارد', 'Labelled as AI content'],
    bestie: ['دوست نزدیک', 'Close friend'], favorite: ['علاقه‌مندی‌ها', 'Favorite'], mutedPosts: ['پست‌ها بی‌صدا', 'Posts muted'], mutedStories: ['استوری‌ها بی‌صدا', 'Stories muted'], restricted: ['محدودشده', 'Restricted'], blockedByMe: ['مسدودشده', 'Blocked'],
    asked: ['درخواست فالوی شما در انتظار تأیید است', 'Your follow request is pending'], askedYou: ['به شما درخواست فالو داده', 'Requested to follow you'], seen: ['دیده‌اید', 'seen this story'], unseen: ['هنوز ندیده‌اید', 'not seen this story'], memorial: ['یادبود', 'Memorialized'],
    yes: ['دارد', 'Yes'], no: ['ندارد', 'No'], personal: ['شخصی', 'Personal'], business: ['کسب‌وکار', 'Business'], creator: ['تولیدکنندهٔ محتوا', 'Creator'], original: ['صدای اصلی', 'Original audio']
  };
  const pick = pair => pair[SD.cfg.lang === 'en' ? 1 : 0];
  const word = k => pick(WORDS[k]);

  const num = v => v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v).toLocaleString('en-US') : '';
  const at = u => u?.username ? '@' + u.username : '';
  const list = (users, sep = '، ') => [...new Set((users || []).map(at).filter(Boolean))].join(sep);
  // مثل «چهارشنبه 2 دی 1405، 14:06:46»؛ ترتیب پیش‌فرض مرورگر برای تاریخ شمسی به‌هم‌ریخته است.
  function date(s, persian) {
    if (!(s > 0)) return '';
    const en = SD.cfg.lang === 'en', p = Object.fromEntries(new Intl.DateTimeFormat(`${en ? 'en-US' : 'fa-IR'}-u-ca-${persian ? 'persian' : 'gregory'}-nu-latn`,
      { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(s * 1000)).map(x => [x.type, x.value]));
    return `${p.weekday} ${p.day} ${p.month} ${p.year}${en ? ',' : '،'} ${p.hour}:${p.minute}:${p.second}`;
  }
  const length = s => s > 0 ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}` : '';
  // لینک‌های بیرونی از راه l.instagram.com می‌آیند؛ مقصد واقعی نشان داده می‌شود.
  function safeUrl(u) {
    try {
      let x = new URL(u);
      if (/^l\.(instagram|facebook)\.com$/.test(x.hostname) && x.searchParams.get('u')) x = new URL(x.searchParams.get('u'));
      return /^https?:$/.test(x.protocol) ? x.href : '';
    } catch { return ''; }
  }
  const arr = v => Array.isArray(v) ? v : [];
  const size = b => b > 0 ? b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB` : '';
  const TYPES = { 1: 'personal', 2: 'business', 3: 'creator' };
  function followOf(u) {
    const f = u?.friendship_status, me = (document.cookie.match(/(?:^|; )ds_user_id=(\d+)/) || [])[1];
    if (typeof f?.followed_by !== 'boolean' || typeof f.following !== 'boolean' || String(u.pk) === me) return '';
    return SD.t(f.followed_by ? (f.following ? 'mutual' : 'theyOnly') : f.following ? 'youOnly' : 'none');
  }

  // فقط حالت‌هایی که روشن‌اند
  const STATES = { is_bestie: 'bestie', is_feed_favorite: 'favorite', muting: 'mutedPosts', is_muting_reel: 'mutedStories', is_restricted: 'restricted', blocking: 'blockedByMe', outgoing_request: 'asked', incoming_request: 'askedYou' };
  const statesOf = u => Object.keys(STATES).filter(k => u.friendship_status?.[k] === true).map(k => word(STATES[k])).join(SD.cfg.lang === 'en' ? ', ' : '، ');

  function builder() {
    const sections = [];
    return {
      section(key, fill) {
        const rows = [];
        fill((name, value, href) => {
          const v = value == null ? '' : String(value).trim();
          if (v) rows.push({ label: pick(NAMES[name]), value: v, href: href ? safeUrl(href) : '' });
        });
        if (rows.length) sections.push({ title: pick(NAMES[key]), rows });
      },
      sections
    };
  }
  const profileUrl = name => name ? `https://www.instagram.com/${encodeURIComponent(name)}/` : '';

  function musicOf(m) {
    const c = m.clips_metadata || {}, asset = c.music_info?.music_asset_info || m.music_metadata?.music_info?.music_asset_info
      || arr(m.story_music_stickers).map(s => s?.music_asset_info || s?.music_info?.music_asset_info).find(Boolean);
    if (asset?.title) return { track: asset.title, artist: asset.display_artist };
    const o = c.original_sound_info;
    return o ? { track: !o.original_audio_title || o.original_audio_title === 'Original audio' ? word('original') : o.original_audio_title, artist: at(o.ig_artist) } : {};
  }

  function media(m, { story = false } = {}) {
    const { section, sections } = builder(), parts = m.carousel_media?.length ? m.carousel_media : [m];
    const text = m.caption?.text || '', reel = m.product_type === 'clips', video = p => p.media_type === 2 || !!p.video_versions?.length;
    const kind = word(story ? 'story' : m.carousel_media?.length ? 'album' : reel ? 'reel' : video(m) ? 'video' : 'photo');

    section('main', add => {
      add('page', at(m.user), profileUrl(m.user?.username));
      add('name', m.user?.full_name);
      add('type', story ? `${kind} (${word(video(m) ? 'video' : 'photo')})` : kind);
      add('shamsi', date(m.taken_at, true));
      add('miladi', date(m.taken_at, false));
      if (story) {
        add('expires', date(m.expiring_at, SD.cfg.lang !== 'en'));
        if (m.audience === 'besties') add('audience', word('close'));
      } else if (m.code) {
        const url = `https://www.instagram.com/${reel ? 'reel' : 'p'}/${m.code}/`; add('link', url, url);
      }
      add('id', m.pk || String(m.id || '').split('_')[0]);
    });
    if (!story) section('stats', add => {
      // وقتی صاحب پست تعداد را پنهان کند، عددی که در پاسخ می‌آید واقعی نیست.
      add('likes', m.like_and_view_counts_disabled ? word('hiddenCount') : num(m.like_count));
      add('comments', m.comments_disabled ? word('closed') : num(m.comment_count));
      if (!m.like_and_view_counts_disabled) {
        add('plays', num(m.ig_play_count ?? m.play_count ?? m.view_count));
        add('fbPlays', Number(m.fb_play_count) > 0 ? num(m.fb_play_count) : '');
      }
      add('shares', m.share_count_disabled ? word('hiddenCount') : num(m.reshare_count));
      add('reposts', num(m.media_repost_count));
      const liked = list(arr(m.facepile_top_likers));
      add('topLikers', liked || list(arr(m.top_likers).map(username => ({ username }))));
    });
    section('text', add => {
      add('caption', text && text + (m.caption_is_edited ? `\n(${word('edited')})` : ''));
      add('hashtags', [...new Set([...text.matchAll(/#[\p{L}\p{N}\p{M}_\u200c]+/gu)].map(x => x[0]).concat(arr(m.story_hashtags).map(s => s?.hashtag?.name && '#' + s.hashtag.name).filter(Boolean)))].join(' '));
      add('alt', [...new Set(parts.map(p => p.accessibility_caption).filter(Boolean))].join('\n'));
    });
    section('people', add => {
      add('mentions', list(SD.api.mentions(m)));
      add('tagged', list([m, ...parts].flatMap(p => arr(p.usertags?.in).map(t => t.user))));
      add('coauthors', list(m.coauthor_producers));
      add('sponsors', list(arr(m.sponsor_tags).map(s => s.sponsor || s)));
    });
    const place = m.location || arr(m.story_locations)[0]?.location;
    section('place', add => {
      add('name', place?.name);
      add('address', [place?.address, place?.city].filter(Boolean).join('، '));
      if (Number(place?.lat) && Number(place?.lng)) { const u = `https://www.google.com/maps?q=${Number(place.lat)},${Number(place.lng)}`; add('map', u, u); }
    });
    const song = musicOf(m);
    section('music', add => { add('track', song.track); add('artist', song.artist); });
    section('stickers', add => {
      for (const s of arr(m.story_link_stickers)) { const u = safeUrl(s?.story_link?.url || s?.story_link?.display_url); add('link', u, u); }
      const options = x => arr(x?.tallies || x?.options).map(o => `• ${o.text}${num(o.count) ? `: ${num(o.count)}` : ''}`);
      for (const s of arr(m.story_polls)) add('poll', [s?.poll_sticker?.question, ...options(s?.poll_sticker)].filter(Boolean).join('\n'));
      for (const s of arr(m.story_quizs)) add('quiz', [s?.quiz_sticker?.question, ...options(s?.quiz_sticker)].filter(Boolean).join('\n'));
      for (const s of arr(m.story_questions)) add('question', s?.question_sticker?.question);
      for (const s of arr(m.story_sliders)) add('slider', [s?.slider_sticker?.emoji, s?.slider_sticker?.question].filter(Boolean).join(' '));
      for (const s of arr(m.story_countdowns)) add('countdown', [s?.countdown_sticker?.text, date(s?.countdown_sticker?.end_ts, SD.cfg.lang !== 'en')].filter(Boolean).join('\n'));
    });
    const u = m.user || {};
    section('owner', add => {
      add('account', TYPES[u.account_type] && word(TYPES[u.account_type]));
      if (typeof u.is_private === 'boolean') add('privacy', word(u.is_private ? 'isPrivate' : 'isPublic'));
      if (u.is_verified) add('verified', word('yes'));
      add('follow', followOf(u));
      add('id', u.pk);
      add('lastStory', !story && u.latest_reel_media > Date.now() / 1000 - 86400 ? date(u.latest_reel_media, SD.cfg.lang !== 'en') : '');
    });
    section('limits', add => {
      const yes = (name, v) => { if (typeof v === 'boolean') add(name, word(v ? 'allowed' : 'blocked')); };
      if (story) yes('reply', m.can_reply);
      yes('reshare', m.can_viewer_reshare);
      yes('reuse', m.is_reuse_allowed);
      if (m.is_paid_partnership) add('paid', word('yes'));
      const ai = m.gen_ai_detection_method?.detection_method;
      if ((ai && ai !== 'NONE') || m.has_high_risk_gen_ai_inform_treatment) add('ai', word('aiMade'));
    });
    section('file', add => {
      const sizes = parts.map(p => [...arr(p.video_versions?.length ? p.video_versions : p.image_versions2?.candidates)].sort((a, b) => b.width * b.height - a.width * a.height)[0])
        .filter(s => s?.width && s?.height).map(s => `${s.width} × ${s.height}`);
      add('size', [...new Set(sizes)].join('، '));
      const w = m.original_width, h = m.original_height, own = w && h ? `${w} × ${h}` : '';
      if (parts.length === 1 && own !== sizes[0]) add('uploaded', own);
      add('duration', length(Number(m.video_duration)));
      add('bytes', size(Math.max(0, ...arr(m.video_versions).map(v => Number(v.bandwidth) || 0)) * Number(m.video_duration) / 8));
      if (video(m) && typeof m.has_audio === 'boolean') add('sound', word(m.has_audio ? 'yes' : 'no'));
      if (parts.length > 1) add('count', num(parts.length));
    });
    return sections;
  }

  // دو راه گرفتن پیج، نام فیلدها را متفاوت می‌دهند؛ هر دو پوشش داده می‌شود.
  function profile(u) {
    const { section, sections } = builder();
    section('main', add => {
      add('username', at(u), profileUrl(u.username));
      add('name', u.full_name);
      add('id', u.pk || u.id);
      add('category', u.category || u.category_name || u.business_category_name);
      const type = TYPES[u.account_type] || (u.is_business || u.is_business_account ? 'business' : '');
      add('account', [type && word(type), u.is_memorialized === true && word('memorial')].filter(Boolean).join('، '));
      if (typeof u.is_private === 'boolean') add('privacy', word(u.is_private ? 'isPrivate' : 'isPublic'));
      if (typeof u.is_verified === 'boolean') add('verified', word(u.is_verified ? 'yes' : 'no'));
      add('pronouns', arr(u.pronouns).join('/'));
      add('follow', followOf(u));
      add('mine', statesOf(u));
      if (u.latest_reel_media > Date.now() / 1000 - 86400) {
        add('lastStory', date(u.latest_reel_media, SD.cfg.lang !== 'en'));
        if (typeof u.reel_media_seen_timestamp === 'number') add('storySeen', word(u.reel_media_seen_timestamp >= u.latest_reel_media ? 'seen' : 'unseen'));
      }
    });
    section('stats', add => {
      add('posts', num(u.media_count ?? u.edge_owner_to_timeline_media?.count));
      add('reels', Number(u.total_clips_count) > 0 ? num(u.total_clips_count) : '');
      add('followers', num(u.follower_count ?? u.edge_followed_by?.count));
      add('following', num(u.following_count ?? u.edge_follow?.count));
      add('mutuals', num(u.mutual_followers_count ?? u.edge_mutual_followed_by?.count));
    });
    section('text', add => add('bio', u.biography));
    section('links', add => {
      const urls = new Set([...arr(u.bio_links).map(l => l?.url), u.external_url].map(safeUrl).filter(Boolean));
      for (const url of urls) add('link', url, url);
      const threads = u.show_text_post_app_badge === true && (u.text_post_app_badge_label || u.username);
      if (/^[\w.]+$/.test(threads || '')) add('threads', '@' + threads, `https://www.threads.com/@${threads}`);
      add('email', u.public_email || u.business_email);
      add('phone', u.contact_phone_number || u.business_phone_number || (u.public_phone_number && `${u.public_phone_country_code ? '+' + u.public_phone_country_code : ''}${u.public_phone_number}`));
      add('address', [u.address_street, u.city_name, u.zip].filter(Boolean).join('، '));
    });
    return sections;
  }

  const asText = sections => sections.map(s => [`${s.title}`, ...s.rows.map(r => r.value.includes('\n') ? `${r.label}:\n${r.value}` : `${r.label}: ${r.value}`)].join('\n')).join('\n\n');

  SD.info = { media, profile, asText };
})();
