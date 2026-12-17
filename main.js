import glitchVideoUrl from './assets/glitch-bg.mp4';
import dedsecVideoUrl from './assets/dedsec-bg.mp4';
import arcaneVideoUrl from './assets/arcane-bg.mp4';
import marathonVideoUrl from './assets/marathon-bg.mp4';
import nothingVideoUrl from './assets/nothing-bg.mp4';
import macosVideoUrl from './assets/macos-bg.mp4';
import glitchPosterUrl from './assets/glitch-bg.webp';
import macosPosterUrl from './assets/macos-bg.webp';
import avatar0Url from './assets/avatar.jpg';
import avatar1Url from './assets/avatar-1.jpg';
import avatar2Url from './assets/avatar-2.jpg';
import avatar3Url from './assets/avatar-3.jpg';
import avatar4Url from './assets/avatar-4.jpg';
import avatar5Url from './assets/avatar-5.jpg';

// GIFs de fondo (~18 MB entre los seis): import dinámico para que solo se
// descargue el del tema activo y únicamente si su vídeo no puede reproducirse.
var BG_GIF_LOADERS = {
  glitch: function () { return import('./assets/glitch-bg.gif').then(function (m) { return m.default; }); },
  dedsec: function () { return import('./assets/dedsec-bg.gif').then(function (m) { return m.default; }); },
  arcane: function () { return import('./assets/arcane-bg.gif').then(function (m) { return m.default; }); },
  marathon: function () { return import('./assets/marathon-bg.gif').then(function (m) { return m.default; }); },
  nothing: function () { return import('./assets/nothing-bg.gif').then(function (m) { return m.default; }); },
  macos: function () { return import('./assets/macos-bg.gif').then(function (m) { return m.default; }); },
};

// Clickjacking / Framing Protection (permits same-origin & local dev)
try {
  if (window.self !== window.top && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    if (window.top.location.origin !== window.self.location.origin) {
      document.documentElement.style.display = 'none';
    }
  }
} catch (e) {
  document.documentElement.style.display = 'none';
}

// --- Authentic CRT Datamosh Glitch Engine (Matching User Reference) ---
var bgCanvas = document.getElementById('bg-canvas');
var bgCtx = bgCanvas ? bgCanvas.getContext('2d') : null;
var bgVideo = document.getElementById('bg-video');
var bgFallback = document.querySelector('.bg-glitch-fallback');
var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
function prefersReducedMotion() {
  return reducedMotionQuery.matches;
}
// Solo se mueve si el usuario pulsa PLAY explícitamente pese a reduced-motion.
var motionOverride = false;
var bgIsPaused = prefersReducedMotion();
var pausedByReducedMotion = bgIsPaused;
var bgTrackingGlitch = { active: false, intensity: 0, timer: 0, scanlines: [] };
var mouseGlitchSparks = [];
var safeStorage = {
  getItem: function (key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  setItem: function (key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) {}
  },
  removeItem: function (key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {}
  },
};
var urlParams = new URLSearchParams(window.location.search);
var queryTheme = urlParams.get('theme');
var currentTheme =
  queryTheme === 'marathon' || queryTheme === 'vhs'
    ? queryTheme
    : safeStorage.getItem('afterx_theme') || 'vhs';

var queryGaming = urlParams.get('gaming') || (urlParams.get('style') !== 'nothing' ? urlParams.get('style') : null);
var currentGamingStyle =
  queryGaming === 'dedsec' || queryGaming === 'arcane' || queryGaming === 'marathon'
    ? queryGaming
    : safeStorage.getItem('afterx_gaming_style') || 'marathon';

var queryNormal = urlParams.get('normal') || (urlParams.get('style') === 'nothing' ? 'nothing' : (urlParams.get('style') === 'macos' ? 'macos' : null));
var currentNormalStyle =
  queryNormal === 'nothing' || queryNormal === 'vhs' || queryNormal === 'macos'
    ? queryNormal
    : safeStorage.getItem('afterx_normal_style') || 'vhs';

var triggerNothingGlyphFlash = function () {};
var refreshGlitchPalette = null;

var GLITCH_COLORS_VHS = [
  '#ffffff',
  '#00e5ff',
  '#ff007f',
  '#00ff66',
  '#ffea00',
  '#2979ff',
];
var GLITCH_COLORS_MARATHON = [
  '#dfff00',
  '#ff3b00',
  '#00f0ff',
  '#ffffff',
  '#ffe600',
];
var GLITCH_COLORS_DEDSEC = [
  '#00ff66',
  '#00e5ff',
  '#ff0055',
  '#f1f3fb',
  '#00ffaa',
  '#113311',
];
var GLITCH_COLORS_ARCANE = [
  '#00d4ff',
  '#d9027d',
  '#ffb703',
  '#ffffff',
  '#7209b7',
  '#00f59b',
];
var GLITCH_COLORS_NOTHING = [
  '#ffffff',
  '#d71920',
  '#f5f5f7',
  '#86868b',
  '#ffffff',
  '#ff3b2f',
];
var GLITCH_COLORS_MACOS = [
  '#0071e3',
  '#5ac8fa',
  '#af52de',
  '#ffffff',
  '#34c759',
  '#ff9500',
];

// Dynamic background media handler (Video loops with GIF fallbacks for VHS, DedSec, Arcane, Marathon, Nothing, macOS)
var BG_VIDEOS = {
  glitch: glitchVideoUrl,
  nothing: nothingVideoUrl,
  macos: macosVideoUrl,
  marathon: marathonVideoUrl,
  dedsec: dedsecVideoUrl,
  arcane: arcaneVideoUrl,
};
// Pósters estáticos para reduced-motion (solo existen para estos dos temas;
// en el resto el fondo queda oscuro con la viñeta, sin descargar el vídeo).
var BG_POSTERS = {
  glitch: glitchPosterUrl,
  macos: macosPosterUrl,
};

function currentBgKey() {
  if (currentTheme === 'marathon') return currentGamingStyle;
  return currentNormalStyle === 'vhs' ? 'glitch' : currentNormalStyle;
}

function motionIsReduced() {
  return prefersReducedMotion() && !motionOverride;
}

function showFallbackGif(key) {
  // Un GIF animado no es un fallback válido con reduced-motion.
  if (motionIsReduced() || !bgFallback) return;
  var loader = BG_GIF_LOADERS[key || currentBgKey()];
  if (!loader) return;
  loader()
    .then(function (gif) {
      if (motionIsReduced()) return;
      bgFallback.src = gif;
      bgFallback.style.display = 'block';
      if (bgVideo) bgVideo.style.display = 'none';
    })
    .catch(function () {});
}

function updateBackgroundMedia() {
  if (!bgVideo) return;
  var key = currentBgKey();
  var targetVideo = BG_VIDEOS[key];

  if (!targetVideo) {
    bgVideo.pause();
    bgVideo.style.display = 'none';
    if (bgFallback) bgFallback.style.display = 'none';
    return;
  }

  if (motionIsReduced()) {
    // Sin autoplay y sin descargar el MP4: póster estático si el tema lo tiene.
    bgVideo.pause();
    if (bgFallback) {
      bgFallback.style.display = 'none';
      bgFallback.removeAttribute('src');
    }
    var poster = BG_POSTERS[key];
    if (poster) {
      if (bgVideo.getAttribute('data-active-poster') !== poster) {
        bgVideo.setAttribute('data-active-poster', poster);
        bgVideo.poster = poster;
      }
      bgVideo.style.display = 'block';
    } else {
      bgVideo.style.display = 'none';
    }
    return;
  }

  bgVideo.style.display = 'block';
  if (bgFallback) bgFallback.style.display = 'none';
  var activeSrc = bgVideo.getAttribute('data-active-src');
  if (activeSrc !== targetVideo) {
    bgVideo.setAttribute('data-active-src', targetVideo);
    bgVideo.src = targetVideo;
    bgVideo.load();
  }
  if (!bgIsPaused) {
    var playPromise = bgVideo.play();
    if (playPromise !== undefined) {
      playPromise.catch(function () {
        showFallbackGif(key);
      });
    }
  } else {
    bgVideo.pause();
  }
}

if (bgVideo) {
  bgVideo.addEventListener('error', function () {
    showFallbackGif();
  });
}

function triggerBackgroundGlitch(intensity) {
  if (motionIsReduced()) return;
  intensity = intensity || 0.8;
  var width = window.innerWidth;
  var height = window.innerHeight;
  var count = Math.floor(3 + intensity * 5);
  var scanlines = [];
  var isMarathon = currentTheme === 'marathon';
  var isNothing = !isMarathon && currentNormalStyle === 'nothing';
  for (var i = 0; i < count; i++) {
    var c;
    if (isNothing) {
      c = Math.random() > 0.5 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(215, 25, 32, 0.4)';
    } else if (!isMarathon && currentNormalStyle === 'macos') {
      c = Math.random() > 0.5 ? 'rgba(0, 113, 227, 0.45)' : 'rgba(255, 255, 255, 0.45)';
    } else if (isMarathon) {
      c = Math.random() > 0.5 ? 'rgba(223, 255, 0, 0.45)' : 'rgba(255, 59, 0, 0.45)';
    } else {
      c = Math.random() > 0.5 ? 'rgba(255, 0, 85, 0.35)' : 'rgba(0, 229, 255, 0.35)';
    }
    scanlines.push({
      y: Math.random() * height,
      height: 8 + Math.random() * 38 * intensity,
      shift: (Math.random() * 60 - 30) * intensity,
      speed: 1.2 + Math.random() * 3.2,
      color: c,
    });
  }
  bgTrackingGlitch = {
    active: true,
    intensity: intensity,
    timer: 0.28 + intensity * 0.35,
    scanlines: scanlines,
  };
}

function setBackgroundPaused(paused) {
  bgIsPaused = paused;
  if (bgVideo) {
    if (paused) {
      bgVideo.pause();
    } else {
      updateBackgroundMedia();
    }
  }
}

// Si la preferencia del SO cambia en caliente, se aplica al momento
// (sin pisar una pausa manual del usuario).
if (typeof reducedMotionQuery.addEventListener === 'function') {
  reducedMotionQuery.addEventListener('change', function (event) {
    motionOverride = false;
    if (event.matches) {
      if (!bgIsPaused) {
        pausedByReducedMotion = true;
        setBackgroundPaused(true);
        document.body.classList.add('paused');
        if (typeof syncPlayButton === 'function') syncPlayButton();
      }
      updateBackgroundMedia();
    } else if (pausedByReducedMotion) {
      pausedByReducedMotion = false;
      setBackgroundPaused(false);
      document.body.classList.remove('paused');
      if (typeof syncPlayButton === 'function') syncPlayButton();
    }
  });
}

