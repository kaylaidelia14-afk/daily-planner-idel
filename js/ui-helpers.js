/**
 * Daily Planner 2027 — UI Helpers & Shared Constants
 */

(function (global) {
  'use strict';

  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const DAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const DAYS_FULL_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  const MOODS = [
    { id: 'senang', label: 'Senang', emoji: '😊', dotColor: '#E598A8' },
    { id: 'tenang', label: 'Tenang', emoji: '🌿', dotColor: '#8CA88A' },
    { id: 'biasa', label: 'Biasa Aja', emoji: '😌', dotColor: '#CBB89D' },
    { id: 'lelah', label: 'Lelah', emoji: '🥱', dotColor: '#B59E9A' },
    { id: 'sedih', label: 'Sedih', emoji: '🥺', dotColor: '#98A8BA' },
    { id: 'bersemangat', label: 'Bersemangat', emoji: '✨', dotColor: '#D6A85C' }
  ];

  const THESIS_MOODS = [
    { id: 'semangat', label: 'Semangat Banget', emoji: '🌸', needsMotivation: false },
    { id: 'oke', label: 'Lumayan Oke', emoji: '☕', needsMotivation: false },
    { id: 'biasa', label: 'Biasa Aja', emoji: '📖', needsMotivation: false },
    { id: 'buntu', label: 'Lagi Males/Buntu', emoji: '🫠', needsMotivation: true },
    { id: 'nggak_mood', label: 'Nggak Mood', emoji: '🫂', needsMotivation: true }
  ];

  const THESIS_MOTIVATIONS = [
    'Nggak apa-apa kalau hari ini otakmu terasa penuh. Coba minum air hangat, tarik napas 3 kali, lalu tulis satu kalimat saja dulu. Satu kalimat lebih maju dari nol. 🌷',
    'Skripsi yang selesai itu nggak harus sempurna di draf pertama—yang penting ada isinya dulu. Kamu boleh istirahat 15 menit tanpa rasa bersalah, ya. ☕',
    'Kadang kita bukan malas, cuma lagi kelelahan. Tutup tab yang bikin pusing sebentar, regangkan bahu, dan mulai lagi dari paragraf yang paling mudah. 🌿',
    'Progres kecil tetap progres: merapikan satu daftar pustaka, membaca satu abstrak, atau mengganti judul subbab juga sudah dihitung berjuang hari ini. ✨',
    'Buntu itu tandanya kamu lagi mikir keras. Coba ceritakan ide paragrafmu seperti ngobrol ke teman dekat, nggak usah kaku dulu. Kamu pasti bisa sampai garis akhir! 🎀',
    'Peluk hangat dulu buat kamu yang sudah bertahan sejauh ini. Nggak harus beres satu bab hari ini—cukup 25 menit fokus pelan-pelan, setelah itu boleh rehat. 🤍',
    'Setiap halaman yang kamu tulis hari ini adalah hadiah besar untuk dirimu di masa depan yang sudah lega dan tersenyum dengan toga. Yuk, cicil sedikit lagi! 🎓',
    'Kalau rasanya berat banget, berhenti sebentar itu bukan menyerah—itu mengisi ulang tenaga. Kamu nggak sendirian melewati proses ini, semangat pelan-pelan ya! 💗'
  ];

  const MONEY_CATEGORIES = [
    'Makan & Minum',
    'Transportasi',
    'Belanja',
    'Gaji/Uang Saku',
    'Tabungan',
    'Lainnya'
  ];

  const GOAL_CATEGORIES = ['Pribadi', 'Pendidikan', 'Karir', 'Keuangan', 'Kesehatan'];

  const CONTENT_STATUSES = [
    { id: 'Ide', badge: 'bg-[#F3ECE1] text-[#6B5B4A] border-[#DFD2BD]', dot: '#C4A882' },
    { id: 'Proses/Editing', badge: 'bg-[#F9ECEE] text-[#9A4E5E] border-[#E8B9C1]', dot: '#D98C9B' },
    { id: 'Siap Post', badge: 'bg-[#E6EEE4] text-[#456043] border-[#B4C8B2]', dot: '#7FA07C' },
    { id: 'Sudah Tayang', badge: 'bg-[#DDE8DC] text-[#2F4A2E] border-[#8CA88A]', dot: '#5E765C' }
  ];

  const CAREER_STATUSES = [
    { id: 'Belum Mulai', badge: 'bg-[#F3ECE1] text-[#6B5B4A] border-[#DFD2BD]', pill: 'bg-[#F6EFE2] text-[#68553F] border-[#E0CFAF]', dot: '#C4A882' },
    { id: 'Dalam Proses', badge: 'bg-[#F9ECEE] text-[#9A4E5E] border-[#E8B9C1]', pill: 'bg-[#FBECEF] text-[#8F4353] border-[#EABAC3]', dot: '#D98C9B' },
    { id: 'Selesai', badge: 'bg-[#DDE8DC] text-[#2F4A2E] border-[#8CA88A]', pill: 'bg-[#E4EFE2] text-[#355234] border-[#A9C2A7]', dot: '#5E765C' }
  ];

  const READING_MOODS = [
    { id: 'semangat', label: 'Semangat Banget', emoji: '📚', needsMotivation: false },
    { id: 'santai', label: 'Lumayan Santai', emoji: '🍵', needsMotivation: false },
    { id: 'biasa', label: 'Biasa Aja', emoji: '🌿', needsMotivation: false },
    { id: 'males', label: 'Lagi Males', emoji: '😴', needsMotivation: true },
    { id: 'kurang_mood', label: 'Kurang Mood', emoji: '🫧', needsMotivation: true }
  ];

  const READING_STATUSES = [
    { id: 'belum', label: 'Belum Dibaca', badge: 'bg-[#F3ECE1] text-[#6B5B4A] border-[#DFD2BD]' },
    { id: 'sedang', label: 'Sedang Dibaca', badge: 'bg-[#F9ECEE] text-[#9A4E5E] border-[#E8B9C1]' },
    { id: 'selesai', label: 'Selesai', badge: 'bg-[#E6EEE4] text-[#3F5C3D] border-[#A7BEA5]' }
  ];

  const READING_MOTIVATIONS = [
    'Ingat niat indahmu di 2027: kamu ingin bertumbuh dan jadi versi diri yang lebih hangat & bijak. Yuk, baca 1 halaman saja dulu—nggak perlu langsung satu bab! 🌱',
    'Nggak apa-apa kalau hari ini belum sempat baca lama. Dua menit membaca sambil menyeruput minuman hangat sudah cukup menjaga kebiasaan baikmu di 2027. 🍵',
    'Versi terbaik dirimu di akhir 2027 dibangun dari hari-hari seperti ini—saat kamu tetap membuka buku meski cuma satu paragraf kecil. Pelan-pelan ya! 🌷',
    'Kalau lagi kurang mood, coba pilih bab yang paling bikin penasaran atau baca sambil tiduran santai. Ingat, membaca bukan beban—ini hadiah untuk pikiranmu. ✨',
    'Satu halaman hari ini = 365 halaman dalam setahun! Kamu sedang menanam benih ilmu untuk dirimu sendiri di masa depan. Coba buka halaman pertamanya dulu, yuk! 📖',
    'Boleh istirahat sebentar, tapi jangan lupa balik lagi nanti ya. Di tahun 2027 ini kamu sudah berjanji untuk terus bertumbuh—aku temenin pelan-pelan! 🎀'
  ];

  const THESIS_EVENT_KINDS = [
    { id: 'deadline', label: 'Deadline Bab', badge: 'bg-[#F8DFE3] text-[#8E3F50] border-[#DF9EAA]', dot: '#BD6F7F' },
    { id: 'bimbingan', label: 'Jadwal Bimbingan', badge: 'bg-[#E4ECE2] text-[#3F5C3D] border-[#A7BEA5]', dot: '#6C846A' },
    { id: 'target', label: 'Target Harian', badge: 'bg-[#F5ECD9] text-[#7A5B2F] border-[#DCC393]', dot: '#CFAF7E' },
    { id: 'revisi', label: 'Revisi', badge: 'bg-[#EBE4F2] text-[#5C4673] border-[#C9B9DB]', dot: '#9A84B5' }
  ];

  /** Default charming SVG polaroid illustration for Keychain when no photo uploaded */
  const DEFAULT_KEYCHAIN_SVG =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 240'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23FCECEE'/%3E%3Cstop offset='55%25' stop-color='%23F9F4E8'/%3E%3Cstop offset='100%25' stop-color='%23E4EDE2'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='240' height='240' fill='url(%23bg)'/%3E%3Ccircle cx='120' cy='108' r='54' fill='%23FFFDF8' opacity='0.78'/%3E%3Cg transform='translate(120 112)'%3E%3Cpath d='M-2 -4 C-18 -24, -42 -20, -38 -2 C-34 16, -12 8, -2 -4 Z' fill='%23E8B9C1' stroke='%23B46F7E' stroke-width='2.5'/%3E%3Cpath d='M2 -4 C18 -24, 42 -20, 38 -2 C34 16, 12 8, 2 -4 Z' fill='%23E8B9C1' stroke='%23B46F7E' stroke-width='2.5'/%3E%3Cpath d='M-4 4 L-20 34 L-8 29 L-1 8 Z' fill='%23E8B9C1' stroke='%23B46F7E' stroke-width='2.5' stroke-linejoin='round'/%3E%3Cpath d='M4 4 L20 34 L8 29 L1 8 Z' fill='%23E8B9C1' stroke='%23B46F7E' stroke-width='2.5' stroke-linejoin='round'/%3E%3Ccircle cx='0' cy='-2' r='8.5' fill='%23F9ECEE' stroke='%23B46F7E' stroke-width='2.5'/%3E%3C/g%3E%3Cpath d='M52 178 C64 168, 76 176, 80 184 C72 192, 58 190, 52 178 Z' fill='%239EB39C' opacity='0.75'/%3E%3Cpath d='M188 64 C174 56, 166 66, 168 76 C178 80, 188 74, 188 64 Z' fill='%239EB39C' opacity='0.75'/%3E%3Ccircle cx='66' cy='62' r='5' fill='%23E8B9C1'/%3E%3Ccircle cx='178' cy='176' r='6' fill='%23E8B9C1' opacity='0.8'/%3E%3Ctext x='120' y='198' text-anchor='middle' font-family='Georgia, serif' font-style='italic' font-size='20' fill='%237B5C5A'%3E2027 memories%3C/text%3E%3Ctext x='120' y='218' text-anchor='middle' font-family='sans-serif' font-size='11' fill='%23907D77'%3Eklik untuk tambah foto%3C/text%3E%3C/svg%3E";

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function makeDateKey(year, monthIndex, day) {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  }

  function parseDateKey(dateKey) {
    const [y, m, d] = String(dateKey).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }

  function formatDateID(dateKey, { withDay = true, short = false } = {}) {
    const dt = parseDateKey(dateKey);
    const dayName = short ? DAYS_SHORT_ID[dt.getDay()] : DAYS_FULL_ID[dt.getDay()];
    const monthName = short ? MONTHS_ID[dt.getMonth()].slice(0, 3) : MONTHS_ID[dt.getMonth()];
    const core = `${dt.getDate()} ${monthName} ${dt.getFullYear()}`;
    return withDay ? `${dayName}, ${core}` : core;
  }

  function formatRupiah(num) {
    const n = Math.round(Number(num) || 0);
    const abs = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${n < 0 ? '-' : ''}Rp ${abs}`;
  }

  function parseRupiahInput(str) {
    const digits = String(str || '').replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function debounce(fn, wait = 450) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  /** Compress uploaded image into a crisp JPEG base64 string for localStorage */
  function compressImageFile(file, maxSize = 560, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('File harus berupa gambar.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          // Center-crop square or fit gracefully
          const size = Math.min(maxSize, Math.max(img.width, img.height));
          const ratio = img.width > img.height ? size / img.width : size / img.height;
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFDF8';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /** Compress uploaded sticker image while preserving PNG transparency when small enough */
  function compressStickerFile(file, maxSize = 240, quality = 0.85) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('File stiker harus berupa gambar (.jpg atau .png).'));
        return;
      }
      const isPngLike = file.type === 'image/png' || file.type === 'image/webp';
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file stiker.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar stiker tidak didukung.'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const size = Math.min(maxSize, Math.max(img.width, img.height));
          const ratio = img.width > img.height ? size / img.width : size / img.height;
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (isPngLike) {
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const pngUrl = canvas.toDataURL('image/png');
            if (pngUrl.length <= 260000) {
              resolve(pngUrl);
              return;
            }
            // Retry at smaller PNG dimensions so transparent PNGs stay transparent
            const smW = Math.max(1, Math.round(w * 0.7));
            const smH = Math.max(1, Math.round(h * 0.7));
            canvas.width = smW;
            canvas.height = smH;
            ctx.clearRect(0, 0, smW, smH);
            ctx.drawImage(img, 0, 0, smW, smH);
            resolve(canvas.toDataURL('image/png'));
            return;
          }
          ctx.fillStyle = '#FFFDF9';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /** Setup light-dismiss fallback for <dialog closedby="any"> on browsers without support */
  function setupDialogFallbacks() {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) dialog.close();
      });
    });
  }

  /**
   * Accessible Toast Manager
   * Uses popover="manual" when supported, explicit close button, pauses auto-dismiss on
   * focus/hover, announces via ariaNotify() or fallback live region, and queues/skips
   * background toasts while a modal dialog is open.
   */
  const Toast = {
    pendingQueue: [],

    _region() {
      return document.getElementById('toast-region');
    },

    _announce(message) {
      if (typeof document.ariaNotify === 'function') {
        try {
          document.ariaNotify(message);
          return;
        } catch (_) { /* fall through */ }
      }
      const live = document.getElementById('sr-live-region');
      if (live) {
        live.textContent = '';
        requestAnimationFrame(() => {
          live.textContent = message;
        });
      }
    },

    show(message, { icon = '🌸', tone = 'default', duration = 3200, allowOverModal = false } = {}) {
      const openModal = document.querySelector('dialog[open]:modal');
      if (openModal && !allowOverModal) {
        // Defer toast until modal closes so AT users don't miss it behind inert backdrop
        this.pendingQueue.push({ message, icon, tone, duration });
        return;
      }

      const region = this._region();
      if (!region) return;

      // Limit max simultaneous visible toasts
      const existing = region.querySelectorAll('.toast-item');
      if (existing.length >= 3) {
        this._dismiss(existing[0], false);
      }

      const el = document.createElement('div');
      const toneBorder = tone === 'sage'
        ? 'border-[#9EB39C]'
        : tone === 'error'
          ? 'border-[#D17B8B]'
          : 'border-[#E8B9C1]';
      el.className = `toast-item toast-item-entering ${toneBorder}`;
      if (Object.hasOwn(HTMLElement.prototype, 'popover')) {
        el.setAttribute('popover', 'manual');
      }

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'ml-auto shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[#8B766E] hover:bg-[#F9ECEE] hover:text-[#4A2D33] transition';
      closeBtn.setAttribute('aria-label', 'Tutup notifikasi');
      closeBtn.innerHTML = '✕';

      el.innerHTML = `<span aria-hidden="true" class="text-base leading-none shrink-0">${escapeHtml(icon)}</span><span class="pr-1">${escapeHtml(message)}</span>`;
      el.appendChild(closeBtn);
      region.appendChild(el);

      if (typeof el.showPopover === 'function') {
        try { el.showPopover(); } catch (_) { /* ignore */ }
      }

      this._relayout();
      requestAnimationFrame(() => el.classList.remove('toast-item-entering'));
      this._announce(message);

      let timer = null;
      let paused = false;

      const scheduleHide = () => {
        clearTimeout(timer);
        if (paused || duration <= 0) return;
        timer = setTimeout(() => this._dismiss(el, false), duration);
      };

      el.addEventListener('pointerenter', () => {
        paused = true;
        clearTimeout(timer);
      });
      el.addEventListener('pointerleave', () => {
        paused = false;
        scheduleHide();
      });
      el.addEventListener('focusin', () => {
        paused = true;
        clearTimeout(timer);
      });
      el.addEventListener('focusout', () => {
        paused = false;
        scheduleHide();
      });

      closeBtn.addEventListener('click', () => this._dismiss(el, true));
      scheduleHide();
    },

    _relayout() {
      const region = this._region();
      if (!region) return;
      const items = [...region.querySelectorAll('.toast-item:not([data-dismissing="1"])')];
      let offset = 16;
      for (let i = items.length - 1; i >= 0; i--) {
        items[i].style.bottom = `${offset}px`;
        offset += (items[i].offsetHeight || 52) + 10;
      }
    },

    _dismiss(el, returnFocus) {
      if (!el || el.dataset.dismissing === '1') return;
      el.dataset.dismissing = '1';
      el.classList.add('toast-item-leaving');
      const region = this._region();
      const siblings = region ? [...region.querySelectorAll('.toast-item')].filter((n) => n !== el) : [];
      const hadFocus = el.contains(document.activeElement);

      const finish = () => {
        if (typeof el.hidePopover === 'function') {
          try { el.hidePopover(); } catch (_) { /* ignore */ }
        }
        el.remove();
        this._relayout();
        if (returnFocus && hadFocus && siblings.length > 0) {
          const nextBtn = siblings[siblings.length - 1].querySelector('button');
          if (nextBtn) nextBtn.focus();
        }
      };

      const anims = typeof el.getAnimations === 'function' ? el.getAnimations() : [];
      if (anims.length === 0) {
        finish();
      } else {
        setTimeout(finish, 260);
      }
    },

    flushPending() {
      if (!this.pendingQueue.length) return;
      const items = this.pendingQueue.splice(0, 2);
      this.pendingQueue = [];
      items.forEach((item, idx) => {
        setTimeout(() => this.show(item.message, item), idx * 140);
      });
    }
  };

  function getRandomReadingMotivation(lastIndex = -1) {
    if (READING_MOTIVATIONS.length <= 1) return { index: 0, text: READING_MOTIVATIONS[0] };
    let idx = Math.floor(Math.random() * READING_MOTIVATIONS.length);
    if (idx === lastIndex) {
      idx = (idx + 1) % READING_MOTIVATIONS.length;
    }
    return { index: idx, text: READING_MOTIVATIONS[idx] };
  }

  function getRandomMotivation(lastIndex = -1) {
    if (THESIS_MOTIVATIONS.length <= 1) return { index: 0, text: THESIS_MOTIVATIONS[0] };
    let idx = Math.floor(Math.random() * THESIS_MOTIVATIONS.length);
    if (idx === lastIndex) {
      idx = (idx + 1) % THESIS_MOTIVATIONS.length;
    }
    return { index: idx, text: THESIS_MOTIVATIONS[idx] };
  }

  /**
   * Build reusable monthly calendar cells for year 2027
   * Returns array of cell descriptors for the month grid.
   */
  function buildMonthMatrix(year, monthIndex) {
    const firstDay = new Date(year, monthIndex, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const prevMonthDays = new Date(year, monthIndex, 0).getDate();

    const cells = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        inMonth: false,
        dateKey: null
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        inMonth: true,
        dateKey: makeDateKey(year, monthIndex, d)
      });
    }
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      for (let i = 1; i <= 7 - remainder; i++) {
        cells.push({ day: i, inMonth: false, dateKey: null });
      }
    }
    return cells;
  }

  global.PlannerUI = {
    MONTHS_ID,
    DAYS_SHORT_ID,
    DAYS_FULL_ID,
    MOODS,
    THESIS_MOODS,
    THESIS_MOTIVATIONS,
    READING_MOODS,
    READING_STATUSES,
    READING_MOTIVATIONS,
    MONEY_CATEGORIES,
    GOAL_CATEGORIES,
    CONTENT_STATUSES,
    CAREER_STATUSES,
    THESIS_EVENT_KINDS,
    DEFAULT_KEYCHAIN_SVG,
    escapeHtml,
    makeDateKey,
    parseDateKey,
    formatDateID,
    formatRupiah,
    parseRupiahInput,
    debounce,
    compressImageFile,
    compressStickerFile,
    setupDialogFallbacks,
    Toast,
    getRandomMotivation,
    getRandomReadingMotivation,
    buildMonthMatrix
  };
})(window);
