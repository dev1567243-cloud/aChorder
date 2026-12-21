let renderedSteps = new Array();
let songItems = new Array();
let selectedTileIdx = -1;
let isTextEditorMode = false;
let renderDebounceTimer = null;

function parseTextToSongItems(rawText) {
  const existingTimes = new Array();
  songItems.forEach(it => {
    if (it.type === 'chord') existingTimes.push(it.time);
  });

  const rawChunks = rawText.split(/(\/\*[\s\S]*?\*\/)/g);
  const items = new Array();
  let cIdx = 0;

  rawChunks.forEach(chunk => {
    if (!chunk) return;
    if (chunk.startsWith('/*') && chunk.endsWith('*/')) {
      const secName = chunk.slice(2, -2).trim();
      if (secName) items.push({ type: 'section', value: secName, time: null });
    } else {
      chunk.split(/->|,|\s+/).filter(Boolean).forEach(tok => {
        const savedTime = cIdx < existingTimes.length ? existingTimes[cIdx] : null;
        items.push({ type: 'chord', value: tok, time: savedTime });
        cIdx++;
      });
    }
  });
  return items;
}

function syncSongItemsToTextarea() {
  const input = document.getElementById('progInput');
  if (!input) return;
  const parts = songItems.map(it => it.type === 'section' ? `\n/*${it.value}*/` : it.value);
  input.value = parts.join(' ').replace(/\s+\n/g, '\n').trim();
  autoResizeInput();
}

function toggleScoreMode() {
  isTextEditorMode = !isTextEditorMode;
  const visPane = document.getElementById('visualScorePane');
  const txtPane = document.getElementById('textScorePane');
  const btn = document.getElementById('btnToggleEditorMode');

  if (isTextEditorMode) {
    syncSongItemsToTextarea();
    visPane.style.display = 'none';
    txtPane.style.display = 'block';
    if (btn) btn.textContent = currentLang === 'ru' ? '🎨 Плитки' : '🎨 Tiles';
    autoResizeInput();
  } else {
    songItems = parseTextToSongItems(document.getElementById('progInput').value);
    txtPane.style.display = 'none';
    visPane.style.display = 'block';
    if (btn) btn.textContent = currentLang === 'ru' ? '📝 Текст' : '📝 Text';
    render();
  }
}

function renderUnifiedTape() {
  const tape = document.getElementById('unifiedTape');
  if (!tape) return;
  tape.innerHTML = '';

  songItems.forEach((item, idx) => {
    const tile = document.createElement('div');
    tile.className = 'u-tile' + (item.type === 'section' ? ' u-tile-sec' : '') + (idx === selectedTileIdx ? ' selected' : '');
    tile.id = `u-tile-${idx}`;

    if (item.type === 'chord' && item.time !== null && item.time !== undefined) {
      const timeSpan = document.createElement('span');
      timeSpan.className = 'u-tile-time';
      timeSpan.textContent = formatTimeSec(item.time);
      tile.appendChild(timeSpan);
    }

    const valSpan = document.createElement('span');
    valSpan.className = 'u-tile-val';
    valSpan.textContent = item.value;
    tile.appendChild(valSpan);

    tile.onclick = () => selectTile(idx);
    tape.appendChild(tile);
  });

  const addChordBtn = document.createElement('div');
  addChordBtn.className = 'u-tile u-tile-add';
  addChordBtn.textContent = currentLang === 'ru' ? '+ Аккорд' : '+ Chord';
  addChordBtn.onclick = () => addNewTile('chord');
  tape.appendChild(addChordBtn);

  const addSecBtn = document.createElement('div');
  addSecBtn.className = 'u-tile u-tile-add';
  addSecBtn.textContent = currentLang === 'ru' ? '+ Секция' : '+ Section';
  addSecBtn.onclick = () => addNewTile('section');
  tape.appendChild(addSecBtn);

  updateTileInspector();
}

function selectTile(idx) {
  selectedTileIdx = idx;
  const item = songItems[idx];
  if (!item) return;

  if (item.type === 'chord') {
    const audioEl = document.getElementById('syncAudio');
    if (audioEl && !audioEl.paused) audioEl.pause();
    const parsed = parseChord(item.value, document.getElementById('voicingMode').value);
    if (parsed) {
      const { voicing } = optimizeVoicing(parsed, null);
      playChordSound(parsed.bassIdx, voicing, 1.3);
    }
  }
  renderUnifiedTape();
}

