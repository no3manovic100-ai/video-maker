/* engine.js — تقسيم المشاهد ورسمها وتصدير الفيديو داخل المتصفح */
const Engine = (() => {
  const PALETTES = [
    { top: '#12233f', bottom: '#07101f', accent: '#4fd1c5' },
    { top: '#2a1b3d', bottom: '#120a1e', accent: '#b794f4' },
    { top: '#3a2318', bottom: '#1a0f08', accent: '#f6ad55' },
    { top: '#12332b', bottom: '#06110e', accent: '#68d391' },
    { top: '#33203a', bottom: '#150c19', accent: '#f687b3' },
    { top: '#1b2a4a', bottom: '#080e1a', accent: '#63b3ed' }
  ];

  const EMOJI_RULES = [
    [/قلب|قلوب/, '❤️'], [/ماء|بحر|محيط|موج|غرق/, '🌊'], [/أخطبوط|سمك|سمكة|حوت|قرش|بحري/, '🐙'],
    [/قمر/, '🌙'], [/شمس|شروق|غروب/, '☀️'], [/نجم|نجوم|فضاء|كوكب|مجرة/, '⭐'],
    [/كتاب|قراية|مكتبة|قصة/, '📖'], [/مدينة|شارع|عمارة|برج/, '🏙️'], [/بيت|منزل|بيوت/, '🏠'],
    [/شجرة|غابة|زرع|نبات/, '🌳'], [/زهرة|ورد/, '🌸'], [/نار|حريق|لهب/, '🔥'],
    [/جبل|صخر/, '⛰️'], [/صحراء|رمل/, '🏜️'], [/مطر|مطرة/, '🌧️'], [/ثلج|برد/, '❄️'],
    [/رياح|عاصفة|إعصار/, '🌪️'], [/طاير|طائر|عصفور|جناح/, '🐦'], [/أسد|سبع/, '🦁'],
    [/كلب/, '🐕'], [/قط|قطة/, '🐈'], [/فيل/, '🐘'], [/نمل|نملة/, '🐜'], [/نحل|عسل/, '🍯'],
    [/عناكب|عنكبوت/, '🕷️'], [/فراشة/, '🦋'], [/ديناصور/, '🦕'], [/تمساح/, '🐊'],
    [/أفعى|ثعبان/, '🐍'], [/طبيب|دكتور|مستشفى|دواء/, '🩺'], [/دماغ|عقل|تفكير|ذاكرة/, '🧠'],
    [/قلب بيوقف|نبض/, '💓'], [/أكل|طعام|وجبة/, '🍽️'], [/قهوة|بن/, '☕'], [/شاي/, '🍵'],
    [/ذهب|فلوس|مال|عملة|نقود/, '💰'], [/بنك|اقتصاد/, '🏦'], [/سيارة|عربية|طريق/, '🚗'],
    [/طايرة|طيران|مطار/, '✈️'], [/صاروخ|فضاء خارجي/, '🚀'], [/سفينة|مركب|قارب/, '🚢'],
    [/قطر|مترو|سكة حديد/, '🚆'], [/ساعة|وقت|زمن/, '⏰'], [/مفتاح|سر|قفل/, '🔑'],
    [/ضوء|لمبة|كهرباء/, '💡'], [/صوت|موسيقى|غنا/, '🎵'], [/كاميرا|تصوير|فيلم/, '🎥'],
    [/حاسوب|كمبيوتر|إنترنت|موبايل|هاتف/, '📱'], [/روبوت|آلة|تقنية/, '🤖'],
    [/حرب|سلاح|جيش/, '⚔️'], [/مجهول|غامض|لغز|اختفاء/, '🕵️'], [/خريطة|مكان|كنز/, '🗺️'],
    [/جسم|عضلات|رياضة/, '💪'], [/أسنان|سن/, '🦷'], [/عين|نظر/, '👁️'], [/دم/, '🩸'],
    [/بيضة|طير بيبي/, '🥚'], [/مدرسة|تعليم|طالب|امتحان/, '🎓'], [/عالم|بحث|مختبر|تجربة/, '🔬'],
    [/قدماء|فراعنة|مصر|هرم|أهرام/, '🏛️'], [/تاريخ|زمن قديم|حضارة/, '📜'], [/ناس|بشر|إنسان/, '👥']
  ];
  const FALLBACK_EMOJI = ['💡', '📌', '✨', '🔎', '🧩', '🎯'];

  function pickEmoji(text, i) {
    for (const [re, e] of EMOJI_RULES) if (re.test(text)) return e;
    return FALLBACK_EMOJI[i % FALLBACK_EMOJI.length];
  }

  function splitSentences(text) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!؟?…])\s+/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  function chunkLongSentence(sentence, maxWords) {
    const words = sentence.split(/\s+/);
    if (words.length <= maxWords) return [sentence];
    const parts = [];
    let cur = [];
    for (const w of words) {
      cur.push(w);
      if (cur.length >= maxWords && /[,،;؛]$/.test(w)) { parts.push(cur.join(' ')); cur = []; }
      else if (cur.length >= maxWords + 6) { parts.push(cur.join(' ')); cur = []; }
    }
    if (cur.length) parts.push(cur.join(' '));
    return parts;
  }

  function buildScenes(script) {
    const sents = splitSentences(script).flatMap(s => chunkLongSentence(s, 18));
    const scenes = [];
    let cur = [];
    let curWords = 0;
    for (const s of sents) {
      const w = s.split(/\s+/).length;
      if (curWords + w > 22 && cur.length) { scenes.push(cur.join(' ')); cur = []; curWords = 0; }
      cur.push(s); curWords += w;
    }
    if (cur.length) scenes.push(cur.join(' '));
    return scenes.filter(Boolean).map((text, i) => ({ text, emoji: pickEmoji(text, i) }));
  }

  /* ---------- أدوات رسم ---------- */

  function hexA(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapWords(ctx, words, maxWidth) {
    const lines = [];
    let line = [];
    for (const w of words) {
      const test = line.concat(w).join(' ');
      if (line.length && ctx.measureText(test).width > maxWidth) { lines.push(line); line = [w]; }
      else line.push(w);
    }
    if (line.length) lines.push(line);
    return lines;
  }

  function drawBackground(ctx, W, H, pal, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.top); g.addColorStop(1, pal.bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cx = W * (0.5 + 0.16 * Math.sin(t * 0.35));
    const cy = H * (0.34 + 0.04 * Math.cos(t * 0.27));
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.95);
    rg.addColorStop(0, hexA(pal.accent, 0.24));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (let i = 0; i < 9; i++) {
      const seed = i * 137.508;
      const fx = (Math.sin(seed) * 43758.5453) % 1;
      const fy = (Math.cos(seed * 1.7) * 12345.678) % 1;
      const x = W * (0.06 + 0.88 * Math.abs(fx)) + Math.sin(t * 0.5 + i) * W * 0.02;
      let y = H * Math.abs(fy) + Math.cos(t * 0.4 + i * 1.3) * H * 0.01 - ((t * 14 + i * 60) % H);
      if (y < 0) y += H;
      const r = W * (0.006 + 0.012 * Math.abs(fx));
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = hexA(pal.accent, 0.18 + 0.12 * Math.abs(fy));
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOrb(ctx, W, H, pal, t, p) {
    const cx = W / 2;
    const cy = H * 0.35;
    const R = W * 0.27 * (1 + 0.03 * Math.sin(t * 1.2) + 0.03 * p);

    const glow = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.9);
    glow.addColorStop(0, hexA(pal.accent, 0.34));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.9, 0, Math.PI * 2); ctx.fill();

    for (let i = 0; i < 3; i++) {
      const rr = R * (1.12 + 0.2 * i) + Math.sin(t * 1.1 + i) * W * 0.01;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.strokeStyle = hexA(pal.accent, 0.16 - 0.04 * i);
      ctx.lineWidth = Math.max(2, W * 0.0035);
      ctx.stroke();
    }

    for (let i = 0; i < 6; i++) {
      const a = t * 0.55 + i * (Math.PI * 2 / 6);
      const rr = R * 1.22;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92, W * 0.009, 0, Math.PI * 2);
      ctx.fillStyle = hexA(pal.accent, 0.65);
      ctx.fill();
    }

    const core = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    core.addColorStop(0, hexA(pal.accent, 0.22));
    core.addColorStop(1, 'rgba(255,255,255,.05)');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = core; ctx.fill();
    ctx.strokeStyle = hexA(pal.accent, 0.35);
    ctx.lineWidth = Math.max(2, W * 0.004);
    ctx.stroke();
  }

  function drawIcon(ctx, W, H, emoji, t, p, pal) {
    drawOrb(ctx, W, H, pal, t, p);
    const size = Math.round(H * 0.13);
    ctx.save();
    ctx.translate(W / 2, H * 0.35);
    const s = 1 + 0.05 * Math.sin(t * 1.7) + 0.05 * p;
    ctx.scale(s, s);
    ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = size * 0.18;
    ctx.fillText(emoji, 0, 0);
    ctx.restore();
  }

  function drawPhoto(ctx, W, H, img, t, p) {
    const scale = 1.06 + 0.10 * p;
    const iw = img.width, ih = img.height;
    const targetRatio = W / H;
    let sw = iw, sh = ih, sx = 0, sy = 0;
    if (iw / ih > targetRatio) { sw = ih * targetRatio; sx = (iw - sw) / 2; }
    else { sh = iw / targetRatio; sy = (ih - sh) / 2; }
    const w = W * scale, h = H * scale;
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, sx, sy, sw, sh, (W - w) / 2 + Math.sin(t * 0.3) * W * 0.01, (H - h) / 2, w, h);
    ctx.restore();
    const veil = ctx.createLinearGradient(0, H * 0.45, 0, H);
    veil.addColorStop(0, 'rgba(0,0,0,0)');
    veil.addColorStop(1, 'rgba(0,0,0,.72)');
    ctx.fillStyle = veil; ctx.fillRect(0, H * 0.45, W, H * 0.55);
  }

  function drawCaption(ctx, W, H, text, p) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (!words.length) return;
    let fs = Math.round(W * 0.056);
    const maxW = W * 0.84;
    let lines = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      ctx.font = `800 ${fs}px Cairo, system-ui, sans-serif`;
      lines = wrapWords(ctx, words, maxW);
      if (lines.length <= 3) break;
      fs = Math.round(fs * 0.88);
    }
    const lh = Math.round(fs * 1.5);
    const pad = Math.round(fs * 0.62);
    const barH = lines.length * lh + pad * 2;
    const barW = maxW + pad;
    const barX = (W - barW) / 2;
    const barY = H - barH - Math.round(H * 0.05);

    roundRect(ctx, barX, barY, barW, barH, Math.round(fs * 0.5));
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fill();

    const revealed = Math.max(1, Math.ceil(words.length * Math.min(1, p * 1.3)));
    let idx = 0;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    lines.forEach((line, li) => {
      const y = barY + pad + li * lh + lh / 2;
      let x = barX + barW - pad;
      for (const w of line) {
        const width = ctx.measureText(w).width;
        ctx.fillStyle = idx < revealed ? '#ffffff' : 'rgba(255,255,255,.34)';
        ctx.fillText(w, x, y);
        x -= width + fs * 0.26;
        idx++;
      }
    });
  }

  function drawFrame(ctx, W, H, scenes, times, t, total) {
    const i = Math.min(scenes.length - 1, Math.max(0, times.findIndex((s, k) => t >= s && t < s + (scenes[k].dur || 1))));
    const scene = scenes[i];
    const pal = PALETTES[i % PALETTES.length];
    const local = Math.max(0, t - times[i]);
    const p = scene.dur ? Math.min(1, local / scene.dur) : 0;

    drawBackground(ctx, W, H, pal, t);
    if (scene.img) drawPhoto(ctx, W, H, scene.img, t, p);
    else drawIcon(ctx, W, H, scene.emoji, t, p, pal);
    drawCaption(ctx, W, H, scene.text, p);

    // fade at scene start
    if (local < 0.45) {
      ctx.fillStyle = `rgba(0,0,0,${0.75 * (1 - local / 0.45)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // top progress
    const pw = Math.max(0, Math.min(1, t / total)) * W;
    ctx.fillStyle = pal.accent;
    ctx.fillRect(W - pw, 0, pw, Math.max(4, H * 0.004));
  }

  function computeTimes(scenes, total) {
    const weights = scenes.map(s => Math.max(5, s.text.split(/\s+/).length));
    const sum = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    const times = [];
    scenes.forEach((s, i) => {
      times.push(acc);
      s.dur = total * weights[i] / sum;
      acc += s.dur;
    });
    return times;
  }

  function mimeCandidates() {
    return [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
  }

  function pickMime() {
    for (const m of mimeCandidates()) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  // بعض المتصفحات بتقول إن النوع مدعوم وبعدين ترفض إنشاء المسجل، فبنجرب واحد واحد
  function makeRecorder(stream, width) {
    const opts = {
      videoBitsPerSecond: width >= 1080 ? 6000000 : 3500000,
      audioBitsPerSecond: 128000
    };
    let lastErr = null;
    for (const m of mimeCandidates()) {
      if (window.MediaRecorder && !MediaRecorder.isTypeSupported(m)) continue;
      try {
        const rec = new MediaRecorder(stream, Object.assign({ mimeType: m }, opts));
        return { rec, mime: m };
      } catch (e) { lastErr = e; }
    }
    try {
      const rec = new MediaRecorder(stream, opts);
      return { rec, mime: rec.mimeType || 'video/webm' };
    } catch (e) {
      throw new Error('المتصفح ده مش قادر يسجل فيديو (' + (lastErr ? lastErr.message : e.message) + ')');
    }
  }

  async function loadImages(scenes) {
    await Promise.all(scenes.map(s => new Promise(res => {
      if (!s.imageUrl) return res();
      const img = new Image();
      img.onload = () => { s.img = img; res(); };
      img.onerror = () => res();
      img.src = s.imageUrl;
    })));
  }

  async function decodeAudio(blob) {
    const buf = await blob.arrayBuffer();
    const actx = new (window.AudioContext || window.webkitAudioContext)();
    try {
      const audio = await actx.decodeAudioData(buf);
      return audio;
    } finally {
      actx.close();
    }
  }

  async function makeVideo({ scenes, audioBuffer, width, height, canvas, onProgress, fps }) {
    fps = fps || 30;
    const ctx = canvas.getContext('2d');
    canvas.width = width; canvas.height = height;
    const total = audioBuffer ? audioBuffer.duration : scenes.reduce((a, s) => a + Math.max(2.5, s.text.split(/\s+/).length / 2.6), 0);
    const times = computeTimes(scenes, total);

    const actx = new (window.AudioContext || window.webkitAudioContext)();
    await actx.resume();
    const dest = actx.createMediaStreamDestination();
    let src = null;
    if (audioBuffer) {
      src = actx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(dest);
      const g = actx.createGain();
      g.gain.value = 1;
      src.connect(g); g.connect(actx.destination);
    }

    const stream = canvas.captureStream(fps);
    if (audioBuffer) dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const made = makeRecorder(stream, width);
    const rec = made.rec;
    const mime = made.mime;
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const finished = new Promise(resolve => { rec.onstop = () => resolve(); });

    drawFrame(ctx, width, height, scenes, times, 0, total);
    rec.start(500);
    if (src) src.start();
    const t0 = performance.now();

    await new Promise(resolve => {
      function step() {
        const t = (performance.now() - t0) / 1000;
        if (t >= total) { drawFrame(ctx, width, height, scenes, times, total - 0.01, total); resolve(); return; }
        drawFrame(ctx, width, height, scenes, times, t, total);
        if (onProgress) onProgress(t / total);
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });

    await new Promise(r => setTimeout(r, 350));
    rec.stop();
    if (src) { try { src.stop(); } catch (e) {} }
    await finished;
    await actx.close();
    const blob = new Blob(chunks, { type: mime || 'video/webm' });
    return { blob, mime, ext: (mime || '').includes('mp4') ? 'mp4' : 'webm', duration: total };
  }

  return { buildScenes, makeVideo, decodeAudio, loadImages, pickEmoji, pickMime };
})();
