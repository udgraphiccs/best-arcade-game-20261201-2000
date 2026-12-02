// Prism Drift sound: every effect and the music loop are synthesized with
// WebAudio at run time, so the game ships no audio files and loads nothing.

const NOTE = { A2: 110, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196, A3: 220, C4: 261.63, E4: 329.63, G4: 392, A4: 440, C5: 523.25, E5: 659.25 };

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let beat = 0;
  let muted = false;

  /** Browsers only allow sound after a gesture; the first key or click calls this. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }

  function tone({ freq, endFreq, type = 'sine', seconds = 0.12, gain = 0.2, delay = 0 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + seconds);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise({ seconds = 0.18, gain = 0.25, delay = 0, lowpass = 2400 }) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(g).connect(master);
    source.start(t0);
  }

  const sfx = {
    shoot() {
      tone({ freq: 880, endFreq: 320, type: 'square', seconds: 0.07, gain: 0.06 });
    },
    hit() {
      noise({ seconds: 0.06, gain: 0.1, lowpass: 3200 });
    },
    boom(big = false) {
      noise({ seconds: big ? 0.4 : 0.2, gain: big ? 0.35 : 0.2, lowpass: big ? 900 : 1600 });
      tone({ freq: big ? 90 : 140, endFreq: 40, type: 'sine', seconds: big ? 0.4 : 0.2, gain: 0.25 });
    },
    shard(chain) {
      const steps = Math.min(12, chain);
      tone({ freq: 660 * Math.pow(2, steps / 12), type: 'sine', seconds: 0.09, gain: 0.12 });
    },
    hurt() {
      tone({ freq: 220, endFreq: 55, type: 'sawtooth', seconds: 0.3, gain: 0.25 });
      noise({ seconds: 0.25, gain: 0.2, lowpass: 1200 });
    },
    nova() {
      tone({ freq: 120, endFreq: 1400, type: 'sawtooth', seconds: 0.35, gain: 0.18 });
      noise({ seconds: 0.5, gain: 0.3, lowpass: 5000 });
    },
    waveClear() {
      [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5].forEach((f, i) => tone({ freq: f, type: 'triangle', seconds: 0.16, gain: 0.16, delay: i * 0.07 }));
    },
    extraLife() {
      [NOTE.E4, NOTE.G4, NOTE.C5, NOTE.E5].forEach((f, i) => tone({ freq: f, type: 'sine', seconds: 0.14, gain: 0.14, delay: i * 0.06 }));
    },
    gameOver() {
      [NOTE.A3, NOTE.G3, NOTE.E3, NOTE.A2].forEach((f, i) => tone({ freq: f, type: 'triangle', seconds: 0.3, gain: 0.18, delay: i * 0.16 }));
    },
    start() {
      [NOTE.C4, NOTE.G4, NOTE.C5].forEach((f, i) => tone({ freq: f, type: 'triangle', seconds: 0.12, gain: 0.15, delay: i * 0.05 }));
    },
  };

  // A slow pulsing bass with a sparse arpeggio on top; quiet enough to sit
  // under the effects, and it stops the moment the run ends.
  const BASS = [NOTE.A2, NOTE.A2, NOTE.C3, NOTE.A2, NOTE.A2, NOTE.A2, NOTE.E3, NOTE.D3];
  const ARP = [NOTE.A4, NOTE.C5, NOTE.E5, NOTE.C5, NOTE.G4, NOTE.A4, NOTE.E4, NOTE.G4];
  function startMusic() {
    if (!ctx || musicTimer) return;
    beat = 0;
    musicTimer = setInterval(() => {
      if (muted) return;
      const step = beat % 8;
      tone({ freq: BASS[step], type: 'triangle', seconds: 0.22, gain: 0.1 });
      if (step % 2 === 0) tone({ freq: ARP[step], type: 'sine', seconds: 0.18, gain: 0.045, delay: 0.02 });
      beat++;
    }, 240);
  }

  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  }

  return {
    unlock,
    sfx,
    startMusic,
    stopMusic,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