function updateTileInspector() {
  const insp = document.getElementById('tileInspector');
  if (!insp) return;
  if (selectedTileIdx < 0 || selectedTileIdx >= songItems.length) {
    insp.classList.remove('visible');
    return;
  }

  const item = songItems[selectedTileIdx];
  insp.classList.add('visible');
  const lbl = document.getElementById('inspectorLabel');
  if (lbl) lbl.textContent = `${item.type === 'section' ? '📁' : '🎵'} ${item.value}`;

  const seekBtn = document.getElementById('btnInspSeek');
  const audioEl = document.getElementById('syncAudio');
  if (seekBtn) {
    const canSeek = item.type === 'chord' && item.time !== null && audioEl && audioEl.src;
    seekBtn.style.display = canSeek ? 'inline-block' : 'none';
  }
}

function editSelectedTile() {
  if (selectedTileIdx < 0 || selectedTileIdx >= songItems.length) return;
  const item = songItems[selectedTileIdx];
  const msg = item.type === 'section'
    ? (currentLang === 'ru' ? 'Название секции (например, Chorus):' : 'Section name (e.g. Chorus):')
    : (currentLang === 'ru' ? 'Введите новый аккорд:' : 'Enter new chord:');
  const val = prompt(msg, item.value);
  if (val && val.trim()) {
    songItems[selectedTileIdx].value = val.trim();
    syncSongItemsToTextarea();
    render();
  }
}

function seekSelectedTile() {
  if (selectedTileIdx < 0 || selectedTileIdx >= songItems.length) return;
  const item = songItems[selectedTileIdx];
  const audioEl = document.getElementById('syncAudio');
  if (audioEl && item && item.time !== null) {
    audioEl.currentTime = item.time;
    audioEl.play();
  }
}

function insertAfterSelectedTile() {
  if (selectedTileIdx < 0 || selectedTileIdx >= songItems.length) return;
  const val = prompt(currentLang === 'ru' ? 'Вставить аккорд (или /*Секция*/):' : 'Insert chord (or /*Section*/):', 'C');
  if (!val || !val.trim()) return;
  const clean = val.trim();
  const isSec = clean.startsWith('/*') && clean.endsWith('*/');
  const newItem = isSec
    ? { type: 'section', value: clean.slice(2, -2).trim(), time: null }
    : { type: 'chord', value: clean, time: null };
  songItems.splice(selectedTileIdx + 1, 0, newItem);
  selectedTileIdx++;
  syncSongItemsToTextarea();
  render();
}

function deleteSelectedTile() {
  if (selectedTileIdx < 0 || selectedTileIdx >= songItems.length) return;
  songItems.splice(selectedTileIdx, 1);
  if (selectedTileIdx >= songItems.length) selectedTileIdx = songItems.length - 1;
  syncSongItemsToTextarea();
  render();
}

function addNewTile(type) {
  const msg = type === 'section'
    ? (currentLang === 'ru' ? 'Название новой секции (например, Verse-2):' : 'New section name:')
    : (currentLang === 'ru' ? 'Введите аккорд (например, Am7):' : 'Enter chord:');
  const val = prompt(msg, type === 'section' ? 'Chorus' : 'Am7');
  if (!val || !val.trim()) return;
  songItems.push({ type, value: val.trim(), time: null });
  selectedTileIdx = songItems.length - 1;
  syncSongItemsToTextarea();
  render();
}

function autoResizeInput() {
  const el = document.getElementById('progInput');
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(260, Math.max(54, el.scrollHeight)) + 'px';
}

function debouncedRender() {
  autoResizeInput();
  clearTimeout(renderDebounceTimer);
  renderDebounceTimer = setTimeout(() => {
    songItems = parseTextToSongItems(document.getElementById('progInput').value);
    render();
  }, 350);
}

function insertToken(str) {
  const input = document.getElementById('progInput');
  const start = input.selectionStart || input.value.length;
  const end = input.selectionEnd || input.value.length;
  const val = input.value;
  input.value = val.slice(0, start) + str + val.slice(end);
  setTimeout(() => {
    input.focus();
    input.setSelectionRange(start + str.length, start + str.length);
    debouncedRender();
  }, 0);
}