(function initGlitchCanvas() {
  if (!bgCanvas || !bgCtx) return;

  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var width = window.innerWidth;
  var height = window.innerHeight;

  // --- Offscreen Sprite Atlas for Tactical Glyphs (Hardware-Accelerated Blitting) ---
  var S = 32;
  function createGlyphAtlas() {
    var atlas = document.createElement('canvas');
    var glyphCount = 12;
    var colorCount = 4; // 0: Volt Yellow, 1: Black, 2: Safety Orange, 3: Electric Cyan
    atlas.width = S * glyphCount;
    atlas.height = S * colorCount;
    var aCtx = atlas.getContext('2d');
    var colors = ['#dfff00', '#05070a', '#ff3b00', '#00f0ff'];

    for (var c = 0; c < colors.length; c++) {
      var col = colors[c];
      var y0 = c * S;

      for (var g = 0; g < glyphCount; g++) {
        var x0 = g * S;
        var cx = x0 + S / 2;
        var cy = y0 + S / 2;

        aCtx.strokeStyle = col;
        aCtx.fillStyle = col;
        aCtx.lineWidth = 2;
        aCtx.lineCap = 'square';

        switch (g) {
          case 0: // Empty
            break;
          case 1: // Dot ·
            aCtx.beginPath();
            aCtx.arc(cx, cy, 2.5, 0, Math.PI * 2);
            aCtx.fill();
            break;
          case 2: // Cross ✕
            aCtx.beginPath();
            aCtx.moveTo(cx - 6, cy - 6); aCtx.lineTo(cx + 6, cy + 6);
            aCtx.moveTo(cx + 6, cy - 6); aCtx.lineTo(cx - 6, cy + 6);
            aCtx.stroke();
            break;
          case 3: // Circle ○
            aCtx.beginPath();
            aCtx.arc(cx, cy, 6, 0, Math.PI * 2);
            aCtx.stroke();
            break;
          case 4: // Bullseye ◎
            aCtx.beginPath();
            aCtx.arc(cx, cy, 7, 0, Math.PI * 2);
            aCtx.stroke();
            aCtx.beginPath();
            aCtx.arc(cx, cy, 2.5, 0, Math.PI * 2);
            aCtx.fill();
            break;
          case 5: // Square □
            aCtx.strokeRect(cx - 6, cy - 6, 12, 12);
            break;
          case 6: // Plus +
            aCtx.beginPath();
            aCtx.moveTo(cx - 6, cy); aCtx.lineTo(cx + 6, cy);
            aCtx.moveTo(cx, cy - 6); aCtx.lineTo(cx, cy + 6);
            aCtx.stroke();
            break;
          case 7: // Slash /
            aCtx.beginPath();
            aCtx.moveTo(cx - 5, cy + 6); aCtx.lineTo(cx + 5, cy - 6);
            aCtx.stroke();
            break;
          case 8: // Backslash \
            aCtx.beginPath();
            aCtx.moveTo(cx - 5, cy - 6); aCtx.lineTo(cx + 5, cy + 6);
            aCtx.stroke();
            break;
          case 9: // Quad dots ::
            aCtx.fillRect(cx - 5, cy - 5, 2.5, 2.5);
            aCtx.fillRect(cx + 2.5, cy - 5, 2.5, 2.5);
            aCtx.fillRect(cx - 5, cy + 2.5, 2.5, 2.5);
            aCtx.fillRect(cx + 2.5, cy + 2.5, 2.5, 2.5);
            break;
          case 10: // Target reticle ⌖
            aCtx.beginPath();
            aCtx.arc(cx, cy, 5, 0, Math.PI * 2);
            aCtx.stroke();
            aCtx.beginPath();
            aCtx.moveTo(cx - 8, cy); aCtx.lineTo(cx - 5, cy);
            aCtx.moveTo(cx + 5, cy); aCtx.lineTo(cx + 8, cy);
            aCtx.moveTo(cx, cy - 8); aCtx.lineTo(cx, cy - 5);
            aCtx.moveTo(cx, cy + 5); aCtx.lineTo(cx, cy + 8);
            aCtx.stroke();
            break;
          case 11: // Solid block ■
            aCtx.fillRect(cx - 5, cy - 5, 10, 10);
            break;
        }
      }
    }
    return atlas;
  }
  var marathonGlyphAtlas = createGlyphAtlas();

  // --- Marathon Procedural Geometry (Image 1 Monoliths & Cutouts) ---
  var MONOLITHS = [
    // Top-Right Stepped Monolith (Image 1)
    { x1: 0.68, y1: 0.0, x2: 1.0, y2: 0.44 },
    { x1: 0.78, y1: 0.44, x2: 1.0, y2: 0.58 },
    { x1: 0.88, y1: 0.58, x2: 1.0, y2: 0.72 },
    // Lower-Left Monolith (Image 1)
    { x1: 0.0, y1: 0.54, x2: 0.24, y2: 0.68 },
    { x1: 0.0, y1: 0.0, x2: 0.07, y2: 0.30 },
    // Bottom-Center-Right Monolith (Image 1)
    { x1: 0.46, y1: 0.88, x2: 0.64, y2: 1.0 },
    // Mid-Right Column Block
    { x1: 0.54, y1: 0.22, x2: 0.64, y2: 0.52 },
  ];

  var MONOLITH_CUTOUTS = [
    // Inverted Black Cutout in Top-Right
    { x1: 0.74, y1: 0.18, x2: 0.86, y2: 0.40 },
    // Inverted Notch in Lower-Left
    { x1: 0.05, y1: 0.58, x2: 0.14, y2: 0.65 },
  ];

  function isInsideBoxes(xn, yn, boxes) {
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (xn >= b.x1 && xn <= b.x2 && yn >= b.y1 && yn <= b.y2) return true;
    }
    return false;
  }

  // Barcode telemetry bars
  var barcodeBars = [];
  function initBarcodeBars() {
    barcodeBars = [];
    var bx = 0;
    var widths = [1.5, 2, 3.5, 1.5, 5, 2, 1.5, 3, 2, 4, 1.5, 2.5, 1.5, 3, 2, 1.5, 4.5, 2, 3, 1.5, 2, 4, 1.5];
    for (var b = 0; b < widths.length; b++) {
      var w = widths[b];
      barcodeBars.push({ x: bx, w: w });
      bx += w + (b % 3 === 0 ? 3.5 : 2);
    }
  }
  initBarcodeBars();

  // Marathon Matrix Grid
  var M_CELL = 24;
  var mCols = 0, mRows = 0;
  var mGrid = [];

  function initMarathonGrid() {
    mCols = Math.ceil(width / M_CELL);
    mRows = Math.ceil(height / M_CELL);
    mGrid = [];

    for (var r = 0; r < mRows; r++) {
      for (var c = 0; c < mCols; c++) {
        var glyph = 0;
        var colorRow = 0; // 0: Volt, 1: Black, 2: Orange, 3: Cyan
        var alpha = 0.25;

        // Tactical AR cluster patterns & runner stripes
        if (c % 14 === 2) {
          glyph = r % 2 === 0 ? 4 : 2; // ◎ and ✕
          alpha = 0.42;
        } else if (c % 14 === 3) {
          glyph = r % 2 === 0 ? 5 : 3; // □ and ○
          alpha = 0.38;
        } else if (c % 14 === 8) {
          glyph = 6; // +
          alpha = 0.35;
        } else {
          var cluster =
            Math.sin(c * 0.28) * Math.cos(r * 0.22) +
            Math.sin((c + r) * 0.16);

          if (cluster > 0.6) {
            var gPool = [2, 3, 4, 5, 10];
            glyph = gPool[Math.floor(Math.random() * gPool.length)];
            alpha = 0.3 + Math.random() * 0.2;
          } else if (cluster > 0.2) {
            var gPool2 = [6, 7, 8, 9];
            glyph = gPool2[Math.floor(Math.random() * gPool2.length)];
            alpha = 0.2 + Math.random() * 0.15;
          } else if (cluster > -0.4) {
            glyph = 1; // Dot ·
            alpha = 0.1 + Math.random() * 0.14;
          } else {
            glyph = 0; // Clean space
          }
        }

        var colRand = Math.random();
        if (colRand < 0.78) {
          colorRow = 0; // Volt Yellow
        } else if (colRand < 0.9) {
          colorRow = 2; // Safety Orange
        } else {
          colorRow = 3; // Electric Cyan
        }

        mGrid.push({
          c: c,
          r: r,
          isSolid: false,
          glyph: glyph,
          baseGlyph: glyph,
          colorRow: colorRow,
          baseAlpha: alpha,
          flickerTimer: Math.random() * 5,
        });
      }
    }
  }

  // Mouse interaction state
  var marathonMouseX = -999, marathonMouseY = -999;
  var marathonMouseActive = false;
  var mouseInactiveTimer = null;

  function handlePointer(clientX, clientY) {
    marathonMouseX = clientX;
    marathonMouseY = clientY;
    marathonMouseActive = true;
    clearTimeout(mouseInactiveTimer);
    mouseInactiveTimer = setTimeout(function () {
      marathonMouseActive = false;
    }, 3500);

    if (bgIsPaused) return;
    if (Math.random() < 0.35 && mouseGlitchSparks.length < 16) {
      mouseGlitchSparks.push({
        x: clientX + (Math.random() * 80 - 40),
        y: clientY + (Math.random() * 24 - 12),
        w: 15 + Math.random() * 55,
        h: 1 + Math.random() * 2.5,
        color:
          currentTheme === 'marathon'
            ? (Math.random() > 0.5 ? '#dfff00' : '#ff3b00')
            : (Math.random() > 0.5 ? '#00e5ff' : '#ff0055'),
        life: 1.0,
      });
    }
  }

  window.addEventListener(
    'mousemove',
    function (e) {
      handlePointer(e.clientX, e.clientY);
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    function () {
      if (currentTheme !== 'marathon' && currentNormalStyle === 'nothing') {
        triggerNothingGlyphFlash();
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    function (e) {
      if (e.touches && e.touches[0]) {
        handlePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = width < 768 ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
    bgCanvas.width = Math.floor(width * dpr);
    bgCanvas.height = Math.floor(height * dpr);
    bgCtx.setTransform(1, 0, 0, 1, 0, 0);
    bgCtx.scale(dpr, dpr);
    NEEDLE_COUNT = width < 780 ? 20 : 45;
    initNeedles();
    initMarathonGrid();
    initDedsec();
    initArcane();
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas, { passive: true });

  function getGlitchPalette() {
    if (currentTheme !== 'marathon') {
      if (currentNormalStyle === 'nothing') return GLITCH_COLORS_NOTHING;
      if (currentNormalStyle === 'macos') return GLITCH_COLORS_MACOS;
      return GLITCH_COLORS_VHS;
    }
    if (currentGamingStyle === 'dedsec') return GLITCH_COLORS_DEDSEC;
    if (currentGamingStyle === 'arcane') return GLITCH_COLORS_ARCANE;
    return GLITCH_COLORS_MARATHON;
  }

  // --- VHS Needle Streaks & Datamosh ---
  var NEEDLE_COUNT = width < 780 ? 25 : 45;
  var needles = [];
  function initNeedles() {
    needles = [];
    var pal = getGlitchPalette();
    for (var i = 0; i < NEEDLE_COUNT; i++) {
      needles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        len: 12 + Math.random() * 70,
        h: Math.random() > 0.85 ? 2.5 : 1,
        speed: (Math.random() * 350 + 150) * (Math.random() > 0.5 ? 1 : -1),
        color: pal[Math.floor(Math.random() * pal.length)],
        alpha: 0.25 + Math.random() * 0.65,
      });
    }
  }
  initNeedles();
  refreshGlitchPalette = function () {
    initNeedles();
    initMarathonGrid();
  };

  var glitchBlocks = [];
  var nextBlockTimer = 0;
  var marathonScanY = 0;
  var marathonDatamoshTimer = 0;
  var marathonDatamosh = { active: false, y: 0, h: 0, shift: 0, timer: 0 };

  // --- Theme 1 Frame Renderer: Original VHS CRT Datamosh ---
  function drawVhsFrame(now, dt) {
    bgCtx.clearRect(0, 0, width, height);

    if (!bgIsPaused) {
      // 1. Horizontal needle streaks (RF analog noise)
      for (var n = 0; n < needles.length; n++) {
        var nd = needles[n];
        nd.x += nd.speed * dt;
        if (nd.x > width + 100) nd.x = -100;
        if (nd.x < -100) nd.x = width + 100;

        if (Math.random() < 0.04) {
          nd.y = (nd.y + Math.random() * 20 - 10 + height) % height;
        }

        bgCtx.fillStyle = nd.color;
        bgCtx.globalAlpha = nd.alpha * (0.6 + 0.4 * Math.sin(now * 0.01 + n));
        bgCtx.fillRect(nd.x, Math.floor(nd.y), nd.len, nd.h);
      }

      // 2. Datamosh macroblocks
      nextBlockTimer -= dt;
      if (nextBlockTimer <= 0) {
        nextBlockTimer = 0.06 + Math.random() * 0.14;
        glitchBlocks = [];
        var clusterCount = Math.floor(1 + Math.random() * 3);
        var pal = getGlitchPalette();
        for (var c = 0; c < clusterCount; c++) {
          var clusterY = Math.random() * height;
          var clusterX = Math.random() * width;
          var blockSize = Math.floor(2 + Math.random() * 4);
          for (var b = 0; b < blockSize; b++) {
            glitchBlocks.push({
              x: clusterX + (Math.random() * 120 - 60),
              y: clusterY + (Math.random() * 30 - 15),
              w: 8 + Math.random() * 45,
              h: 2 + Math.random() * 12,
              color: pal[Math.floor(Math.random() * pal.length)],
              alpha: 0.4 + Math.random() * 0.55,
            });
          }
        }
      }

      for (var gb = 0; gb < glitchBlocks.length; gb++) {
        var blk = glitchBlocks[gb];
        bgCtx.fillStyle = blk.color;
        bgCtx.globalAlpha = blk.alpha;
        bgCtx.fillRect(blk.x, Math.floor(blk.y), blk.w, blk.h);
      }

      // 3. Mouse static sparks
      for (var ms = mouseGlitchSparks.length - 1; ms >= 0; ms--) {
        var spark = mouseGlitchSparks[ms];
        spark.life -= dt * 2.8;
        if (spark.life <= 0) {
          mouseGlitchSparks.splice(ms, 1);
          continue;
        }
        bgCtx.fillStyle = spark.color;
        bgCtx.globalAlpha = spark.life * 0.75;
        bgCtx.fillRect(spark.x, spark.y, spark.w, spark.h);
      }
    }

    // 4. Paused VHS Tape State
    if (bgIsPaused) {
      bgCtx.save();
      var pauseY = height * 0.48 + Math.sin(now * 0.006) * 6;
      bgCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      bgCtx.fillRect(0, pauseY - 25, width, 50);

      bgCtx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      for (var p = 0; p < 45; p++) {
        bgCtx.fillRect(
          Math.random() * width,
          pauseY - 20 + Math.random() * 40,
          Math.random() * 55,
          2
        );
      }
      bgCtx.restore();
    }
  }

  // --- Theme 2 Frame Renderer: Marathon Tactical Glyphs & Telemetry Matrix ---
  function drawMarathonFrame(now, dt) {
    // 1. Clear transparently so background video shows through cleanly
    bgCtx.clearRect(0, 0, width, height);

    // 2. Update and Draw Scanline Laser Sweep (Image 2)
    marathonScanY = (marathonScanY + dt * 115) % (height + 250);
    var currentLaserY = marathonScanY - 100;
    if (currentLaserY >= 0 && currentLaserY <= height) {
      bgCtx.save();
      bgCtx.fillStyle = 'rgba(223, 255, 0, 0.4)';
      bgCtx.fillRect(0, currentLaserY, width, 1.5);
      var grad = bgCtx.createLinearGradient(0, currentLaserY - 35, 0, currentLaserY);
      grad.addColorStop(0, 'rgba(223, 255, 0, 0)');
      grad.addColorStop(1, 'rgba(223, 255, 0, 0.1)');
      bgCtx.fillStyle = grad;
      bgCtx.fillRect(0, currentLaserY - 35, width, 35);
      bgCtx.restore();
    }

    // 5. Draw Tactical Glyphs via Cached Sprite Atlas
    for (var i = 0; i < mGrid.length; i++) {
      var cell = mGrid[i];
      if (cell.glyph === 0) continue;

      var cx = cell.c * M_CELL;
      var cy = cell.r * M_CELL;

      var laserDist = Math.abs(cy - currentLaserY);
      var isLaserNear = laserDist < 50;

      var isMouseNear = false;
      if (marathonMouseActive) {
        var mdx = cx + M_CELL / 2 - marathonMouseX;
        var mdy = cy + M_CELL / 2 - marathonMouseY;
        isMouseNear = (mdx * mdx + mdy * mdy) < (130 * 130);
      }

      var curAlpha = cell.baseAlpha;
      var curColor = cell.colorRow;

      if (isLaserNear && !cell.isSolid) {
        curAlpha = Math.min(1.0, curAlpha + (1 - laserDist / 50) * 0.45);
      }
      if (isMouseNear && !cell.isSolid) {
        curAlpha = 1.0;
        if (Math.random() < 0.25) curColor = 3; // Shift to electric cyan
      }

      cell.flickerTimer -= dt;
      if (cell.flickerTimer <= 0) {
        cell.flickerTimer = 2.5 + Math.random() * 5.0;
        if (!cell.isSolid && cell.baseGlyph > 1 && Math.random() < 0.4) {
          cell.glyph = Math.floor(2 + Math.random() * 9);
        } else {
          cell.glyph = cell.baseGlyph;
        }
      }

      bgCtx.globalAlpha = curAlpha;
      bgCtx.drawImage(
        marathonGlyphAtlas,
        cell.glyph * S,
        curColor * S,
        S,
        S,
        cx,
        cy,
        M_CELL,
        M_CELL
      );
    }
    bgCtx.globalAlpha = 1.0;

    // 6. Draw Telemetry HUD Badges (Image 2)
    drawMarathonTelemetry(now);

    // 7. Periodic Datamosh Horizontal Displacement Slices (Image 2)
    marathonDatamoshTimer -= dt;
    if (marathonDatamoshTimer <= 0) {
      marathonDatamoshTimer = 3.6 + Math.random() * 3.0;
      marathonDatamosh = {
        active: true,
        y: Math.random() * (height - 80),
        h: 25 + Math.random() * 45,
        shift: (Math.random() * 24 + 14) * (Math.random() > 0.5 ? 1 : -1),
        timer: 0.12,
      };
    }

    if (marathonDatamosh.active) {
      marathonDatamosh.timer -= dt;
      if (marathonDatamosh.timer <= 0) {
        marathonDatamosh.active = false;
      } else {
        bgCtx.save();
        var sy = marathonDatamosh.y;
        var sh = marathonDatamosh.h;
        var shift = marathonDatamosh.shift;

        bgCtx.drawImage(
          bgCanvas,
          0,
          Math.floor(sy * dpr),
          Math.floor(width * dpr),
          Math.floor(sh * dpr),
          shift,
          sy,
          width,
          sh
        );

        bgCtx.fillStyle = '#ff3b00';
        bgCtx.globalAlpha = 0.45;
        bgCtx.fillRect(0, sy, width, 2);
        bgCtx.fillStyle = '#00f0ff';
        bgCtx.fillRect(0, sy + sh - 2, width, 2);
        bgCtx.restore();
      }
    }

    // 8. Interactive Mouse Tactical Crosshair
    if (marathonMouseActive && marathonMouseX > 0 && marathonMouseY > 0) {
      drawMouseReticle();
    }
  }

  function drawMarathonTelemetry(now) {
    bgCtx.save();
    var bx = Math.max(20, Math.floor(width * 0.035));
    var by = Math.max(28, Math.floor(height * 0.08));

    if (width > 680) {
      // Vertical Barcode Panel
      bgCtx.fillStyle = 'rgba(5, 7, 10, 0.76)';
      bgCtx.strokeStyle = 'rgba(223, 255, 0, 0.45)';
      bgCtx.lineWidth = 1;
      bgCtx.fillRect(bx, by, 180, 116);
      bgCtx.strokeRect(bx, by, 180, 116);

      bgCtx.font = '13px VT323, monospace';
      bgCtx.fillStyle = '#dfff00';
      bgCtx.fillText('// RUNNER TELEMETRY', bx + 10, by + 18);

      for (var b = 0; b < barcodeBars.length; b++) {
        var bar = barcodeBars[b];
        if (bar.x + bar.w > 160) break;
        bgCtx.fillRect(bx + 10 + bar.x, by + 26, bar.w, 36);
      }

      bgCtx.fillStyle = '#f1f3fb';
      bgCtx.font = '11px VT323, monospace';
      bgCtx.fillText('2999.1/156  ·  A1.2 // SEC.VAL', bx + 10, by + 78);
      bgCtx.fillStyle = '#00f0ff';
      bgCtx.fillText('BUFFER: SYNCED  STATUS: ARSENAL', bx + 10, by + 94);
      bgCtx.fillStyle = '#ff3b00';
      bgCtx.fillText('EXTR: 99.4%   DESPLEGADO', bx + 10, by + 108);

      // Large 99 Badge from Image 2
      if (width > 980) {
        var rx = width - 140;
        var ry = by + 20;

        bgCtx.strokeStyle = '#dfff00';
        bgCtx.lineWidth = 1.5;
        bgCtx.strokeRect(rx, ry, 34, 34);
        bgCtx.beginPath();
        bgCtx.moveTo(rx + 6, ry + 28); bgCtx.lineTo(rx + 28, ry + 6);
        bgCtx.moveTo(rx + 12, ry + 28); bgCtx.lineTo(rx + 28, ry + 12);
        bgCtx.moveTo(rx + 18, ry + 28); bgCtx.lineTo(rx + 28, ry + 18);
        bgCtx.stroke();

        bgCtx.font = '38px VT323, monospace';
        bgCtx.fillStyle = '#dfff00';
        bgCtx.fillText('99', rx + 44, ry + 32);

        bgCtx.font = '11px VT323, monospace';
        bgCtx.fillStyle = '#00f0ff';
        bgCtx.fillText('TACTICAL // FPS', rx, ry + 52);
      }
    }
    bgCtx.restore();
  }

  function drawMouseReticle() {
    bgCtx.save();
    var r = 16;
    bgCtx.strokeStyle = 'rgba(223, 255, 0, 0.75)';
    bgCtx.lineWidth = 1.5;

    bgCtx.beginPath();
    bgCtx.moveTo(marathonMouseX - r, marathonMouseY - r + 6);
    bgCtx.lineTo(marathonMouseX - r, marathonMouseY - r);
    bgCtx.lineTo(marathonMouseX - r + 6, marathonMouseY - r);

    bgCtx.moveTo(marathonMouseX + r - 6, marathonMouseY - r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY - r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY - r + 6);

    bgCtx.moveTo(marathonMouseX - r, marathonMouseY + r - 6);
    bgCtx.lineTo(marathonMouseX - r, marathonMouseY + r);
    bgCtx.lineTo(marathonMouseX - r + 6, marathonMouseY + r);

    bgCtx.moveTo(marathonMouseX + r - 6, marathonMouseY + r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY + r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY + r - 6);
    bgCtx.stroke();

    bgCtx.font = '12px VT323, monospace';
    bgCtx.fillStyle = '#dfff00';
    bgCtx.fillText(
      'LOC [' + Math.floor(marathonMouseX) + ',' + Math.floor(marathonMouseY) + ']',
      marathonMouseX + r + 6,
      marathonMouseY - 4
    );
    bgCtx.restore();
  }

  // --- Theme 2.1 Frame Renderer: DEDSEC Webpunk, Dither Matrix & Reaper Skull ---
  var dedsecDrops = [];
  var dedsecDatamoshTimer = 0;
  var dedsecDatamosh = { active: false, y: 0, h: 0, shift: 0, timer: 0 };
  var dedsecGlitchBurst = 0;
  var DEDSEC_WORDS = [
    '0x7FFD', 'CTOS_2.0', 'ROOT_SHELL', 'JOIN_DEDSEC', 'PWN3D',
    'EXPLOIT_PAYLOAD', 'NO_SYSTEM_IS_SAFE', 'NET_OVERRIDE', 'ACCESS_GRANTED',
    'SIGSEGV', '1011001', 'ANONYMOUS', 'BYPASS_FW', 'BUFFER_OVF',
    'KEYLOG_ACTIVE', 'PAYLOAD_INIT', 'SYS_COMPROMISED', '010101', 'KILL_-9',
    'VALENCIA_GRID', 'BACKDOOR', 'DEDSEC_REAPER', 'WEBPUNK_02', '404_ANARCHY'
  ];

  function initDedsec() {
    dedsecDrops = [];
    var colWidth = width < 780 ? 22 : 28;
    var colCount = Math.floor(width / colWidth);
    for (var c = 0; c < colCount; c++) {
      dedsecDrops.push({
        x: c * colWidth + 6,
        y: Math.random() * height,
        speed: 85 + Math.random() * 170,
        length: 8 + Math.floor(Math.random() * 12),
        chars: [],
        stepTimer: 0,
        colorType: Math.random() > 0.35 ? 'green' : (Math.random() > 0.5 ? 'cyan' : 'magenta')
      });
    }
  }



  function drawDedsecFrame(now, dt) {
    bgCtx.clearRect(0, 0, width, height);

    // 6. High-Density Matrix & Terminal Code Rain Streams
    bgCtx.save();
    bgCtx.font = '13px VT323, monospace';
    for (var d = 0; d < dedsecDrops.length; d++) {
      var drop = dedsecDrops[d];
      drop.y += drop.speed * dt;
      if (drop.y > height + 120) {
        drop.y = -70;
        drop.speed = 85 + Math.random() * 170;
        drop.colorType = Math.random() > 0.35 ? 'green' : (Math.random() > 0.5 ? 'cyan' : 'magenta');
      }

      drop.stepTimer -= dt;
      if (drop.stepTimer <= 0) {
        drop.stepTimer = 0.07 + Math.random() * 0.1;
        var rWord = DEDSEC_WORDS[Math.floor(Math.random() * DEDSEC_WORDS.length)];
        drop.chars.unshift(rWord.charAt(Math.floor(Math.random() * rWord.length)));
        if (drop.chars.length > drop.length) drop.chars.pop();
      }

      var headColor = '#ffffff';
      var trailColor = drop.colorType === 'green' ? '#00ff66' : (drop.colorType === 'cyan' ? '#00e5ff' : '#ff0055');

      for (var ch = 0; ch < drop.chars.length; ch++) {
        var cy = drop.y - ch * 15;
        if (cy < -20 || cy > height + 20) continue;
        var alpha = Math.max(0.1, 1 - ch / drop.length);
        bgCtx.fillStyle = ch === 0 ? headColor : trailColor;
        bgCtx.globalAlpha = ch === 0 ? 0.98 : alpha * 0.72;
        bgCtx.fillText(drop.chars[ch], drop.x, cy);
      }
    }
    bgCtx.restore();

    // 7. DedSec CTOS Telemetry Badge (Webpunk Sticker)
    drawDedsecTelemetry(now);

    // 8. Datamosh Horizontal Slices with RGB split
    dedsecDatamoshTimer -= dt;
    if (dedsecDatamoshTimer <= 0) {
      dedsecDatamoshTimer = 2.4 + Math.random() * 3.0;
      dedsecDatamosh = {
        active: true,
        y: Math.random() * (height - 80),
        h: 22 + Math.random() * 45,
        shift: (Math.random() * 34 + 14) * (Math.random() > 0.5 ? 1 : -1),
        timer: 0.16,
      };
    }
    if (dedsecDatamosh.active) {
      dedsecDatamosh.timer -= dt;
      if (dedsecDatamosh.timer <= 0) {
        dedsecDatamosh.active = false;
      } else {
        bgCtx.save();
        var dsy = dedsecDatamosh.y;
        var dsh = dedsecDatamosh.h;
        var dshift = dedsecDatamosh.shift;
        bgCtx.drawImage(
          bgCanvas,
          0,
          Math.floor(dsy * dpr),
          Math.floor(width * dpr),
          Math.floor(dsh * dpr),
          dshift,
          dsy,
          width,
          dsh
        );
        bgCtx.fillStyle = '#00ff66';
        bgCtx.globalAlpha = 0.65;
        bgCtx.fillRect(0, dsy, width, 2.5);
        bgCtx.fillStyle = '#ff0055';
        bgCtx.fillRect(0, dsy + dsh - 2.5, width, 2.5);
        bgCtx.restore();
      }
    }

    // 9. Interactive Mouse CTOS Reticle
    if (marathonMouseActive && marathonMouseX > 0 && marathonMouseY > 0) {
      drawDedsecReticle(now);
    }
  }

  function drawDedsecTelemetry(now) {
    if (width <= 680) return;
    bgCtx.save();
    var bx = Math.max(20, Math.floor(width * 0.035));
    var by = Math.max(28, Math.floor(height * 0.12));

    // Webpunk Sticker Frame
    bgCtx.fillStyle = 'rgba(4, 7, 14, 0.88)';
    bgCtx.strokeStyle = 'rgba(0, 255, 102, 0.55)';
    bgCtx.lineWidth = 1.5;
    bgCtx.fillRect(bx, by, 205, 120);
    bgCtx.strokeRect(bx, by, 205, 120);

    // Inverted Top Badge
    bgCtx.fillStyle = '#00ff66';
    bgCtx.fillRect(bx, by, 205, 22);
    bgCtx.font = 'bold 13px VT323, monospace';
    bgCtx.fillStyle = '#05070a';
    bgCtx.fillText('[!] DEDSEC // WEBPUNK REAPER', bx + 8, by + 16);

    bgCtx.font = '12px VT323, monospace';
    bgCtx.fillStyle = '#f1f3fb';
    bgCtx.fillText('NODE: ROOT_VALENCIA_GRID', bx + 8, by + 42);
    bgCtx.fillStyle = '#00e5ff';
    bgCtx.fillText('CTOS OVERRIDE: 100% UNGOVERNED', bx + 8, by + 60);
    bgCtx.fillStyle = '#ff0055';
    bgCtx.fillText('PAYLOAD: ZERO_DAY_EXPLOIT', bx + 8, by + 78);
    bgCtx.fillStyle = '#00ff66';
    bgCtx.fillText('STATUS: RESISTANCE ACTIVE · ONLINE', bx + 8, by + 96);

    // Bottom Barcode Stripe
    for (var bc = 0; bc < 185; bc += 6) {
      if (Math.sin(bc) > 0) {
        bgCtx.fillRect(bx + 10 + bc, by + 106, 3, 8);
      }
    }
    bgCtx.restore();
  }

  function drawDedsecReticle(now) {
    bgCtx.save();
    var r = 20;
    bgCtx.strokeStyle = 'rgba(0, 255, 102, 0.9)';
    bgCtx.lineWidth = 2;

    // Heavy corner brackets
    bgCtx.beginPath();
    bgCtx.moveTo(marathonMouseX - r, marathonMouseY - r + 9);
    bgCtx.lineTo(marathonMouseX - r, marathonMouseY - r);
    bgCtx.lineTo(marathonMouseX - r + 9, marathonMouseY - r);

    bgCtx.moveTo(marathonMouseX + r - 9, marathonMouseY - r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY - r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY - r + 9);

    bgCtx.moveTo(marathonMouseX - r, marathonMouseY + r - 9);
    bgCtx.lineTo(marathonMouseX - r, marathonMouseY + r);
    bgCtx.lineTo(marathonMouseX - r + 9, marathonMouseY + r);

    bgCtx.moveTo(marathonMouseX + r - 9, marathonMouseY + r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY + r);
    bgCtx.lineTo(marathonMouseX + r, marathonMouseY + r - 9);
    bgCtx.stroke();

    // Crosshair lines
    bgCtx.strokeStyle = 'rgba(0, 229, 255, 0.8)';
    bgCtx.lineWidth = 1;
    bgCtx.beginPath();
    bgCtx.moveTo(marathonMouseX - 6, marathonMouseY);
    bgCtx.lineTo(marathonMouseX + 6, marathonMouseY);
    bgCtx.moveTo(marathonMouseX, marathonMouseY - 6);
    bgCtx.lineTo(marathonMouseX, marathonMouseY + 6);
    bgCtx.stroke();

    bgCtx.font = 'bold 12px VT323, monospace';
    bgCtx.fillStyle = '#00ff66';
    bgCtx.fillText(
      'CTOS_TARGET [' + Math.floor(marathonMouseX) + ',' + Math.floor(marathonMouseY) + '] // EXPLOIT',
      marathonMouseX + r + 8,
      marathonMouseY - 4
    );
    bgCtx.restore();
  }



  // --- Theme 2.2 Frame Renderer: ARCANE Risograph Astrolabe & Jinx Graffiti Clouds ---
  var arcaneEmbers = [];
  var arcaneLightningTimer = 1.8;
  var arcaneLightningActive = false;
  var arcaneLightningBolts = [];
  var arcaneRuneAngle = 0;

  function initArcane() {
    arcaneEmbers = [];
    var count = width < 780 ? 35 : 70;
    for (var i = 0; i < count; i++) {
      arcaneEmbers.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 18,
        vy: -(20 + Math.random() * 42),
        size: 2 + Math.random() * 4,
        alpha: 0.3 + Math.random() * 0.65,
        swaySpeed: 1.2 + Math.random() * 2.4,
        swayOffset: Math.random() * Math.PI * 2,
        type: Math.random() > 0.4 ? 'shimmer' : (Math.random() > 0.5 ? 'hextech' : 'gold')
      });
    }
  }



  function drawArcaneFrame(now, dt) {
    bgCtx.clearRect(0, 0, width, height);

    // 5. Floating Zaun Shimmer Embers Storm
    for (var e = 0; e < arcaneEmbers.length; e++) {
      var emb = arcaneEmbers[e];
      emb.y += emb.vy * dt;
      emb.x += (emb.vx + Math.sin(now * 0.002 * emb.swaySpeed + emb.swayOffset) * 20) * dt;

      if (emb.y < -20) {
        emb.y = height + 10;
        emb.x = Math.random() * width;
      }

      var embColor = emb.type === 'shimmer' ? '#ff007f' : (emb.type === 'hextech' ? '#00f0ff' : '#ffb703');
      bgCtx.fillStyle = embColor;
      bgCtx.globalAlpha = emb.alpha * (0.65 + Math.sin(now * 0.0035 + emb.swayOffset) * 0.35);
      bgCtx.beginPath();
      bgCtx.arc(emb.x, emb.y, emb.size, 0, Math.PI * 2);
      bgCtx.fill();
    }
    bgCtx.globalAlpha = 1.0;

    // 6. Powerful Crackling Hextech Plasma Lightning
    arcaneLightningTimer -= dt;
    if (arcaneLightningTimer <= 0) {
      arcaneLightningTimer = 1.5 + Math.random() * 2.2;
      arcaneLightningActive = true;
      arcaneLightningBolts = [];
      var coreX = width > 780 ? width * 0.72 : width * 0.5;
      var coreY = height * 0.42;
      var startX = coreX + (Math.random() * 80 - 40);
      var startY = coreY + (Math.random() * 80 - 40);
      var endX = startX + (Math.random() * 340 - 170);
      var endY = startY + (Math.random() * 320 - 160);

      var segs = 8;
      var curX = startX, curY = startY;
      arcaneLightningBolts.push({ x: curX, y: curY });
      for (var s = 1; s <= segs; s++) {
        var frac = s / segs;
        var tx = startX + (endX - startX) * frac + (Math.random() * 48 - 24);
        var ty = startY + (endY - startY) * frac + (Math.random() * 48 - 24);
        arcaneLightningBolts.push({ x: tx, y: ty });
      }
    }

    if (arcaneLightningActive && arcaneLightningBolts.length > 1) {
      bgCtx.save();
      bgCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(0, 240, 255, 0.95)' : 'rgba(255, 0, 127, 0.95)';
      bgCtx.shadowColor = '#00f0ff';
      bgCtx.shadowBlur = 18;
      bgCtx.lineWidth = 2.5;
      bgCtx.beginPath();
      bgCtx.moveTo(arcaneLightningBolts[0].x, arcaneLightningBolts[0].y);
      for (var b = 1; b < arcaneLightningBolts.length; b++) {
        bgCtx.lineTo(arcaneLightningBolts[b].x, arcaneLightningBolts[b].y);
      }
      bgCtx.stroke();
      bgCtx.restore();
      arcaneLightningActive = false;
    }

    // 7. Arcane Telemetry Badge
    drawArcaneTelemetry(now);

    // 8. Interactive Hextech Focus Cursor
    if (marathonMouseActive && marathonMouseX > 0 && marathonMouseY > 0) {
      drawArcaneReticle(now);
    }
  }

  function drawArcaneTelemetry(now) {
    if (width <= 680) return;
    bgCtx.save();
    var bx = Math.max(20, Math.floor(width * 0.035));
    var by = Math.max(28, Math.floor(height * 0.12));

    bgCtx.fillStyle = 'rgba(5, 7, 22, 0.88)';
    bgCtx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
    bgCtx.lineWidth = 1.5;
    bgCtx.fillRect(bx, by, 205, 120);
    bgCtx.strokeRect(bx, by, 205, 120);

    bgCtx.fillStyle = 'linear-gradient(90deg, #00f0ff, #ff007f)';
    bgCtx.fillRect(bx, by, 205, 22);
    bgCtx.font = 'bold 13px VT323, monospace';
    bgCtx.fillStyle = '#05070a';
    bgCtx.fillText('// HEXTECH CORE PROTOCOL', bx + 8, by + 16);

    bgCtx.font = '12px VT323, monospace';
    bgCtx.fillStyle = '#f1f3fb';
    bgCtx.fillText('PILTOVER & ZAUN MATRIX', bx + 8, by + 42);
    bgCtx.fillStyle = '#ffb703';
    bgCtx.fillText('CELESTIAL RESONANCE: 99.4%', bx + 8, by + 60);
    bgCtx.fillStyle = '#ff007f';
    bgCtx.fillText('SHIMMER CONDUIT: ACTIVE', bx + 8, by + 78);
    bgCtx.fillStyle = '#00f0ff';
    bgCtx.fillText('HARMONIC FREQ: SHIMMER RESONANCE', bx + 8, by + 96);
    bgCtx.restore();
  }

  function drawArcaneReticle(now) {
    bgCtx.save();
    var r = 20;
    bgCtx.strokeStyle = 'rgba(0, 240, 255, 0.9)';
    bgCtx.lineWidth = 2;
    bgCtx.shadowColor = '#00f0ff';
    bgCtx.shadowBlur = 10;

    bgCtx.beginPath();
    bgCtx.arc(marathonMouseX, marathonMouseY, r, 0, Math.PI * 2);
    bgCtx.stroke();

    for (var sp = 0; sp < 3; sp++) {
      var angle = now * 0.004 + sp * (Math.PI * 2 / 3);
      var sx = marathonMouseX + Math.cos(angle) * (r + 8);
      var sy = marathonMouseY + Math.sin(angle) * (r + 8);
      bgCtx.fillStyle = sp === 0 ? '#ffb703' : (sp === 1 ? '#ff007f' : '#00f0ff');
      bgCtx.beginPath();
      bgCtx.arc(sx, sy, 3, 0, Math.PI * 2);
      bgCtx.fill();
    }

    bgCtx.font = 'bold 12px VT323, monospace';
    bgCtx.fillStyle = '#00f0ff';
    bgCtx.fillText(
      'HEXTECH [' + Math.floor(marathonMouseX) + ',' + Math.floor(marathonMouseY) + '] // RESONANCE',
      marathonMouseX + r + 14,
      marathonMouseY - 4
    );
    bgCtx.restore();
  }

  // --- Nothing OS & Glyph Interface Canvas Engine ---
  var nothingGlyphFlashTimer = 0;
  triggerNothingGlyphFlash = function () {
    nothingGlyphFlashTimer = 0.55;
  };

  function drawNothingFrame(now, dt) {
    bgCtx.clearRect(0, 0, width, height);

    // 1. Ambient Flash Pulse on Interactive Action
    if (nothingGlyphFlashTimer > 0) {
      nothingGlyphFlashTimer -= dt;
      var flashAlpha = Math.min(0.28, (nothingGlyphFlashTimer / 0.55) * 0.28);
      bgCtx.fillStyle = 'rgba(255, 255, 255, ' + flashAlpha + ')';
      bgCtx.fillRect(0, 0, width, height);
    }

    // 2. Interactive Mouse Dot Matrix Reticle
    if (marathonMouseActive && marathonMouseX > 0 && marathonMouseY > 0) {
      drawNothingMouseReticle(now);
    }
  }

  function drawNothingMouseReticle(now) {
    bgCtx.save();
    var r = 16;
    bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    bgCtx.lineWidth = 1.5;
    bgCtx.beginPath();
    bgCtx.arc(marathonMouseX, marathonMouseY, r, 0, Math.PI * 2);
    bgCtx.stroke();

    bgCtx.fillStyle = '#d71920';
    bgCtx.beginPath();
    bgCtx.arc(marathonMouseX, marathonMouseY, 2.5, 0, Math.PI * 2);
    bgCtx.fill();

    bgCtx.font = '9px Doto, monospace';
    bgCtx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    bgCtx.fillText(
      '[' + Math.floor(marathonMouseX) + ',' + Math.floor(marathonMouseY) + ']',
      marathonMouseX + r + 8,
      marathonMouseY + 3
    );
    bgCtx.restore();
  }

  var lastTime = performance.now();

  function drawGlitchFrame(now) {
    if (motionIsReduced()) {
      bgCtx.clearRect(0, 0, width, height);
      // Se sigue programando el frame para reanudar si cambia la preferencia.
      requestAnimationFrame(drawGlitchFrame);
      return;
    }

    var dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    if (currentTheme === 'marathon') {
      if (currentGamingStyle === 'dedsec') {
        drawDedsecFrame(now, dt);
      } else if (currentGamingStyle === 'arcane') {
        drawArcaneFrame(now, dt);
      } else {
        drawMarathonFrame(now, dt);
      }
    } else {
      if (currentNormalStyle === 'nothing') {
        drawNothingFrame(now, dt);
      } else {
        drawVhsFrame(now, dt);
      }
    }

    // Tracking tear / Horizontal slice displacement
    if (bgTrackingGlitch.active) {
      bgTrackingGlitch.timer -= dt;
      if (bgTrackingGlitch.timer <= 0) {
        bgTrackingGlitch.active = false;
      } else {
        bgCtx.save();
        for (var g = 0; g < bgTrackingGlitch.scanlines.length; g++) {
          var sl = bgTrackingGlitch.scanlines[g];
          sl.y = (sl.y + sl.speed * dt * 450) % height;
          var sy = Math.floor(sl.y);

          bgCtx.fillStyle = sl.color;
          bgCtx.globalAlpha = 0.45;
          bgCtx.fillRect(0, sy, width, sl.height);

          bgCtx.fillStyle = '#ffffff';
          bgCtx.globalAlpha = 0.8;
          for (var dot = 0; dot < 24; dot++) {
            var dotX = Math.random() * width;
            var dotW = 6 + Math.random() * 35;
            bgCtx.fillRect(dotX, sy + Math.random() * sl.height, dotW, 1.5);
          }
        }
        bgCtx.restore();
      }
    }

    // Periodic random mini tracking slice in VHS mode (every 4-7s)
    if (currentTheme !== 'marathon' && !bgIsPaused && !bgTrackingGlitch.active && Math.random() < 0.004) {
      triggerBackgroundGlitch(0.5);
    }

    requestAnimationFrame(drawGlitchFrame);
  }

  requestAnimationFrame(drawGlitchFrame);
})();
function updateLens() {
  var card = document.querySelector('.card');
  if (!card) return;
  if (
    innerWidth > 780 &&
    window.CSS &&
    CSS.supports('backdrop-filter', 'url(#lens) blur(1px)')
  ) {
    card.classList.add('lens');
  } else {
    card.classList.remove('lens');
  }
}
updateLens();
window.addEventListener('resize', updateLens);

