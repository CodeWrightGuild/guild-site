/* aegis-fx.js - tiny sound engine for the AegisScan page. Every sound is synthesised here with the Web Audio API,
   so there are no audio files to host or license. Sound is OFF until the visitor switches it on, and the choice is remembered.
     AegisFX.play('tick' | 'clunk' | 'whir' | 'ok' | 'warn' | 'alarm')
     AegisFX.toggle()  ->  new state (true = on)        AegisFX.isOn()
   Any button with class "snd-btn" is kept in sync automatically. */
(function () {
  'use strict';
  var ctx = null, on = false;
  try { on = localStorage.getItem('aegis-sound') === '1'; } catch (e) {}

  function ac() {
    if (!ctx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  function noise(c, secs) {
    var n = Math.max(1, Math.floor(c.sampleRate * secs)), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    var s = c.createBufferSource(); s.buffer = b; return s;
  }
  function env(g, t, attack, peak, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function burst(c, t, freq, q, peak, dur) {                  /* a short filtered noise burst = a mechanical click */
    var s = noise(c, dur + 0.02), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    env(g, t, 0.002, peak, dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + dur + 0.03);
  }
  function tone(c, t, type, f0, f1, peak, dur, attack) {
    var o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, attack || 0.004, peak, dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + (attack || 0.004) + 0.03);
  }

  var SOUNDS = {
    tick: function (c, t) { burst(c, t, 3200, 6, 0.16, 0.025); tone(c, t, 'square', 1400, 900, 0.025, 0.02); },
    clunk: function (c, t) { burst(c, t, 420, 1.2, 0.35, 0.09); tone(c, t, 'sine', 120, 48, 0.32, 0.2); burst(c, t + 0.07, 2400, 5, 0.1, 0.03); },
    whir: function (c, t) {
      var o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.5);
      f.type = 'lowpass'; f.frequency.value = 900; env(g, t, 0.05, 0.05, 0.5);
      o.connect(f); f.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.6);
    },
    ok: function (c, t) { tone(c, t, 'triangle', 660, 660, 0.12, 0.16); tone(c, t + 0.1, 'triangle', 990, 990, 0.12, 0.3); },
    warn: function (c, t) { tone(c, t, 'square', 220, 200, 0.07, 0.16); tone(c, t + 0.22, 'square', 220, 200, 0.07, 0.16); },
    alarm: function (c, t) { for (var i = 0; i < 4; i++) tone(c, t + i * 0.18, 'square', i % 2 ? 520 : 760, 0, 0.06, 0.15); }
  };

  function play(name) {
    if (!on || !SOUNDS[name]) return;
    var c = ac(); if (!c) return;
    try { SOUNDS[name](c, c.currentTime + 0.005); } catch (e) {}
  }
  function paint() {
    var els = document.querySelectorAll('.snd-btn');
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = on ? 'SOUND ON' : 'SOUND OFF';
      els[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function toggle() {
    on = !on;
    try { localStorage.setItem('aegis-sound', on ? '1' : '0'); } catch (e) {}
    paint();
    if (on) play('clunk');
    return on;
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.snd-btn') : null;
    if (b) { e.preventDefault(); toggle(); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint); else paint();

  window.AegisFX = { play: play, toggle: toggle, isOn: function () { return on; }, repaint: paint };
})();
