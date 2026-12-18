// audio.js — tiny WebAudio oscillator sound effects, no assets.
"use strict";
window.TE = window.TE || {};

TE.audio = {
  ctx: null,
  muted: false,

  ensure: function () {
    if (!this.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },

  tone: function (freq, start, dur, type, gain) {
    var ctx = this.ensure();
    if (!ctx || this.muted) return;
    var osc = ctx.createOscillator();
    var amp = ctx.createGain();
    var t = ctx.currentTime + start;
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    amp.gain.setValueAtTime(gain || 0.12, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },

  play: function (name) {
    if (this.muted) return;
    if (name === "play") {
      this.tone(392, 0, 0.14, "triangle", 0.12);
      this.tone(587, 0.07, 0.16, "triangle", 0.1);
    } else if (name === "spell") {
      this.tone(880, 0, 0.2, "sine", 0.1);
      this.tone(1175, 0.09, 0.24, "sine", 0.08);
    } else if (name === "attack") {
      this.tone(196, 0, 0.16, "sawtooth", 0.1);
      this.tone(147, 0.05, 0.2, "square", 0.07);
    } else if (name === "hurt") {
      this.tone(110, 0, 0.24, "sawtooth", 0.12);
    } else if (name === "heal") {
      this.tone(523, 0, 0.18, "sine", 0.09);
      this.tone(784, 0.1, 0.26, "sine", 0.09);
    } else if (name === "draw") {
      this.tone(659, 0, 0.1, "triangle", 0.07);
    } else if (name === "turn") {
      this.tone(440, 0, 0.12, "triangle", 0.09);
      this.tone(440, 0.14, 0.12, "triangle", 0.09);
    } else if (name === "win") {
      var notes = [523, 659, 784, 1047];
      for (var i = 0; i < notes.length; i++) {
        this.tone(notes[i], i * 0.16, 0.34, "triangle", 0.12);
      }
    } else if (name === "lose") {
      var down = [392, 330, 262, 196];
      for (var j = 0; j < down.length; j++) {
        this.tone(down[j], j * 0.18, 0.36, "triangle", 0.11);
      }
    } else if (name === "click") {
      this.tone(720, 0, 0.06, "sine", 0.05);
    }
  },

  toggleMute: function () {
    this.muted = !this.muted;
    return this.muted;
  }
};