function tear() {
  if (motionIsReduced()) return;
  triggerBackgroundGlitch(0.7);
  var d = document.getElementById('td'),
    t = document.getElementById('tt'),
    t0 = performance.now(),
    D = 380,
    b = document.body;
  b.classList.add('tearing', 'burst');
  setTimeout(function () {
    b.classList.remove('burst');
  }, 320);
  (function f(now) {
    var k = (now - t0) / D;
    if (k >= 1) {
      d.setAttribute('scale', 0);
      b.classList.remove('tearing');
      return;
    }
    d.setAttribute('scale', Math.sin(k * Math.PI) * 55);
    t.setAttribute('seed', Math.floor(Math.random() * 60));
    requestAnimationFrame(f);
  })(t0);
}

// --- Retro Web Audio Synthesizer & Procedural Music Engine ---
var sfxEnabled = safeStorage.getItem('afterx_sfx') === 'true';
var audioCtx = null;
var musicMasterGain = null;
var sfxMasterGain = null;
var vinylSource = null;
var vinylGain = null;
var musicSchedulerTimer = null;
var currentMusicTrack = null; // 'vhs' | 'marathon' | null
var musicStep = 0;
var nextStepTime = 0;
var distortionCurve808 = null;

function makeDistortionCurve(amount) {
  var k = typeof amount === 'number' ? amount : 22,
    n_samples = 44100,
    curve = new Float32Array(n_samples),
    deg = Math.PI / 180,
    i = 0,
    x;
  for (; i < n_samples; ++i) {
    x = (i * 2) / n_samples - 1;
    curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function getAudioContext() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    var AudioClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioClass();

    musicMasterGain = audioCtx.createGain();
    musicMasterGain.gain.setValueAtTime(sfxEnabled && !bgIsPaused ? 0.22 : 0.0001, audioCtx.currentTime);
    musicMasterGain.connect(audioCtx.destination);

    sfxMasterGain = audioCtx.createGain();
    sfxMasterGain.gain.setValueAtTime(0.28, audioCtx.currentTime);
    sfxMasterGain.connect(audioCtx.destination);
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

var lastBlipTime = 0;
function playBlip() {
  if (!sfxEnabled || bgIsPaused) return;
  var now = performance.now();
  if (now - lastBlipTime < 45) return;
  lastBlipTime = now;
  var ctx = getAudioContext();
  if (!ctx || !sfxMasterGain) return;
  var osc = ctx.createOscillator();
  var gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(840, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.045);
  gain.gain.setValueAtTime(0.06, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
  osc.connect(gain);
  gain.connect(sfxMasterGain);
  osc.start();
  osc.stop(ctx.currentTime + 0.045);
}

var lastGlitchSfxTime = 0;
function playGlitchSfx() {
  if (!sfxEnabled || bgIsPaused) return;
  var now = performance.now();
  if (now - lastGlitchSfxTime < 120) return;
  lastGlitchSfxTime = now;
  var ctx = getAudioContext();
  if (!ctx || !sfxMasterGain) return;
  var bufferSize = ctx.sampleRate * 0.12;
  var buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  var noise = ctx.createBufferSource();
  noise.buffer = buffer;
  var filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  var gain = ctx.createGain();
  gain.gain.setValueAtTime(0.09, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(sfxMasterGain);
  noise.start();
}

function playToggleSfx() {
  if (!sfxEnabled || bgIsPaused) return;
  var ctx = getAudioContext();
  if (!ctx || !sfxMasterGain) return;
  var osc = ctx.createOscillator();
  var gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(480, ctx.currentTime);
  gain.gain.setValueAtTime(0.05, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
  osc.connect(gain);
  gain.connect(sfxMasterGain);
  osc.start();
  osc.stop(ctx.currentTime + 0.035);
}

function playNothingClickSfx() {
  if (!sfxEnabled || bgIsPaused) return;
  var ctx = getAudioContext();
  if (!ctx || !sfxMasterGain) return;
  var osc = ctx.createOscillator();
  var gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1400, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.025);
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
  osc.connect(gain);
  gain.connect(sfxMasterGain);
  osc.start();
  osc.stop(ctx.currentTime + 0.025);
}

function playMacClickSfx() {
  if (!sfxEnabled || bgIsPaused) return;
  var ctx = getAudioContext();
  if (!ctx || !sfxMasterGain) return;
  var osc = ctx.createOscillator();
  var gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(680, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.045);
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
  osc.connect(gain);
  gain.connect(sfxMasterGain);
  osc.start();
  osc.stop(ctx.currentTime + 0.045);
}

// --- Vinyl Texture for Lo-Fi ---
function startVinylCrackle() {
  if (vinylSource || !audioCtx || !musicMasterGain) return;
  var bufferSize = audioCtx.sampleRate * 3;
  var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) {
    var v = (Math.random() * 2 - 1) * 0.04;
    if (Math.random() < 0.0006) v += (Math.random() * 2 - 1) * 0.35;
    data[i] = v;
  }
  vinylSource = audioCtx.createBufferSource();
  vinylSource.buffer = buffer;
  vinylSource.loop = true;

  var filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1600, audioCtx.currentTime);
  filter.Q.value = 0.9;

  vinylGain = audioCtx.createGain();
  vinylGain.gain.setValueAtTime(0.05, audioCtx.currentTime);

  vinylSource.connect(filter);
  filter.connect(vinylGain);
  vinylGain.connect(musicMasterGain);
  vinylSource.start();
}

function stopVinylCrackle() {
  if (vinylSource) {
    try {
      vinylSource.stop();
      vinylSource.disconnect();
    } catch (e) {}
    vinylSource = null;
  }
}

// --- Lo-Fi Sound Generators (Theme 1 - VHS) ---
var LOFI_CHORDS = [
  [146.83, 174.61, 220.00, 261.63, 329.63], // Dm9
  [98.00, 174.61, 246.94, 293.66, 329.63],  // G13
  [130.81, 164.81, 196.00, 246.94, 293.66], // Cmaj9
  [110.00, 174.61, 220.00, 277.18, 329.63]  // A7alt
];

function playLofiChord(chordFrequencies, time, duration) {
  if (!audioCtx || !musicMasterGain) return;
  var filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1400, time);
  filter.frequency.linearRampToValueAtTime(850, time + duration);

  var chordGain = audioCtx.createGain();
  chordGain.gain.setValueAtTime(0.001, time);
  chordGain.gain.linearRampToValueAtTime(0.07, time + 0.06);
  chordGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  chordFrequencies.forEach(function (freq) {
    var osc1 = audioCtx.createOscillator();
    var osc2 = audioCtx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.002, time);
    osc1.connect(filter);
    osc2.connect(filter);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration);
    osc2.stop(time + duration);
  });

  filter.connect(chordGain);
  chordGain.connect(musicMasterGain);
}

