// صفحهٔ پنهان اکستنشن: فایل را می‌گیرد، اگر صدا باشد به MP3 تبدیل می‌کند و لینک داخلی‌اش را برمی‌گرداند.
// تبدیل روی همین کامپیوتر انجام می‌شود و چیزی به جایی فرستاده نمی‌شود.
const ALLOWED = /(^|\.)(cdninstagram\.com|fbcdn\.net|fbsbx\.com)$/;

async function grab(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !ALLOWED.test(u.hostname)) throw new Error('blocked host');
  const res = await fetch(url, { credentials: 'omit' });
  if (!res.ok) throw new Error('http ' + res.status);
  return res.blob();
}

function toInt16(samples) {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) { const v = Math.max(-1, Math.min(1, samples[i])); out[i] = v < 0 ? v * 32768 : v * 32767; }
  return out;
}

async function toMp3(blob) {
  const RATE = 44100, audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer());
  if (!audio.length) throw new Error('empty audio');
  const stereo = audio.numberOfChannels > 1, encoder = new lamejs.Mp3Encoder(stereo ? 2 : 1, RATE, stereo ? 192 : 128);
  const left = toInt16(audio.getChannelData(0)), right = stereo ? toInt16(audio.getChannelData(1)) : null, parts = [], STEP = 1152 * 64;
  for (let i = 0; i < left.length; i += STEP) {
    const part = stereo ? encoder.encodeBuffer(left.subarray(i, i + STEP), right.subarray(i, i + STEP)) : encoder.encodeBuffer(left.subarray(i, i + STEP));
    if (part.length) parts.push(new Uint8Array(part));
  }
  const end = encoder.flush();
  if (end.length) parts.push(new Uint8Array(end));
  return new Blob(parts, { type: 'audio/mpeg' });
}

async function prepare({ urls, mp3 }) {
  let error;
  for (const url of urls) { // اولین لینکی که جواب بدهد
    try { const blob = await grab(url); return URL.createObjectURL(mp3 ? await toMp3(blob) : blob); } catch (e) { error = e; }
  }
  throw error || new Error('no url');
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.tab) return; // فقط از خود اکستنشن
  if (msg?.type === 'release') { URL.revokeObjectURL(msg.url); return; }
  if (msg?.type !== 'prepare') return;
  prepare(msg).then(url => reply({ url }), e => reply({ error: String(e?.message || e) }));
  return true;
});