function handlePresetSelect(selectEl) {
  const val = selectEl.value;
  if (!val) return;
  const opt = selectEl.options[selectEl.selectedIndex];
  if (opt && opt.dataset.trackId) {
    loadTrackFromDB(opt.dataset.trackId);
  } else {
    setProg(val);
  }
}

function setProg(str) {
  stopPlayback();
  guitarShapeIndices = {};
  selectedTileIdx = -1;
  document.getElementById('progInput').value = str;
  songItems = parseTextToSongItems(str);
  autoResizeInput();
  render();
}

function transposeProgression(semitones) {
  stopPlayback();
  const norm = {'Db':'C#','Eb':'D#','Gb':'F#','Ab':'G#','Bb':'A#'};
  const scaleNotes = semitones < 0 ? FLAT : SHARP;

  songItems.forEach(item => {
    if (item.type === 'chord') {
      item.value = item.value.replace(/([A-G][#b]?)/g, (note) => {
        const idx = SHARP.indexOf(norm[note] || note);
        if (idx === -1) return note;
        return scaleNotes[(idx + semitones + 12) % 12];
      });
    }
  });
  syncSongItemsToTextarea();
  render();
}


function render() {
  if (songItems.length === 0) {
    songItems = parseTextToSongItems(document.getElementById('progInput').value);
  }
  renderUnifiedTape();

  const handMode = document.getElementById('handSelect').value;
  const voicingMode = document.getElementById('voicingMode').value;
  const viewMode = document.getElementById('viewMode').value;

  const container = document.getElementById('results');
  container.innerHTML = '';
  renderedSteps = new Array();
  let prevVoicing = null;
  let chordIdx = 0;
  const isBlack = new Array(0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0);

  songItems.forEach((item) => {
    if (item.type === 'section') {
      if (item.value) {
        const div = document.createElement('div');
        div.className = 'section-divider';
        div.textContent = `— ${item.value} —`;
        container.appendChild(div);
      }
      return;
    }

    const idx = chordIdx;
    const chord = parseChord(item.value, voicingMode);
    if (!chord) return;
    chordIdx++;

    const { voicing, inversion } = optimizeVoicing(chord, prevVoicing);
    prevVoicing = voicing;
    renderedSteps.push({ chord, voicing });

    const { rh, lh } = getFingerings(voicing);
    const fingers = handMode === 'lh' ? lh : rh;
    const voicedNotes = voicing.map(semi => chord.names[((semi % 12) + 12) % 12]);
    const invLabel = voicingMode === 'rootless' ? 'Rootless' : (inversion === 0 ? t('rootOrder') : `${inversion}${t('invSuffix')}`);
    const bassInfo = chord.hasSlash ? ` | <strong>${t('bassLabel')}</strong> ${chord.bassNote}` : '';
    const scaleTranslated = t('scales')[chord.scaleName] || chord.scaleName;

    const allGuitarShapes = findGuitarVoicings(chord);
    const shapeIdx = (guitarShapeIndices[idx] || 0) % allGuitarShapes.length;
    const gFrets = allGuitarShapes[shapeIdx];

    const gMidiNotes = new Array();
    gFrets.forEach((f, sIdx) => {
      if (f !== -1) gMidiNotes.push(GUITAR_TUNING[sIdx] + f);
    });
    const tabStr = gFrets.map(f => f === -1 ? 'x' : f).join(' ');

    const card = document.createElement('div');
    card.className = 'step-card';
    card.id = `card-${idx}`;
    card.innerHTML = `
      <div class="header-row">
        <div>
          <span class="chord-title">${idx + 1}. ${chord.symbol} <small style="color:#888;font-weight:normal">(${invLabel})</small></span>
          <button class="mini-btn" onclick="playChordSound(${chord.bassIdx}, [${voicing.join(',')}])">${t('cardChordBtn')}</button>
          <button class="mini-btn" onclick="playGuitarSound([${gMidiNotes.join(',')}])">${t('cardGuitarBtn')}</button>
          <button class="mini-btn" onclick="playScaleSound(${chord.rootIdx}, [${chord.scaleIntervals.join(',')}])">${t('cardScaleBtn')}</button>
        </div>
        <span class="scale-tag">${t('scaleLabel')} ${scaleTranslated}</span>
      </div>
      <div class="meta">
        <div><strong>${t('formulaLabel')}</strong> ${chord.degs.map(d => `<span class="badge">${d}</span>`).join('')}${bassInfo}</div>
        <div><strong>${t('rhLabel')}</strong> ${voicedNotes.map((n, i) => `${n} [${rh[i]}]`).join(' – ')}</div>
        <div><strong>${t('lhLabel')}</strong> ${voicedNotes.map((n, i) => `${n} [${lh[i]}]`).join(' – ')}</div>
        <div><strong>${t('tabLabel')}</strong> <code>${tabStr}</code> | <strong>${t('scaleNotesLabel')}</strong> ${chord.scaleNotes.join(' – ')}</div>
      </div>
    `;

    if (viewMode === 'both' || viewMode === 'piano') {
      const piano = document.createElement('div');
      piano.className = 'piano';
      let whiteCount = 0;

      for (let s = 0; s < 24; s++) {
        const vIdx = voicing.indexOf(s);
        const isChordTone = vIdx !== -1;
        const isScaleTone = !isChordTone && chord.scalePCs.includes(s % 12);

        const key = document.createElement('div');
        let cls = isBlack[s % 12] ? 'black' : 'white';
        if (isChordTone) cls += ' chord-tone';
        else if (isScaleTone) cls += ' scale-tone';

        key.className = cls;
        key.title = `${t('keyTitle')} ${chord.names[s % 12]}`;
        key.onclick = () => playNote(60 + s, 0.8, 0, 0.2);

        if (!isBlack[s % 12]) {
          key.innerHTML = isChordTone ? `${voicedNotes[vIdx]}<br>[${fingers[vIdx]}]` : (isScaleTone ? chord.names[s % 12] : '');
          piano.appendChild(key);
          whiteCount++;
        } else {
          key.style.left = (whiteCount * 32 - 10) + 'px';
          key.innerHTML = isChordTone ? `${voicedNotes[vIdx]}<br>${fingers[vIdx]}` : '';
          piano.appendChild(key);
        }
      }
      const pianoWrap = document.createElement('div');
      pianoWrap.className = 'piano-wrap';
      pianoWrap.appendChild(piano);
      card.appendChild(pianoWrap);
    }

    if (viewMode === 'both' || viewMode === 'guitar') {
      const fbWrap = document.createElement('div');
      fbWrap.className = 'fretboard-wrap';
      const posControls = allGuitarShapes.length > 1
        ? `<span>
             <button class="mini-btn" style="padding:2px 8px;" onclick="changeGuitarShape(${idx}, -1, ${allGuitarShapes.length})">◀</button>
             <span style="margin:0 6px; color:#60a5fa; font-weight:bold;">${t('posLabel')} ${shapeIdx + 1} / ${allGuitarShapes.length}</span>
             <button class="mini-btn" style="padding:2px 8px;" onclick="changeGuitarShape(${idx}, 1, ${allGuitarShapes.length})">▶</button>
           </span>`
        : `<span style="color:#888;">${t('onePosLabel')}</span>`;

      fbWrap.innerHTML = `<div class="fretboard-title"><span>${t('fretTitle')} ${posControls}</span><span>${t('tabShort')} <strong>${tabStr}</strong></span></div>`;

      const fb = document.createElement('div');
      fb.className = 'fretboard';

      for (let s = 5; s >= 0; s--) {
        const row = document.createElement('div');
        row.className = 'fb-row';
        row.setAttribute('data-str', s);

        const openCell = document.createElement('div');
        openCell.className = 'fb-open';
        const openMidi = GUITAR_TUNING[s];
        const openNote = chord.names[openMidi % 12];
        openCell.textContent = gFrets[s] === -1 ? '×' : (gFrets[s] === 0 ? '0' : openNote);
        if (gFrets[s] === 0) openCell.style.color = '#60a5fa';
        openCell.onclick = () => playNote(openMidi, 1.0, 0, 0.2);
        row.appendChild(openCell);

        for (let f = 1; f <= 12; f++) {
          const fretCell = document.createElement('div');
          fretCell.className = 'fb-fret';
          const midi = openMidi + f;
          const pc = midi % 12;
          const noteName = chord.names[pc];
          fretCell.title = `${t('fretStr')} ${6 - s}, ${t('fretNum')} ${f} (${noteName})`;
          fretCell.onclick = () => playNote(midi, 1.0, 0, 0.2);

          if (gFrets[s] === f) {
            fretCell.innerHTML = `<div class="fb-dot fb-chord">${noteName}</div>`;
          } else if (chord.scalePCs.includes(pc)) {
            fretCell.innerHTML = `<div class="fb-dot fb-scale">${noteName}</div>`;
          }
          row.appendChild(fretCell);
        }
        fb.appendChild(row);
      }

      const nums = document.createElement('div');
      nums.className = 'fb-nums';
      for (let f = 1; f <= 12; f++) {
        const sp = document.createElement('span');
        sp.textContent = (f === 3 || f === 5 || f === 7 || f === 9 || f === 12) ? `•${f}` : f;
        nums.appendChild(sp);
      }

      fbWrap.appendChild(fb);
      fbWrap.appendChild(nums);
      card.appendChild(fbWrap);
    }

    container.appendChild(card);
  });
}


function toggleLanguage() {
  currentLang = currentLang === 'ru' ? 'en' : 'ru';
  localStorage.setItem('chord_parser_lang', currentLang);
  applyLanguage();
  render();
}

function applyLanguage() {
  document.documentElement.lang = currentLang;
  document.getElementById('appTitle').textContent = t('title');
  document.getElementById('langBtn').textContent = currentLang === 'ru' ? '🌐 EN' : '🌐 RU';
  document.getElementById('helpBtn').textContent = t('helpBtn');
  document.getElementById('progInput').placeholder = t('placeholder');

  const modeBtn = document.getElementById('btnToggleEditorMode');
  if (modeBtn) {
    modeBtn.textContent = isTextEditorMode
      ? (currentLang === 'ru' ? '🎨 Плитки' : '🎨 Tiles')
      : (currentLang === 'ru' ? '📝 Текст' : '📝 Text');
  }

  const dDown = document.getElementById('btnDensityDown');
  if (dDown) dDown.textContent = t('densityDown');
  const dUp = document.getElementById('btnDensityUp');
  if (dUp) dUp.textContent = t('densityUp');

  const qbBtns = document.querySelectorAll('#quickBar button');
  if (qbBtns.length >= 10) {
    qbBtns[7].textContent = currentLang === 'ru' ? '/*Куплет*/' : '/*Verse*/';
    qbBtns[8].textContent = currentLang === 'ru' ? '/*Припев*/' : '/*Chorus*/';
  }

  const ctrlBtns = document.querySelectorAll('.controls > button');
  if (ctrlBtns.length >= 4) {
    ctrlBtns[0].textContent = t('semiDown');
    ctrlBtns[1].textContent = t('semiUp');
    ctrlBtns[2].textContent = t('playBtn');
    ctrlBtns[3].textContent = t('stopBtn');
  }

  const fileBtn = document.getElementById('btnAudioFile');
  if (fileBtn) fileBtn.textContent = t('audioFileBtn');
  const micBtn = document.getElementById('btnMic');
  if (micBtn && !micStream) micBtn.textContent = t('micBtn');

  const bpmLabel = document.getElementById('bpmInput').parentElement;
  if (bpmLabel && bpmLabel.firstChild) {
    bpmLabel.firstChild.textContent = t('tempoLabel') + ' ';
  }

  const mapSelect = (id, dict) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    Array.from(sel.options).forEach(opt => {
      if (dict[opt.value]) opt.textContent = dict[opt.value];
    });
  };

  mapSelect('waveSelect', t('waves'));
  mapSelect('rhythmSelect', t('rhythms'));
  mapSelect('handSelect', t('hands'));
  mapSelect('voicingMode', t('voicings'));
  mapSelect('viewMode', t('views'));

  const presetSel = document.getElementById('presetSelect');
  if (presetSel) {
    presetSel.options[0].textContent = t('presetPlaceholder');
    const groups = presetSel.querySelectorAll('optgroup');
    if (groups[0]) groups[0].label = t('presetBuiltIn');
    if (groups[1]) groups[1].label = t('presetCustom');
    mapSelect('presetSelect', t('presets'));
  }

  const saveBtn = document.querySelector('.presets .mini-btn');
  if (saveBtn) saveBtn.textContent = t('saveBtn');

  const legendSpans = document.querySelectorAll('.legend span');
  if (legendSpans.length >= 2) {
    legendSpans[0].innerHTML = `<i class="dot" style="background:#2563eb"></i>${t('legendChord')}`;
    legendSpans[1].innerHTML = `<i class="dot" style="background:#10b981"></i>${t('legendScale')}`;
  }

  const helpBox = document.querySelector('#helpModal .help-box');
  if (helpBox) {
    helpBox.innerHTML = `
      <div class="help-header">
        <h3>${t('helpTitle')}</h3>
        <button class="btn-stop" style="padding:5px 10px; font-size:13px;" onclick="toggleHelp(false)">${t('helpClose')}</button>
      </div>
      ${t('helpBody')}
    `;
  }
}

