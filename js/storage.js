/**
 * ============================================================================
 * Daily Planner 2027 — Decoupled Data & Storage Layer
 * ============================================================================
 * All persistence logic lives here behind a clean adapter interface so you can
 * swap localStorage with Firebase Firestore or Supabase later without touching
 * UI rendering code.
 *
 * Example future migration:
 *   PlannerStore.setAdapter(new SupabaseAdapter(supabaseClient, userId));
 *   // or
 *   PlannerStore.setAdapter(new FirebaseAdapter(firestoreDb, userId));
 */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'daily_planner_2027_state_v1';
  const SCHEMA_VERSION = 1;

  /** Built-in default 5 daily prayers (non-deletable core checklist) */
  const CORE_PRAYERS = [
    { id: 'subuh', label: 'Subuh', timeHint: 'Fajar' },
    { id: 'dzuhur', label: 'Dzuhur', timeHint: 'Siang' },
    { id: 'ashar', label: 'Ashar', timeHint: 'Sore' },
    { id: 'maghrib', label: 'Maghrib', timeHint: 'Petang' },
    { id: 'isya', label: 'Isya', timeHint: 'Malam' }
  ];

  const DEFAULT_CONTENT_TYPES = ['Reels', 'TikTok', 'Carousel', 'Story', 'YouTube', 'Blog'];
  const DEFAULT_CAREER_CATEGORIES = ['Kerjaan', 'Meeting', 'Deadline', 'Konten', 'Pribadi'];

  /**
   * Default photos loaded from local ./keychain/ folder.
   * Note: Original .HEIC files were converted to web-friendly .jpg copies so
   * every browser (Chrome, Edge, Firefox, Safari) can render them cleanly.
   */
  const DEFAULT_KEYCHAIN_PHOTOS = [
    { id: 'def_kc_1', dataUrl: './keychain/IMG_4615.jpg', caption: 'sweet moment 01', source: 'folder' },
    { id: 'def_kc_2', dataUrl: './keychain/IMG_4616.jpg', caption: 'sweet moment 02', source: 'folder' },
    { id: 'def_kc_3', dataUrl: './keychain/IMG_4635.jpg', caption: 'sweet moment 03', source: 'folder' },
    { id: 'def_kc_4', dataUrl: './keychain/IMG_6305.jpg', caption: 'sweet moment 04', source: 'folder' },
    { id: 'def_kc_5', dataUrl: './keychain/IMG_6326.jpg', caption: 'sweet moment 05', source: 'folder' },
    { id: 'def_kc_6', dataUrl: './keychain/IMG_7458.jpg', caption: 'sweet moment 06', source: 'folder' },
    { id: 'def_kc_7', dataUrl: './keychain/IMG_7535.jpg', caption: 'sweet moment 07', source: 'folder' },
    { id: 'def_kc_8', dataUrl: './keychain/IMG_7991.JPG', caption: 'sweet moment 08', source: 'folder' }
  ];

  /**
   * Default decorative hanging charms from local ./keychain/ folder
   * (separated from IMG_* gallery photos). Any extra non-IMG_* image files
   * placed in ./keychain/ are also auto-discovered when served over HTTP.
   */
  const DEFAULT_DECOR_CHARMS = [
    { id: 'decor_pppp', src: './keychain/pppp.png', label: 'Sandy Liang charm' },
    { id: 'decor_silver_charm', src: './keychain/charm.svg', label: 'Silver star & heart key charm' }
  ];

  /**
   * Default stickers loaded from local ./stickers/ folder.
   * Extra .jpg/.jpeg/.png files dropped into ./stickers/ are also auto-discovered when served over HTTP.
   */
  const DEFAULT_LOCAL_STICKERS = [
    { id: 'def_st_1', dataUrl: './stickers/stiker1.jpg', label: 'Pita Coquette', source: 'folder' },
    { id: 'def_st_2', dataUrl: './stickers/stiker2.jpg', label: 'Mawar Vintage', source: 'folder' },
    { id: 'def_st_3', dataUrl: './stickers/stiker3.jpg', label: 'Teh Chamomile', source: 'folder' },
    { id: 'def_st_4', dataUrl: './stickers/stiker4.jpg', label: 'Surat & Lilin', source: 'folder' },
    { id: 'def_st_5', dataUrl: './stickers/stiker5.jpg', label: 'Bintang & Bulan', source: 'folder' },
    { id: 'def_st_6', dataUrl: './stickers/stiker6.jpg', label: 'Kupu-Kupu Floral', source: 'folder' }
  ];

  function cloneDefaultKeychainPhotos() {
    const ts = new Date().toISOString();
    return DEFAULT_KEYCHAIN_PHOTOS.map((p) => ({ ...p, createdAt: ts }));
  }

  /** Safe unique ID helper */
  function uid(prefix = 'id') {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return `${prefix}_${global.crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  /**
   * Lightweight client-side password hash for localStorage lock screen.
   * NOTE: For production multi-device auth, replace this with Firebase Auth
   * or Supabase Auth inside a custom adapter.
   */
  function hashPasswordSync(plain) {
    const str = `dp2027::${String(plain)}`;
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return `v1_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
  }

  function createDefaultCorkItems() {
    const ts = new Date().toISOString();
    return [
      {
        id: 'cork_demo_1',
        type: 'note',
        text: '2027: grow gently & bloom at your own pace 🌸',
        paperColor: 'pink',
        pinColor: '#D97B8E',
        xPct: 0.08,
        yPct: 0.14,
        rotate: -3.2,
        createdAt: ts
      },
      {
        id: 'cork_demo_2',
        type: 'note',
        text: 'Hal kecil yang bikin tenang: teh hangat, hujan sore, & jurnal baru ☕🌿',
        paperColor: 'sage',
        pinColor: '#6C846A',
        xPct: 0.56,
        yPct: 0.18,
        rotate: 2.8,
        createdAt: ts
      },
      {
        id: 'cork_demo_3',
        type: 'note',
        text: 'Geser aku atau tempel foto favoritmu di papan ini! ✨',
        paperColor: 'blue',
        pinColor: '#6C98B8',
        xPct: 0.31,
        yPct: 0.62,
        rotate: -1.6,
        createdAt: ts
      }
    ];
  }

  function createEmptyDay() {
    return {
      mood: '',               // 'senang' | 'tenang' | 'biasa' | 'lelah' | 'sedih' | 'bersemangat'
      agendas: [],            // [{ id, title, time }]
      habitChecks: {},        // { [habitId]: true }
      ibadahChecks: {},       // { subuh: true, ..., [customAmalanId]: true }
      journalDay: '',         // "How's your day?"
      journalInsight: '',     // "Hal penting apa yang baru kamu tahu hari ini?"
      notesSelf: '',          // Notes untuk Diri Sendiri
      notesOther: '',         // Notes untuk Orang Lain
      thesisProgress: '',     // "Hari ini skripsi sampe mana? Cerita dong..."
      thesisMood: '',         // 'semangat' | 'oke' | 'biasa' | 'buntu' | 'nggak_mood'
      readingMood: ''         // 'semangat' | 'santai' | 'biasa' | 'males' | 'kurang_mood'
    };
  }

  function createDefaultState() {
    return {
      version: SCHEMA_VERSION,
      auth: {
        passwordHash: hashPasswordSync('2027'),
        isDefaultPassword: true
      },
      settings: {
        customCursor: true,
        keychainSway: true,
        catMascotHidden: false,
        ownerName: 'Kamu'
      },
      keychain: {
        activePhotoId: DEFAULT_KEYCHAIN_PHOTOS[0].id,
        defaultsSeeded: true,
        photos: cloneDefaultKeychainPhotos() // [{ id, dataUrl, caption, source?, createdAt }]
      },
      habits: [
        { id: 'hab_water', title: 'Minum 8 gelas air hangat/mineral' },
        { id: 'hab_stretch', title: 'Peregangan ringan 10 menit' },
        { id: 'hab_skincare', title: 'Skincare pagi & malam' }
      ],
      customIbadah: [
        { id: 'ib_dhuha', title: 'Sholat Dhuha' },
        { id: 'ib_tilawah', title: "Tilawah Al-Qur'an" },
        { id: 'ib_dzikir', title: 'Dzikir Pagi & Petang' }
      ],
      days: {},               // { ['YYYY-MM-DD']: DayData }
      transactions: [],       // [{ id, date, type: 'in'|'out', amount, category, note, createdAt }]
      debts: [],              // [{ id, kind: 'hutang'|'piutang', person, amount, dueDate, note, paid, paidAt, createdAt }]
      goals: [
        {
          id: 'goal_demo_1',
          title: 'Lulus skripsi tepat waktu dengan tenang',
          category: 'Pendidikan',
          done: false,
          progress: 25,
          createdAt: new Date().toISOString()
        },
        {
          id: 'goal_demo_2',
          title: 'Konsisten menabung setiap bulan di 2027',
          category: 'Keuangan',
          done: false,
          progress: 15,
          createdAt: new Date().toISOString()
        }
      ],
      contentTypes: [...DEFAULT_CONTENT_TYPES],
      contentPlans: [],       // legacy (migrated into careerTasks)
      careerCategories: [...DEFAULT_CAREER_CATEGORIES],
      careerTasks: [],        // [{ id, date, title, category, status: 'Belum Mulai'|'Dalam Proses'|'Selesai', done, note, createdAt }]
      thesisRevisions: [],    // [{ id, text, done, date, createdAt }]
      thesisEvents: [],       // [{ id, date, title, kind: 'deadline'|'bimbingan'|'target'|'revisi', note }]
      readingList: [
        {
          id: 'book_demo_1',
          title: 'Atomic Habits',
          author: 'James Clear',
          status: 'sedang',
          takeaways: [
            { id: 'tk_demo_1', text: 'Perubahan kecil 1% setiap hari membawa hasil besar di akhir tahun.' }
          ],
          createdAt: new Date().toISOString()
        }
      ],
      corkboard: {
        defaultsSeeded: true,
        items: createDefaultCorkItems(),
        customStickers: []    // [{ id, dataUrl, label, createdAt }]
      }
    };
  }

  /** Ensure missing nested fields are gracefully hydrated when loading older saves */
  function hydrateState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    const savedKc = raw.keychain || {};
    let kcPhotos = Array.isArray(savedKc.photos) ? savedKc.photos : [];
    let kcActiveId = savedKc.activePhotoId ?? null;
    const defaultsSeeded = Boolean(savedKc.defaultsSeeded);

    // Seed local ./keychain/ folder photos automatically for existing localStorage saves
    if (!defaultsSeeded) {
      const existingUrls = new Set(kcPhotos.map((p) => p.dataUrl));
      const seeded = cloneDefaultKeychainPhotos().filter((p) => !existingUrls.has(p.dataUrl));
      kcPhotos = [...kcPhotos, ...seeded];
      if (!kcActiveId && kcPhotos.length) {
        kcActiveId = kcPhotos[0].id;
      }
    }

    // Safety normalization: repair any legacy/broken folder photo path (e.g. .HEIC, missing ./, wrong ext case)
    const folderById = new Map(
      DEFAULT_KEYCHAIN_PHOTOS.map((p) => [p.id, p.dataUrl])
    );
    const folderByStem = new Map(
      DEFAULT_KEYCHAIN_PHOTOS.map((p) => {
        const match = p.dataUrl.match(/\/([^/]+)\.[^.]+$/);
        return [match ? match[1].toLowerCase() : '', p.dataUrl];
      })
    );
    let repairedKeychain = false;
    kcPhotos = kcPhotos.map((p) => {
      if (!p || typeof p !== 'object') return p;
      let resolvedUrl = p.dataUrl;
      if (folderById.has(p.id)) {
        resolvedUrl = folderById.get(p.id);
      } else if (typeof p.dataUrl === 'string' && !p.dataUrl.startsWith('data:')) {
        const stemMatch = p.dataUrl.match(/(?:^|\/)keychain\/([^/.]+)\.[^/?#]+$/i);
        if (stemMatch && folderByStem.has(stemMatch[1].toLowerCase())) {
          resolvedUrl = folderByStem.get(stemMatch[1].toLowerCase());
        } else if (/keychain\/IMG_\d+\.heic$/i.test(p.dataUrl)) {
          resolvedUrl = `./${p.dataUrl.replace(/^\.?\//, '').replace(/\.heic$/i, '.jpg')}`;
        }
      }
      if (resolvedUrl !== p.dataUrl) {
        repairedKeychain = true;
        return { ...p, dataUrl: resolvedUrl };
      }
      return p;
    });
    if (repairedKeychain) {
      // Returned object carries non-persisted flag handled by LocalStorageAdapter.load()
    }

    const savedCork = raw.corkboard || {};
    const corkItems = Array.isArray(savedCork.items)
      ? savedCork.items
      : (savedCork.defaultsSeeded ? [] : createDefaultCorkItems());

    // Migrate legacy contentPlans into flexible careerTasks if careerTasks is not yet initialized
    const mapLegacyStatus = (st) => {
      if (st === 'Selesai' || st === 'Sudah Tayang') return 'Selesai';
      if (st === 'Dalam Proses' || st === 'Proses/Editing' || st === 'Siap Post') return 'Dalam Proses';
      return 'Belum Mulai';
    };
    const migratedCareerTasks = Array.isArray(raw.careerTasks)
      ? raw.careerTasks.map((t) => {
          const st = mapLegacyStatus(t.status);
          return { ...t, status: st, done: st === 'Selesai' || Boolean(t.done) };
        })
      : Array.isArray(raw.contentPlans)
        ? raw.contentPlans.map((p) => {
            const st = mapLegacyStatus(p.status);
            return {
              id: p.id || uid('wrk'),
              date: p.date,
              title: p.title || '',
              category: p.type ? 'Konten' : 'Kerjaan',
              status: st,
              done: st === 'Selesai',
              note: p.note || '',
              createdAt: p.createdAt || new Date().toISOString()
            };
          })
        : [];

    const careerCategories = Array.isArray(raw.careerCategories) && raw.careerCategories.length
      ? raw.careerCategories
      : [...DEFAULT_CAREER_CATEGORIES];

    const hydrated = {
      ...base,
      ...raw,
      version: SCHEMA_VERSION,
      auth: { ...base.auth, ...(raw.auth || {}) },
      settings: { ...base.settings, ...(raw.settings || {}) },
      keychain: {
        activePhotoId: kcActiveId,
        defaultsSeeded: true,
        photos: kcPhotos
      },
      habits: Array.isArray(raw.habits) ? raw.habits : base.habits,
      customIbadah: Array.isArray(raw.customIbadah) ? raw.customIbadah : base.customIbadah,
      days: raw.days && typeof raw.days === 'object' ? raw.days : {},
      transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
      debts: Array.isArray(raw.debts) ? raw.debts : [],
      goals: Array.isArray(raw.goals) ? raw.goals : [],
      contentTypes: Array.isArray(raw.contentTypes) && raw.contentTypes.length
        ? raw.contentTypes
        : [...DEFAULT_CONTENT_TYPES],
      contentPlans: Array.isArray(raw.contentPlans) ? raw.contentPlans : [],
      careerCategories,
      careerTasks: migratedCareerTasks,
      thesisRevisions: Array.isArray(raw.thesisRevisions) ? raw.thesisRevisions : [],
      thesisEvents: Array.isArray(raw.thesisEvents) ? raw.thesisEvents : [],
      readingList: Array.isArray(raw.readingList) ? raw.readingList : base.readingList,
      corkboard: {
        defaultsSeeded: true,
        items: corkItems,
        customStickers: Array.isArray(savedCork.customStickers) ? savedCork.customStickers : []
      }
    };
    delete hydrated._keychainRepaired;
    return { hydrated, repairedKeychain };
  }

  /* --------------------------------------------------------------------------
   * Storage Adapters
   * ------------------------------------------------------------------------ */
  const LocalStorageAdapter = {
    name: 'localStorage',
    load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return createDefaultState();
        const { hydrated, repairedKeychain } = hydrateState(JSON.parse(raw));
        if (repairedKeychain) {
          this.save(hydrated);
        }
        return hydrated;
      } catch (err) {
        console.warn('[PlannerStore] Gagal membaca localStorage, memakai state awal.', err);
        return createDefaultState();
      }
    },
    save(state) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return { ok: true };
      } catch (err) {
        console.error('[PlannerStore] Gagal menyimpan ke localStorage:', err);
        return {
          ok: false,
          quotaExceeded: err && (err.name === 'QuotaExceededError' || err.code === 22),
          error: err
        };
      }
    },
    clear() {
      global.localStorage.removeItem(STORAGE_KEY);
    }
  };

  /*
   * Template untuk Firebase / Supabase nantinya:
   * const CloudAdapterTemplate = {
   *   name: 'supabase', // atau 'firebase'
   *   load() { ... return hydrateState(remoteDoc); },
   *   save(state) { ... sync diff / upsert ke Firestore atau tabel Supabase; return { ok: true }; },
   *   clear() { ... }
   * };
   */

  /* --------------------------------------------------------------------------
   * Main Repository API
   * ------------------------------------------------------------------------ */
  let adapter = LocalStorageAdapter;
  let state = adapter.load();
  const listeners = new Set();

  function emitChange(topic) {
    listeners.forEach((fn) => {
      try { fn(topic, state); } catch (e) { console.error(e); }
    });
  }

  function persist(topic = 'all') {
    const result = adapter.save(state);
    emitChange(topic);
    return result;
  }

  function ensureDay(dateKey) {
    if (!state.days[dateKey]) {
      state.days[dateKey] = createEmptyDay();
    } else {
      state.days[dateKey] = { ...createEmptyDay(), ...state.days[dateKey] };
    }
    return state.days[dateKey];
  }

  const PlannerStore = {
    CORE_PRAYERS,
    DEFAULT_CONTENT_TYPES,
    DEFAULT_CAREER_CATEGORIES,
    DEFAULT_KEYCHAIN_PHOTOS,
    DEFAULT_DECOR_CHARMS,
    DEFAULT_LOCAL_STICKERS,
    STORAGE_KEY,

    /** Swap persistence layer later (e.g. Firebase / Supabase adapter) */
    setAdapter(customAdapter) {
      if (!customAdapter || typeof customAdapter.load !== 'function' || typeof customAdapter.save !== 'function') {
        throw new Error('Adapter harus memiliki metode load() dan save().');
      }
      adapter = customAdapter;
      state = hydrateState(adapter.load()).hydrated;
      emitChange('adapter');
    },

    getAdapterName() {
      return adapter.name || 'custom';
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    getState() {
      return state;
    },

    /* ---------------- Auth / Lock Screen ---------------- */
    isUsingDefaultPassword() {
      return Boolean(state.auth.isDefaultPassword);
    },

    verifyPassword(plain) {
      return hashPasswordSync(plain) === state.auth.passwordHash;
    },

    changePassword(oldPlain, newPlain) {
      if (!this.verifyPassword(oldPlain)) {
        return { ok: false, reason: 'wrong_old' };
      }
      const trimmed = String(newPlain || '');
      if (trimmed.length < 3) {
        return { ok: false, reason: 'too_short' };
      }
      state.auth.passwordHash = hashPasswordSync(trimmed);
      state.auth.isDefaultPassword = false;
      const saved = persist('auth');
      return { ok: saved.ok };
    },

    /* ---------------- Settings ---------------- */
    getSettings() {
      return state.settings;
    },

    updateSettings(patch) {
      state.settings = { ...state.settings, ...patch };
      return persist('settings');
    },

    /* ---------------- Keychain Photos ---------------- */
    getKeychain() {
      return state.keychain;
    },

    addKeychainPhoto({ dataUrl, caption = '' }) {
      const photo = {
        id: uid('pic'),
        dataUrl,
        caption: String(caption || '').trim().slice(0, 60),
        createdAt: new Date().toISOString()
      };
      state.keychain.photos.unshift(photo);
      if (!state.keychain.activePhotoId) {
        state.keychain.activePhotoId = photo.id;
      }
      const saved = persist('keychain');
      if (!saved.ok) {
        // Roll back if storage quota exceeded
        state.keychain.photos = state.keychain.photos.filter((p) => p.id !== photo.id);
        if (state.keychain.activePhotoId === photo.id) {
          state.keychain.activePhotoId = state.keychain.photos[0]?.id ?? null;
        }
      }
      return { ...saved, photo };
    },

    setActiveKeychainPhoto(photoId) {
      state.keychain.activePhotoId = photoId;
      return persist('keychain');
    },

    updateKeychainCaption(photoId, caption) {
      const photo = state.keychain.photos.find((p) => p.id === photoId);
      if (!photo) return { ok: false };
      photo.caption = String(caption || '').trim().slice(0, 60);
      return persist('keychain');
    },

    deleteKeychainPhoto(photoId) {
      state.keychain.photos = state.keychain.photos.filter((p) => p.id !== photoId);
      if (state.keychain.activePhotoId === photoId) {
        state.keychain.activePhotoId = state.keychain.photos[0]?.id ?? null;
      }
      return persist('keychain');
    },

    restoreDefaultKeychainPhotos() {
      const existingUrls = new Set(state.keychain.photos.map((p) => p.dataUrl));
      const missing = cloneDefaultKeychainPhotos().filter((p) => !existingUrls.has(p.dataUrl));
      state.keychain.photos = [...state.keychain.photos, ...missing];
      if (!state.keychain.activePhotoId && state.keychain.photos.length) {
        state.keychain.activePhotoId = state.keychain.photos[0].id;
      }
      state.keychain.defaultsSeeded = true;
      const saved = persist('keychain');
      return { ...saved, added: missing.length };
    },

    cycleNextKeychainPhoto() {
      const list = state.keychain.photos;
      if (!list.length) return null;
      const currentIdx = list.findIndex((p) => p.id === state.keychain.activePhotoId);
      const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % list.length;
      state.keychain.activePhotoId = list[nextIdx].id;
      persist('keychain');
      return { photo: list[nextIdx], index: nextIdx, total: list.length };
    },

    /* ---------------- Day-specific Data ---------------- */
    getDay(dateKey) {
      return state.days[dateKey]
        ? { ...createEmptyDay(), ...state.days[dateKey] }
        : createEmptyDay();
    },

    hasDayActivity(dateKey) {
      const d = state.days[dateKey];
      if (!d) return { agenda: false, mood: false, journal: false, ibadah: false };
      return {
        agenda: Array.isArray(d.agendas) && d.agendas.length > 0,
        mood: Boolean(d.mood),
        journal: Boolean((d.journalDay && d.journalDay.trim()) || (d.journalInsight && d.journalInsight.trim())),
        ibadah: Boolean(d.ibadahChecks && Object.values(d.ibadahChecks).some(Boolean))
      };
    },

    updateDayFields(dateKey, patch) {
      const day = ensureDay(dateKey);
      Object.assign(day, patch);
      return persist('day');
    },

    /* ---------------- Agendas (Main Calendar) ---------------- */
    addAgenda(dateKey, { title, time = '' }) {
      const day = ensureDay(dateKey);
      const item = {
        id: uid('ag'),
        title: String(title).trim(),
        time: String(time || '').trim(),
        done: false
      };
      day.agendas.push(item);
      day.agendas.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
      const saved = persist('agenda');
      return { ...saved, item };
    },

    toggleAgenda(dateKey, agendaId) {
      const day = ensureDay(dateKey);
      const item = day.agendas.find((a) => a.id === agendaId);
      if (!item) return { ok: false };
      item.done = !item.done;
      return persist('agenda');
    },

    deleteAgenda(dateKey, agendaId) {
      const day = ensureDay(dateKey);
      day.agendas = day.agendas.filter((a) => a.id !== agendaId);
      return persist('agenda');
    },

    /* ---------------- Custom Daily Habit Tracker ---------------- */
    addHabit(title) {
      const item = { id: uid('hab'), title: String(title).trim() };
      state.habits.push(item);
      const saved = persist('habits');
      return { ...saved, item };
    },

    deleteHabit(habitId) {
      state.habits = state.habits.filter((h) => h.id !== habitId);
      Object.values(state.days).forEach((d) => {
        if (d.habitChecks) delete d.habitChecks[habitId];
      });
      return persist('habits');
    },

    toggleHabit(dateKey, habitId) {
      const day = ensureDay(dateKey);
      day.habitChecks = day.habitChecks || {};
      day.habitChecks[habitId] = !day.habitChecks[habitId];
      return persist('habits');
    },

    /* ---------------- Ibadah & Amalan Custom ---------------- */
    toggleIbadah(dateKey, ibadahId) {
      const day = ensureDay(dateKey);
      day.ibadahChecks = day.ibadahChecks || {};
      day.ibadahChecks[ibadahId] = !day.ibadahChecks[ibadahId];
      return persist('ibadah');
    },

    addCustomIbadah(title) {
      const item = { id: uid('ib'), title: String(title).trim() };
      state.customIbadah.push(item);
      const saved = persist('ibadah');
      return { ...saved, item };
    },

    deleteCustomIbadah(ibadahId) {
      state.customIbadah = state.customIbadah.filter((i) => i.id !== ibadahId);
      Object.values(state.days).forEach((d) => {
        if (d.ibadahChecks) delete d.ibadahChecks[ibadahId];
      });
      return persist('ibadah');
    },

    /* ---------------- Money Management ---------------- */
    addTransaction({ date, type, amount, category, note = '' }) {
      const tx = {
        id: uid('tx'),
        date,
        type: type === 'in' ? 'in' : 'out',
        amount: Math.max(0, Math.round(Number(amount) || 0)),
        category: String(category || 'Lainnya'),
        note: String(note || '').trim(),
        createdAt: new Date().toISOString()
      };
      state.transactions.unshift(tx);
      const saved = persist('money');
      return { ...saved, tx };
    },

    deleteTransaction(txId) {
      state.transactions = state.transactions.filter((t) => t.id !== txId);
      return persist('money');
    },

    /* ---------------- Catatan Hutang & Piutang ---------------- */
    getDebts() {
      return Array.isArray(state.debts) ? state.debts : [];
    },

    addDebt({ kind = 'hutang', person, amount, dueDate = '', note = '' }) {
      if (!Array.isArray(state.debts)) state.debts = [];
      const debt = {
        id: uid('debt'),
        kind: kind === 'piutang' ? 'piutang' : 'hutang',
        person: String(person || '').trim(),
        amount: Math.max(0, Math.round(Number(amount) || 0)),
        dueDate: String(dueDate || '').trim(),
        note: String(note || '').trim(),
        paid: false,
        paidAt: null,
        createdAt: new Date().toISOString()
      };
      state.debts.unshift(debt);
      const saved = persist('debts');
      return { ...saved, debt };
    },

    toggleDebtPaid(debtId) {
      const debt = (state.debts || []).find((d) => d.id === debtId);
      if (!debt) return { ok: false };
      debt.paid = !debt.paid;
      debt.paidAt = debt.paid ? new Date().toISOString() : null;
      const saved = persist('debts');
      return { ...saved, debt };
    },

    deleteDebt(debtId) {
      state.debts = (state.debts || []).filter((d) => d.id !== debtId);
      return persist('debts');
    },

    /* ---------------- Goals 2027 ---------------- */
    addGoal({ title, category = 'Pribadi', progress = 0 }) {
      const goal = {
        id: uid('goal'),
        title: String(title).trim(),
        category: String(category || 'Pribadi'),
        done: Number(progress) >= 100,
        progress: Math.min(100, Math.max(0, Number(progress) || 0)),
        createdAt: new Date().toISOString()
      };
      state.goals.unshift(goal);
      const saved = persist('goals');
      return { ...saved, goal };
    },

    updateGoal(goalId, patch) {
      const goal = state.goals.find((g) => g.id === goalId);
      if (!goal) return { ok: false };
      Object.assign(goal, patch);
      if (typeof patch.done === 'boolean') {
        goal.progress = patch.done ? 100 : (goal.progress === 100 ? 0 : goal.progress);
      } else if (typeof patch.progress === 'number') {
        goal.progress = Math.min(100, Math.max(0, patch.progress));
        goal.done = goal.progress >= 100;
      }
      return persist('goals');
    },

    deleteGoal(goalId) {
      state.goals = state.goals.filter((g) => g.id !== goalId);
      return persist('goals');
    },

    /* ---------------- Karir: Kalender Kerja & Karir Bebas ---------------- */
    getCareerCategories() {
      return Array.isArray(state.careerCategories) && state.careerCategories.length
        ? state.careerCategories
        : [...DEFAULT_CAREER_CATEGORIES];
    },

    addCareerCategory(catName) {
      const clean = String(catName || '').trim().slice(0, 32);
      if (!clean) return { ok: false };
      if (!Array.isArray(state.careerCategories)) {
        state.careerCategories = [...DEFAULT_CAREER_CATEGORIES];
      }
      if (!state.careerCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
        state.careerCategories.push(clean);
      }
      return persist('career');
    },

    getCareerTasks() {
      return Array.isArray(state.careerTasks) ? state.careerTasks : [];
    },

    addCareerTask({ date, title, category = '', status = 'Belum Mulai', note = '' }) {
      if (!Array.isArray(state.careerTasks)) state.careerTasks = [];
      const cleanCat = String(category || '').trim().slice(0, 32);
      if (cleanCat) {
        if (!Array.isArray(state.careerCategories)) {
          state.careerCategories = [...DEFAULT_CAREER_CATEGORIES];
        }
        if (!state.careerCategories.some((c) => c.toLowerCase() === cleanCat.toLowerCase())) {
          state.careerCategories.push(cleanCat);
        }
      }
      const validStatus = ['Belum Mulai', 'Dalam Proses', 'Selesai'].includes(status)
        ? status
        : 'Belum Mulai';
      const task = {
        id: uid('wrk'),
        date: String(date || '').trim(),
        title: String(title || '').trim(),
        category: cleanCat,
        status: validStatus,
        done: validStatus === 'Selesai',
        note: String(note || '').trim(),
        createdAt: new Date().toISOString()
      };
      state.careerTasks.push(task);
      const saved = persist('career');
      return { ...saved, task };
    },

    updateCareerTask(taskId, patch) {
      const task = (state.careerTasks || []).find((t) => t.id === taskId);
      if (!task) return { ok: false };
      if (patch.category) {
        const cleanCat = String(patch.category).trim().slice(0, 32);
        patch.category = cleanCat;
        if (cleanCat && !state.careerCategories.some((c) => c.toLowerCase() === cleanCat.toLowerCase())) {
          state.careerCategories.push(cleanCat);
        }
      }
      Object.assign(task, patch);
      if (typeof patch.status === 'string') {
        task.done = patch.status === 'Selesai';
      } else if (typeof patch.done === 'boolean') {
        task.status = patch.done ? 'Selesai' : (task.status === 'Selesai' ? 'Belum Mulai' : task.status);
      }
      const saved = persist('career');
      return { ...saved, task };
    },

    toggleCareerTaskDone(taskId) {
      const task = (state.careerTasks || []).find((t) => t.id === taskId);
      if (!task) return { ok: false };
      const nextDone = !(task.done || task.status === 'Selesai');
      task.done = nextDone;
      task.status = nextDone ? 'Selesai' : 'Belum Mulai';
      const saved = persist('career');
      return { ...saved, task };
    },

    deleteCareerTask(taskId) {
      state.careerTasks = (state.careerTasks || []).filter((t) => t.id !== taskId);
      return persist('career');
    },

    /* Legacy Content Planner wrappers kept for compatibility */
    addContentType(typeName) {
      return this.addCareerCategory(typeName);
    },
    addContentPlan(payload) {
      return this.addCareerTask({
        date: payload.date,
        title: payload.title,
        category: payload.type || 'Konten',
        status: payload.status === 'Sudah Tayang' ? 'Selesai' : (payload.status === 'Ide' ? 'Belum Mulai' : 'Dalam Proses'),
        note: payload.note
      });
    },
    updateContentPlan(planId, patch) {
      return this.updateCareerTask(planId, patch);
    },
    deleteContentPlan(planId) {
      return this.deleteCareerTask(planId);
    },

    /* ---------------- Pengerjaan Skripsi ---------------- */
    addThesisRevision(text, dateKey) {
      const rev = {
        id: uid('rev'),
        text: String(text).trim(),
        done: false,
        date: dateKey,
        createdAt: new Date().toISOString()
      };
      state.thesisRevisions.unshift(rev);
      const saved = persist('thesis');
      return { ...saved, rev };
    },

    toggleThesisRevision(revId) {
      const rev = state.thesisRevisions.find((r) => r.id === revId);
      if (!rev) return { ok: false };
      rev.done = !rev.done;
      return persist('thesis');
    },

    deleteThesisRevision(revId) {
      state.thesisRevisions = state.thesisRevisions.filter((r) => r.id !== revId);
      return persist('thesis');
    },

    addThesisEvent({ date, title, kind = 'target', note = '' }) {
      const ev = {
        id: uid('th'),
        date,
        title: String(title).trim(),
        kind,
        note: String(note || '').trim()
      };
      state.thesisEvents.push(ev);
      const saved = persist('thesis');
      return { ...saved, ev };
    },

    updateThesisEvent(evId, patch) {
      const ev = state.thesisEvents.find((e) => e.id === evId);
      if (!ev) return { ok: false };
      Object.assign(ev, patch);
      return persist('thesis');
    },

    deleteThesisEvent(evId) {
      state.thesisEvents = state.thesisEvents.filter((e) => e.id !== evId);
      return persist('thesis');
    },

    /* ---------------- Reading List ---------------- */
    addBook({ title, author = '', status = 'belum' }) {
      const book = {
        id: uid('book'),
        title: String(title).trim(),
        author: String(author || '').trim(),
        status: ['belum', 'sedang', 'selesai'].includes(status) ? status : 'belum',
        takeaways: [],
        createdAt: new Date().toISOString()
      };
      state.readingList.unshift(book);
      const saved = persist('reading');
      return { ...saved, book };
    },

    updateBook(bookId, patch) {
      const book = state.readingList.find((b) => b.id === bookId);
      if (!book) return { ok: false };
      Object.assign(book, patch);
      return persist('reading');
    },

    deleteBook(bookId) {
      state.readingList = state.readingList.filter((b) => b.id !== bookId);
      return persist('reading');
    },

    addBookTakeaway(bookId, text) {
      const book = state.readingList.find((b) => b.id === bookId);
      if (!book) return { ok: false };
      book.takeaways = Array.isArray(book.takeaways) ? book.takeaways : [];
      const item = { id: uid('tk'), text: String(text).trim() };
      book.takeaways.push(item);
      const saved = persist('reading');
      return { ...saved, item };
    },

    deleteBookTakeaway(bookId, takeawayId) {
      const book = state.readingList.find((b) => b.id === bookId);
      if (!book || !Array.isArray(book.takeaways)) return { ok: false };
      book.takeaways = book.takeaways.filter((t) => t.id !== takeawayId);
      return persist('reading');
    },

    /* ---------------- Journal Corkboard / Pinboard ---------------- */
    getCorkboard() {
      return state.corkboard || { defaultsSeeded: true, items: [], customStickers: [] };
    },

    addCorkItem(payload) {
      state.corkboard = state.corkboard || { defaultsSeeded: true, items: [], customStickers: [] };
      const validType = ['photo', 'note', 'sticker'].includes(payload.type) ? payload.type : 'note';
      const item = {
        id: uid('cork'),
        type: validType,
        xPct: Math.min(1, Math.max(0, Number(payload.xPct ?? 0.2))),
        yPct: Math.min(1, Math.max(0, Number(payload.yPct ?? 0.2))),
        rotate: Number(payload.rotate ?? ((Math.random() * 10 - 5).toFixed(1))),
        pinColor: payload.pinColor || '#D97B8E',
        paperColor: payload.paperColor || 'cream',
        dataUrl: payload.dataUrl || '',
        caption: String(payload.caption || payload.label || '').trim().slice(0, 48),
        text: String(payload.text || '').trim().slice(0, 180),
        createdAt: new Date().toISOString()
      };
      state.corkboard.items.push(item);
      const saved = persist('corkboard');
      if (!saved.ok) {
        state.corkboard.items = state.corkboard.items.filter((i) => i.id !== item.id);
      }
      return { ...saved, item };
    },

    getCustomStickers() {
      return Array.isArray(state.corkboard?.customStickers) ? state.corkboard.customStickers : [];
    },

    addCustomSticker({ dataUrl, label = '' }) {
      state.corkboard = state.corkboard || { defaultsSeeded: true, items: [], customStickers: [] };
      if (!Array.isArray(state.corkboard.customStickers)) {
        state.corkboard.customStickers = [];
      }
      const sticker = {
        id: uid('stk'),
        dataUrl,
        label: String(label || '').trim().slice(0, 32) || 'Stikerku',
        createdAt: new Date().toISOString()
      };
      state.corkboard.customStickers.unshift(sticker);
      const saved = persist('corkboard');
      if (!saved.ok) {
        state.corkboard.customStickers = state.corkboard.customStickers.filter((s) => s.id !== sticker.id);
      }
      return { ...saved, sticker };
    },

    deleteCustomSticker(stickerId) {
      if (!state.corkboard || !Array.isArray(state.corkboard.customStickers)) return { ok: false };
      state.corkboard.customStickers = state.corkboard.customStickers.filter((s) => s.id !== stickerId);
      return persist('corkboard');
    },

    updateCorkItem(itemId, patch) {
      const items = state.corkboard?.items || [];
      const item = items.find((i) => i.id === itemId);
      if (!item) return { ok: false };
      Object.assign(item, patch);
      return persist('corkboard');
    },

    bringCorkItemToFront(itemId) {
      const items = state.corkboard?.items || [];
      const idx = items.findIndex((i) => i.id === itemId);
      if (idx < 0 || idx === items.length - 1) return { ok: true };
      const [moved] = items.splice(idx, 1);
      items.push(moved);
      return persist('corkboard');
    },

    deleteCorkItem(itemId) {
      if (!state.corkboard) return { ok: false };
      state.corkboard.items = state.corkboard.items.filter((i) => i.id !== itemId);
      return persist('corkboard');
    },

    /* ---------------- Export / Import Backup (handy for migration) ---------------- */
    exportJSON() {
      return JSON.stringify(state, null, 2);
    },

    importJSON(jsonText) {
      try {
        const parsed = JSON.parse(jsonText);
        state = hydrateState(parsed).hydrated;
        return persist('import');
      } catch (err) {
        return { ok: false, error: err };
      }
    }
  };

  global.PlannerStore = PlannerStore;
})(window);
