/* providers.js — سكربت وصوت وصور: محلي (بدون مفتاح) أو Google AI */
const Providers = (() => {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta';

  // احتياطي لو اكتشاف الموديلات فشل
  const TEXT_FALLBACKS = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.0-flash'];
  const TTS_FALLBACKS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'];
  const IMAGE_FALLBACKS = ['gemini-nano-banana-2.1', 'gemini-3.1-flash-image', 'gemini-2.5-flash-image'];

  const discovered = { text: null, tts: null, image: null, names: [], at: 0 };

  const TYPES = {
    fact: {
      label: 'معلومة في دقيقة',
      brief: `اكتب سكربت فيديو "معلومة في دقيقة".
القواعد:
- معلومة واحدة بس، صحيحة ومثيرة.
- اللهجة المصرية البسيطة، جمل قصيرة سهلة تتقرا بصوت عالي.
- أول 3 ثواني: أقوى جزء في المعلومة، من غير أي مقدمة ومن غير "هل تعلم".
- بعدها المعلومة نفسها في حدود 40 ثانية.
- بعدها أغرب تفصيلة في حدود 10 ثواني.
- آخر 5 ثواني: قفلة ذكية تسيب أثر.
- الطول من 110 لـ 130 كلمة.
- اكتب السكربت النهائي بس، بدون عناوين ولا شرح ولا رموز.`
    },
    story: {
      label: 'حدوتة',
      brief: `اكتب سكربت حدوتة قصيرة للأطفال أو للكبار حسب الفكرة.
القواعد:
- بداية تشد في أول 3 ثواني، فيها شخصية ومشكلة.
- وسط فيه تصعيد وأحداث واضحة.
- نهاية مُرضية فيها درس خفيف من غير وعظ.
- اللهجة المصرية البسيطة، جمل قصيرة.
- الطول من 120 لـ 170 كلمة.
- اكتب السكربت النهائي بس، بدون عناوين ولا شرح.`
    },
    mystery: {
      label: 'ملفات المجهول',
      brief: `اكتب سكربت فيديو "ملفات المجهول" — قصة غامضة حقيقية أو لغز محيّر.
القواعد:
- افتتاحية في أول 3 ثواني بزرع السؤال المحيّر.
- سرد المشهد والتفاصيل الغريبة بترتيب زمني واضح.
- اعرض الاحتمالات والتفسيرات المعروفة بدون جزم.
- اقفل بسؤال مفتوح يخلّي المشاهد يفكر.
- اللهجة المصرية البسيطة، جمل قصيرة، نبرة هادئة ومشوّقة.
- الطول من 120 لـ 160 كلمة.
- اكتب السكربت النهائي بس، بدون عناوين ولا شرح.`
    }
  };

  async function timedFetch(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 45000);
    try {
      return await fetch(url, Object.assign({}, opts, { signal: ctrl.signal }));
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('الاتصال بـ Google اتأخر — جرّب تاني أو كمل بدون مفتاح');
      throw new Error('مش قادر أوصل لـ Google — اتأكد من النت');
    } finally {
      clearTimeout(timer);
    }
  }

  function errText(status, body) {
    let msg = '';
    try { msg = JSON.parse(body)?.error?.message || ''; } catch (e) { msg = String(body || '').slice(0, 200); }
    return `Google رجّع خطأ ${status}${msg ? ': ' + msg : ''}`;
  }

  /* ---------- اكتشاف الموديلات المتاحة للمفتاح ---------- */

  function versionScore(name) {
    const m = /^gemini-(\d+(?:\.\d+)?)/.exec(name);
    const v = m ? parseFloat(m[1]) : 0;
    let s = v * 100;
    if (/flash-lite/.test(name)) s += 5;
    else if (/flash/.test(name)) s += 20;
    else if (/pro/.test(name)) s += 10;
    if (/preview|exp/.test(name)) s -= 8;
    if (/thinking/.test(name)) s -= 4;
    return s;
  }

  async function discover(apiKey, force) {
    if (!force && discovered.text && Date.now() - discovered.at < 30 * 60 * 1000) return discovered;
    const r = await timedFetch(`${BASE}/models?key=${encodeURIComponent(apiKey)}&pageSize=1000`, {}, 20000);
    if (!r.ok) throw new Error(errText(r.status, await r.text()));
    const j = await r.json();
    const models = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'));
    const names = models.map(m => (m.name || '').replace('models/', '')).filter(Boolean);
    const texts = names.filter(n => /^gemini-[\d.]+-(flash|pro)/.test(n) && !/tts|image|live|audio|embedding/i.test(n));
    texts.sort((a, b) => versionScore(b) - versionScore(a));
    const tts = names.filter(n => /tts/i.test(n)).sort((a, b) => versionScore(b) - versionScore(a))[0] || null;
    const imgs = names.filter(n => /image|banana/i.test(n));
    discovered.text = texts[0] || null;
    discovered.tts = tts;
    discovered.image = imgs[0] || null;
    discovered.names = names;
    discovered.at = Date.now();
    return discovered;
  }

  async function callGemini(model, body, apiKey) {
    const r = await timedFetch(`${BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, 90000);
    if (!r.ok) throw new Error(errText(r.status, await r.text()));
    return r.json();
  }

  function textFrom(resp) {
    const parts = resp?.candidates?.[0]?.content?.parts || [];
    return parts.map(p => p.text || '').join('').trim();
  }

  /* ---------- السكربت ---------- */

  async function genScript({ idea, type, apiKey }) {
    const t = TYPES[type] || TYPES.fact;
    if (!apiKey) return { text: localScript(idea, type), local: true };
    let models = TEXT_FALLBACKS.slice();
    try {
      const d = await discover(apiKey);
      if (d.text) models.unshift(d.text);
    } catch (e) {
      return { text: localScript(idea, type), local: true, error: e.message };
    }

    const prompt = `${t.brief}\n\nالفكرة: ${idea}`;
    let lastErr;
    for (const model of [...new Set(models)]) {
      try {
        const j = await callGemini(model, {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.9 }
        }, apiKey);
        const text = textFrom(j);
        if (!text) throw new Error('رد فاضي من الموديل');
        return { text, local: false, model };
      } catch (e) { lastErr = e; }
    }
    return { text: localScript(idea, type), local: true, error: lastErr ? lastErr.message : '' };
  }

  function splitSentences(text) {
    return String(text || '')
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!؟?…])\s+/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  function localScript(idea, type) {
    const clean = String(idea || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '';
    const sents = splitSentences(clean);
    const first = sents[0] || clean;
    const rest = sents.slice(1);
    if (type === 'story') {
      return [
        `تخيل معايا الحكاية دي: ${first}`,
        ...rest,
        'وبعد كل اللي حصل، الحكاية سابت أثر كبير في كل اللي عاشها.',
        'وده اللي خلّى الناس تفضل تحكيها لحد دلوقتي.'
      ].join(' ');
    }
    if (type === 'mystery') {
      return [
        `فيه حاجة غريبة حصلت ومحدش عارف تفسيرها لحد النهارده: ${first}`,
        ...rest,
        'الملف اتقفل، لكن الأسئلة لسه مفتوحة.',
        'والسؤال اللي محدش رد عليه: إيه اللي حصل فعلًا؟'
      ].join(' ');
    }
    return [
      `خد المعلومة دي: ${first}`,
      ...rest,
      'والغريب إن التفصيلة دي هي اللي بتغيّر كل حاجة.',
      'سبحان اللي خلق وأبدع.'
    ].join(' ');
  }

  /* ---------- الصوت ---------- */

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function writeStr(view, off, s) { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); }

  function pcmToWav(bytes, sampleRate) {
    const dataLen = bytes.length;
    const buf = new ArrayBuffer(44 + dataLen);
    const v = new DataView(buf);
    writeStr(v, 0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); writeStr(v, 8, 'WAVE');
    writeStr(v, 12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    writeStr(v, 36, 'data'); v.setUint32(40, dataLen, true);
    new Uint8Array(buf, 44).set(bytes);
    return new Blob([buf], { type: 'audio/wav' });
  }

  function rateFromMime(mime) {
    const m = /rate=(\d+)/i.exec(mime || '');
    return m ? parseInt(m[1], 10) : 24000;
  }

  function audioBlobFromPart(part) {
    const mime = (part.inlineData.mimeType || '').toLowerCase();
    const bytes = b64ToBytes(part.inlineData.data);
    if (mime.includes('wav') || mime.includes('mpeg') || mime.includes('mp3')) {
      return new Blob([bytes], { type: mime.includes('wav') ? 'audio/wav' : 'audio/mpeg' });
    }
    if (mime.includes('l16') || mime.includes('pcm')) {
      return pcmToWav(bytes, rateFromMime(mime));
    }
    // مش معروف: لو أول 4 بايت RIFF يبقى wav جاهز
    if (bytes.length > 4 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      return new Blob([bytes], { type: 'audio/wav' });
    }
    return pcmToWav(bytes, 24000);
  }

  async function genVoice({ text, apiKey, voiceName }) {
    if (!apiKey) throw new Error('التوليد الصوتي محتاج مفتاح Google من الإعدادات');
    let models = TTS_FALLBACKS.slice();
    try {
      const d = await discover(apiKey);
      if (d.tts) models.unshift(d.tts);
    } catch (e) { throw new Error(e.message); }

    const body = {
      contents: [{ parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName || 'Charon' } } }
      }
    };
    let lastErr;
    for (const model of [...new Set(models)]) {
      try {
        const j = await callGemini(model, body, apiKey);
        const part = (j?.candidates?.[0]?.content?.parts || []).find(p => p.inlineData);
        if (!part) throw new Error('مفيش صوت رجع من الموديل');
        return audioBlobFromPart(part);
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  /* ---------- الصور ---------- */

  function imagePartFrom(j) {
    const parts = j?.candidates?.[0]?.content?.parts || [];
    const p = parts.find(x => x.inlineData && /image/.test(x.inlineData.mimeType || ''));
    if (p) return p.inlineData;
    // احتمال إن الرد جاي من واجهة interactions
    const steps = j?.steps || j?.output || [];
    const flat = JSON.stringify(steps);
    const m = /"data"\s*:\s*"([A-Za-z0-9+/=]{200,})"/.exec(flat);
    if (m) return { data: m[1], mimeType: 'image/png' };
    return null;
  }

  async function genImage({ prompt, apiKey }) {
    if (!apiKey) throw new Error('توليد الصور محتاج مفتاح Google من الإعدادات');
    let models = IMAGE_FALLBACKS.slice();
    try {
      const d = await discover(apiKey);
      if (d.image) models.unshift(d.image);
    } catch (e) { throw new Error(e.message); }

    let lastErr;
    for (const model of [...new Set(models)]) {
      // المحاولة 1: generateContent
      try {
        const j = await callGemini(model, {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ['IMAGE'] }
        }, apiKey);
        const part = imagePartFrom(j);
        if (part) return `data:${part.mimeType || 'image/png'};base64,${part.data}`;
        throw new Error('مفيش صورة رجعت');
      } catch (e) { lastErr = e; }

      // المحاولة 2: Interactions API
      try {
        const r = await timedFetch(`${BASE}/interactions?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, input: prompt })
        }, 90000);
        if (r.ok) {
          const j = await r.json();
          const part = imagePartFrom(j);
          if (part) return `data:${part.mimeType || 'image/png'};base64,${part.data}`;
        }
      } catch (e) { /* نجرب الموديل اللي بعده */ }
    }
    throw lastErr || new Error('توليد الصور مش متاح على المفتاح ده');
  }

  function imagePrompt(sceneText, type) {
    const style = type === 'story'
      ? 'رسم كرتوني دافئ للأطفال'
      : type === 'mystery'
        ? 'مشهد سينمائي غامض، إضاءة خافتة، ظلال قوية'
        : 'رسم توضيحي بسيط وواضح، ألوان زاهية';
    return `${style}، بدون أي كتابة أو حروف أو نصوص داخل الصورة، تفاصيل بسيطة، تكوين عمودي: ${sceneText}`;
  }

  /* ---------- فحص المفتاح ---------- */

  async function testKey(apiKey) {
    const d = await discover(apiKey, true);
    return {
      count: d.names.length,
      text: d.text,
      tts: d.tts,
      image: d.image,
      models: d.names.slice(0, 60)
    };
  }

  return { TYPES, genScript, genVoice, genImage, imagePrompt, testKey, localScript, discover };
})();
