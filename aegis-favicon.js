/* Animated Aegis-Anti-Cheat tab icon: the same scanning shield as the page logo, with the item rings turning around it.
   Include once:  <script src="aegis-favicon.js" defer></script>
   It redraws a small canvas about 8 times a second and puts it in the tab as the page icon (<link rel="icon">).
   If the browser blocks canvas export (for example when the page is opened straight from disk) the static icon in the page is kept.
   Tweak: FPS (frames per second), SIZE (icon pixels). */
(function () {
  'use strict';
  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/[^\/]*(\?.*)?$/, '') : '';
  var FPS = 8, SIZE = 64;
  var OUTER = ['sword', 'axe', 'mace', 'spear', 'totem', 'lava'];     /* big ring, turns clockwise */
  var INNER = ['crystal', 'gapple', 'pearl', 'chorus'];                  /* small ring, turns the other way */
  var ACC = '#34e0b8', ACC3 = '#7af0d4', ON = '#04110a';
  var imgs = {}, loaded = 0, total = OUTER.length + INNER.length;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SHIELD = typeof Path2D === 'function' ? new Path2D('M32 4 55 12v18c0 15-9.5 25-23 30C18.5 55 9 45 9 30V12z') : null;
  var SHIELD_IN = typeof Path2D === 'function' ? new Path2D('M32 9.5 50 15.5v14c0 12.5-7.5 20.5-18 25-10.5-4.5-18-12.5-18-25v-14z') : null;
  var TICKS = typeof Path2D === 'function' ? new Path2D('M32 16v6M32 38v6M18 30h6M40 30h6') : null;
  var CHECK = typeof Path2D === 'function' ? new Path2D('m27.5 30.5 3.2 3.2 6-6.5') : null;

  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

  /* one frame; S = canvas size in px, t = seconds, bg = optional background colour (the touch icon needs one) */
  function frame(x, S, t, bg) {
    var cx = S / 2, ro = (t * 360 / 26) % 360, ri = (t * 360 / 20) % 360, i, a, n, sp;
    x.clearRect(0, 0, S, S);
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, S, S); }
    x.imageSmoothingEnabled = false;
    /* dashed outer track and solid inner track */
    x.lineWidth = Math.max(1, S / 64);
    x.strokeStyle = rgba(ACC, .5); x.setLineDash([S / 40, S / 40]);
    x.beginPath(); x.arc(cx, cx, S * .4, 0, 6.2832); x.stroke();
    x.setLineDash([]); x.strokeStyle = rgba(ACC, .32);
    x.beginPath(); x.arc(cx, cx, S * .28, 0, 6.2832); x.stroke();
    /* radar sweep */
    if (x.createConicGradient) {
      var sweep = (t * 360 / 3.2) % 360 * Math.PI / 180, g = x.createConicGradient(sweep - 1.5708, cx, cx);
      g.addColorStop(0, rgba(ACC, 0)); g.addColorStop(.69, rgba(ACC, 0)); g.addColorStop(1, rgba(ACC, .6));
      x.save(); x.beginPath(); x.arc(cx, cx, S * .28, 0, 6.2832); x.arc(cx, cx, S * .28 * .25, 0, 6.2832, true); x.clip('evenodd');
      x.fillStyle = g; x.fillRect(0, 0, S, S); x.restore();
    }
    /* item rings: items stay upright while their ring turns */
    function ringDraw(names, r, size, base) {
      n = names.length;
      for (i = 0; i < n; i++) {
        a = (360 / n * i + base) * Math.PI / 180; sp = imgs[names[i]];
        if (!sp) continue;
        x.drawImage(sp, cx + Math.sin(a) * r - size / 2, cx - Math.cos(a) * r - size / 2, size, size);
      }
    }
    ringDraw(OUTER, S * .4, S * .2, ro);
    ringDraw(INNER, S * .28, S * .14, -ri);
    /* shield (pulses gently) */
    if (SHIELD) {
      var core = S * .36, pulse = 1 + .07 * (.5 - .5 * Math.cos(t * 6.2832 / 3.2)), k = core / 64 * pulse;
      x.save(); x.translate(cx, cx); x.scale(k, k); x.translate(-32, -32);
      var gr = x.createLinearGradient(9, 4, 55, 60); gr.addColorStop(0, ACC3); gr.addColorStop(1, ACC);
      x.fillStyle = gr; x.strokeStyle = ACC; x.lineWidth = 2; x.lineJoin = 'round';
      x.fill(SHIELD); x.stroke(SHIELD);
      x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 1.2; x.stroke(SHIELD_IN);
      x.strokeStyle = ON; x.lineWidth = 2.2; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.arc(32, 30, 10, 0, 6.2832); x.stroke(); x.stroke(TICKS);
      x.lineWidth = 2.6; x.stroke(CHECK);
      x.restore();
    }
  }

  var cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  var cx2 = cv.getContext('2d'), link = null, t0 = performance.now(), timer = 0, blocked = false;
  function iconLink() {
    var l = document.querySelector('link[rel="icon"]') || document.querySelector('link[rel="shortcut icon"]');
    if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
    l.type = 'image/png'; l.removeAttribute('sizes'); return l;
  }
  function tick() {
    if (blocked) return;
    frame(cx2, SIZE, (performance.now() - t0) / 1000);
    try { link.href = cv.toDataURL('image/png'); } catch (e) { blocked = true; clearInterval(timer); }
  }
  function start() {
    link = iconLink();
    tick();
    if (!reduce) timer = setInterval(tick, 1000 / FPS);
  }
  window.AegisFavicon = { frame: frame, imgs: imgs };
  OUTER.concat(INNER).forEach(function (nm) {
    var im = new Image(); im.onload = im.onerror = function () { if (++loaded === total) start(); }; im.src = BASE + 'items/' + nm + '.png'; imgs[nm] = im;
  });
})();
