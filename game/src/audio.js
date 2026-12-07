// Pocket Derby Soccer — audio.js
// Tiny WebAudio sound effects, synthesized, no audio files.
// One job: kick thump, referee whistle, goal cheer.

export class SoundBank {
  constructor() {
    this.ctx = null;
  }

  // Created lazily on the first user gesture; silent no-op when unavailable
  // (headless screenshots, browsers without audio).
  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    } catch {
      return false;
    }
    return true;
  }

  unlock() {
    if (this.ensure() && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur, type, gain, when = 0) {
    if (!this.ensure()) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio must never break the game.
    }
  }

  // Low thump when a foot meets the ball.
  kick(power = 1) {
    this.tone(150 + 60 * power, 0.09, 'sine', 0.25 * power);
    this.tone(70, 0.12, 'triangle', 0.2 * power);
  }

  // Two-blast whistle: kickoff and full time.
  whistle(long = false) {
    this.tone(2200, 0.16, 'square', 0.06);
    this.tone(2200, long ? 0.5 : 0.16, 'square', 0.06, 0.22);
  }

  // Rising cheer arpeggio when the ball crosses the line.
  cheer() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, i * 0.09));
    this.tone(1319, 0.5, 'triangle', 0.1, 0.4);
  }

  // Short click for menu actions.
  click() {
    this.tone(880, 0.05, 'sine', 0.08);
  }
}