function toggleHelp(show) {
  const modal = document.getElementById('helpModal');
  if (show) modal.classList.add('open');
  else modal.classList.remove('open');
}

const STORAGE_KEY = 'chord_parser_custom_presets';

function loadCustomPresets() {
  const group = document.getElementById('customPresetsGroup');
  if (!group) return;
  group.innerHTML = '';
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  saved.forEach((item) => {
    const opt = document.createElement('option');
    opt.value = item.prog;
    opt.textContent = `${item.name}: ${item.prog}`;
    opt.dataset.custom = 'true';
    group.appendChild(opt);
  });
}

function saveCustomPreset() {
  if (!isTextEditorMode) syncSongItemsToTextarea();
  const prog = document.getElementById('progInput').value.trim();
  if (!prog) return;
  const name = prompt(t('promptPresetName'), prog);
  if (!name) return;

  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  saved.push({ name: name.trim(), prog });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));

  loadCustomPresets();
  document.getElementById('presetSelect').value = prog;
}

function deleteCustomPreset() {
  const select = document.getElementById('presetSelect');
  const selectedOption = select.options[select.selectedIndex];
  if (!selectedOption) return;

  if (selectedOption.dataset.trackId) {
    if (!confirm(`${t('confirmDelete')} «${selectedOption.textContent}»?`)) return;
    deleteTrackFromDB(selectedOption.dataset.trackId);
    return;
  }

  if (selectedOption.dataset.custom !== 'true') {
    alert(t('alertSelectCustom'));
    return;
  }
  if (!confirm(`${t('confirmDelete')} «${selectedOption.textContent}»?`)) return;

  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const updated = saved.filter(item => item.prog !== selectedOption.value);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

  loadCustomPresets();
  select.value = '';
}

