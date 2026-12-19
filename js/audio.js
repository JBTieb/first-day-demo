// All sound is made in the browser: no files to download.
import { clamp } from './kit.js';

export class Audio {
  constructor(birds = false) { this.birds = birds; this.ctx = null; this.muted = false; this.trucks = new Map(); }
  start() { try { this.open(); } catch (e) { console.warn('no sound', e); this.ctx = null; } }   // without sound you can still play
  open() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 3, buf = this.noise = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // hall: ventilation rumble
    const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = buf; n.loop = true; f.type = 'lowpass'; f.frequency.value = 170; g.gain.value = 0.16; n.connect(f).connect(g).connect(this.master); n.start();
    // reverb send, so beeps sound like they are in a big hall
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.16; this.rev.connect(rg).connect(this.master);
    if (this.birds) { g.gain.value = 0.05; const sing = () => { setTimeout(sing, 1400 + Math.random() * 4200); if (c.state !== 'running' || document.hidden) return; const p = 2600 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) this.tone(p * (0.85 + Math.random() * 0.3), 0.07 + Math.random() * 0.06, { vol: 0.012 + Math.random() * 0.014, at: i * 0.13, to: p * (0.9 + Math.random() * 0.5) }); }; sing(); }
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03); }
  tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, to = null, out = null } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.master); if (!out) g.connect(this.rev); o.start(t); o.stop(t + dur + 0.02);
  }
  burst(freq, dur, vol, q = 1, type = 'bandpass') {
    const c = this.ctx; if (!c) return; const t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(f).connect(g); g.connect(this.master); g.connect(this.rev); n.start(t, Math.random() * 2); n.stop(t + dur);
  }
  step() { this.burst(260 + Math.random() * 120, 0.09, 0.22, 0.8, 'lowpass'); this.burst(1800, 0.03, 0.03); }
  scan() { this.tone(2350, 0.09, { type: 'square', vol: 0.05 }); }
  grab() { this.burst(700, 0.14, 0.25, 0.6); }
  cloth() { this.burst(2600, 0.22, 0.12, 0.5); this.burst(1500, 0.3, 0.1, 0.4); }
  strain() { this.burst(420, 0.35, 0.3, 0.8); this.tone(150, 0.45, { type: 'triangle', vol: 0.3, to: 70 }); this.tone(1500, 0.12, { type: 'triangle', vol: 0.07, to: 500 }); }   // a pull in your back
  thud() { this.burst(170, 0.2, 0.5, 0.7, 'lowpass'); this.burst(900, 0.05, 0.08); }
  wheels(speed) {   // the little wheels of your own cart
    const c = this.ctx; if (!c) return; if (!this.cart) { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = this.cart = c.createGain(); n.buffer = this.noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.9; g.gain.value = 0; n.connect(f).connect(g).connect(this.master); n.start(); }
    this.cart.gain.setTargetAtTime(Math.min(1, speed / 1.8) * 0.075, c.currentTime, 0.07);
  }
  wrong() { this.tone(220, 0.16, { type: 'square', vol: 0.06 }); this.tone(175, 0.2, { type: 'square', vol: 0.06, at: 0.16 }); }
  good() { this.tone(660, 0.14, { vol: 0.14 }); this.tone(990, 0.26, { vol: 0.14, at: 0.12 }); }
  tick() { this.tone(520, 0.05, { vol: 0.06 }); }
  shock() { this.burst(900, 0.7, 0.5, 0.5); this.tone(90, 0.5, { type: 'sawtooth', vol: 0.25, to: 40 }); }   // brakes
  horn() { for (const f of [392, 494]) this.tone(f, 0.6, { type: 'sawtooth', vol: 0.13 }); }
  lock() { this.burst(1400, 0.12, 0.3, 1.2); this.tone(120, 0.18, { type: 'triangle', vol: 0.3, to: 60 }); this.tone(880, 0.12, { vol: 0.1, at: 0.2 }); }   // wheel lock clicks shut, light goes green
  air() { this.burst(5200, 0.7, 0.4, 0.4, 'highpass'); }   // the brakes of a truck come off
  lorry(vol, speed) {   // a truck with its engine running
    const c = this.ctx; if (!c) return; if (!this.diesel) { if (!vol) return; const g = c.createGain(), o = c.createOscillator(), p = c.createOscillator(), m = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; o.type = 'sawtooth'; p.type = 'square'; m.gain.value = 0.4; f.type = 'lowpass'; f.frequency.value = 210; o.connect(f); p.connect(m).connect(f); f.connect(g).connect(this.master); o.start(); p.start(); this.diesel = { g, o, p }; }
    const t = c.currentTime, d = this.diesel; d.g.gain.setTargetAtTime(vol * 0.3, t, 0.12); d.o.frequency.setTargetAtTime(41 + speed * 11, t, 0.1); d.p.frequency.setTargetAtTime(20.5 + speed * 5.5, t, 0.1);
  }
  belts(vol, speed) {   // belts and chains that run close to you
    const c = this.ctx; if (!c) return; if (!this.belt) { if (!vol) return; const n = c.createBufferSource(), f = c.createBiquadFilter(), o = c.createOscillator(), og = c.createGain(), g = c.createGain(); n.buffer = this.noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = 340; f.Q.value = 1.4; o.type = 'triangle'; og.gain.value = 0.3; g.gain.value = 0; n.connect(f).connect(g); o.connect(og).connect(g); g.connect(this.master); n.start(); o.start(); this.belt = { g, o }; }
    const t = c.currentTime; this.belt.g.gain.setTargetAtTime(vol * speed * 0.16, t, 0.08); this.belt.o.frequency.setTargetAtTime(30 + speed * 58, t, 0.08);
  }
  door() { this.burst(300, 1.3, 0.3, 0.7); }
  // one continuous voice per forklift: motor hum + tyres, placed left or right of the listener
  truck(id, dist, side, speed, reversing, dt) {
    const c = this.ctx; if (!c) return; let v = this.trucks.get(id);
    if (!v) {
      v = { g: c.createGain(), p: c.createStereoPanner ? c.createStereoPanner() : c.createGain(), o: c.createOscillator(), w: c.createOscillator(), n: c.createBufferSource(), beep: 0 };
      const f = c.createBiquadFilter(), og = c.createGain(), wg = c.createGain(), ng = c.createGain(); f.type = 'lowpass'; f.frequency.value = 420; og.gain.value = 0.35; wg.gain.value = 0.028; ng.gain.value = 0.4;
      v.o.type = 'sawtooth'; v.w.type = 'sine'; v.n.buffer = this.noise; v.n.loop = true; v.o.connect(f); v.n.connect(ng).connect(f); f.connect(og).connect(v.g); v.w.connect(wg).connect(v.g); v.g.gain.value = 0; v.g.connect(v.p); v.p.connect(this.master); v.o.start(); v.w.start(); v.n.start(); this.trucks.set(id, v);
    }
    const t = c.currentTime, near = clamp(1 - dist / 17, 0, 1) ** 2; v.g.gain.setTargetAtTime(near * (speed > 0.05 ? 0.75 : 0.12), t, 0.08); v.o.frequency.setTargetAtTime(46 + speed * 16, t, 0.1); v.w.frequency.setTargetAtTime(300 + speed * 190, t, 0.1); if (v.p.pan) v.p.pan.setTargetAtTime(clamp(side, -1, 1) * 0.85, t, 0.06);
    v.beep -= dt; if (reversing && v.beep <= 0 && near > 0) { v.beep = 0.85; this.tone(1180, 0.36, { type: 'square', vol: 0.02 + near * 0.09, out: v.p }); }
  }
  quiet() { if (!this.ctx) return; this.wheels(0); this.lorry(0, 0); this.belts(0, 0); for (const v of this.trucks.values()) v.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); }
}