function playLofiKick(time) {
  if (!audioCtx || !musicMasterGain) return;
  var osc = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(125, time);
  osc.frequency.exponentialRampToValueAtTime(44, time + 0.12);
  gain.gain.setValueAtTime(0.36, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
  osc.connect(gain);
  gain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + 0.16);
}

function playLofiSnare(time) {
  if (!audioCtx || !musicMasterGain) return;
  var bufferSize = audioCtx.sampleRate * 0.12;
  var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  var noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  var filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1600, time);
  filter.Q.value = 1.3;
  var noiseGain = audioCtx.createGain();
  noiseGain.gain.setValueAtTime(0.18, time);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(musicMasterGain);
  noise.start(time);
  noise.stop(time + 0.12);

  var osc = audioCtx.createOscillator();
  var oscGain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(210, time);
  osc.frequency.exponentialRampToValueAtTime(95, time + 0.08);
  oscGain.gain.setValueAtTime(0.14, time);
  oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
  osc.connect(oscGain);
  oscGain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + 0.08);
}

function playLofiHat(time, vol) {
  if (!audioCtx || !musicMasterGain) return;
  var bufferSize = audioCtx.sampleRate * 0.04;
  var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  var noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  var filter = audioCtx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(6800, time);
  var gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol || 0.07, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.038);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(musicMasterGain);
  noise.start(time);
  noise.stop(time + 0.04);
}

