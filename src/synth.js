let audioCtx = null;
let masterBus = null;
let wafPlayer = null;
let playTimers = new Array();

const WAF_SOUND_DIR = 'https://' + 'surikov.' + 'github.io/webaudiofontdata/sound/';

const WAF_FILES = {
  epiano: { varName: '_tone_0040_Aspirin_sf2_file', file: '0040_Aspirin_sf2_file.js' },
  guitar: { varName: '_tone_0240_Aspirin_sf2_file', file: '0240_Aspirin_sf2_file.js' },
  pad:    { varName: '_tone_0890_Aspirin_sf2_file', file: '0890_Aspirin_sf2_file.js' },
  pluck:  { varName: '_tone_0810_Aspirin_sf2_file', file: '0810_Aspirin_sf2_file.js' }
};

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;

    const sampleRate = audioCtx.sampleRate;
    const length = Math.floor(sampleRate * 1.4);
    const impulse = audioCtx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8);
      }
    }
    const convolver = audioCtx.createConvolver();
    convolver.buffer = impulse;

    const wetGain = audioCtx.createGain();
    wetGain.gain.value = 0.22;
    const dryGain = audioCtx.createGain();
    dryGain.gain.value = 0.88;

    masterBus = audioCtx.createGain();
    masterBus.connect(dryGain);
    masterBus.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(compressor);
    wetGain.connect(compressor);
    compressor.connect(audioCtx.destination);

    if (typeof WebAudioFontPlayer !== 'undefined') {
      wafPlayer = new WebAudioFontPlayer();
      const list = new Array(WAF_FILES.epiano, WAF_FILES.guitar, WAF_FILES.pad, WAF_FILES.pluck);
      list.forEach(item => {
        if (typeof window[item.varName] !== 'undefined') {
          wafPlayer.loader.decodeAfterLoading(audioCtx, item.varName);
        }
      });
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function getWafPreset(waveMode) {
  if (!wafPlayer) return null;
  let item = null;
  if (waveMode === 'epiano') item = WAF_FILES.epiano;
  else if (waveMode === 'guitar') item = WAF_FILES.guitar;
  else if (waveMode === 'pad') item = WAF_FILES.pad;
  else if (waveMode === 'pluck') item = WAF_FILES.pluck;
  if (!item) return null;
  return window[item.varName] || null;
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function playNote(midi, duration = 1.2, delay = 0, gainLevel = 0.22, forcePreset = null) {
  initAudio();
  const now = audioCtx.currentTime + delay;
  const selEl = document.getElementById('waveSelect');
  const waveMode = forcePreset || (selEl ? selEl.value : 'epiano');
  const wafPreset = getWafPreset(waveMode);

  if (wafPlayer && wafPreset) {
    wafPlayer.queueWaveTable(audioCtx, masterBus, wafPreset, now, midi, duration, gainLevel * 1.6);
    return;
  }

  // Резервный встроенный синтезатор (4 чётко различных тембра)
  const freq = midiToFreq(midi);
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  if (waveMode === 'pad') {
    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
  } else if (waveMode === 'guitar') {
    osc.type = 'triangle';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + duration * 0.6);
  } else if (waveMode === 'pluck') {
    osc.type = 'square';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + duration * 0.45);
  } else {
    osc.type = 'sine';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
  }

  osc.frequency.setValueAtTime(freq, now);
  const attack = waveMode === 'pad' ? 0.18 : 0.015;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainLevel, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterBus);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

function playChordSound(bassIdx, voicing, duration = 1.4) {
  playNote(48 + bassIdx, duration, 0, 0.28);
  voicing.forEach((semi, idx) => {
    playNote(60 + semi, duration, idx * 0.025, 0.20);
  });
}

function playGuitarSound(midiNotes) {
  midiNotes.forEach((midi, idx) => {
    playNote(midi, 1.6, idx * 0.045, 0.24, 'guitar');
  });
}

function playScaleSound(rootIdx, scaleIntervals) {
  stopPlayback();
  const fullScale = new Array(...scaleIntervals, 12);
  fullScale.forEach((iv, i) => {
    const t = setTimeout(() => {
      playNote(60 + rootIdx + iv, 0.5, 0, 0.22);
    }, i * 210);
    playTimers.push(t);
  });
}

function stopPlayback() {
  playTimers.forEach(t => clearTimeout(t));
  playTimers = new Array();
  if (wafPlayer && audioCtx) wafPlayer.cancelQueue(audioCtx);
  document.querySelectorAll('.step-card').forEach(el => el.classList.remove('playing'));
}

function playRhythmStep(chord, voicing, durationSec) {
  const style = document.getElementById('rhythmSelect').value;
  const bassMidi = 48 + chord.bassIdx;
  const fifthMidi = bassMidi + 7;
  const upperNotes = voicing.map(s => 60 + s);

  if (style === 'swing') {
    playNote(bassMidi, durationSec * 0.5, 0, 0.28);
    playNote(fifthMidi, durationSec * 0.5, durationSec * 0.5, 0.25);
    upperNotes.forEach(n => playNote(n, durationSec * 0.35, 0, 0.19));
    upperNotes.forEach(n => playNote(n, durationSec * 0.30, durationSec * 0.66, 0.18));
  } else if (style === 'bossa') {
    playNote(bassMidi, durationSec * 0.55, 0, 0.28);
    playNote(fifthMidi, durationSec * 0.40, durationSec * 0.62, 0.25);
    upperNotes.forEach(n => playNote(n, durationSec * 0.25, durationSec * 0.25, 0.19));
    upperNotes.forEach(n => playNote(n, durationSec * 0.35, durationSec * 0.75, 0.19));
  } else if (style === 'arp') {
    const allNotes = new Array(bassMidi, ...upperNotes);
    const stepTime = durationSec / Math.max(4, allNotes.length);
    allNotes.forEach((n, i) => {
      playNote(n, durationSec * 0.9, i * stepTime, i === 0 ? 0.28 : 0.21);
    });
  } else {
    playChordSound(chord.bassIdx, voicing, durationSec * 1.15);
  }
}

function playProgression() {
  stopPlayback();
  if (!renderedSteps.length) return;
  const bpm = parseInt(document.getElementById('bpmInput').value) || 95;
  const beatMs = (60 / bpm) * 1000 * 2;

  renderedSteps.forEach((step, idx) => {
    const t = setTimeout(() => {
      document.querySelectorAll('.step-card').forEach(el => el.classList.remove('playing'));
      const card = document.getElementById('card-' + idx);
      if (card) card.classList.add('playing');
      playRhythmStep(step.chord, step.voicing, beatMs / 1000);
    }, idx * beatMs);
    playTimers.push(t);
  });

  const endTimer = setTimeout(() => {
    document.querySelectorAll('.step-card').forEach(el => el.classList.remove('playing'));
    if (document.getElementById('loopCheck').checked) {
      playProgression();
    }
  }, renderedSteps.length * beatMs);
  playTimers.push(endTimer);
}
