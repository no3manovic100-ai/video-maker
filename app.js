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
    state.scenes = Engine.buildScenes(script);
    state.scenesSource = script;
    const list = $('sceneList');
    list.innerHTML = '';
    state.scenes.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'scene';
      row.innerHTML = `<span class="emo">${s.img ? '🖼' : s.emoji}</span><span class="txt">${escapeHtml(s.text)}</span>`;
      list.appendChild(row);
    });
    $('scenesHint').textContent = `${state.scenes.length} مشهد.`;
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

  $('btnTTS').addEventListener('click', async () => {
    const script = currentScript();
    if (!script) { toast('محتاج سكربت الأول'); return; }
    if (!state.apiKey) { toast('التوليد الصوتي محتاج مفتاح Google من الإعدادات'); return; }
    const btn = $('btnTTS');
    setBusy(btn, true, 'بيولّد الصوت…');
    try {
      const blob = await Providers.genVoice({ text: script, apiKey: state.apiKey });
      await setAudio(blob, 'صوت مولّد');
    } catch (e) {
      toast(e.message || 'فشل توليد الصوت');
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
  });

  $('btnBuildScenes').addEventListener('click', () => { refreshScenes(); toast('اتقسمت من جديد'); });

  $('btnGenImages').addEventListener('click', async () => {
    if (!state.apiKey) { toast('توليد الصور محتاج مفتاح Google من الإعدادات'); return; }
    refreshScenes();
    const btn = $('btnGenImages');
    setBusy(btn, true, 'بيولّد الصور…');
    try {
      for (let i = 0; i < state.scenes.length; i++) {
        $('imagesHint').textContent = `بيولّد صورة ${i + 1} من ${state.scenes.length}…`;
        const url = await Providers.genImage({
          prompt: Providers.imagePrompt(state.scenes[i].text, state.type),
          apiKey: state.apiKey
        });
        state.scenes[i].imageUrl = url;
      }
      await Engine.loadImages(state.scenes);
      refreshScenes();
      $('imagesHint').textContent = 'الصور جاهزة.';
      unlock('step5');
    } catch (e) {
      $('imagesHint').textContent = e.message || 'فشل توليد الصور';
    } finally {
      setBusy(btn, false);
    }
  });

  /* ---------- 5: التصدير ---------- */
  $('quality').addEventListener('change', e => { state.quality = e.target.value; });

  $('btnRender').addEventListener('click', async () => {
    const script = currentScript();
    if (!script) { toast('محتاج سكربت الأول'); return; }
    if (!state.scenes.length || state.scenesSource !== script) refreshScenes();
    if (state.style === 'ai') await Engine.loadImages(state.scenes);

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
    state.apiKey = k.trim();
    store('vm_api_key', state.apiKey);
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
