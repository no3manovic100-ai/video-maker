/* providers.js — سكربت وصوت وصور: محلي (بدون مفتاح) أو Google AI */
const Providers = (() => {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta';

  // احتياطي لو اكتشاف الموديلات فشل
  const TEXT_FALLBACKS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'];
  const TTS_FALLBACKS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'];
  const IMAGE_FALLBACKS = ['gemini-nano-banana-2.1', 'gemini-3.1-flash-image', 'gemini-2.5-flash-image'];

  // أصوات Gemini الجاهزة (الوصف بالعربي عشان يختار بسهولة)
  const VOICES = [
    { id: 'Kore', label: 'أنثوي واثق — مناسب للأخبار والشرح' },
    { id: 'Aoede', label: 'أنثوي ناعم — مناسب للقصص والحكي' },
    { id: 'Leda', label: 'أنثوي شاب — حيوي وخفيف' },
    { id: 'Sulafat', label: 'أنثوي دافئ — قريب من المستمع' },
    { id: 'Zephyr', label: 'أنثوي مشرق — سريع ومبهج' },
    { id: 'Charon', label: 'رجولي عميق — ثقة وهدوء' },
    { id: 'Puck', label: 'رجولي حيوي — شبابي ومتحمس' },
    { id: 'Orus', label: 'رجولي واثق — واضح ومباشر' },
    { id: 'Fenrir', label: 'رجولي متحمس — فيه طاقة' },
    { id: 'Enceladus', label: 'رجولي هامس — هادي وغامض' }
  ];

  const STYLES = [
    { id: 'story', label: 'حكواتي دافئ', en: 'warm and engaging storyteller, expressive, varied tone and pace, gentle pauses at punctuation, softer for intimate moments and brighter for exciting ones, natural Egyptian Arabic delivery' },
    { id: 'presenter', label: 'مذيع حيوي', en: 'energetic presenter, upbeat and clear, punchy emphasis on key words, natural Egyptian Arabic delivery' },
    { id: 'calm', label: 'هادي وواثق', en: 'calm, confident and reassuring, measured pace, low intensity, natural Egyptian Arabic delivery' },
    { id: 'suspense', label: 'مشوّق', en: 'suspenseful narrator, hushed and deliberate, building tension, long pauses, natural Egyptian Arabic delivery' },
    { id: 'playful', label: 'مضحك خفيف', en: 'playful and light, smiling voice, quick and bouncy, natural Egyptian Arabic delivery' },
    { id: 'teacher', label: 'شرح تعليمي', en: 'patient teacher explaining step by step, friendly and clear, slight emphasis on key terms, natural Egyptian Arabic delivery' },
    { id: 'sad', label: 'حزين', en: 'sad and reflective, slow, subdued, heavy pauses, natural Egyptian Arabic delivery' },
    { id: 'none', label: 'من غير توجيه (الصوت الطبيعي)', en: '' }
  ];

  // شكل الصور: 3D افتراضي زي أفلام الأنيميشن
  const LOOKS = [
    { id: '3d', label: '3D زي بيكسار', en: 'high-quality 3D animated movie still, Pixar-style 3D render, soft global illumination, rounded shapes, subsurface skin, cinematic lighting, shallow depth of field' },
    { id: 'toon', label: 'كرتون 2D', en: 'flat 2D cartoon illustration, bold clean outlines, flat colors' },
    { id: 'paint', label: 'ألوان مائية', en: 'soft watercolor illustration, textured paper, gentle washes' },
    { id: 'real', label: 'واقعي', en: 'photorealistic, natural light, 50mm lens, shallow depth of field' }
  ];

  const SPEEDS = [
    { id: 'slow', label: 'أبطأ', en: 'speaking slightly slower than normal' },
    { id: 'normal', label: 'عادي', en: '' },
    { id: 'fast', label: 'أسرع', en: 'speaking slightly faster than normal' }
  ];

  function styleText(styleId, speedId) {
    const st = (STYLES.find(x => x.id === styleId) || STYLES[0]).en;
    const sp = (SPEEDS.find(x => x.id === speedId) || SPEEDS[1]).en;
    return [st, sp].filter(Boolean).join(', ');
  }

  const discovered = { text: null, tts: null, image: null, names: [], textList: [], at: 0 };

  const TYPES = {
    info: {
      label: 'معلومة قصيرة',
      img: 'رسم توضيحي بسيط وواضح، ألوان زاهية',
      struct: 'معلومة واحدة صحيحة ومثيرة. أول 3 ثواني أقوى جزء فيها من غير مقدمة ومن غير "هل تعلم"، بعدها التفاصيل، وبعدها أغرب تفصيلة، وآخر 5 ثواني قفلة ذكية تسيب أثر.'
    },
    story: {
      label: 'قصة',
      img: 'رسم كرتوني دافئ',
      struct: 'قصة فيها شخصية ومشكلة من أول ثانية، تصعيد في الوسط، ونهاية مُرضية فيها درس خفيف من غير وعظ.'
    },
    kids: {
      label: 'حدوتة أطفال',
      img: 'رسم كرتوني ملوّن لطيف للأطفال',
      struct: 'حدوتة بسيطة للأطفال: بطل صغير، مشكلة سهلة، حل جميل، وكلام مفهوم للأطفال.'
    },
    series: {
      label: 'مسلسل / حلقات',
      img: 'مشهد سينمائي جذاب',
      struct: 'حلقة من مسلسل: افتتاحية تشد في أول 3 ثواني، حدث رئيسي واحد، وآخر الحلقة نقطة تشويق للحلقة الجاية.'
    },
    explain: {
      label: 'شرح',
      img: 'رسم توضيحي تعليمي بسيط',
      struct: 'شرح واضح لفكرة: السؤال أو المشكلة الأول، بعدين الشرح خطوة خطوة بمثال بسيط، وآخر قفلة تلخّص الفايدة.'
    },
    free: {
      label: 'حر',
      img: 'صورة معبّرة مناسبة للفكرة',
      struct: 'امشي على الفكرة زي ما هي، واختار أنسب شكل ليها (معلومة، قصة، شرح، أو إعلان).'
    }
  };

  const DEFAULT_SECONDS = 60;

  function buildBrief({ type, style, audience, seconds }) {
    const t = TYPES[type] || TYPES.free;
    const secs = Number(seconds) > 0 ? Number(seconds) : DEFAULT_SECONDS;
    const words = Math.max(20, Math.round((secs * 2.2) / 10) * 10);
    const lines = [
      'اكتب سكربت فيديو قصير باللهجة المصرية البسيطة.',
      'الشكل: ' + t.struct,
      `الطول: حوالي ${words} كلمة (فيديو ${secs} ثانية تقريبًا).`,
      'جمل قصيرة سهلة تتقرا بصوت عالي. بدون عناوين ولا شرح ولا رموز ولا إيموجي. اكتب السكربت النهائي بس.'
    ];
    if (style && style.trim()) lines.push('الستايل والنبرة: ' + style.trim());
    if (audience && audience.trim()) lines.push('الجمهور المستهدف: ' + audience.trim());
    return lines.join('\n');
  }

  async function timedFetch(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms || 45000);
    try {
      return await fetch(url, Object.assign({}, opts, { signal: ctrl.signal }));
    } catch (e) {
      if (e.name === 'AbortError') {
        const err = new Error('الاتصال بـ Google اتأخر — جرّب تاني');
        err.network = true;
        throw err;
      }
      const err = new Error('مش قادر أوصل لـ Google — اتأكد من النت (' + (e && e.message ? e.message : e) + ')');
      err.network = true;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function errText(status, body) {
    let msg = '';
    try { msg = JSON.parse(body)?.error?.message || ''; } catch (e) { msg = String(body || '').slice(0, 160); }
    msg = String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 150);
    return `${status}${msg ? ': ' + msg : ''}`;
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
    const r = await timedFetch(`${BASE}/models?key=${encodeURIComponent(apiKey)}&pageSize=1000`, {}, 12000);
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
    discovered.textList = texts.slice(0, 8);
    discovered.names = names;
    discovered.at = Date.now();
    return discovered;
  }

  async function callGemini(model, body, apiKey, ms) {
    const r = await timedFetch(`${BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body)
    }, ms || 25000);
    if (!r.ok) throw new Error(errText(r.status, await r.text()));
    return r.json();
  }

  function textFrom(resp) {
    const parts = resp?.candidates?.[0]?.content?.parts || [];
    return parts.map(p => p.text || '').join('').trim();
  }

  /* ---------- السكربت ---------- */

  async function genScript({ idea, type, style, audience, seconds, apiKey, onProgress }) {
    const attempts = [];
    const t0 = Date.now();
    const DEADLINE = 35000;
    const MODEL_TIMEOUT = 15000;
    const notify = (o) => { try { if (onProgress) onProgress(o); } catch (e) {} };

    if (!apiKey) return { text: localScript(idea, type), local: true, error: 'مفيش مفتاح متسجل', attempts };

    let found = [];
    try {
      notify({ stage: 'list' });
      const d = await discover(apiKey);
      found = (d.textList && d.textList.length ? d.textList : (d.text ? [d.text] : []));
    } catch (e) {
      attempts.push({ model: 'قائمة الموديلات', error: e.message });
      if (e.network) return { text: localScript(idea, type), local: true, error: e.message, attempts };
    }

    const list = [...new Set([...found, ...TEXT_FALLBACKS])].slice(0, 6);
    const prompt = `${buildBrief({ type, style, audience, seconds })}\n\nالفكرة: ${idea}`;
    for (let i = 0; i < list.length; i++) {
      const model = list[i];
      const remaining = DEADLINE - (Date.now() - t0);
      if (remaining < 3000) {
        attempts.push({ model: '—', error: 'خلص الوقت المسموح للتجربة' });
        break;
      }
      notify({ stage: 'model', model, index: i + 1, total: list.length });
      try {
        const j = await callGemini(model, {
          contents: [{ role: 'user', parts: [{ text: prompt }] }]
        }, apiKey, Math.min(MODEL_TIMEOUT, remaining));
        const text = textFrom(j);
        if (!text) throw new Error('رد فاضي');
        return { text, local: false, model, attempts };
      } catch (e) {
        attempts.push({ model, error: e.message });
      }
    }
    return {
      text: localScript(idea, type),
      local: true,
      error: attempts.length ? attempts[attempts.length - 1].error : 'مفيش موديل رد',
      attempts
    };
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
    const open = {
      info: 'خد المعلومة دي: ',
      story: 'الحكاية بتبدأ كده: ',
      kids: 'كان يا ما كان: ',
      series: 'في الحلقة دي: ',
      explain: 'تعالى نفهمها ببساطة: ',
      free: 'تعالى أقولك: '
    }[type] || 'تعالى أقولك: ';
    const close = {
      info: ['والغريب إن التفصيلة دي هي اللي بتغيّر كل حاجة.'],
      story: ['وبعد كل اللي حصل، الحكاية سابت أثر كبير في كل اللي عاشها.'],
      kids: ['وخلصت الحدوتة، وكل واحد فيهم اتعلم حاجة حلوة.'],
      series: ['وده اللي حصل في الحلقة دي، ونشوف في الحلقة الجاية إيه اللي هيحصل.'],
      explain: ['كده الفكرة بقت واضحة، وجربها بنفسك مرة.'],
      free: ['وده كان كل حاجة عندي النهارده.']
    }[type] || ['وده كان كل حاجة عندي النهارده.'];
    return [open + first, ...rest, ...close].join(' ');
  }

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

  function findAudioData(j) {
    const steps = (j && j.steps) || [];
    for (const st of steps) {
      const items = (st && st.content) || [];
      for (const it of items) {
        if (!it || !it.data) continue;
        const mime = it.mime_type || it.mimeType || '';
        const type = String(it.type || '');
        if (/audio/i.test(mime) || /audio/i.test(type)) {
          return { data: it.data, mime: mime || 'audio/wav' };
        }
      }
    }
    const oa = (j && (j.output_audio || j.outputAudio));
    if (oa && oa.data) return { data: oa.data, mime: oa.mime_type || oa.mimeType || 'audio/wav' };
    return null;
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

  async function interactionsVoice({ model, text, style, voice, apiKey, snake }) {
    const content = [{ type: 'text', text }];
    if (style) content[0].annotations = [{ type: 'speech_metadata', style }];
    const body = snake
      ? {
          model,
          input: [{ type: 'user_input', content }],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice }] }
        }
      : {
          model,
          input: [{ type: 'user_input', content }],
          responseFormat: { type: 'audio' },
          generationConfig: { speechConfig: [{ voice }] }
        };
    const r = await timedFetch(`${BASE}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body)
    }, 60000);
    if (!r.ok) throw new Error(errText(r.status, await r.text()));
    const j = await r.json();
    const found = findAudioData(j);
    if (!found) throw new Error('مفيش صوت في الرد');
    return audioBlobFromPart({ inlineData: { mimeType: found.mime, data: found.data } });
  }

  async function genVoice({ text, apiKey, voiceName, style, speed, onProgress }) {
    if (!apiKey) throw new Error('التوليد الصوتي محتاج مفتاح Google من الإعدادات');
    const notify = (o) => { try { if (onProgress) onProgress(o); } catch (e) {} };
    const voice = voiceName || 'Kore';
    const styleStr = styleText(style, speed);

    let models = TTS_FALLBACKS.slice();
    try {
      const d = await discover(apiKey);
      if (d.tts) models.unshift(d.tts);
    } catch (e) { /* هنكمل بالموديلات المعروفة */ }
    models = [...new Set(models)].slice(0, 3);

    const attempts = [];
    const t0 = Date.now();
    const DEADLINE = 120000;

    for (const model of models) {
      for (const snake of [false, true]) {
        if (Date.now() - t0 > DEADLINE) break;
        notify({ model, style: styleStr, voice });
        try {
          return await interactionsVoice({ model, text, style: styleStr, voice, apiKey, snake });
        } catch (e) {
          attempts.push({ model: model + (snake ? ' (snake)' : ''), error: e.message });
        }
      }
    }

    for (const model of models) {
      if (Date.now() - t0 > DEADLINE) break;
      notify({ model, style: '', voice, legacy: true });
      try {
        const j = await callGemini(model, {
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
          }
        }, apiKey, 60000);
        const part = (j?.candidates?.[0]?.content?.parts || []).find(p => p.inlineData);
        if (!part) throw new Error('مفيش صوت رجع من الموديل');
        return audioBlobFromPart(part);
      } catch (e) {
        attempts.push({ model: model + ' (قديم)', error: e.message });
      }
    }
    const err = new Error(attempts.map(a => a.model + ': ' + a.error).join(' | ').slice(0, 300) || 'فشل توليد الصوت');
    err.attempts = attempts;
    throw err;
  }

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

  function imagePrompt(sceneText, type, character, look) {
    const lk = LOOKS.find(x => x.id === look) || LOOKS[0];
    const typeStyle = (TYPES[type] && TYPES[type].img) || TYPES.free.img;
    const who = character && String(character).trim()
      ? `same character in every scene (${String(character).trim()}), `
      : '';
    return `${lk.en}, ${typeStyle}, ${who}no text, no letters, no words in the image, vertical composition: ${sceneText}`;
  }

  // وصف ثابت للشخصيات من السكربت عشان الشكل يفضل واحد في كل المشاهد
  async function characterSheet({ script, type, apiKey }) {
    if (!apiKey) return '';
    const t = TYPES[type] || TYPES.free;
    const prompt = `اقرأ السكربت ده واستخرج وصف بصري ثابت للشخصيات اللي فيه.\n` +
      `اكتب سطر واحد بس بالعربي، فيه: السن التقريبي، لون البشرة، الشعر، الملابس وألوانها، وأي علامة مميزة.\n` +
      `من غير أسماء ومن غير أقواس ومن غير شرح. مثال: "ولد في العاشرة، بشرة قمحية، شعر أسود قصير، قميص أزرق وبنطلون بيج".\n\n` +
      `نوع الفيديو: ${t.label}\nالسكربت:\n${script}`;
    for (const model of [...new Set([discovered.text, ...TEXT_FALLBACKS].filter(Boolean))].slice(0, 3)) {
      try {
        const j = await callGemini(model, { contents: [{ role: 'user', parts: [{ text: prompt }] }] }, apiKey, 25000);
        const text = textFrom(j);
        if (text) return text.replace(/\s+/g, ' ').trim().slice(0, 300);
      } catch (e) { /* نجرب اللي بعده */ }
    }
    return '';
  }

  /* ---------- فحص المفتاح ---------- */

  async function testKey(apiKey) {
    const d = await discover(apiKey, true);
    const out = {
      count: d.names.length,
      text: d.text,
      tts: d.tts,
      image: d.image,
      models: d.names.slice(0, 60)
    };
    try {
      const j = await callGemini(d.text || TEXT_FALLBACKS[0], {
        contents: [{ role: 'user', parts: [{ text: 'اكتب كلمة واحدة: تمام' }] }]
      }, apiKey);
      out.gen = { ok: true, sample: (textFrom(j) || '').slice(0, 20) };
    } catch (e) {
      out.gen = { ok: false, error: e.message };
    }
    return out;
  }

  return { TYPES, buildBrief, VOICES, STYLES, SPEEDS, LOOKS, styleText, genScript, genVoice, genImage, imagePrompt, characterSheet, testKey, localScript, discover };
})();
