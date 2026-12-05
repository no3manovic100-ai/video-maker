/* app.js — واجهة صانع الفيديو */
(() => {
  const $ = id => document.getElementById(id);

  const state = {
    type: 'info',
    script: '',
    audioBlob: null,
    audioBuffer: null,
    audioDuration: 0,
    scenes: [],
    scenesSource: '',
    style: 'code',
    character: '',
    imageByText: {},
    look: read('vm_look') || '3d',
    apiKey: '',
    quality: '720'
  };

  window.addEventListener('error', e => {
    const h = document.getElementById('scriptHint');
    if (h && e && e.message) { h.textContent = 'خطأ في الصفحة: ' + e.message; h.classList.add('err'); }
  });
  window.addEventListener('unhandledrejection', e => {
    const h = document.getElementById('scriptHint');
    const m = e && e.reason && (e.reason.message || e.reason);
    if (h && m) { h.textContent = 'خطأ غير متوقع: ' + String(m).slice(0, 160); h.classList.add('err'); }
  });

  /* ---------- تخزين محلي آمن ---------- */
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------- توست ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 4200);
  }

  function unlock(id) { $(id).classList.remove('locked'); }
  function setBusy(btn, busy, label) {
    if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || 'لحظة…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.disabled = false; }
  }

  /* ---------- الخطوات ---------- */
  function currentScript() { return $('script').value.trim(); }

  function updateStats() {
    const words = currentScript().split(/\s+/).filter(Boolean).length;
    const secs = Math.round(words / 2.6);
    $('scriptStats').textContent = `${words} كلمة — حوالي ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} دقيقة صوت`;
  }

  function refreshScenes() {
    const script = currentScript();
    if (!script) return;
    // لو السكربت ما اتغيرش من آخر مرة، منعيدش تقسيم المشاهد عشان ترتيب المستخدم و صوره يفضلوا زي ما هما
    if (state.scenesSource !== script || !state.scenes.length) {
      state.scenes = Engine.buildScenes(script);
      state.scenesSource = script;
      applyOrder();
      state.scenes.forEach(s => {
        if (!s.imageUrl && state.imageByText[s.text]) s.imageUrl = state.imageByText[s.text];
        if (!s.imageUrl) {
          const saved = read(imgKey(s.text));
          if (saved) { s.imageUrl = saved; state.imageByText[s.text] = saved; }
        }
      });
    }
    if (state.scenes.some(s => s.imageUrl)) Engine.loadImages(state.scenes);
    renderScenes();
  }

  function renderScenes() {
    const list = $('sceneList');
    list.innerHTML = '';
    state.scenes.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'scene';
      const lead = s.imageUrl
        ? `<img class="thumb" src="${s.imageUrl}" alt="مشهد ${i + 1}">`
        : `<span class="emo">${s.emoji}</span>`;
      const regen = state.style === 'ai'
        ? `<button class="regen" data-regen="${i}" type="button">غيّرها</button>`
        : '';
      row.innerHTML = `${lead}<span class="txt">${escapeHtml(s.text)}</span>` +
        `<span class="scene-actions">` +
        `<label class="mini" title="ارفع صورة من الاستوديو">🖼<input class="vh" type="file" accept="image/*" data-upload="${i}"></label>` +
        (s.imageUrl ? `<button class="mini" data-clear="${i}" type="button" title="امسح الصورة">✕</button>` : '') +
        `<button class="mini" data-up="${i}" type="button" title="قدّم المشهد"${i === 0 ? ' disabled' : ''}>↑</button>` +
        `<button class="mini" data-down="${i}" type="button" title="أخّر المشهد"${i === state.scenes.length - 1 ? ' disabled' : ''}>↓</button>` +
        regen + `</span>`;
      list.appendChild(row);
    });
    $('scenesHint').textContent = `${state.scenes.length} مشهد.`;
    if (state.character && $('charSheet').value !== state.character) $('charSheet').value = state.character;
  }

  /* ---------- صور المشاهد من استوديو الموبايل (بتفضل في المتصفح بس) ---------- */
  function imgKey(text) {
    let h = 5381;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'vm_si_' + Math.abs(h).toString(36);
  }

  function applyOrder() {
    const ord = (read('vm_order') || '').split(',').filter(Boolean);
    if (!ord.length || state.scenes.length < 2) return;
    const pos = t => { const i = ord.indexOf(imgKey(t)); return i === -1 ? 9999 : i; };
    state.scenes = state.scenes
      .map((s, i) => ({ s, i }))
      .sort((a, b) => (pos(a.s.text) - pos(b.s.text)) || (a.i - b.i))
      .map(x => x.s);
  }

  function saveSceneImage(text, dataUrl) {
    try { localStorage.setItem(imgKey(text), dataUrl); return true; } catch (e) { return false; }
  }

  function shrinkImage(file, maxSide = 1280, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', quality));
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(e);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('الصورة مش مقروءة')); };
      img.src = url;
    });
  }

  async function useSceneImage(i, file) {
    if (!file) return;
    if (!/^image\//.test(file.type || '')) { toast('اختار صورة من الاستوديو'); return; }
    $('imagesHint').textContent = 'بجهز الصورة…';
    try {
      const dataUrl = await shrinkImage(file);
      const s = state.scenes[i];
      if (!s) return;
      s.imageUrl = dataUrl;
      s.img = null;
      state.imageByText[s.text] = dataUrl;
      const kept = saveSceneImage(s.text, dataUrl);
      await Engine.loadImages(state.scenes);
      renderScenes();
      $('imagesHint').textContent = kept
        ? 'الصورة اتحفظت في متصفحك بس — هتفضل موجودة لو رجعت للصفحة تاني.'
        : 'الصورة اتحطت على المشهد، بس مساحة المتصفح اتملّت فمش هتفضل بعد ما تقفل الصفحة.';
      unlock('step5');
    } catch (e) {
      $('imagesHint').textContent = 'مش قادر أقرا الصورة دي. لو جاية من الآيفون (HEIC) حوّلها JPG أو خد سكرين شوت وارفعها.';
    }
  }

  function clearSceneImage(i) {
    const s = state.scenes[i];
    if (!s) return;
    s.imageUrl = null;
    s.img = null;
    delete state.imageByText[s.text];
    try { localStorage.removeItem(imgKey(s.text)); } catch (e) {}
    renderScenes();
    $('imagesHint').textContent = 'الصورة اتمسحت من المشهد.';
  }

  function moveScene(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= state.scenes.length) return;
    const a = state.scenes;
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    store('vm_order', a.map(s => imgKey(s.text)).join(','));
    renderScenes();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- 1: السكربت ---------- */
  $('typeChips').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.type = b.dataset.type;
    [...$('typeChips').children].forEach(c => c.classList.toggle('active', c === b));
  });

  $('btnGenScript').addEventListener('click', async () => {
    const idea = $('idea').value.trim();
    if (!idea) { toast('اكتب الفكرة الأول'); return; }
    const btn = $('btnGenScript');
    const hint = $('scriptHint');
    hint.classList.remove('err');
    hint.textContent = 'بجهز الطلب…';
    setBusy(btn, true, 'بيكتب…');
    try {
      const work = Providers.genScript({
        idea,
        type: state.type,
        style: $('styleInput').value,
        audience: $('audienceInput').value,
        seconds: $('secondsInput').value,
        apiKey: state.apiKey,
        onProgress: p => {
          if (p.stage === 'list') hint.textContent = 'بجيب موديلات المفتاح…';
          else if (p.stage === 'model') hint.textContent = `بجرب ${p.model} (${p.index}/${p.total})…`;
        }
      });
      const guard = new Promise((_, rej) => setTimeout(() => rej(new Error('مفيش رد من جوجل بعد 50 ثانية — جرّب تاني')), 60000));
      const res = await Promise.race([work, guard]);
      $('script').value = res.text;
      state.script = res.text;
      updateStats(); refreshScenes();
      unlock('step2'); unlock('step3'); unlock('step4'); unlock('step5');
      const hint = $('scriptHint');
      if (!res.local) {
        hint.textContent = `السكربت اتكتب بـ ${res.model}.`;
        hint.classList.remove('err');
      } else if (!state.apiKey) {
        hint.textContent = 'مفيش مفتاح Google متسجل، فالسكربت ده محلي. سجّله من ⚙ الأول وبعدين اضغط ألّف السكربت تاني.';
        hint.classList.add('err');
      } else {
        const rows = (res.attempts || []).map(a => `${a.model} → ${a.error}`);
        hint.innerHTML = 'جوجل مرجعتش سكربت. ده ردّها على كل موديل جربته:<br>' +
          (rows.length ? rows.map(escapeHtml).join('<br>') : escapeHtml(res.error || 'سبب غير معروف')) +
          '<br>السكربت اللي تحت محلي مؤقت.';
        hint.classList.add('err');
      }
      $('step2').scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (state.apiKey && ['story', 'kids', 'series'].includes(state.type)) {
        setStyle('ai');
        $('imagesHint').textContent = 'بجهز وصف الشخصية وبعدها هولّد صور المشاهد…';
        Providers.characterSheet({ script: res.text, type: state.type, apiKey: state.apiKey })
          .then(c => { if (c) { state.character = c; refreshScenes(); } })
          .catch(() => {})
          .then(() => generateAllImages(true));
      } else if (!state.apiKey) {
        $('imagesHint').textContent = 'من غير مفتاح، المشاهد بتترسم بشخصيات كرتونية بسيطة. لو عايز صور أدق سجّل مفتاح Google من ⚙.';
      }
    } catch (err) {
      const msg = (err && err.message) ? err.message : 'حصلت مشكلة غير متوقعة';
      hint.textContent = 'وقفت: ' + msg;
      hint.classList.add('err');
      toast(msg);
    } finally {
      setBusy(btn, false);
    }
  });

  $('btnSkipScript').addEventListener('click', () => {
    unlock('step2'); unlock('step3'); unlock('step4'); unlock('step5');
    $('script').focus();
    $('step2').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('script').addEventListener('input', () => { updateStats(); });
  $('script').addEventListener('blur', () => { refreshScenes(); });

  /* ---------- 3: الصوت ---------- */
  $('audioTabs').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    [...$('audioTabs').children].forEach(c => c.classList.toggle('active', c === b));
    ['record', 'upload', 'tts'].forEach(t => $('panel-' + t).classList.toggle('hidden', t !== b.dataset.tab));
  });

  async function setAudio(blob, name) {
    state.audioBlob = blob;
    $('audioPlayer').src = URL.createObjectURL(blob);
    $('audioResult').classList.remove('hidden');
    try {
      state.audioBuffer = await Engine.decodeAudio(blob);
      state.audioDuration = state.audioBuffer.duration;
      $('audioInfo').textContent = `${name} — المدة ${state.audioDuration.toFixed(1)} ثانية`;
      refreshScenes();
      unlock('step4'); unlock('step5');
    } catch (e) {
      state.audioBuffer = null;
      $('audioInfo').textContent = 'الملف اتحمّل بس المتصفح مش عارف يقراه. جرّب mp3 أو wav.';
    }
  }

  /* تسجيل صوتي بصيغة WAV مضمونة القراءة */
  let recCtx = null, recProc = null, recSource = null, recStream = null, recChunks = [], recTimer = null, recT0 = 0;

  function floatToWav(samples, sampleRate) {
    const len = samples.length;
    const buf = new ArrayBuffer(44 + len * 2);
    const v = new DataView(buf);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); ws(8, 'WAVE');
    ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, len * 2, true);
    let off = 44;
    for (let i = 0; i < len; i++, off += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  $('btnRec').addEventListener('click', async () => {
    const btn = $('btnRec');
    if (recStream) { // stop
      clearInterval(recTimer);
      recProc.disconnect(); recSource.disconnect();
      recStream.getTracks().forEach(t => t.stop());
      const rate = recCtx.sampleRate;
      const total = recChunks.reduce((a, c) => a + c.length, 0);
      const merged = new Float32Array(total);
      let o = 0;
      for (const c of recChunks) { merged.set(c, o); o += c.length; }
      await recCtx.close();
      recCtx = null; recStream = null; recProc = null; recSource = null;
      btn.textContent = '● سجّل';
      btn.classList.remove('recording');
      if (total < rate * 0.5) { toast('التسجيل قصير جدًا'); return; }
      await setAudio(floatToWav(merged, rate), 'تسجيل صوتي');
      return;
    }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      recCtx = new (window.AudioContext || window.webkitAudioContext)();
      recSource = recCtx.createMediaStreamSource(recStream);
      recProc = recCtx.createScriptProcessor(4096, 1, 1);
      recChunks = [];
      recProc.onaudioprocess = e => { recChunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
      recSource.connect(recProc);
      const mute = recCtx.createGain();
      mute.gain.value = 0;
      recProc.connect(mute);
      mute.connect(recCtx.destination);
      recT0 = Date.now();
      btn.textContent = '■ وقف';
      btn.classList.add('recording');
      recTimer = setInterval(() => {
        const s = Math.floor((Date.now() - recT0) / 1000);
        $('recTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      }, 300);
    } catch (e) {
      toast('الميكروفون مش متاح — لازم تسمح للبرنامج يستخدمه');
    }
  });

  $('audioFile').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (f) await setAudio(f, f.name);
  });

  /* ---------- اختيارات الصوت ---------- */
  const PREVIEW_TEXT = 'أهلاً بيك. أنا الصوت ده، واسمعني وأنا بحكي: كان في يوم من الأيام قطة شاطرة، وكانت بتحب تلف البلد كلها.';
  function fillSelect(el, items, current) {
    el.innerHTML = items.map(i => `<option value="${i.id}">${i.label}</option>`).join('');
    if (current) el.value = current;
  }
  function voiceOptions() {
    return { voiceName: $('voiceSelect').value || 'Aoede', style: $('styleSelect').value || 'story', speed: $('speedSelect').value || 'normal' };
  }
  fillSelect($('voiceSelect'), Providers.VOICES, read('vm_voice') || 'Aoede');
  fillSelect($('styleSelect'), Providers.STYLES, read('vm_style') || 'story');
  fillSelect($('speedSelect'), Providers.SPEEDS, read('vm_speed') || 'normal');
  [['voiceSelect', 'vm_voice'], ['styleSelect', 'vm_style'], ['speedSelect', 'vm_speed']].forEach(([id, key]) => {
    $(id).addEventListener('change', () => store(key, $(id).value));
  });

  $('btnPreviewVoice').addEventListener('click', async () => {
    if (!state.apiKey) { toast('التوليد الصوتي محتاج مفتاح Google من الإعدادات'); return; }
    const btn = $('btnPreviewVoice');
    setBusy(btn, true, 'بيجرب…');
    $('ttsHint').textContent = 'بسمّعك الصوت…';
    try {
      const blob = await Providers.genVoice(Object.assign({ text: PREVIEW_TEXT, apiKey: state.apiKey }, voiceOptions()));
      const url = URL.createObjectURL(blob);
      $('audioPlayer').src = url;
      $('audioResult').classList.remove('hidden');
      $('audioPlayer').play().catch(() => {});
      $('ttsHint').textContent = 'ده شكل الصوت والأداء. لو عاجبك اضغط ولّد الصوت.';
    } catch (e) {
      $('ttsHint').textContent = 'مش قادر أولد الصوت: ' + (e.message || '');
      toast('فشل تجربة الصوت');
    } finally {
      setBusy(btn, false);
    }
  });

  $('btnTTS').addEventListener('click', async () => {
    const script = currentScript();
    if (!script) { toast('محتاج سكربت الأول'); return; }
    if (!state.apiKey) { toast('التوليد الصوتي محتاج مفتاح Google من الإعدادات'); return; }
    const btn = $('btnTTS');
    setBusy(btn, true, 'بيولّد الصوت…');
    try {
      const opts = voiceOptions();
      $('ttsHint').textContent = `بيولّد بصوت ${opts.voiceName}…`;
      const blob = await Providers.genVoice(Object.assign({ text: script, apiKey: state.apiKey }, opts, {
        onProgress: p => { $('ttsHint').textContent = `بيولّد بصوت ${p.voice} (${p.model})…`; }
      }));
      await setAudio(blob, 'صوت مولّد');
      $('ttsHint').textContent = 'الصوت جاهز. اسمعه ولو عايز تغيّر الأداء اختار تاني واضغط ولّد الصوت.';
    } catch (e) {
      $('ttsHint').textContent = 'فشل توليد الصوت: ' + (e.message || '');
      toast('فشل توليد الصوت');
    } finally {
      setBusy(btn, false);
    }
  });

  /* ---------- 4: المشاهد ---------- */
  $('styleChips').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.style = b.dataset.style;
    [...$('styleChips').children].forEach(c => c.classList.toggle('active', c === b));
    $('btnGenImages').classList.toggle('hidden', state.style !== 'ai');
    $('charWrap').classList.toggle('hidden', state.style !== 'ai');
    refreshScenes();
  });

  $('btnBuildScenes').addEventListener('click', () => { refreshScenes(); toast('اتقسمت من جديد'); });

  [...$('lookChips').children].forEach(c => c.classList.toggle('active', c.dataset.look === state.look));
  Engine.setLook(state.look);
  $('lookChips').addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.look = b.dataset.look;
    store('vm_look', state.look);
    Engine.setLook(state.look);
    [...$('lookChips').children].forEach(c => c.classList.toggle('active', c === b));
  });

  function setStyle(style) {
    state.style = style;
    [...$('styleChips').children].forEach(c => c.classList.toggle('active', c.dataset.style === style));
    $('btnGenImages').classList.toggle('hidden', style !== 'ai');
    $('charWrap').classList.toggle('hidden', style !== 'ai');
  }

  async function sceneImage(i) {
    const url = await Providers.genImage({
      prompt: Providers.imagePrompt(state.scenes[i].text, state.type, state.character, state.look),
      apiKey: state.apiKey
    });
    state.scenes[i].imageUrl = url;
    state.imageByText[state.scenes[i].text] = url;
    return url;
  }

  async function generateAllImages(auto) {
    if (!state.apiKey) { if (!auto) toast('توليد الصور محتاج مفتاح Google من الإعدادات'); return; }
    setStyle('ai');
    const btn = $('btnGenImages');
    setBusy(btn, true, 'بيولّد الصور…');
    try {
      for (let i = 0; i < state.scenes.length; i++) {
        $('imagesHint').textContent = `بيولّد صورة ${i + 1} من ${state.scenes.length}…`;
        await sceneImage(i);
        await Engine.loadImages(state.scenes);
        refreshScenes();
      }
      $('imagesHint').textContent = 'الصور جاهزة. لو مش عاجبك أي مشهد اضغط "غيّرها" جنبه.';
      unlock('step5');
    } catch (e) {
      $('imagesHint').textContent = 'توليد الصور وقف: ' + (e.message || '');
    } finally {
      setBusy(btn, false);
    }
  }

  $('sceneList').addEventListener('click', async e => {
    const up = e.target.closest('[data-up]');
    if (up) { moveScene(Number(up.dataset.up), -1); return; }
    const down = e.target.closest('[data-down]');
    if (down) { moveScene(Number(down.dataset.down), 1); return; }
    const clr = e.target.closest('[data-clear]');
    if (clr) { clearSceneImage(Number(clr.dataset.clear)); return; }
    const b = e.target.closest('[data-regen]');
    if (!b) return;
    const i = Number(b.dataset.regen);
    if (!state.apiKey) { toast('توليد الصور محتاج مفتاح Google'); return; }
    setBusy(b, true, '…');
    $('imagesHint').textContent = `بيغيّر صورة مشهد ${i + 1}…`;
    try {
      state.scenes[i].imageUrl = null;
      await sceneImage(i);
      await Engine.loadImages(state.scenes);
      refreshScenes();
      $('imagesHint').textContent = 'اتغيرت.';
    } catch (err) {
      $('imagesHint').textContent = 'مش قادر أغيّر الصورة: ' + (err.message || '');
    } finally {
      setBusy(b, false);
    }
  });

  $('sceneList').addEventListener('change', e => {
    const inp = e.target.closest('[data-upload]');
    if (!inp) return;
    const i = Number(inp.dataset.upload);
    const file = inp.files && inp.files[0];
    inp.value = '';
    if (file) useSceneImage(i, file);
  });

  $('charSheet').addEventListener('input', () => { state.character = $('charSheet').value; });

  $('btnGenImages').addEventListener('click', () => { generateAllImages(false); });

  /* ---------- 5: التصدير ---------- */
  $('quality').addEventListener('change', e => { state.quality = e.target.value; });

  $('btnRender').addEventListener('click', async () => {
    const script = currentScript();
    if (!script) { toast('محتاج سكربت الأول'); return; }
    if (!state.scenes.length || state.scenesSource !== script) refreshScenes();
    if (state.scenes.some(s => s.imageUrl)) await Engine.loadImages(state.scenes);

    const btn = $('btnRender');
    setBusy(btn, true, 'بيصنع الفيديو…');
    $('progressWrap').classList.remove('hidden');
    $('canvasWrap').classList.remove('hidden');
    $('resultWrap').classList.add('hidden');
    $('progressBar').style.width = '0%';

    const W = state.quality === '1080' ? 1080 : 720;
    const H = state.quality === '1080' ? 1920 : 1280;

    try {
      const res = await Engine.makeVideo({
        scenes: state.scenes,
        audioBuffer: state.audioBuffer,
        width: W, height: H,
        canvas: $('preview'),
        onProgress: p => {
          $('progressBar').style.width = Math.round(p * 100) + '%';
          $('progressText').textContent = `بيتصنع… ${Math.round(p * 100)}%`;
        }
      });
      const url = URL.createObjectURL(res.blob);
      $('resultVideo').src = url;
      const link = $('downloadLink');
      link.href = url;
      link.download = `video-${Date.now()}.${res.ext}`;
      $('resultInfo').textContent =
        `المدة ${res.duration.toFixed(1)} ثانية — صيغة ${res.ext}` +
        (res.ext === 'webm' ? ' (المتصفح ده مش بيدعم mp4، لو محتاج mp4 جرّب من كروم على الكمبيوتر)' : '');
      $('resultWrap').classList.remove('hidden');
      $('progressText').textContent = 'خلص ✅';
      toast('الفيديو جاهز');
      $('resultWrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      toast(e.message || 'فشل تصنيع الفيديو');
      $('progressText').textContent = 'حصلت مشكلة: ' + (e.message || 'حاول تاني');
    } finally {
      setBusy(btn, false);
    }
  });

  /* ---------- الإعدادات ---------- */
  $('btnSettings').addEventListener('click', () => {
    $('apiKeyInput').value = state.apiKey;
    $('settingsModal').classList.remove('hidden');
  });
  $('btnCloseSettings').addEventListener('click', () => $('settingsModal').classList.add('hidden'));

  function applyKey(k) {
    state.apiKey = (k || '').trim();
    try {
      if (state.apiKey) localStorage.setItem('vm_api_key', state.apiKey);
      else localStorage.removeItem('vm_api_key');
    } catch (e) {}
    const badge = $('modeBadge');
    badge.textContent = state.apiKey ? 'Google متصل' : 'بدون مفتاح';
    badge.classList.toggle('on', !!state.apiKey);
    $('ttsHint').textContent = state.apiKey
      ? 'هيولّد الصوت من السكربت الحالي.'
      : 'التوليد الصوتي محتاج مفتاح Google من الإعدادات.';
  }

  $('btnSaveKey').addEventListener('click', () => {
    applyKey($('apiKeyInput').value);
    $('settingsModal').classList.add('hidden');
    const hint = $('scriptHint');
    if (state.apiKey) {
      hint.textContent = 'المفتاح اتسجل — اضغط "ألّف السكربت" تاني عشان يكتبه جوجل.';
      hint.classList.remove('err');
    } else {
      hint.textContent = '';
    }
    toast(state.apiKey ? 'المفتاح اتحفظ على الجهاز ده' : 'شغال بدون مفتاح');
  });

  $('btnForgetKey').addEventListener('click', () => {
    applyKey('');
    $('apiKeyInput').value = '';
    $('keyStatus').textContent = 'المفتاح اتمسح من المتصفح. مش هيتستخدم تاني لحد ما تكتبه من جديد.';
    toast('المفتاح اتمسح من الجهاز');
  });

  $('btnTestKey').addEventListener('click', async () => {
    const k = $('apiKeyInput').value.trim();
    if (!k) { $('keyStatus').textContent = 'اكتب المفتاح الأول'; return; }
    $('keyStatus').textContent = 'بيفحص…';
    try {
      const r = await Providers.testKey(k);
      const g = r.gen || {};
      $('keyStatus').textContent = g.ok
        ? `المفتاح شغال (${r.count} موديل) والكتابة شغالة بـ ${r.text}. صوت: ${r.tts || 'مش متاح'} — صور: ${r.image || 'مش متاح'}`
        : `المفتاح مقروء (${r.count} موديل) بس الكتابة مش شغالة: ${g.error || 'سبب غير معروف'}`;
    } catch (e) {
      $('keyStatus').textContent = e.message || 'المفتاح مش شغال';
    }
  });

  /* ---------- إقلاع ---------- */
  const savedKey = read('vm_api_key');
  if (savedKey) applyKey(savedKey);
  updateStats();
})();
