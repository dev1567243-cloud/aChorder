// === ЛОКАЛЬНАЯ БАЗА ДАННЫХ ТРЕКОВ (INDEXEDDB) ===
const DB_NAME = 'aChorderTracksDB';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

function openTracksDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

async function saveCurrentTrackToDB() {
  if (!currentAudioBlob || !songItems.length) {
    alert(currentLang === 'ru'
      ? 'Сначала загрузите аудиофайл или запишите мотив с микрофона.'
      : 'Please load an audio file or record from mic first.');
    return;
  }

  const defaultName = lastLoadedFileName || (currentLang === 'ru' ? 'Мой трек' : 'My Track');
  const title = prompt(
    currentLang === 'ru' ? 'Название трека для сохранения:' : 'Track title to save:',
    defaultName
  );
  if (!title || !title.trim()) return;

  try {
    const db = await openTracksDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const record = {
      title: title.trim(),
      audioBlob: currentAudioBlob,
      songItems: JSON.parse(JSON.stringify(songItems)),
      rawAudioFrames: JSON.parse(JSON.stringify(rawAudioFrames)),
      densityLevel: harmonicDensityLevel,
      createdAt: Date.now()
    };

    store.add(record);
    tx.oncomplete = () => {
      refreshSavedTracksList();
      const btn = document.getElementById('btnSaveTrack');
      if (btn) {
        const old = btn.textContent;
        btn.textContent = currentLang === 'ru' ? '✓ Сохранено!' : '✓ Saved!';
        setTimeout(() => { btn.textContent = old; }, 1600);
      }
    };
  } catch (err) {
    alert('IndexedDB Error: ' + err.message);
  }
}

async function refreshSavedTracksList() {
  const group = document.getElementById('savedTracksGroup');
  if (!group) return;
  group.innerHTML = '';

  try {
    const db = await openTracksDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();

    req.onsuccess = () => {
      const tracks = req.result || new Array();
      tracks.forEach(tr => {
        const opt = document.createElement('option');
        opt.value = `track_${tr.id}`;
        opt.textContent = `🎧 ${tr.title}`;
        opt.dataset.trackId = tr.id;
        group.appendChild(opt);
      });
    };
  } catch (e) {
    // Игнорируем, если база недоступна в режиме инкогнито
  }
}

async function loadTrackFromDB(trackId) {
  try {
    const db = await openTracksDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(Number(trackId));

    req.onsuccess = () => {
      const tr = req.result;
      if (!tr) return;

      stopPlayback();
      currentAudioBlob = tr.audioBlob;
      lastLoadedFileName = tr.title;
      rawAudioFrames = tr.rawAudioFrames || new Array();
      harmonicDensityLevel = tr.densityLevel || 4;

      const audioUrl = URL.createObjectURL(tr.audioBlob);
      const events = tr.songItems.filter(it => it.type === 'chord').map(it => ({ time: it.time, chord: it.value }));
      setupSyncPlayer(audioUrl, events, false);

      // Восстанавливаем полную партитуру вместе с пользовательскими секциями /*...*/
      songItems = tr.songItems;
      syncSongItemsToTextarea();
      render();
    };
  } catch (err) {
    alert('Error loading track: ' + err.message);
  }
}

async function deleteTrackFromDB(trackId) {
  try {
    const db = await openTracksDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(Number(trackId));
    tx.oncomplete = () => {
      refreshSavedTracksList();
      document.getElementById('presetSelect').value = '';
    };
  } catch (e) {}
}
