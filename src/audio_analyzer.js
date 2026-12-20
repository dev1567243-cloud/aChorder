// === МОДУЛЬ РАСПОЗНАВАНИЯ АККОРДОВ ИЗ АУДИО (CHROMAGRAM + TEMPLATE MATCHING) ===
const CHORD_TEMPLATES = [
  { suffix: '',     intervals: new Array(0, 4, 7),     weights: new Array(1.0, 0.85, 0.8) },
  { suffix: 'm',    intervals: new Array(0, 3, 7),     weights: new Array(1.0, 0.85, 0.8) },
  { suffix: '7',    intervals: new Array(0, 4, 7, 10), weights: new Array(1.0, 0.8, 0.7, 0.75) },
  { suffix: 'maj7', intervals: new Array(0, 4, 7, 11), weights: new Array(1.0, 0.8, 0.7, 0.75) },
  { suffix: 'm7',   intervals: new Array(0, 3, 7, 10), weights: new Array(1.0, 0.8, 0.7, 0.75) },
  { suffix: 'dim',  intervals: new Array(0, 3, 6),     weights: new Array(1.0, 0.85, 0.8) },
  { suffix: 'sus4', intervals: new Array(0, 5, 7),     weights: new Array(1.0, 0.8, 0.8) }
];

function buildChromaTemplates() {
  const templates = new Array();
  for (let root = 0; root < 12; root++) {
    CHORD_TEMPLATES.forEach(tpl => {
      const vec = new Array(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      tpl.intervals.forEach((iv, i) => {
        vec[(root + iv) % 12] = tpl.weights[i];
      });
      const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
      templates.push({
        name: SHARP[root] + tpl.suffix,
        vec: vec.map(v => v / norm)
      });
    });
  }
  return templates;
}

const COMPILED_TEMPLATES = buildChromaTemplates();

function matchChromaToChord(chroma) {
  const norm = Math.sqrt(chroma.reduce((s, v) => s + v * v, 0));
  if (norm < 0.0001) return null;
  const normalized = chroma.map(v => v / norm);

  let bestChord = null;
  let bestScore = -1;

  COMPILED_TEMPLATES.forEach(tpl => {
    let dot = 0;
    for (let i = 0; i < 12; i++) dot += normalized[i] * tpl.vec[i];
    if (dot > bestScore) {
      bestScore = dot;
      bestChord = tpl.name;
    }
  });

  return bestScore > 0.72 ? bestChord : null;
}

function computeChromaFromSamples(samples, sampleRate) {
  const chroma = new Array(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  // Анализируем частоты нот от C2 (MIDI 36) до B5 (MIDI 83) через алгоритм Гёрцеля
  for (let midi = 36; midi <= 83; midi++) {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const omega = (2 * Math.PI * freq) / sampleRate;
    const coeff = 2 * Math.cos(omega);
    let q0 = 0, q1 = 0, q2 = 0;

    for (let i = 0; i < samples.length; i += 2) {
      q0 = coeff * q1 - q2 + samples[i];
      q2 = q1;
      q1 = q0;
    }
    const power = q1 * q1 + q2 * q2 - q1 * q2 * coeff;
    const weight = midi < 48 ? 1.3 : 1.0; // лёгкий приоритет басовым нотам
    chroma[midi % 12] += Math.sqrt(Math.max(0, power)) * weight;
  }
  return chroma;
}

// part 2 =============================

let micStream = null;
let micTimer = null;
let micAnalyser = null;
let mediaRecorder = null;
let recordedChunks = new Array();
let timelineEvents = new Array();
let currentAudioUrl = null;

let rawAudioFrames = new Array();
let lastAudioSourceUrl = null;
let harmonicDensityLevel = 4; // 4 = оригинал, 3 = тактовый, 2 = простые трезвучия, 1 = базовый каркас

function simplifyChordSymbol(chordName, stripExtensions) {
  if (!chordName || !stripExtensions) return chordName;
  // Оставляем только корень и минор/уменьшённый (Cmaj7 -> C, Dm7 -> Dm, G7 -> G)
  const m = chordName.match(/^([A-G][#b]?)(m|dim)?/);
  return m ? (m[1] + (m[2] || '')) : chordName;
}

function buildEventsByDensity(level) {
  if (!rawAudioFrames.length) return new Array();

  // Параметры окна сглаживания (в кадрах по 0.65 сек) и упрощения аккордов для каждого уровня
  const configs = {
    4: { windowRadius: 1, minHoldSec: 0.6,  stripExt: false }, // Оригинал (все детали)
    3: { windowRadius: 2, minHoldSec: 1.4,  stripExt: false }, // Умеренный (отсев проходящих)
    2: { windowRadius: 3, minHoldSec: 2.2,  stripExt: true  }, // Комфортный (трезвучия)
    1: { windowRadius: 5, minHoldSec: 3.5,  stripExt: true  }  // Базовый каркас (опорные)
  };
  const cfg = configs[level] || configs[4];

  // 1. Голосование большинством внутри скользящего окна
  const voted = new Array();
  for (let i = 0; i < rawAudioFrames.length; i++) {
    const counts = {};
    let bestChord = null;
    let maxCount = 0;

    const start = Math.max(0, i - cfg.windowRadius);
    const end = Math.min(rawAudioFrames.length - 1, i + cfg.windowRadius);

    for (let j = start; j <= end; j++) {
      const c = simplifyChordSymbol(rawAudioFrames[j].chord, cfg.stripExt);
      if (!c) continue;
      // Центральному кадру даём чуть больший вес
      const weight = (j === i) ? 1.5 : 1.0;
      counts[c] = (counts[c] || 0) + weight;
      if (counts[c] > maxCount) {
        maxCount = counts[c];
        bestChord = c;
      }
    }
    voted.push({ time: rawAudioFrames[i].time, chord: bestChord });
  }

  // 2. Склейка подряд идущих одинаковых аккордов и фильтрация слишком коротких вставок
  const merged = new Array();
  voted.forEach(frame => {
    if (!frame.chord) return;
    if (merged.length === 0 || merged[merged.length - 1].chord !== frame.chord) {
      merged.push({ time: frame.time, chord: frame.chord });
    }
  });

  // Отбрасываем аккорды, которые звучат меньше minHoldSec (кроме первого и последнего)
  const filtered = new Array();
  for (let i = 0; i < merged.length; i++) {
    const nextTime = (i + 1 < merged.length) ? merged[i + 1].time : (rawAudioFrames[rawAudioFrames.length - 1].time + 0.65);
    const dur = nextTime - merged[i].time;
    if (i === 0 || dur >= cfg.minHoldSec || merged.length <= 2) {
      if (filtered.length === 0 || filtered[filtered.length - 1].chord !== merged[i].chord) {
        filtered.push(merged[i]);
      }
    }
  }

  return filtered;
}

function changeHarmonicDensity(delta) {
  if (!rawAudioFrames.length || !lastAudioSourceUrl) return;
  const nextLevel = Math.max(1, Math.min(4, harmonicDensityLevel + delta));
  if (nextLevel === harmonicDensityLevel) return;

  harmonicDensityLevel = nextLevel;
  const events = buildEventsByDensity(harmonicDensityLevel);
  if (events.length > 0) {
    document.getElementById('progInput').value = events.slice(0, 24).map(e => e.chord).join(' ');
    render();
    setupSyncPlayer(lastAudioSourceUrl, events, false);
  }
}


function formatTimeSec(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function toggleSyncPlayer(show) {
  const box = document.getElementById('syncPlayerBox');
  if (!box) return;
  if (show) box.classList.add('visible');
  else box.classList.remove('visible');
}

function setupSyncPlayer(audioUrl, events, resetLevel = true) {
  if (resetLevel) harmonicDensityLevel = 4;
  lastAudioSourceUrl = audioUrl;
  const lvlEl = document.getElementById('densityLevelText');
  if (lvlEl) lvlEl.textContent = `${harmonicDensityLevel} / 4`;

  timelineEvents = events;
  const audioEl = document.getElementById('syncAudio');
  const tapeEl = document.getElementById('chordTape');
  if (!audioEl || !tapeEl) return;

  if (currentAudioUrl && currentAudioUrl !== audioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
  }
  currentAudioUrl = audioUrl;
  if (audioEl.src !== audioUrl) {
    audioEl.src = audioUrl;
  }
  tapeEl.innerHTML = '';

  events.forEach((ev, idx) => {
    const item = document.createElement('div');
    item.className = 'tape-item';
    item.id = `tape-item-${idx}`;
    item.title = currentLang === 'ru'
      ? 'Клик по карточке: пауза и прослушать аккорд синтезатором'
      : 'Click card: pause & audition chord on synth';

    item.innerHTML = `
      <span class="tape-time">${formatTimeSec(ev.time)}</span>
      <span class="tape-name">${ev.chord}</span>
      <span class="tape-seek" title="${currentLang === 'ru' ? 'Перемотать трек сюда' : 'Seek track here'}">↪</span>
    `;

    // Клик по самой карточке аккорда: ставит трек на паузу и проигрывает аккорд синтезатором
    item.onclick = (e) => {
      if (e.target.classList.contains('tape-seek')) {
        e.stopPropagation();
        audioEl.currentTime = ev.time;
        audioEl.play();
        return;
      }
      audioEl.pause();
      const parsed = parseChord(ev.chord, document.getElementById('voicingMode').value);
      if (parsed) {
        const { voicing } = optimizeVoicing(parsed, null);
        playChordSound(parsed.bassIdx, voicing, 1.4);
      }
      document.querySelectorAll('.tape-item').forEach(el => el.classList.remove('active'));
      item.classList.add('active');
    };

    tapeEl.appendChild(item);
  });

  // Синхронизация подсветки и автопрокрутки ленты при воспроизведении
  audioEl.ontimeupdate = () => {
    const t = audioEl.currentTime;
    let activeIdx = -1;
    for (let i = 0; i < timelineEvents.length; i++) {
      if (t >= timelineEvents[i].time) activeIdx = i;
      else break;
    }
    if (activeIdx !== -1) {
      const prevActive = tapeEl.querySelector('.tape-item.active');
      const nextActive = document.getElementById(`tape-item-${activeIdx}`);
      if (nextActive && prevActive !== nextActive) {
        if (prevActive) prevActive.classList.remove('active');
        nextActive.classList.add('active');
        nextActive.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  };

  toggleSyncPlayer(true);
}

function setAnalyzerStatus(msg, show = true) {
  const el = document.getElementById('analyzerStatus');
  if (!el) return;
  el.style.display = show ? 'block' : 'none';
  el.innerHTML = msg;
}

async function analyzeAudioFile(inputEl) {
  const file = inputEl.files && inputEl.files[0];
  if (!file) return;
  stopPlayback();
  if (micStream) toggleMicRecognition();

  setAnalyzerStatus(currentLang === 'ru'
    ? `⏳ Декодирование и анализ файла «${file.name}»...`
    : `⏳ Decoding and analyzing "${file.name}"...`);

  try {
    initAudio();
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

    const rawData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const stepSec = 0.65;
    const stepSamples = Math.floor(sampleRate * stepSec);
    const winSamples = Math.floor(sampleRate * 0.5);
    const maxSamples = Math.min(rawData.length, sampleRate * 180);
//------------------------
    const rawFrames = new Array();
    for (let pos = 0; pos + winSamples < maxSamples; pos += stepSamples) {
      const slice = rawData.subarray(pos, pos + winSamples);
      const chroma = computeChromaFromSamples(slice, sampleRate);
      rawFrames.push({ time: pos / sampleRate, chord: matchChromaToChord(chroma) });
    }

    rawAudioFrames = rawFrames;
    harmonicDensityLevel = 4;
    const events = buildEventsByDensity(4);
//-----------------------
    if (events.length === 0) {
      setAnalyzerStatus(currentLang === 'ru'
        ? '⚠️ Не удалось выделить чёткие аккорды (слишком тихо или много ударных).'
        : '⚠️ Could not detect clear chords (too quiet or heavy percussion).');
      toggleSyncPlayer(false);
    } else {
      const progStr = events.slice(0, 24).map(e => e.chord).join(' ');
      document.getElementById('progInput').value = progStr;
      render();

      const fileUrl = URL.createObjectURL(file);
      setupSyncPlayer(fileUrl, events);

      const showBtn = `<button type="button" class="mini-btn" style="padding:2px 8px; margin-left:8px;" onclick="toggleSyncPlayer(true)">🎧 ${currentLang === 'ru' ? 'Плеер' : 'Player'}</button>`;
      setAnalyzerStatus(currentLang === 'ru'
        ? `✅ Найдено аккордов: <strong>${events.length}</strong>. ${showBtn}`
        : `✅ Detected chords: <strong>${events.length}</strong>. ${showBtn}`);
    }
  } catch (err) {
    setAnalyzerStatus(currentLang === 'ru'
      ? `❌ Ошибка чтения аудиофайла: ${err.message}`
      : `❌ Error decoding audio file: ${err.message}`);
  }
  inputEl.value = '';
}

async function toggleMicRecognition() {
  const btn = document.getElementById('btnMic');
  if (micStream) {
    clearInterval(micTimer);
    micTimer = null;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
    }
    micStream.getTracks().forEach(track => track.stop());
    micStream = null;
    btn.style.background = '';
    btn.textContent = currentLang === 'ru' ? '🎙 Микрофон' : '🎙 Mic';
    return;
  }

  try {
    stopPlayback();
    initAudio();
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = audioCtx.createMediaStreamSource(micStream);
    micAnalyser = audioCtx.createAnalyser();
    micAnalyser.fftSize = 8192;
    source.connect(micAnalyser);

    // Записываем аудио с микрофона, чтобы после остановки открыть его в синхронизированном плеере
    recordedChunks = new Array();
    const micEvents = new Array();
    const recStartTime = Date.now();
    if (typeof MediaRecorder !== 'undefined') {
      mediaRecorder = new MediaRecorder(micStream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) recordedChunks.push(e.data);
      };
//----------------
      mediaRecorder.onstop = () => {
        if (recordedChunks.length > 0 && micEvents.length > 0) {
          const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          const recUrl = URL.createObjectURL(blob);
          rawAudioFrames = micEvents.map(e => ({ time: e.time, chord: e.chord }));
          harmonicDensityLevel = 4;
          setupSyncPlayer(recUrl, micEvents);
//--------------		  
          const showBtn = `<button type="button" class="mini-btn" style="padding:2px 8px; margin-left:8px;" onclick="toggleSyncPlayer(true)">🎧 ${currentLang === 'ru' ? 'Плеер' : 'Player'}</button>`;
          setAnalyzerStatus(currentLang === 'ru'
            ? `✅ Запись завершена! Найдено аккордов: <strong>${micEvents.length}</strong>. ${showBtn}`
            : `✅ Recording finished! Detected chords: <strong>${micEvents.length}</strong>. ${showBtn}`);
        } else {
          setAnalyzerStatus('', false);
        }
      };
      mediaRecorder.start();
    }

    btn.style.background = '#dc2626';
    btn.textContent = currentLang === 'ru' ? '⏹ Стоп микрофон' : '⏹ Stop Mic';

    const timeBuf = new Float32Array(micAnalyser.fftSize);
    let lastCandidate = null;
    let streak = 0;

    setAnalyzerStatus(currentLang === 'ru'
      ? '🎙 Слушаю и записываю... Напевайте мотив или играйте аккорды.'
      : '🎙 Listening & recording... Hum a melody or play chords.');

    micTimer = setInterval(() => {
      micAnalyser.getFloatTimeDomainData(timeBuf);
      const chroma = computeChromaFromSamples(timeBuf, audioCtx.sampleRate);
      const chord = matchChromaToChord(chroma);

      if (chord && chord === lastCandidate) {
        streak++;
        if (streak === 2 && (micEvents.length === 0 || micEvents[micEvents.length - 1].chord !== chord)) {
          const elapsed = Math.max(0, (Date.now() - recStartTime) / 1000 - 0.5);
          micEvents.push({ time: elapsed, chord });
          document.getElementById('progInput').value = micEvents.map(e => e.chord).join(' ');
          render();
        }
      } else {
        lastCandidate = chord;
        streak = 1;
      }

      const liveText = chord ? `<strong>${chord}</strong>` : '...';
      const capturedStr = micEvents.map(e => e.chord).join(' ') || '—';
      setAnalyzerStatus(currentLang === 'ru'
        ? `🎙 В эфире: ${liveText} | Записано: ${capturedStr}`
        : `🎙 Live: ${liveText} | Captured: ${capturedStr}`);
    }, 350);
  } catch (err) {
    setAnalyzerStatus(currentLang === 'ru'
      ? '❌ Нет доступа к микрофону (разрешите доступ в настройках браузера или откройте по HTTPS).'
      : '❌ Microphone access denied (allow permissions or open via HTTPS).');
  }
}