function scheduleLofiStep(step, time) {
  var bar = Math.floor(step / 16);
  var stepInBar = step % 16;

  // Chords on beat 1 of each bar
  if (stepInBar === 0) {
    var chord = LOFI_CHORDS[bar % LOFI_CHORDS.length];
    playLofiChord(chord, time, 3.1);
  }

  // Soft kick pattern (step 0, step 6 with swing, step 10)
  if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
    var kickSwing = stepInBar === 6 ? 0.025 : 0;
    playLofiKick(time + kickSwing);
  }

  // Snare on beat 2 and 4 (step 4 and 12)
  if (stepInBar === 4 || stepInBar === 12) {
    playLofiSnare(time);
  }

  // Laid back hats
  if (stepInBar % 2 === 0) {
    var isAccent = stepInBar % 4 === 0;
    playLofiHat(time, isAccent ? 0.08 : 0.045);
  } else if (stepInBar === 7 || stepInBar === 15) {
    playLofiHat(time + 0.02, 0.03);
  }
}

// --- Trap Beat Sound Generators (Theme 2 - Marathon Gaming: Hard Tactical / Dark Phonk Drill) ---
var distortionCurveHard808 = null;

function playTrap808(freq, time, duration, slideToFreq) {
  if (!audioCtx || !musicMasterGain) return;
  if (!distortionCurveHard808) distortionCurveHard808 = makeDistortionCurve(72);

  var osc = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  osc.type = 'sine';

  // Hard punch transient drop
  osc.frequency.setValueAtTime(freq * 3.4, time);
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.04);

  // Optional 808 pitch glide / slide
  if (slideToFreq) {
    osc.frequency.setValueAtTime(freq, time + 0.18);
    osc.frequency.exponentialRampToValueAtTime(slideToFreq, time + 0.38);
  }

  // Heavy, sustained envelope with growl
  gain.gain.setValueAtTime(0.55, time);
  gain.gain.setValueAtTime(0.48, time + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  var shaper = audioCtx.createWaveShaper();
  shaper.curve = distortionCurveHard808;
  shaper.oversample = '4x';

  var lowPass = audioCtx.createBiquadFilter();
  lowPass.type = 'lowpass';
  lowPass.frequency.setValueAtTime(1400, time);

  osc.connect(shaper);
  shaper.connect(lowPass);
  lowPass.connect(gain);
  gain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + duration);
}

function playTrapKick(time) {
  if (!audioCtx || !musicMasterGain) return;
  var osc = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(260, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.055);
  gain.gain.setValueAtTime(0.58, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
  osc.connect(gain);
  gain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + 0.18);
}

function playTrapSnare(time) {
  if (!audioCtx || !musicMasterGain) return;
  // Layer 1: Sharp whip clap noise
  var bufferSize = audioCtx.sampleRate * 0.18;
  var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  var noise = audioCtx.createBufferSource();
  noise.buffer = buffer;

  var filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1800, time);
  filter.Q.value = 1.8;

  var noiseGain = audioCtx.createGain();
  // Pre-transient micro clap flam
  noiseGain.gain.setValueAtTime(0.18, time);
  noiseGain.gain.setValueAtTime(0.44, time + 0.015);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(musicMasterGain);
  noise.start(time);
  noise.stop(time + 0.18);

  // Layer 2: Tight body thud
  var osc = audioCtx.createOscillator();
  var oscGain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(280, time);
  osc.frequency.exponentialRampToValueAtTime(125, time + 0.05);
  oscGain.gain.setValueAtTime(0.36, time);
  oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
  osc.connect(oscGain);
  oscGain.connect(musicMasterGain);
  osc.start(time);
  osc.stop(time + 0.07);
}

function playTrapHat(time, vol, pitchMult) {
  if (!audioCtx || !musicMasterGain) return;
  var bufferSize = audioCtx.sampleRate * 0.038;
  var buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  var data = buffer.getChannelData(0);
  for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  var noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  var filter = audioCtx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(9200 * (pitchMult || 1), time);
  var gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol || 0.13, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.036);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(musicMasterGain);
  noise.start(time);
  noise.stop(time + 0.038);
}

// Dark Phonk / Reese Menacing Stab
function playTrapDarkHorn(freq, time, duration) {
  if (!audioCtx || !musicMasterGain) return;
  var osc1 = audioCtx.createOscillator();
  var osc2 = audioCtx.createOscillator();
  var gain = audioCtx.createGain();
  var filter = audioCtx.createBiquadFilter();

  osc1.type = 'sawtooth';
  osc2.type = 'sawtooth';
  osc1.frequency.setValueAtTime(freq, time);
  osc2.frequency.setValueAtTime(freq * 1.012, time); // Detuned for fat aggressive buzz

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, time);
  filter.frequency.exponentialRampToValueAtTime(580, time + duration);
  filter.Q.value = 4.2;

  gain.gain.setValueAtTime(0.09, time);
  gain.gain.setValueAtTime(0.12, time + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(musicMasterGain);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + duration);
  osc2.stop(time + duration);
}

var TRAP_DARK_RIFF = [
  138.59, // C#3 (Dark tonic)
  130.81, // C3 (Dissonant Phrygian lead)
  164.81, // E3
  123.47, // B2
];

function scheduleTrapStep(step, time) {
  var bar = Math.floor(step / 16);
  var stepInBar = step % 16;

  // Heavy 808 Bass Line with Slides (C# Minor / Phonk Drive)
  var cSharp = 34.65; // C#1
  var e1 = 41.20;     // E1
  var d1 = 36.71;     // D1
  var b0 = 30.87;     // B0

  if (stepInBar === 0) {
    if (bar === 0) playTrap808(cSharp, time, 0.72);
    else if (bar === 1) playTrap808(e1, time, 0.72);
    else if (bar === 2) playTrap808(cSharp, time, 0.72);
    else if (bar === 3) playTrap808(d1, time, 0.65, cSharp); // Slide down
  } else if (stepInBar === 6 && (bar === 0 || bar === 2)) {
    playTrap808(cSharp, time, 0.42);
  } else if (stepInBar === 11 && bar === 1) {
    // Aggressive octave slide
    playTrap808(cSharp, time, 0.62, cSharp * 2);
  } else if (stepInBar === 10 && bar === 3) {
    playTrap808(b0, time, 0.55);
  }

  // Heavy Punch Kick Pattern (Syncopated drill/trap)
  if (stepInBar === 0 || stepInBar === 6 || (bar % 2 === 1 && stepInBar === 10) || stepInBar === 13) {
    playTrapKick(time);
  }

  // Crisp Hard Snare (Halftime: step 8 + roll ghost on step 15 bar 3)
  if (stepInBar === 8) {
    playTrapSnare(time);
  } else if (bar === 3 && (stepInBar === 14 || stepInBar === 15)) {
    playTrapSnare(time);
  }

  // Rapid Hi-Hat Sizzles & Triplets
  if (bar === 1 && stepInBar >= 12) {
    // 32nd triplet sizzle
    playTrapHat(time, 0.14, 1.2);
    playTrapHat(time + 0.034, 0.12, 1.4);
    playTrapHat(time + 0.068, 0.11, 1.6);
  } else if (bar === 3 && stepInBar >= 12) {
    // Ascending pitch roll
    playTrapHat(time, 0.13, 1.1);
    playTrapHat(time + 0.028, 0.13, 1.3);
    playTrapHat(time + 0.056, 0.12, 1.5);
    playTrapHat(time + 0.084, 0.11, 1.8);
  } else if (stepInBar % 2 === 0) {
    playTrapHat(time, stepInBar % 4 === 0 ? 0.15 : 0.09, 1.0);
  }

  // Menacing Dark Reese/Horn Stab (Heavy dark tactical theme)
  if (stepInBar === 0 || stepInBar === 4 || stepInBar === 9) {
    var riffIdx = (bar + (stepInBar === 9 ? 1 : 0)) % TRAP_DARK_RIFF.length;
    playTrapDarkHorn(TRAP_DARK_RIFF[riffIdx], time, 0.38);
  }
}

// --- Scheduler Loop ---
function scheduleMusic() {
  if (!sfxEnabled || bgIsPaused || !audioCtx || !musicMasterGain) return;

  var lookahead = 0.12;
  var stepDuration = currentMusicTrack === 'marathon' ? (60 / 138) / 4 : (60 / 74) / 4;

  while (nextStepTime < audioCtx.currentTime + lookahead) {
    if (currentMusicTrack === 'marathon') {
      scheduleTrapStep(musicStep, nextStepTime);
    } else {
      scheduleLofiStep(musicStep, nextStepTime);
    }
    nextStepTime += stepDuration;
    musicStep = (musicStep + 1) % 64;
  }
}

function startThemeMusic(theme) {
  currentMusicTrack = theme;
  if (!sfxEnabled || bgIsPaused) return;

  var ctx = getAudioContext();
  if (!ctx || !musicMasterGain) return;

  musicStep = 0;
  nextStepTime = ctx.currentTime + 0.05;

  if (theme === 'marathon') {
    stopVinylCrackle();
  } else {
    startVinylCrackle();
  }

  musicMasterGain.gain.setValueAtTime(0.001, ctx.currentTime);
  musicMasterGain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.35);

  if (!musicSchedulerTimer) {
    musicSchedulerTimer = setInterval(scheduleMusic, 35);
  }
}

function stopThemeMusic() {
  if (musicMasterGain && audioCtx) {
    musicMasterGain.gain.setValueAtTime(musicMasterGain.gain.value, audioCtx.currentTime);
    musicMasterGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.2);
  }
  stopVinylCrackle();
  if (musicSchedulerTimer) {
    clearInterval(musicSchedulerTimer);
    musicSchedulerTimer = null;
  }
}

function switchMusicTrack(theme) {
  currentMusicTrack = theme;
  if (!sfxEnabled || bgIsPaused) return;

  var ctx = getAudioContext();
  if (!ctx || !musicMasterGain) return;

  musicMasterGain.gain.setValueAtTime(musicMasterGain.gain.value, ctx.currentTime);
  musicMasterGain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.2);

  setTimeout(function () {
    if (!sfxEnabled || bgIsPaused) return;
    musicStep = 0;
    nextStepTime = ctx.currentTime + 0.05;
    if (theme === 'marathon') {
      stopVinylCrackle();
    } else {
      startVinylCrackle();
    }
    musicMasterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    musicMasterGain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.25);
  }, 200);
}

