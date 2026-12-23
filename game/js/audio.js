/* audio.js — every sound is synthesised; no audio files ship.
   One job: engine hum that follows speed, plus short readable jingles
   for pickup, boost, spin, shield, countdown and the finish. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  var ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx || muted) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    var filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 900;
    engineOsc.connect(filter); filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx || muted) return;
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    var now = ctx.currentTime;
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + seconds + 0.02);
  }

  function arpeggio(notes, step, type, volume) {
    notes.forEach(function (freq, i) {
      setTimeout(function () { tone(freq, step * 1.7, type, volume); }, i * step * 1000);
    });
  }

  EK.audio = {
    unlock: function () { ensure(); if (ctx && ctx.state === "suspended") ctx.resume(); },
    setMuted: function (value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    isMuted: function () { return muted; },
    engine: function (speedRatio, boosting, racing) {
      if (!ctx || muted) return;
      var target = racing ? 0.028 + Math.abs(speedRatio) * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(
        62 + Math.abs(speedRatio) * 165 + (boosting ? 55 : 0), ctx.currentTime, 0.06);
    },
    pickup: function () { arpeggio([880, 1318], 0.07, "triangle", 0.14); },
    boost: function () { tone(320, 0.42, "sawtooth", 0.10, 980); },
    pad: function () { tone(520, 0.3, "square", 0.07, 1240); },
    spin: function () { tone(720, 0.55, "triangle", 0.16, 140); },
    shield: function () { arpeggio([1046, 1568], 0.09, "sine", 0.13); },
    itemUse: function (kind) {
      if (kind === "chili") EK.audio.boost();
      else if (kind === "shield") EK.audio.shield();
      else if (kind === "durian") tone(240, 0.22, "square", 0.10, 150);
      else tone(180, 0.7, "sawtooth", 0.08, 90);
    },
    countBeep: function (go) { tone(go ? 1180 : 620, go ? 0.5 : 0.18, "square", 0.12); },
    lap: function () { arpeggio([784, 988, 1175], 0.09, "triangle", 0.13); },
    finish: function () { arpeggio([659, 784, 988, 1319, 1568], 0.13, "triangle", 0.15); }
  };
})();
