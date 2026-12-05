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

  const SKIN = ['#f3c9a6', '#e6b48f', '#c98a62', '#a86a45', '#8a5232'];
  const HAIR = ['#241a13', '#4a2c1a', '#121212', '#6b4a2b', '#3a2a4a'];
  const SHIRT = ['#4fd1c5', '#f6ad55', '#9f7aea', '#63b3ed', '#f687b3', '#68d391'];

  function hashRnd(seed, n) {
    const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return Math.abs(x - Math.floor(x));
  }

  // شخصية مرسومة بسيطة: راس وجسم وإيدين ورجلين، بحركة خفيفة
  function drawCharacter(ctx, W, H, pal, t, p, seed) {
    const skin = SKIN[Math.floor(hashRnd(seed, 1) * SKIN.length)];
    const hair = HAIR[Math.floor(hashRnd(seed, 2) * HAIR.length)];
    const shirt = SHIRT[Math.floor(hashRnd(seed, 3) * SHIRT.length)];
    const longHair = hashRnd(seed, 4) > 0.45;
    const cx = W / 2 + Math.sin(t * 0.6 + seed) * W * 0.012;
    const baseY = H * 0.68;
    const headR = H * 0.085;
    const bob = Math.sin(t * 2.1 + seed) * H * 0.006;
    const headY = baseY - H * 0.30 + bob;

    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.ellipse(cx, baseY + H * 0.02, headR * 1.9, headR * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.restore();

    // رجلين
    ctx.strokeStyle = '#2b2b3a'; ctx.lineWidth = headR * 0.42; ctx.lineCap = 'round';
    const swing = Math.sin(t * 1.6 + seed) * headR * 0.12;
    ctx.beginPath(); ctx.moveTo(cx - headR * 0.35, baseY - H * 0.10); ctx.lineTo(cx - headR * 0.45 + swing, baseY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + headR * 0.35, baseY - H * 0.10); ctx.lineTo(cx + headR * 0.45 - swing, baseY); ctx.stroke();

    // جسم
    const bodyTop = headY + headR * 1.1;
    const bodyH = (baseY - H * 0.10) - bodyTop;
    ctx.fillStyle = shirt;
    roundRect(ctx, cx - headR * 0.95, bodyTop, headR * 1.9, bodyH, headR * 0.5); ctx.fill();

    // إيدين
    ctx.strokeStyle = skin; ctx.lineWidth = headR * 0.32;
    const wave = Math.sin(t * 2.4 + seed) * headR * 0.5;
    ctx.beginPath(); ctx.moveTo(cx - headR * 0.95, bodyTop + bodyH * 0.18); ctx.lineTo(cx - headR * 1.5, bodyTop + bodyH * 0.55 + wave * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + headR * 0.95, bodyTop + bodyH * 0.18); ctx.lineTo(cx + headR * 1.5, bodyTop + bodyH * 0.55 - wave); ctx.stroke();

    // شعر ورا الراس
    if (longHair) {
      ctx.fillStyle = hair;
      roundRect(ctx, cx - headR * 1.08, headY - headR * 0.2, headR * 0.4, headR * 1.9, headR * 0.2); ctx.fill();
      roundRect(ctx, cx + headR * 0.68, headY - headR * 0.2, headR * 0.4, headR * 1.9, headR * 0.2); ctx.fill();
    }

    // راس
    ctx.beginPath(); ctx.arc(cx, headY, headR, 0, Math.PI * 2); ctx.fillStyle = skin; ctx.fill();

    // شعر فوق (غرة قصيرة فوق العينين)
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.58, headR * 1.03, headR * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!longHair) {
      ctx.beginPath();
      ctx.ellipse(cx - headR * 0.95, headY - headR * 0.05, headR * 0.22, headR * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + headR * 0.95, headY - headR * 0.05, headR * 0.22, headR * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // عينين + رمشة
    const blink = Math.sin(t * 2.7 + seed * 2) > 0.96 ? 0.12 : 1;
    ctx.fillStyle = '#20202a';
    ctx.beginPath(); ctx.ellipse(cx - headR * 0.33, headY - headR * 0.04, headR * 0.1, headR * 0.13 * blink, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + headR * 0.33, headY - headR * 0.04, headR * 0.1, headR * 0.13 * blink, 0, 0, Math.PI * 2); ctx.fill();

    // ابتسامة وخدود
    ctx.strokeStyle = '#8a4a3a'; ctx.lineWidth = headR * 0.09;
    ctx.beginPath(); ctx.arc(cx, headY + headR * 0.16, headR * 0.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(240,120,120,.32)';
    ctx.beginPath(); ctx.arc(cx - headR * 0.6, headY + headR * 0.2, headR * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + headR * 0.6, headY + headR * 0.2, headR * 0.15, 0, Math.PI * 2); ctx.fill();
  }

  // شارة صغيرة فيها الإيموجي كدلالة على موضوع المشهد
  function drawPropBadge(ctx, W, H, emoji, t, seed) {
    if (!emoji) return;
    const r = H * 0.052;
    const x = W * 0.74 + Math.cos(t * 0.8 + seed) * W * 0.04;
    const y = H * 0.24 + Math.sin(t * 0.9 + seed) * H * 0.015;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    ctx.font = `${Math.round(r * 1.5)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, x, y);
    ctx.restore();
  }

  /* ---------- 3D (three.js من CDN، مع رجوع للمرسوم لو مش متاح) ---------- */
  let threePromise = null;
  const three3d = { ready: false, seed: null, char: null };
  let lookMode = '3d';
  function setLook(l) { lookMode = l || '3d'; }

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (!threePromise) {
      threePromise = new Promise((res, rej) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/three@0.150.1/build/three.min.js';
        sc.async = true;
        sc.onload = () => (window.THREE ? res(window.THREE) : rej(new Error('three مش موجود')));
        sc.onerror = () => rej(new Error('مش قادر أحمّل three'));
        document.head.appendChild(sc);
      });
    }
    return threePromise;
  }

  async function prepare3D(W, H) {
    if (three3d.ready) return three3d;
    const THREE = await loadThree();
    const scale = 0.75;
    const cw = Math.round(W * scale), ch = Math.round(H * scale);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(cw, ch, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, cw / ch, 0.1, 100);
    camera.position.set(0, 0.55, 4.6);

    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x2a2438, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.25);
    key.position.set(2.2, 3.4, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 12;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8fb7ff, 0.55);
    rim.position.set(-2.4, 1.6, -2.2);
    scene.add(rim);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShadowMaterial({ opacity: 0.32 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.95;
    ground.receiveShadow = true;
    scene.add(ground);

    three3d.THREE = THREE; three3d.renderer = renderer; three3d.scene = scene;
    three3d.camera = camera; three3d.canvas = renderer.domElement;
    three3d.ready = true;
    return three3d;
  }

  function makeCharacter3D(THREE, seed) {
    const g = new THREE.Group();
    const pick = (arr, n) => new THREE.Color(arr[Math.floor(hashRnd(seed, n) * arr.length)]);
    const mat = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.04 });
    const skinMat = mat(pick(SKIN, 1), 0.72);
    const hairMat = mat(pick(HAIR, 2), 0.5);
    const shirtMat = mat(pick(SHIRT, 3), 0.62);
    const pantsMat = mat(new THREE.Color('#2b2f45'), 0.8);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 32), skinMat);
    head.position.y = 0.62; head.castShadow = true;
    g.add(head);

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.447, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.40), hairMat);
    hair.position.y = 0.66; hair.castShadow = true;
    g.add(hair);

    const eyeMat = mat(new THREE.Color('#141420'), 0.25);
    const eyeGeo = new THREE.SphereGeometry(0.062, 16, 16);
    const e1 = new THREE.Mesh(eyeGeo, eyeMat); e1.position.set(-0.145, 0.60, 0.365);
    const e2 = new THREE.Mesh(eyeGeo, eyeMat); e2.position.set(0.145, 0.60, 0.365);
    g.add(e1); g.add(e2);

    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 24, Math.PI), mat(new THREE.Color('#7a3b2e'), 0.5));
    smile.position.set(0, 0.48, 0.36);
    smile.rotation.z = Math.PI;
    g.add(smile);

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.36, 12, 24), shirtMat);
    body.position.y = 0.02; body.castShadow = true;
    g.add(body);

    const armGeo = new THREE.CapsuleGeometry(0.078, 0.34, 8, 16);
    const mkArm = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.26, 0);
      const arm = new THREE.Mesh(armGeo, skinMat);
      arm.position.y = -0.24; arm.castShadow = true;
      pivot.add(arm);
      g.add(pivot);
      return pivot;
    };
    const armL = mkArm(-0.36), armR = mkArm(0.36);
    armL.rotation.z = 0.18; armR.rotation.z = -0.18;

    const legGeo = new THREE.CapsuleGeometry(0.095, 0.28, 8, 16);
    const legL = new THREE.Mesh(legGeo, pantsMat); legL.position.set(-0.14, -0.46, 0); legL.castShadow = true;
    const legR = new THREE.Mesh(legGeo, pantsMat); legR.position.set(0.14, -0.46, 0); legR.castShadow = true;
    g.add(legL); g.add(legR);

    g.userData = { head, hair, armL, armR, legL, legR, e1, e2, smile };
    return g;
  }

  function render3D(t, seed) {
    if (!three3d.ready) return false;
    const { THREE, renderer, scene, camera } = three3d;
    if (three3d.seed !== seed) {
      if (three3d.char) scene.remove(three3d.char);
      three3d.char = makeCharacter3D(THREE, seed);
      scene.add(three3d.char);
      three3d.seed = seed;
    }
    const c = three3d.char, u = c.userData;
    c.position.y = -0.02 + Math.sin(t * 2.0 + seed) * 0.03;
    c.rotation.y = Math.sin(t * 0.55 + seed) * 0.3;
    u.armR.rotation.z = -0.18 - Math.max(0, Math.sin(t * 2.4 + seed)) * 0.95;
    u.armL.rotation.z = 0.18 + Math.sin(t * 1.6 + seed) * 0.18;
    u.head.rotation.z = Math.sin(t * 0.9 + seed) * 0.05;
    const blink = Math.sin(t * 2.7 + seed) > 0.96 ? 0.15 : 1;
    u.e1.scale.y = blink; u.e2.scale.y = blink;
    camera.position.x = Math.sin(t * 0.22) * 0.4;
    camera.position.y = 0.55 + Math.sin(t * 0.18) * 0.09;
    camera.lookAt(0, 0.1, 0);
    renderer.render(scene, camera);
    return true;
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

  function drawPhoto(ctx, W, H, img, t, p, i) {
    const dir = (i || 0) % 4;
    const grow = dir === 1 ? (1 - p) : p;
    const scale = 1.05 + 0.13 * grow;
    const iw = img.width, ih = img.height;
    const targetRatio = W / H;
    let sw = iw, sh = ih, sx = 0, sy = 0;
    if (iw / ih > targetRatio) { sw = ih * targetRatio; sx = (iw - sw) / 2; }
    else { sh = iw / targetRatio; sy = (ih - sh) / 2; }
    const w = W * scale, h = H * scale;
    ctx.save();
    ctx.globalAlpha = 0.92;
    const dx = dir === 2 ? (p - 0.5) * W * 0.05 : dir === 3 ? -(p - 0.5) * W * 0.05 : Math.sin(t * 0.3) * W * 0.008;
    const dy = dir === 0 ? -(p - 0.5) * H * 0.04 : 0;
    ctx.drawImage(img, sx, sy, sw, sh, (W - w) / 2 + dx, (H - h) / 2 + dy, w, h);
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
    if (scene.img) drawPhoto(ctx, W, H, scene.img, t, p, i);
    else if (lookMode === '3d' && render3D(t, i + 1)) {
      ctx.drawImage(three3d.canvas, 0, 0, W, H);
      drawPropBadge(ctx, W, H, scene.emoji, t, i + 1);
    } else {
      drawCharacter(ctx, W, H, pal, t, p, i + 1);
      drawPropBadge(ctx, W, H, scene.emoji, t, i + 1);
    }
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

    if (lookMode === '3d' && scenes.some(sc => !sc.img)) {
      try { await prepare3D(width, height); } catch (e) { three3d.ready = false; }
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

  return { buildScenes, makeVideo, decodeAudio, loadImages, pickEmoji, pickMime, drawFrame, computeTimes, prepare3D, render3D, setLook, has3D: () => three3d.ready };
})();