function pauseMusic() {
  if (musicMasterGain && audioCtx) {
    musicMasterGain.gain.setValueAtTime(musicMasterGain.gain.value, audioCtx.currentTime);
    musicMasterGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.06);
  }
}

function resumeMusic() {
  if (!sfxEnabled) return;
  var ctx = getAudioContext();
  if (!ctx || !musicMasterGain) return;
  nextStepTime = ctx.currentTime + 0.05;
  if (currentTheme !== 'marathon') {
    startVinylCrackle();
  } else {
    stopVinylCrackle();
  }
  musicMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  musicMasterGain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.15);
  if (!musicSchedulerTimer) {
    musicSchedulerTimer = setInterval(scheduleMusic, 35);
  }
}

var tabs = document.querySelectorAll('.tab'),
  ps = document.querySelectorAll('.panel');

function switchTab(targetTab, isInteractive) {
  if (isInteractive) {
    if (currentTheme !== 'marathon') {
      if (currentNormalStyle === 'nothing') {
        triggerNothingGlyphFlash();
        playNothingClickSfx();
      } else if (currentNormalStyle === 'macos') {
        playMacClickSfx();
      } else {
        playBlip();
      }
    } else {
      playBlip();
    }
    var isReduced = motionIsReduced();
    if (!isReduced) {
      tear();
      document.body.classList.add('zap');
      setTimeout(function () {
        document.body.classList.remove('zap');
      }, 280);
    }
  }
  tabs.forEach(function (x) {
    var isSelected = x === targetTab;
    x.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    x.setAttribute('tabindex', isSelected ? '0' : '-1');
  });
  ps.forEach(function (p) {
    p.classList.toggle('on', p.id === 'p' + targetTab.dataset.ch);
  });
  if (isInteractive && window.innerWidth <= 780) {
    var rightSection = document.querySelector('.right');
    if (rightSection) {
      rightSection.scrollIntoView({ behavior: motionIsReduced() ? 'auto' : 'smooth', block: 'nearest' });
    }
  }
}

tabs.forEach(function (b) {
  b.addEventListener('click', function () {
    switchTab(b, true);
  });
});

var tabsContainer = document.querySelector('.tabs');
if (tabsContainer) {
  tabsContainer.addEventListener('keydown', function (e) {
    var i = [].indexOf.call(tabs, document.activeElement);
    if (i < 0) return;
    var nextIndex = -1;
    if (e.key === 'ArrowRight') {
      nextIndex = (i + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (i - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex >= 0) {
      e.preventDefault();
      var n = tabs[nextIndex];
      n.focus();
      switchTab(n, true);
    }
  });
}

document.getElementById('d').textContent =
  'SP  ' +
  new Date()
    .toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    })
    .toUpperCase()
    .replace(',', '');

function burst() {
  if (bgIsPaused || motionIsReduced()) {
    setTimeout(burst, 2500);
    return;
  }
  document.body.classList.add('burst');
  setTimeout(function () {
    document.body.classList.remove('burst');
  }, 320);
  setTimeout(burst, 6000 + Math.random() * 7000);
}
setTimeout(burst, 3500);
var s = 0,
  el = document.getElementById('t');
setInterval(function () {
  if (bgIsPaused) return;
  s++;
  var h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    c = s % 60;
  el.textContent =
    'TIME ' + h + ':' + (m < 10 ? '0' : '') + m + ':' + (c < 10 ? '0' : '') + c;
}, 1000);

// --- GitHub Repositories (Canal Proyectos) ---
const GITHUB_USERNAME = 'AfterEquis';
const GITHUB_API_URL = `https://api.github.com/users/${GITHUB_USERNAME}/repos`;
const GITHUB_CACHE_KEY = 'afterx_github_repos';
const GITHUB_CACHE_TIME_KEY = 'afterx_github_repos_time';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

const LANG_COLORS = {
  Python: '#3572A5',
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  C: '#555555',
  'C++': '#f34b7d',
  Rust: '#dea584',
  Go: '#00ADD8',
  Java: '#b07219',
  Kotlin: '#A97BFF',
  Lua: '#000080',
};

function sanitizeUrl(url) {
  if (!url || typeof url !== 'string') return '#';
  var trimmed = url.trim();
  try {
    var parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch (e) {}
  return '#';
}

var ALLOWED_IMAGE_HOSTS = [
  'i.ytimg.com',
  'i1.ytimg.com',
  'i2.ytimg.com',
  'i3.ytimg.com',
  'i4.ytimg.com',
  'cdn.cloudflare.steamstatic.com',
  'steamcdn-a.akamaihd.net',
  'avatars.githubusercontent.com',
  'scdn.co',
];

function sanitizeImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  var trimmed = url.trim();
  try {
    var parsed = new URL(trimmed, window.location.origin);
    if (parsed.origin === window.location.origin) {
      return parsed.href;
    }
    if (parsed.protocol === 'https:') {
      var hostname = parsed.hostname.toLowerCase();
      var isAllowed = ALLOWED_IMAGE_HOSTS.some(function (allowed) {
        return hostname === allowed || hostname.endsWith('.' + allowed);
      });
      if (isAllowed) return parsed.href;
    }
  } catch (e) {}
  return '';
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, function (tag) {
    return (
      {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;',
      }[tag] || tag
    );
  });
}

// --- Contacto ---
// TODO(Alberto): si quieres mostrar un email de contacto en "Sobre mí",
// escríbelo aquí (p. ej. 'hola@ejemplo.com') y aparecerá como enlace mailto.
// Déjalo vacío ('') para no publicar ningún email.
const CONTACT_EMAIL = '';

(function renderContactEmail() {
  var slot = document.getElementById('contact-email');
  if (!slot || !CONTACT_EMAIL) return;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(CONTACT_EMAIL)) return;
  var a = document.createElement('a');
  a.className = 'btn';
  a.href = 'mailto:' + CONTACT_EMAIL;
  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#ml');
  svg.appendChild(use);
  a.appendChild(document.createTextNode('Email '));
  a.appendChild(svg);
  slot.appendChild(a);
})();

// --- Proyectos curados (lista blanca) ---
// El escaparate lo decide esta lista, no la fecha de push: la API de GitHub
// solo enriquece las tarjetas con estrellas. Sin API (o con 403) las tarjetas
// se quedan tal cual; nunca se sustituyen por un mensaje de error.
const CURATED_PROJECTS = [
  {
    repo: 'Afterwave',
    name: 'Afterwave',
    description:
      'Combina varias salidas de audio y micrófonos a la vez en Linux con PipeWire: escucha y habla por varios dispositivos sin pelearte con la configuración.',
    meta: 'Linux · PipeWire',
    language: 'Shell',
  },
  {
    repo: 'AfterGrid',
    name: 'AfterGrid',
    description:
      'Chat cifrado por terminal, sin cuentas: creas una sala, compartes el enlace y a escribir.',
    meta: 'Terminal · Cifrado',
    language: 'Python',
  },
  {
    repo: 'music-organizer',
    name: 'music-organizer',
    description:
      'Descarga música y la organiza automáticamente por género en carpetas, lista para llevar en un USB.',
    meta: 'CLI · Música',
    language: 'Python',
  },
  {
    repo: 'AudioVisual',
    name: 'AudioVisual',
    description:
      'Guiones y proyectos de edición de vídeo y fotografía: el lado creativo, detrás del canal de YouTube.',
    meta: 'Vídeo · Fotografía',
    language: null,
  },
];

function renderCuratedProjects(container, enrichmentByRepo) {
  container.textContent = '';
  var fragment = document.createDocumentFragment();
  CURATED_PROJECTS.forEach(function (project) {
    var a = document.createElement('a');
    a.className = 'item';
    var safeHref = sanitizeUrl(
      'https://github.com/' + GITHUB_USERNAME + '/' + project.repo,
    );
    a.href = safeHref === '#' ? 'https://github.com/' + GITHUB_USERNAME : safeHref;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    var h3 = document.createElement('h3');
    h3.textContent = project.name;
    a.appendChild(h3);

    var desc = document.createElement('p');
    desc.textContent = project.description;
    a.appendChild(desc);

    var row = document.createElement('div');
    row.className = 'row';

    var metaSpan = document.createElement('span');
    if (project.language) {
      metaSpan.className = 'lang';
      metaSpan.style.setProperty('--c', LANG_COLORS[project.language] || '#58a6ff');
    }
    metaSpan.textContent = project.meta;
    row.appendChild(metaSpan);

    var statsDiv = document.createElement('div');
    var extra = enrichmentByRepo
      ? enrichmentByRepo[project.repo.toLowerCase()]
      : null;
    if (extra && extra.stargazers_count > 0) {
      var starSpan = document.createElement('span');
      starSpan.className = 'stat-badge';
      starSpan.textContent = '⭐ ' + extra.stargazers_count;
      statsDiv.appendChild(starSpan);
    }
    row.appendChild(statsDiv);

    a.appendChild(row);
    fragment.appendChild(a);
  });
  container.appendChild(fragment);
}

function enrichmentFromRepos(repos) {
  var map = {};
  if (!Array.isArray(repos)) return map;
  repos.forEach(function (repo) {
    if (repo && typeof repo.name === 'string') {
      map[repo.name.toLowerCase()] = repo;
    }
  });
  return map;
}

