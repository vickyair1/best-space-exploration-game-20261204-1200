// Generated sound: every noise the Lantern makes is a WebAudio oscillator or filtered sweep
// composed here — scan pings, a jump's rising whine, the shard chime and a low engine hum.
// No audio files, nothing borrowed; the survey sounds like itself, and M silences it.

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let hum = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.35;
    },
    isMuted() {
      return muted;
    },
    playClick() {
      tone(660, 0.06, 'triangle', 0.12);
    },
    playScan() {
      tone(880, 0.5, 'sine', 0.16, 1760);
      tone(1320, 0.4, 'sine', 0.1, 2200, 0.12);
    },
    playScanDone() {
      tone(1046, 0.12, 'triangle', 0.16);
      tone(1568, 0.18, 'triangle', 0.14, null, 0.09);
    },
    playJump() {
      tone(120, 1.1, 'sawtooth', 0.1, 720);
      tone(60, 1.2, 'sine', 0.18, 240);
    },
    playArrive() {
      tone(523, 0.2, 'triangle', 0.14);
      tone(784, 0.3, 'triangle', 0.12, null, 0.1);
    },
    playCollect() {
      tone(1175, 0.1, 'square', 0.07);
      tone(1760, 0.14, 'square', 0.06, null, 0.06);
    },
    playShard() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'triangle', 0.15, null, i * 0.09));
    },
    playBuy() {
      tone(988, 0.08, 'triangle', 0.12);
      tone(1319, 0.12, 'triangle', 0.1, null, 0.05);
    },
    playAlarm() {
      tone(220, 0.25, 'square', 0.12, 180);
      tone(220, 0.25, 'square', 0.12, 180, 0.3);
    },
    playLand() {
      tone(90, 0.7, 'sine', 0.2, 45);
      tone(300, 0.3, 'triangle', 0.06, 150, 0.2);
    },
    playBeacon() {
      [392, 523, 659, 784, 1046, 1568].forEach((f, i) => tone(f, 0.6, 'sine', 0.16, null, i * 0.14));
    },
    startHum() {
      if (muted || hum || !ensure()) return;
      hum = ctx.createOscillator();
      const g = ctx.createGain();
      hum.type = 'sine';
      hum.frequency.value = 55;
      g.gain.value = 0.03;
      hum.connect(g);
      g.connect(master);
      hum.start();
    },
    stopHum() {
      if (hum) {
        try { hum.stop(); } catch { /* already stopped */ }
        hum = null;
      }
    },
  };
}