function exportMIDI() {
  if (!renderedSteps.length) return;
  const bpm = parseInt(document.getElementById('bpmInput').value) || 95;
  const tpq = 480;
  const chordTicks = tpq * 2;
  const tempoMicros = Math.round(60000000 / bpm);

  function toVLQ(num) {
    let buffer = new Array();
    let value = num >>> 0;
    buffer.push(value & 0x7F);
    while ((value >>>= 7) > 0) {
      buffer.unshift((value & 0x7F) | 0x80);
    }
    return buffer;
  }

  let track = new Array(
    0x00, 0xFF, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
    0x00, 0xFF, 0x51, 0x03,
    (tempoMicros >> 16) & 0xFF,
    (tempoMicros >> 8) & 0xFF,
    tempoMicros & 0xFF,
    0x00, 0xC0, 0x04
  );

  renderedSteps.forEach(step => {
    const notes = new Array(48 + step.chord.bassIdx, ...step.voicing.map(s => 60 + s));
    notes.forEach(n => track.push(0x00, 0x90, n & 0x7F, 0x5A));
    notes.forEach((n, i) => {
      const delta = i === 0 ? toVLQ(chordTicks) : new Array(0x00);
      track.push(...delta, 0x80, n & 0x7F, 0x00);
    });
  });

  track.push(0x00, 0xFF, 0x2F, 0x00);
  const tLen = track.length;
  const header = new Array(
    0x4D, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
    0x00, 0x00, 0x00, 0x01, (tpq >> 8) & 0xFF, tpq & 0xFF,
    0x4D, 0x54, 0x72, 0x6B,
    (tLen >> 24) & 0xFF, (tLen >> 16) & 0xFF, (tLen >> 8) & 0xFF, tLen & 0xFF
  );

  const bytes = new Uint8Array(header.concat(track));
  const blob = new Blob([bytes], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'chord_progression.mid';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

document.addEventListener('touchstart', () => {
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}, { passive: true });

loadCustomPresets();
refreshSavedTracksList();
applyLanguage();
autoResizeInput();
render();