async function loadGitHubRepos() {
  var container = document.getElementById('gh-repos');
  if (!container) return;

  // Las tarjetas curadas se pintan siempre, sin depender de la red.
  renderCuratedProjects(container, null);

  var cachedData = safeStorage.getItem(GITHUB_CACHE_KEY);
  var cachedTime = safeStorage.getItem(GITHUB_CACHE_TIME_KEY);
  var now = Date.now();

  if (cachedData && cachedTime) {
    try {
      var parsed = JSON.parse(cachedData);
      if (Array.isArray(parsed) && parsed.length > 0) {
        var isValidSchema = parsed.every(function (item) {
          return item && typeof item === 'object' && typeof item.name === 'string';
        });
        if (isValidSchema) {
          renderCuratedProjects(container, enrichmentFromRepos(parsed));
          if (now - Number(cachedTime) < CACHE_TTL_MS) return;
          // Caché caducada pero buena: se queda pintada mientras se refresca.
          // (Antes hasValidCache solo era true con caché fresca y un 403
          // posterior sobrescribía estos datos con un mensaje de error.)
        } else {
          console.warn('[Security] Caché corrupta o inválida en localStorage, descartando.');
          safeStorage.removeItem(GITHUB_CACHE_KEY);
          safeStorage.removeItem(GITHUB_CACHE_TIME_KEY);
        }
      }
    } catch (e) {
      console.warn('[Security] Error al procesar caché de GitHub:', e.message);
      safeStorage.removeItem(GITHUB_CACHE_KEY);
      safeStorage.removeItem(GITHUB_CACHE_TIME_KEY);
    }
  }

  var GITHUB_COOLDOWN_KEY = 'afterx_gh_cooldown';
  var cooldownUntil = Number(safeStorage.getItem(GITHUB_COOLDOWN_KEY) || 0);
  if (now < cooldownUntil) return;

  try {
    var response = await fetch(GITHUB_API_URL, {
      headers: {
        Accept: 'application/vnd.github.v3+json',
      },
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      // 403/429 u otro error: se conserva lo ya pintado (curado o caché).
      if (response.status === 403 || response.status === 429) {
        safeStorage.setItem(GITHUB_COOLDOWN_KEY, (now + 5 * 60 * 1000).toString());
      }
      return;
    }

    var data = await response.json();
    if (!Array.isArray(data)) return;

    var ownRepos = data.filter(function (repo) {
      return repo && !repo.fork;
    });

    safeStorage.setItem(GITHUB_CACHE_KEY, JSON.stringify(ownRepos));
    safeStorage.setItem(GITHUB_CACHE_TIME_KEY, now.toString());

    renderCuratedProjects(container, enrichmentFromRepos(ownRepos));
  } catch (err) {
    // Sin red: las tarjetas curadas (y la caché si la había) se quedan.
    console.warn('No se pudo enriquecer proyectos desde la API de GitHub:', err);
  }
}

loadGitHubRepos();

// --- YouTube Multi-Video Loader ---
async function loadYouTubeVideos() {
  var container = document.getElementById('yt-list');
  if (!container) return;

  try {
    var response = await fetch('./videos.json', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;

    var videos = await response.json();
    if (!Array.isArray(videos) || videos.length === 0) return;

    var latest = videos[0];
    if (!latest || !latest.title || !latest.url) return;

    function formatPubDate(isoStr) {
      if (!isoStr) return '';
      var d = new Date(isoStr);
      return !isNaN(d.getTime())
        ? ' · ' +
            d.toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
        : '';
    }

    container.textContent = '';
    var frag = document.createDocumentFragment();

    var mainCard = document.createElement('a');
    mainCard.className = 'item vid';
    var safeLatestUrl = sanitizeUrl(latest.url);
    mainCard.href = safeLatestUrl === '#' ? 'https://youtube.com/@afterxesp' : safeLatestUrl;
    mainCard.target = '_blank';
    mainCard.rel = 'noopener noreferrer';

    var thumb = document.createElement('div');
    thumb.className = 'thumb';
    if (latest.thumbnail) {
      var safeLatestImg = sanitizeImageUrl(latest.thumbnail);
      if (safeLatestImg) {
        var img = document.createElement('img');
        img.src = safeLatestImg;
        img.alt = latest.title || 'Miniatura de vídeo';
        img.loading = 'lazy';
        img.style.position = 'absolute';
        img.style.inset = '0';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        thumb.appendChild(img);
      }
    }
    var play = document.createElement('span');
    play.className = 'play';
    play.textContent = '▶';
    thumb.appendChild(play);
    mainCard.appendChild(thumb);

    var info = document.createElement('div');
    var h3 = document.createElement('h3');
    h3.textContent = latest.title || '';
    info.appendChild(h3);

    var p = document.createElement('p');
    p.textContent = 'Canal AfterXEsp_' + formatPubDate(latest.published);
    info.appendChild(p);

    mainCard.appendChild(info);
    frag.appendChild(mainCard);

    if (videos.length >= 3) {
      var grid = document.createElement('div');
      grid.className = 'yt-mini-grid';
      [videos[1], videos[2]].forEach(function (v) {
        var card = document.createElement('a');
        card.className = 'yt-mini-card';
        var safeMiniUrl = sanitizeUrl(v.url);
        card.href = safeMiniUrl === '#' ? 'https://youtube.com/@afterxesp' : safeMiniUrl;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';

        var miniThumb = document.createElement('div');
        miniThumb.className = 'thumb';
        miniThumb.style.aspectRatio = '16/9';
        if (v.thumbnail) {
          var safeMiniImg = sanitizeImageUrl(v.thumbnail);
          if (safeMiniImg) {
            var miniImg = document.createElement('img');
            miniImg.src = safeMiniImg;
            miniImg.alt = v.title || 'Miniatura';
            miniImg.loading = 'lazy';
            miniImg.style.position = 'absolute';
            miniImg.style.inset = '0';
            miniImg.style.width = '100%';
            miniImg.style.height = '100%';
            miniImg.style.objectFit = 'cover';
            miniThumb.appendChild(miniImg);
          }
        }
        var miniPlay = document.createElement('span');
        miniPlay.className = 'play';
        miniPlay.style.fontSize = '18px';
        miniPlay.style.padding = '0 12px';
        miniPlay.textContent = '▶';
        miniThumb.appendChild(miniPlay);
        card.appendChild(miniThumb);

        var h4 = document.createElement('h4');
        h4.textContent = v.title || '';
        card.appendChild(h4);

        var cardP = document.createElement('p');
        cardP.textContent = 'AfterXEsp_' + formatPubDate(v.published);
        card.appendChild(cardP);

        grid.appendChild(card);
      });
      frag.appendChild(grid);
    }

    container.appendChild(frag);
  } catch (err) {
    console.warn('Could not load latest YouTube videos from videos.json:', err);
  }
}

loadYouTubeVideos();

// --- Steam Recent Games Loader (Marathon / Gaming Tab) ---
async function loadSteamGames() {
  var container = document.querySelector('#p3 .marathon-only');
  if (!container) return;

  try {
    var response = await fetch('./data/games.json', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;

    var games = await response.json();
    if (!Array.isArray(games) || games.length === 0) return;

    var staticCards = container.querySelectorAll('.item.marathon-item');
    staticCards.forEach(function (card) {
      card.remove();
    });

    var fragment = document.createDocumentFragment();
    games.forEach(function (game, index) {
      var appIdNum = parseInt(game.appid, 10);
      var card = document.createElement(appIdNum > 0 ? 'a' : 'div');
      card.className = 'item marathon-item vid';
      if (appIdNum > 0) {
        card.href = 'https://store.steampowered.com/app/' + appIdNum;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
      }

      if (game.image) {
        var safeGameImg = sanitizeImageUrl(game.image);
        if (safeGameImg) {
          var thumb = document.createElement('div');
          thumb.className = 'thumb';
          thumb.style.aspectRatio = '460 / 215';

          var img = document.createElement('img');
          img.src = safeGameImg;
          img.alt = game.name || 'Juego Steam';
          img.loading = 'lazy';
          img.style.position = 'absolute';
          img.style.inset = '0';
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'cover';

          thumb.appendChild(img);
          card.appendChild(thumb);
        }
      }

      var info = document.createElement('div');
      info.style.minWidth = '0';
      info.style.flex = '1';

      var tag = document.createElement('div');
      tag.className = 'item-tag';
      if (index === 0) {
        tag.textContent = 'MAIN TACTICAL';
        info.appendChild(tag);
      } else if (index === 1 || index === 2) {
        tag.textContent = 'EN ROTACIÓN';
        tag.style.color = '#ff6b35';
        tag.style.background = 'rgba(255, 107, 53, 0.15)';
        info.appendChild(tag);
      } else {
        tag.textContent = 'ACTIVO';
        tag.style.color = '#00f0ff';
        tag.style.background = 'rgba(0, 240, 255, 0.12)';
        info.appendChild(tag);
      }

      var h3 = document.createElement('h3');
      h3.textContent = game.name || '';
      info.appendChild(h3);

      var p = document.createElement('p');
      var hoursVal = typeof game.hours === 'number' ? game.hours : parseFloat(game.hours) || 0;
      p.textContent = hoursVal + ' H // 2 SEM';
      info.appendChild(p);

      card.appendChild(info);
      fragment.appendChild(card);
    });

    container.appendChild(fragment);
  } catch (err) {
    console.warn('Could not load Steam games from ./data/games.json:', err);
  }
}

loadSteamGames();

// --- Interactive VHS Controls ---
var btnPlay = document.getElementById('btn-play');
var playClickTimer = null;
function syncPlayButton() {
  if (!btnPlay) return;
  btnPlay.textContent = bgIsPaused ? '⏸ PAUSE' : '▶ PLAY';
  btnPlay.classList.toggle('flashing', bgIsPaused);
}
function toggleVhsPlayback() {
  var willPause = !bgIsPaused;
  pausedByReducedMotion = false;
  // Pulsar PLAY es una decisión explícita: reactiva el movimiento aunque el
  // sistema pida reduced-motion (las animaciones CSS siguen paradas).
  motionOverride = !willPause;
  setBackgroundPaused(willPause);
  document.body.classList.toggle('paused', willPause);
  syncPlayButton();
  if (willPause) {
    pauseMusic();
  } else {
    resumeMusic();
    playToggleSfx();
  }
}
if (bgIsPaused) {
  // Arranque con reduced-motion: estado pausado coherente desde el inicio.
  document.body.classList.add('paused');
  syncPlayButton();
}
if (btnPlay) {
  btnPlay.addEventListener('click', function () {
    // Deja una pequeña ventana para que el doble clic abra Favoritos sin
    // alternar dos veces la reproducción.
    window.clearTimeout(playClickTimer);
    playClickTimer = window.setTimeout(toggleVhsPlayback, 320);
  });
}

// --- Álbumes de YouTube Music y previews al pasar el cursor ---
var favoritesMenu = document.getElementById('spotify-menu');
var favoritesOverlay = document.getElementById('spotify-menu-overlay');
var favoritesClose = document.getElementById('spotify-menu-close');
var ytPreviewPlayer = null;
var activePreviewCard = null;
var activePreviewMount = null;
var ytApiPromise = null;

// Las portadas (oEmbed de Spotify) se piden la primera vez que se abre el
// menú, no al cargar la página. Los enlaces abren YouTube Music.
var albumCoversLoaded = false;
function loadAlbumCovers() {
  if (albumCoversLoaded) return;
  albumCoversLoaded = true;
  document.querySelectorAll('.spotify-album-card[data-album-id]').forEach(function (card) {
    var image = card.querySelector('.spotify-cover img');
    if (!image) return;
    var spotifyUrl = 'https://open.spotify.com/album/' + encodeURIComponent(card.dataset.albumId);
    var endpoint = 'https://open.spotify.com/oembed?url=' + encodeURIComponent(spotifyUrl);
    fetch(endpoint)
      .then(function (response) {
        if (!response.ok) throw new Error('Spotify oEmbed respondió ' + response.status);
        return response.json();
      })
      .then(function (data) {
        var safeThumb = sanitizeImageUrl(data && data.thumbnail_url);
        if (safeThumb) image.src = safeThumb;
        else image.remove();
      })
      .catch(function (error) {
        console.warn('No se pudo cargar la portada de ' + card.dataset.albumName + ':', error);
        image.remove();
      });
  });
}

function loadYouTubeIframeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise(function (resolve) {
    var previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof previousReady === 'function') previousReady();
      resolve(window.YT);
    };
    var script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

function stopAlbumPreview() {
  if (ytPreviewPlayer) {
    try { ytPreviewPlayer.destroy(); } catch (_) { /* player may already be gone */ }
  }
  ytPreviewPlayer = null;
  if (activePreviewCard) {
    activePreviewCard.classList.remove('preview-playing');
  }
  if (activePreviewMount) activePreviewMount.remove();
  activePreviewMount = null;
  activePreviewCard = null;
}

function startAlbumPreview(card) {
  var videoId = card.dataset.ytVideo;
  if (!videoId || activePreviewCard === card || motionIsReduced()) return;
  stopAlbumPreview();
  activePreviewCard = card;
  var cover = card.querySelector(".spotify-cover");
  if (!cover) return;
  var mount = document.createElement('span');
  mount.className = 'youtube-preview';
  mount.setAttribute('aria-label', 'Vista previa de YouTube');
  cover.appendChild(mount);
  activePreviewMount = mount;
  card.classList.add('preview-playing');

  loadYouTubeIframeApi().then(function (YT) {
    if (activePreviewCard !== card || !mount.isConnected) return;
    var playerHost = document.createElement('span');
    playerHost.className = 'youtube-preview-player';
    mount.appendChild(playerHost);
    ytPreviewPlayer = new YT.Player(playerHost, {
      width: '100%',
      height: '100%',
      videoId: videoId,
      playerVars: {
        controls: 0,
        disablekb: 1,
        playsinline: 1,
        rel: 0,
        start: 0,
        origin: window.location.origin
      },
      events: {
        onReady: function (event) {
          if (activePreviewCard !== card) return;
          var player = event.target;
          var duration = player.getDuration();
          if (duration > 0) {
            player.seekTo(duration / 2, true);
          } else {
            var attempts = 0;
            var waitDuration = window.setInterval(function () {
              if (activePreviewCard !== card || player !== ytPreviewPlayer || attempts++ > 20) {
                window.clearInterval(waitDuration);
                return;
              }
              var d = player.getDuration();
              if (d > 0) {
                window.clearInterval(waitDuration);
                player.seekTo(d / 2, true);
              }
            }, 250);
          }
        },
        onStateChange: function (event) {
          if (event.data !== YT.PlayerState.PLAYING || activePreviewCard !== card) return;
          var player = event.target;
          var duration = player.getDuration();
          if (duration > 0) {
            var current = player.getCurrentTime();
            if (current < duration / 2 - 1) {
              player.seekTo(duration / 2, true);
            }
          }
        },
        onAutoplayBlocked: function () {
          if (activePreviewCard !== card || mount.querySelector('.youtube-preview-activate')) return;
          var activate = document.createElement('button');
          activate.type = 'button';
          activate.className = 'youtube-preview-activate';
          activate.textContent = '▶ Activar audio';
          activate.addEventListener('click', function (clickEvent) {
            clickEvent.preventDefault();
            clickEvent.stopPropagation();
            if (ytPreviewPlayer) ytPreviewPlayer.playVideo();
            activate.remove();
          });
          mount.appendChild(activate);
        },
        onError: function (event) {
          if (activePreviewCard !== card) return;
          console.warn('YouTube error:', event.data);
          if (ytPreviewPlayer) {
            try { ytPreviewPlayer.destroy(); } catch (_) { }
            ytPreviewPlayer = null;
          }
          mount.replaceChildren();
          var fallback = document.createElement('a');
          fallback.className = 'youtube-preview-error';
          fallback.href = card.href;
          fallback.target = '_blank';
          fallback.rel = 'noopener noreferrer';
          fallback.textContent = 'No se pudo cargar. Abrir en YouTube ↗';
          fallback.addEventListener('click', function (clickEvent) { clickEvent.stopPropagation(); });
          mount.appendChild(fallback);
        }
      }
    });
  }).catch(function (error) {
    console.warn('No se pudo iniciar la vista previa de YouTube:', error);
    stopAlbumPreview();
  });
}
var favoritesOpener = null;
function openFavoritesMenu() {
  if (!favoritesMenu || !favoritesOverlay) return;
  favoritesOpener = document.activeElement;
  loadAlbumCovers();
  window.clearTimeout(playClickTimer);
  favoritesMenu.classList.add('active');
  favoritesOverlay.classList.add('active');
  favoritesMenu.setAttribute('aria-hidden', 'false');
  favoritesOverlay.setAttribute('aria-hidden', 'false');
  favoritesMenu.focus();
}
function closeFavoritesMenu() {
  if (!favoritesMenu || !favoritesOverlay) return;
  stopAlbumPreview();
  favoritesMenu.classList.remove('active');
  favoritesOverlay.classList.remove('active');
  favoritesMenu.setAttribute('aria-hidden', 'true');
  favoritesOverlay.setAttribute('aria-hidden', 'true');
  var opener = favoritesOpener && favoritesOpener !== document.body ? favoritesOpener : btnPlay;
  favoritesOpener = null;
  if (opener) opener.focus();
}
if (btnPlay) btnPlay.addEventListener('dblclick', openFavoritesMenu);
// Equivalente visible/táctil/teclado del doble clic: botón ♪ ÁLBUMES.
var btnFavorites = document.getElementById('btn-favorites');
if (btnFavorites) btnFavorites.addEventListener('click', openFavoritesMenu);
// Previews al pasar el cursor (solo ratón fino; en táctil el toque abre el
// álbum y con teclado no se dispara audio sin pedirlo).
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.spotify-album-card[data-yt-video]').forEach(function (card) {
    card.addEventListener('mouseenter', function () {
      startAlbumPreview(card);
    });
    card.addEventListener('mouseleave', function () {
      if (activePreviewCard === card) stopAlbumPreview();
    });
  });
}
if (favoritesClose) favoritesClose.addEventListener('click', closeFavoritesMenu);
if (favoritesOverlay) favoritesOverlay.addEventListener('click', closeFavoritesMenu);
document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape' && favoritesMenu && favoritesMenu.classList.contains('active')) {
    closeFavoritesMenu();
  }
});

// --- Theme Switcher (VHS Glitch vs Marathon Gaming) via TRACKING ---
var btnTracking = document.getElementById('btn-tracking');
var tab1 = document.getElementById('tab-1');
var tab2 = document.getElementById('tab-2');
var tab3 = document.getElementById('tab-3');

var sfxToggle = document.getElementById('sfx-toggle');
function updateSfxButton() {
  if (!sfxToggle) return;
  var themeLabel = currentTheme === 'marathon' ? 'TRAP' : (currentNormalStyle === 'nothing' ? 'GLYPH' : 'LO-FI');
  sfxToggle.textContent = sfxEnabled ? 'SFX: ON [' + themeLabel + ']' : 'SFX: OFF';
  sfxToggle.classList.toggle('active', sfxEnabled);
  sfxToggle.title = sfxEnabled
    ? 'Audio activo (' + themeLabel + ' + SFX). Clic para silenciar.'
    : 'Audio silenciado. Clic para activar música (' + themeLabel + ') y efectos de sonido.';
}

