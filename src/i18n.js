let currentLang = localStorage.getItem('chord_parser_lang') || 'ru';

const I18N = {
  ru: {
    title: 'aChorder — парсер аккордов, ладов и синтезатор',
    helpBtn: '❓ Справка',
    placeholder: 'Например: Dm7 G7 Cmaj7',
    spaceBtn: 'Пробел',
    doneBtn: '✓ Готово',
    semiDown: '−1 пт',
    semiUp: '+1 пт',
    playBtn: '▶ Играть',
    stopBtn: '■ Стоп',
    tempoLabel: 'Темп:',
    waves: {
      epiano: 'Тембр: Rhodes / E-Piano',
      guitar: 'Тембр: Акустическая гитара',
      pad: 'Тембр: Мягкий Pad',
      pluck: 'Тембр: Синт-щипок / Pluck'
    },
    rhythms: {
      block: 'Ритм: Ровный аккорд',
      swing: 'Ритм: Джазовый свинг',
      bossa: 'Ритм: Босса-нова',
      arp: 'Ритм: Арпеджио / Перебор'
    },
    hands: {
      rh: 'Клавиши: Правая рука (ПР)',
      lh: 'Клавиши: Левая рука (ЛР)'
    },
    voicings: {
      full: 'Раскладка: Полная',
      rootless: 'Раскладка: Rootless (без тоники)'
    },
    views: {
      both: 'Вид: Пианино + Гитара',
      piano: 'Вид: Только Пианино',
      guitar: 'Вид: Только Гитара'
    },
    presetPlaceholder: '-- Выбрать готовую прогрессию --',
    presetBuiltIn: 'Встроенные шаблоны',
    presetCustom: 'Мои сохранённые прогрессии',
    presets: {
      'Cm7': 'Одиночный аккорд: Cm7',
      'Dm7 G7 Cmaj7': 'Джаз II–V–I (мажор)',
      'Dm7b5 G7b9 Cm(maj7)': 'Джаз II–V–i (минор)',
      'Dm9 G7#9b13 Cmaj9#11': 'Альтерированный II–V–I',
      'Fmaj7 Em7 Dm7 Cmaj7': 'Нео-соул спуск',
      'Cmaj7 C7/E Fmaj7 Dm7/G': 'Слэш-бас: C7/E, Dm7/G'
    },
    saveBtn: '⭐ Сохранить',
    audioFileBtn: '📂 Из файла',
    micBtn: '🎙 Микрофон',
	syncTitle: '🎧 Лента аккордов (клик по карточке = пауза и звук аккорда, ↪ = перемотка)',
	densityDown: '− Реже',
	densityUp: '+ Чаще',
    legendChord: 'Звуки аккорда (клик = звук)',
    legendScale: 'Ноты лада (импровизация)',
    rootOrder: 'Основной вид',
    invSuffix: '-е обращение',
    cardChordBtn: '🎹 Аккорд',
    cardGuitarBtn: '🎸 Гитара',
    cardScaleBtn: '🎵 Гамма',
    scaleLabel: 'Лад:',
    formulaLabel: 'Формула:',
    bassLabel: 'Бас:',
    rhLabel: 'Пальцы ПР (правая):',
    lhLabel: 'Пальцы ЛР (левая):',
    tabLabel: 'Табулатура (6→1 струны):',
    scaleNotesLabel: 'Звукоряд лада:',
    fretTitle: '🎸 Гриф:',
    posLabel: 'Позиция',
    onePosLabel: '1 позиция',
    tabShort: 'Таб:',
    keyTitle: 'Нажмите, чтобы сыграть',
    fretStr: 'Струна',
    fretNum: 'лад',
    promptPresetName: 'Введите название для этой прогрессии (например, «Моя песня»):',
    alertSelectCustom: 'Выберите сначала вашу сохранённую прогрессию из раздела «Мои сохранённые прогрессии».',
    confirmDelete: 'Удалить',
    scales: {
      'Ионийский (натуральный мажор)': 'Ионийский (натуральный мажор)',
      'Лидийский (мажор с #4)': 'Лидийский (мажор с #4)',
      'Миксолидийский (доминантовый)': 'Миксолидийский (доминантовый)',
      'Дорийский (джазовый минор)': 'Дорийский (джазовый минор)',
      'Эолийский (натуральный минор)': 'Эолийский (натуральный минор)',
      'Мелодический минор': 'Мелодический минор',
      'Локрийский (полууменьшённый)': 'Локрийский (полууменьшённый)',
      'Альтерированный лад (Super Locrian)': 'Альтерированный лад (Super Locrian)',
      'Уменьшённый (тон-полутон)': 'Уменьшённый (тон-полутон)'
    },
    helpTitle: 'Как пользоваться aChorder',
    helpClose: '✕ Закрыть',
    helpBody: `
      <h4>0. Главная задача: расшифровка любого аккорда</h4>
      <ul>
        <li><strong>Из букв в ноты:</strong> выберите или впишите любой аккорд (например, <code>Am</code>, <code>F#m7</code> или <code>G7#9b13</code>), и программа покажет его ноты и лад для импровизации.</li>
        <li><strong>Постановка рук:</strong> подсвечивает клавиши на пианино (с пальцами [1]–[5]) и до 5 позиций на 6-струнном гитарном грифе.</li>
      </ul>
      <h4>1. Единая Лента Партитуры и секции песни</h4>
      <ul>
        <li><strong>Плитки аккордов и секций:</strong> нажмите на любую плитку — прозвучит аккорд, а снизу откроются крупные кнопки (<strong>✎ Изменить</strong>, <strong>+ После</strong>, <strong>🗑 Удалить</strong>).</li>
        <li><strong>Текстовый режим (📝 Текст):</strong> позволяет вводить аккорды через пробел, вставлять текст из интернета и добавлять разделители частей песни в формате <code>/*Intro*/</code>, <code>/*Verse*/</code>, <code>/*Chorus*/</code>.</li>
      </ul>
      <h4>2. Снятие аккордов из аудио и «Дискаунтер»</h4>
      <ul>
        <li><strong>📂 Из файла / 🎙 Микрофон:</strong> анализирует MP3/WAV или ваш голос/гитару с микрофона и строит синхронизированную с аудиоплеером ленту аккордов.</li>
        <li><strong>Регулятор плотности (− Реже / + Чаще):</strong> упрощает гармонию от подробного оригинала (<code>4/4</code>) до базовых опорных трезвучий (<code>1/4</code>).</li>
        <li><strong>💾 Сохранить трек:</strong> сохраняет аудиозапись вместе с отредактированной разметкой аккордов прямо в память браузера (раздел <em>«Мои сохранённые треки»</em>).</li>
      </ul>
      <h4>3. Звук, голосоведение и экспорт</h4>
      <ul>
        <li><strong>Голосоведение и Rootless:</strong> плавно соединяет соседние аккорды без скачков рук.</li>
        <li><strong>Тембры и ритмы:</strong> встроенные сэмплы (Rhodes, Акустическая гитара, Pad, Pluck) и 4 стиля аккомпанемента с функцией зацикливания (<strong>Loop</strong>) и экспортом в <strong>💾 MIDI</strong>.</li>
      </ul>`
  },
  en: {
    title: 'aChorder — Any Chord Parser, Scales & Synth',
    helpBtn: '❓ Help',
    placeholder: 'e.g. Dm7 G7 Cmaj7',
    spaceBtn: 'Space',
    doneBtn: '✓ Done',
    semiDown: '−1 st',
    semiUp: '+1 st',
    playBtn: '▶ Play',
    stopBtn: '■ Stop',
    tempoLabel: 'Tempo:',
    waves: {
      epiano: 'Tone: Rhodes / E-Piano',
      guitar: 'Tone: Acoustic Guitar',
      pad: 'Tone: Warm Pad',
      pluck: 'Tone: Synth Pluck'
    },
    rhythms: {
      block: 'Rhythm: Block Chords',
      swing: 'Rhythm: Jazz Swing',
      bossa: 'Rhythm: Bossa Nova',
      arp: 'Rhythm: Arpeggio / Strum'
    },
    hands: {
      rh: 'Keys: Right Hand (RH)',
      lh: 'Keys: Left Hand (LH)'
    },
    voicings: {
      full: 'Voicing: Full',
      rootless: 'Voicing: Rootless'
    },
    views: {
      both: 'View: Piano + Guitar',
      piano: 'View: Piano Only',
      guitar: 'View: Guitar Only'
    },
    presetPlaceholder: '-- Choose a preset progression --',
    presetBuiltIn: 'Built-in Templates',
    presetCustom: 'My Saved Progressions',
    presets: {
      'Cm7': 'Single Chord: Cm7',
      'Dm7 G7 Cmaj7': 'Jazz II–V–I (Major)',
      'Dm7b5 G7b9 Cm(maj7)': 'Jazz II–V–i (Minor)',
      'Dm9 G7#9b13 Cmaj9#11': 'Altered II–V–I',
      'Fmaj7 Em7 Dm7 Cmaj7': 'Neo-Soul Descent',
      'Cmaj7 C7/E Fmaj7 Dm7/G': 'Slash Bass: C7/E, Dm7/G'
    },
    saveBtn: '⭐ Save',
    audioFileBtn: '📂 From File',
    micBtn: '🎙 Mic',
	syncTitle: '🎧 Chord Tape (click card = pause & play chord, ↪ = seek track)',
	densityDown: '− Simpler',
	densityUp: '+ Detailed',
    legendChord: 'Chord tones (click = play)',
    legendScale: 'Scale tones (improvisation)',
    rootOrder: 'Root position',
    invSuffix: ' inv.',
    cardChordBtn: '🎹 Chord',
    cardGuitarBtn: '🎸 Guitar',
    cardScaleBtn: '🎵 Scale',
    scaleLabel: 'Scale:',
    formulaLabel: 'Formula:',
    bassLabel: 'Bass:',
    rhLabel: 'RH Fingering:',
    lhLabel: 'LH Fingering:',
    tabLabel: 'Tab (6→1 strings):',
    scaleNotesLabel: 'Scale notes:',
    fretTitle: '🎸 Fretboard:',
    posLabel: 'Position',
    onePosLabel: '1 position',
    tabShort: 'Tab:',
    keyTitle: 'Click to play',
    fretStr: 'String',
    fretNum: 'fret',
    promptPresetName: 'Enter a name for this progression (e.g., "My Song"):',
    alertSelectCustom: 'Please select a custom progression from "My Saved Progressions" first.',
    confirmDelete: 'Delete',
    scales: {
      'Ионийский (натуральный мажор)': 'Ionian (Major Scale)',
      'Лидийский (мажор с #4)': 'Lydian (#4 Major)',
      'Миксолидийский (доминантовый)': 'Mixolydian (Dominant)',
      'Дорийский (джазовый минор)': 'Dorian (Jazz Minor)',
      'Эолийский (натуральный минор)': 'Aeolian (Natural Minor)',
      'Мелодический минор': 'Melodic Minor',
      'Локрийский (полууменьшённый)': 'Locrian (Half-Diminished)',
      'Альтерированный лад (Super Locrian)': 'Altered Scale (Super Locrian)',
      'Уменьшённый (тон-полутон)': 'Diminished (Whole-Half)'
    },
    helpTitle: 'How to Use aChorder',
    helpClose: '✕ Close',
    helpBody: `
      <h4>0. Core Purpose: Instant Chord Decoder</h4>
      <ul>
        <li><strong>Letters to Notes:</strong> Enter any chord symbol (e.g., <code>Am</code>, <code>F#m7</code>, or <code>G7#9b13</code>) to see its notes and matching improvisation scale.</li>
        <li><strong>Hand Fingerings:</strong> Highlights piano keys (with fingers [1]–[5]) and up to 5 CAGED positions on the 6-string guitar fretboard.</li>
      </ul>
      <h4>1. Unified Score Tape & Song Sections</h4>
      <ul>
        <li><strong>Interactive Tiles:</strong> Tap any tile to audition the chord and open the action bar (<strong>✎ Edit</strong>, <strong>+ After</strong>, <strong>🗑 Delete</strong>).</li>
        <li><strong>Text Mode (📝 Text):</strong> Type chords separated by spaces, paste chord charts, and add song structure markers like <code>/*Intro*/</code>, <code>/*Verse*/</code>, <code>/*Chorus*/</code>.</li>
      </ul>
      <h4>2. Audio Chord Recognition & Simplifier</h4>
      <ul>
        <li><strong>📂 From File / 🎙 Mic:</strong> Analyzes MP3/WAV tracks or live mic input and builds a timeline-synced chord tape.</li>
        <li><strong>Harmonic Density (− Simpler / + Detailed):</strong> Simplifies complex harmony from full detail (<code>4/4</code>) down to basic triads (<code>1/4</code>).</li>
        <li><strong>💾 Save Track:</strong> Stores the audio file together with your edited chord timeline offline in browser storage.</li>
      </ul>
      <h4>3. Sound, Voice Leading & Export</h4>
      <ul>
        <li><strong>Voice Leading & Rootless:</strong> Connects adjacent chords smoothly with minimal hand movement.</li>
        <li><strong>Tones & Rhythms:</strong> Built-in SoundFont samples (Rhodes, Acoustic Guitar, Pad, Pluck), 4 accompaniment rhythms, <strong>Loop</strong> mode, and <strong>💾 MIDI</strong> export.</li>
      </ul>`
  }
};

function t(key) {
	return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ru[key] || key;
}