function applyTheme(theme, isUserClick) {
  currentTheme = theme;
  document.body.setAttribute('data-theme', theme);

  if (tab1) tab1.textContent = theme === 'marathon' ? 'CH 01 RUNNER' : 'CH 01 SOBRE MÍ';
  if (tab2) tab2.textContent = theme === 'marathon' ? 'CH 02 TRANSMISIONES' : 'CH 02 PROYECTOS';
  if (tab3) tab3.textContent = theme === 'marathon' ? 'CH 03 JUEGOS' : 'CH 03 SETUP';

  if (btnTracking) {
    if (theme === 'marathon') {
      btnTracking.textContent = 'TRACKING [GAMING]';
      btnTracking.classList.toggle('active-track', true);
      btnTracking.title = 'Ajuste de tracking: cambiar a Portafolio Normal';
    } else {
      btnTracking.textContent = currentNormalStyle === 'nothing' ? 'TRACKING [NOTHING]' : 'TRACKING [VHS]';
      btnTracking.classList.toggle('active-track', currentNormalStyle === 'nothing');
      btnTracking.title = 'Ajuste de tracking: cambiar a Marathon Gaming';
    }
  }

  if (typeof refreshGlitchPalette === 'function') {
    refreshGlitchPalette();
  }

  if (theme === 'marathon') {
    setGamingStyle(currentGamingStyle, false);
  } else {
    setNormalStyle(currentNormalStyle, false);
  }

  if (typeof switchMusicTrack === 'function' && sfxEnabled && !bgIsPaused) {
    switchMusicTrack(theme);
  }

  updateSfxButton();

  if (isUserClick) {
    tear();
    triggerBackgroundGlitch(1.2);
    playGlitchSfx();
  }
}

// --- Gaming Style Switcher (Marathon, DedSec, Arcane) ---
function setGamingStyle(style, isUserClick) {
  if (style !== 'marathon' && style !== 'dedsec' && style !== 'arcane') {
    style = 'marathon';
  }
  currentGamingStyle = style;
  document.body.setAttribute('data-gaming-style', style);
  safeStorage.setItem('afterx_gaming_style', style);

  var btns = document.querySelectorAll('.gaming-style-btn');
  btns.forEach(function (b) {
    var isMatch = b.getAttribute('data-style') === style;
    b.classList.toggle('active', isMatch);
    b.setAttribute('aria-checked', isMatch ? 'true' : 'false');
  });

  var metaEl = document.getElementById('gaming-meta');
  var sk1 = document.getElementById('gaming-stat-k1'), sv1 = document.getElementById('gaming-stat-v1');
  var sk2 = document.getElementById('gaming-stat-k2'), sv2 = document.getElementById('gaming-stat-v2');
  var sk3 = document.getElementById('gaming-stat-k3'), sv3 = document.getElementById('gaming-stat-v3');
  var p2Title = document.getElementById('gaming-p2-title');
  var p2Sub = document.getElementById('gaming-p2-sub');
  var arsTitle = document.getElementById('gaming-arsenal-title');
  var arsSub = document.getElementById('gaming-arsenal-sub');

  if (style === 'dedsec') {
    if (metaEl) metaEl.textContent = 'CTOS EXPLOIT · CYBER-ANARCHY · RESISTANCE';
    if (sk1 && sv1) { sk1.textContent = 'SISTEMA'; sv1.textContent = 'CTOS BACKDOOR'; }
    if (sk2 && sv2) { sk2.textContent = 'ROL'; sv2.textContent = 'NETRUNNER'; }
    if (sk3 && sv3) { sk3.textContent = 'BREACH'; sv3.textContent = '100% ROOT'; }
    if (p2Title) p2Title.textContent = 'Infiltraciones // Logs';
    if (p2Sub) p2Sub.textContent = 'Grabaciones Subversivas // YouTube';
    if (arsTitle) arsTitle.textContent = 'Ciberarmamento // Exploits & Juegos';
    if (arsSub) arsSub.textContent = 'Telemetría ctOS // Steam API';
    if (currentTheme === 'marathon') {
      if (tab1) tab1.textContent = '[01] RUNNER // ROOT';
      if (tab2) tab2.textContent = '[02] LOGS // EXPLOITS';
      if (tab3) tab3.textContent = '[03] CTOS // ARSENAL';
    }
  } else if (style === 'arcane') {
    if (metaEl) metaEl.textContent = 'HEXTECH RUNIC · SHIMMER FLOW · ZAUN';
    if (sk1 && sv1) { sk1.textContent = 'SISTEMA'; sv1.textContent = 'HEXTECH CORE'; }
    if (sk2 && sv2) { sk2.textContent = 'ROL'; sv2.textContent = 'ARCANE PILOT'; }
    if (sk3 && sv3) { sk3.textContent = 'RESONANCIA'; sv3.textContent = 'SHIMMER 100%'; }
    if (p2Title) p2Title.textContent = 'Crónicas // Archivos';
    if (p2Sub) p2Sub.textContent = 'Grabaciones de Progreso // YouTube';
    if (arsTitle) arsTitle.textContent = 'Cámaras de Pruebas // Hextech & Zaun';
    if (arsSub) arsSub.textContent = 'Registro de Resonancia // Steam API';
    if (currentTheme === 'marathon') {
      if (tab1) tab1.textContent = 'I · RUNNER // HEXTECH';
      if (tab2) tab2.textContent = 'II · CRÓNICAS // LOGS';
      if (tab3) tab3.textContent = 'III · CÁMARA // ARSENAL';
    }
  } else {
    if (metaEl) metaEl.textContent = 'OPERACIÓN TÁCTICA · COMBATE · PC GAMING';
    if (sk1 && sv1) { sk1.textContent = 'SISTEMA'; sv1.textContent = 'LINUX RIG'; }
    if (sk2 && sv2) { sk2.textContent = 'ROL'; sv2.textContent = 'FLANKER / SNIPER'; }
    if (sk3 && sv3) { sk3.textContent = 'EXTRACCIÓN'; sv3.textContent = '99.4% ÉXITO'; }
    if (p2Title) p2Title.textContent = 'Transmisiones // Logs';
    if (p2Sub) p2Sub.textContent = 'Grabaciones de Campo // YouTube';
    if (arsTitle) arsTitle.textContent = 'Juegos en Rotación // Arsenal';
    if (arsSub) arsSub.textContent = 'Actividad Reciente // Steam API';
    if (currentTheme === 'marathon') {
      if (tab1) tab1.textContent = 'CH 01 RUNNER';
      if (tab2) tab2.textContent = 'CH 02 TRANSMISIONES';
      if (tab3) tab3.textContent = 'CH 03 JUEGOS';
    }
  }

  updateBackgroundMedia();

  if (typeof refreshGlitchPalette === 'function') {
    refreshGlitchPalette();
  }

  if (isUserClick) {
    tear();
    triggerBackgroundGlitch(1.0);
    playGlitchSfx();
  }
}

// --- Normal Style Switcher (VHS Glitch vs Nothing OS vs macOS) ---
function setNormalStyle(style, isUserClick) {
  if (style !== 'nothing' && style !== 'vhs' && style !== 'macos') {
    style = 'vhs';
  }
  currentNormalStyle = style;
  document.body.setAttribute('data-normal-style', style);
  safeStorage.setItem('afterx_normal_style', style);

  var btns = document.querySelectorAll('.normal-style-btn');
  btns.forEach(function (b) {
    var isMatch = b.getAttribute('data-normal-style') === style;
    b.classList.toggle('active', isMatch);
    b.setAttribute('aria-checked', isMatch ? 'true' : 'false');
  });

  if (currentTheme !== 'marathon') {
    if (tab1) tab1.textContent = 'CH 01 SOBRE MÍ';
    if (tab2) tab2.textContent = 'CH 02 PROYECTOS';
    if (tab3) tab3.textContent = 'CH 03 SETUP';
    if (btnTracking) {
      if (style === 'nothing') {
        btnTracking.textContent = 'TRACKING [NOTHING]';
      } else if (style === 'macos') {
        btnTracking.textContent = 'TRACKING [MACOS]';
      } else {
        btnTracking.textContent = 'TRACKING [VHS]';
      }
      btnTracking.classList.toggle('active-track', style === 'nothing' || style === 'macos');
    }
  }

  updateBackgroundMedia();
  if (typeof updateSfxButton === 'function') {
    updateSfxButton();
  }

  if (typeof refreshGlitchPalette === 'function') {
    refreshGlitchPalette();
  }

  if (isUserClick) {
    tear();
    triggerBackgroundGlitch(1.0);
    playGlitchSfx();
    document.body.classList.add('zap');
    setTimeout(function () {
      document.body.classList.remove('zap');
    }, 280);

    if (style === 'nothing') {
      triggerNothingGlyphFlash();
      playNothingClickSfx();
    } else if (style === 'macos') {
      playMacClickSfx();
    }
  }
}

// Wire normal style button clicks
var normalStyleBtns = document.querySelectorAll('.normal-style-btn');
normalStyleBtns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    var targetStyle = btn.getAttribute('data-normal-style');
    if (targetStyle && targetStyle !== currentNormalStyle) {
      setNormalStyle(targetStyle, true);
    }
  });
});

// Initialize normal style
setNormalStyle(currentNormalStyle, false);

// Wire gaming style button clicks
var gamingStyleBtns = document.querySelectorAll('.gaming-style-btn');
gamingStyleBtns.forEach(function (btn) {
  btn.addEventListener('click', function () {
    var targetStyle = btn.getAttribute('data-style');
    if (targetStyle && targetStyle !== currentGamingStyle) {
      setGamingStyle(targetStyle, true);
    }
  });
});

// Initialize gaming style
setGamingStyle(currentGamingStyle, false);

// Initial theme setup on page load
applyTheme(currentTheme, false);

var queryTab = urlParams.get('tab');
if (queryTab && (queryTab === '1' || queryTab === '2' || queryTab === '3')) {
  var tBtn = document.getElementById('tab-' + queryTab);
  if (tBtn) switchTab(tBtn);
}

var lastThemeToggleTime = 0;
if (btnTracking) {
  btnTracking.addEventListener('click', function () {
    var now = performance.now();
    if (now - lastThemeToggleTime < 250) return;
    lastThemeToggleTime = now;
    var nextTheme = currentTheme === 'marathon' ? 'vhs' : 'marathon';
    safeStorage.setItem('afterx_theme', nextTheme);
    applyTheme(nextTheme, true);
  });
}

if (sfxToggle) {
  updateSfxButton();
  sfxToggle.addEventListener('click', function () {
    sfxEnabled = !sfxEnabled;
    safeStorage.setItem('afterx_sfx', sfxEnabled.toString());
    updateSfxButton();
    if (sfxEnabled) {
      getAudioContext();
      playToggleSfx();
      if (!bgIsPaused) {
        startThemeMusic(currentTheme);
      }
    } else {
      stopThemeMusic();
    }
  });
}

// --- Avatar Secret Glitch Cycle (Triple Clic Secreto para Activar) ---
var AVATAR_LIST = [
  { src: avatar0Url, alt: 'Smiley AfterX con glitch' },
  { src: avatar1Url, alt: 'Foto de AfterX con casco Mandalorian' },
  { src: avatar2Url, alt: 'Foto de AfterX con gafas y sudadera' },
  { src: avatar3Url, alt: 'Foto de AfterX con pasamontañas Nothing' },
  { src: avatar4Url, alt: 'Foto de AfterX selfie' },
  { src: avatar5Url, alt: 'Foto de AfterX en el espejo' },
];

// Antes se precargaban las 6 fotos siempre (~465 KB) para un easter egg.
// Ahora solo cuando hay intención de interactuar con el avatar.
var avatarsPreloaded = false;
function preloadAvatars() {
  if (avatarsPreloaded) return;
  avatarsPreloaded = true;
  AVATAR_LIST.forEach(function (item) {
    var img = new Image();
    img.src = item.src;
  });
}

var avatarBox = document.getElementById('avatar-box');
var avatarImg = document.getElementById('avatar-img');
var avatarIndex = 0;
var avatarGlitching = false;
var easterEggUnlocked = false;
var clickStreak = 0;
var clickStreakTimer = null;
var autoRelockTimer = null;

function switchAvatar(targetIndex) {
  if (avatarGlitching || !avatarBox || !avatarImg) return;
  var isReduced = motionIsReduced();

  playGlitchSfx();

  if (isReduced) {
    avatarIndex = targetIndex;
    avatarImg.src = AVATAR_LIST[targetIndex].src;
    avatarImg.alt = AVATAR_LIST[targetIndex].alt;
    return;
  }

  avatarGlitching = true;
  avatarBox.classList.add('glitching');

  setTimeout(function () {
    avatarIndex = targetIndex;
    avatarImg.src = AVATAR_LIST[targetIndex].src;
    avatarImg.alt = AVATAR_LIST[targetIndex].alt;
  }, 200);

  setTimeout(function () {
    avatarBox.classList.remove('glitching');
    avatarGlitching = false;
  }, 440);
}

function handleAvatarActivation() {
  if (avatarGlitching) return;

  if (!easterEggUnlocked) {
    clickStreak++;
    clearTimeout(clickStreakTimer);
    clickStreakTimer = setTimeout(function () {
      clickStreak = 0;
    }, 700);

    // Reacción micro-jitter sutil en cada clic previo
    if (clickStreak < 3 && !motionIsReduced()) {
      avatarBox.style.transform = 'scale(1.08) rotate(' + (clickStreak % 2 === 0 ? '-3deg' : '3deg') + ')';
      setTimeout(function () {
        avatarBox.style.transform = '';
      }, 140);
    } else {
      // ¡Triple clic alcanzado! Se desbloquea el easter egg y muestra la primera foto
      easterEggUnlocked = true;
      clickStreak = 0;
      switchAvatar(1);
      scheduleAutoRelock();
    }
  } else {
    // Si ya está desbloqueado, avanza a la siguiente foto
    scheduleAutoRelock();
    var nextIdx = (avatarIndex + 1) % AVATAR_LIST.length;
    if (nextIdx === 0) {
      // Al volver al smiley, se re-bloquea
      easterEggUnlocked = false;
      clearTimeout(autoRelockTimer);
    }
    switchAvatar(nextIdx);
  }
}

function scheduleAutoRelock() {
  clearTimeout(autoRelockTimer);
  // Re-bloquea automáticamente si está inactivo 25 segundos en foto personal
  autoRelockTimer = setTimeout(function () {
    if (avatarIndex !== 0) {
      easterEggUnlocked = false;
      switchAvatar(0);
    }
  }, 25000);
}

if (avatarBox) {
  avatarBox.addEventListener('pointerenter', preloadAvatars);
  avatarBox.addEventListener('focus', preloadAvatars);
  avatarBox.addEventListener('click', function () {
    preloadAvatars();
    handleAvatarActivation();
  });
  avatarBox.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleAvatarActivation();
    }
  });
}

// Force inclusion of functions attached only via event listeners (prevents tree-shaking)
window.__AFTERX_KEEP__ = {
  toggleVhsPlayback: toggleVhsPlayback,
  openFavoritesMenu: openFavoritesMenu,
  startAlbumPreview: startAlbumPreview,
  stopAlbumPreview: stopAlbumPreview,
  loadYouTubeIframeApi: loadYouTubeIframeApi,
};


