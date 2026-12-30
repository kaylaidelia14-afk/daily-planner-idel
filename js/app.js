/**
 * Daily Planner 2027 — Main Application Controller
 * Connects UI, interactive keychain physics, calendars, modals & PlannerStore.
 */

(function () {
  'use strict';

  const Store = window.PlannerStore;
  const UI = window.PlannerUI;
  const { escapeHtml, formatDateID, formatRupiah, parseRupiahInput, makeDateKey, parseDateKey, debounce, Toast } = UI;

  // Determine initial active date locked inside 2027
  const now = new Date();
  const initialDateKey = now.getFullYear() === 2027
    ? makeDateKey(2027, now.getMonth(), now.getDate())
    : '2027-01-01';

  const appState = {
    unlocked: false,
    activeTab: 'home',
    selectedDate: initialDateKey,
    mainCalMonth: parseDateKey(initialDateKey).getMonth(),
    contentCalMonth: parseDateKey(initialDateKey).getMonth(),
    thesisCalMonth: parseDateKey(initialDateKey).getMonth(),
    moneyFilter: 'month',     // 'day' | 'month'
    moneyTxType: 'out',       // 'out' | 'in'
    debtKind: 'hutang',       // 'hutang' | 'piutang'
    debtFilter: 'all',        // 'all' | 'unpaid' | 'paid'
    goalFilter: 'Semua',
    readingFilter: 'Semua',
    lastMotivationIdx: -1,
    lastReadingMotivationIdx: -1,
    localStickersCache: null
  };

  /* --------------------------------------------------------------------------
   * Helpers
   * ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function setSelectedDate(dateKey, { syncMonths = false } = {}) {
    if (!dateKey || !dateKey.startsWith('2027-')) return;
    appState.selectedDate = dateKey;
    const month = parseDateKey(dateKey).getMonth();
    if (syncMonths) {
      appState.mainCalMonth = month;
      appState.contentCalMonth = month;
      appState.thesisCalMonth = month;
    }
    renderDateContext();
    renderAllDateBound();
  }

  function shiftSelectedDate(deltaDays) {
    const dt = parseDateKey(appState.selectedDate);
    dt.setDate(dt.getDate() + deltaDays);
    if (dt.getFullYear() < 2027) {
      setSelectedDate('2027-01-01', { syncMonths: true });
      return;
    }
    if (dt.getFullYear() > 2027) {
      setSelectedDate('2027-12-31', { syncMonths: true });
      return;
    }
    const nextKey = makeDateKey(2027, dt.getMonth(), dt.getDate());
    setSelectedDate(nextKey, { syncMonths: true });
  }

  function openDialog(id) {
    const dlg = $(id);
    if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
      dlg.showModal();
    }
  }

  function closeDialog(id) {
    const dlg = $(id);
    if (dlg && dlg.open) {
      dlg.close();
    }
  }

  /* --------------------------------------------------------------------------
   * Settings & Cursor
   * ------------------------------------------------------------------------ */
  function applySettings() {
    const settings = Store.getSettings();
    const disabled = !settings.customCursor;
    document.documentElement.classList.toggle('no-custom-cursor', disabled);
    document.body.classList.toggle('no-custom-cursor', disabled);
    const anchor = $('keychain-anchor');
    if (anchor) {
      anchor.classList.toggle('keychain-paused', !settings.keychainSway);
    }
    document.querySelectorAll('.keychain-decor-item').forEach((el) => {
      el.classList.toggle('keychain-paused', !settings.keychainSway);
    });
    const cursorToggle = $('setting-custom-cursor');
    const swayToggle = $('setting-keychain-sway');
    if (cursorToggle) cursorToggle.checked = Boolean(settings.customCursor);
    if (swayToggle) swayToggle.checked = Boolean(settings.keychainSway);
  }

  /* --------------------------------------------------------------------------
   * Lock Screen
   * ------------------------------------------------------------------------ */
  function initLockScreen() {
    const lockScreen = $('lock-screen');
    const lockCard = $('lock-card');
    const appShell = $('app-shell');
    const form = $('lock-form');
    const input = $('lock-password-input');
    const errorEl = $('lock-error');
    const toggleBtn = $('lock-toggle-visibility');
    const defaultHint = $('lock-default-hint');

    const updateHint = () => {
      if (defaultHint) defaultHint.hidden = !Store.isUsingDefaultPassword();
    };
    updateHint();

    toggleBtn.addEventListener('click', () => {
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      toggleBtn.setAttribute('aria-label', showing ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi');
      toggleBtn.textContent = showing ? '👁️' : '🙈';
    });

    function unlock() {
      appState.unlocked = true;
      errorEl.textContent = '';
      lockScreen.classList.add('unlocked');
      appShell.classList.remove('opacity-0', 'pointer-events-none');
      input.value = '';
      input.type = 'password';
      toggleBtn.textContent = '👁️';
      CatMascot.syncVisibility();
      Toast.show('Selamat datang kembali di Daily Planner 2027! 🌸', { tone: 'sage' });
    }

    function lock() {
      appState.unlocked = false;
      updateHint();
      lockScreen.classList.remove('unlocked');
      appShell.classList.add('opacity-0', 'pointer-events-none');
      errorEl.textContent = '';
      input.value = '';
      CatMascot.syncVisibility();
      setTimeout(() => input.focus(), 120);
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) {
        errorEl.textContent = 'Silakan masukkan kata sandi terlebih dahulu.';
        lockCard.classList.remove('shake');
        void lockCard.offsetWidth;
        lockCard.classList.add('shake');
        return;
      }
      if (Store.verifyPassword(val)) {
        unlock();
      } else {
        errorEl.textContent = 'Kata sandi belum cocok, coba lagi ya 🌷';
        lockCard.classList.remove('shake');
        void lockCard.offsetWidth;
        lockCard.classList.add('shake');
        input.select();
      }
    });

    $('btn-lock-now').addEventListener('click', lock);
  }

  /* --------------------------------------------------------------------------
   * Navigation Tabs
   * ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    appState.activeTab = tabId;
    document.querySelectorAll('[role="tab"][data-tab]').forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      btn.setAttribute('aria-selected', String(active));
      const panel = $(`panel-${btn.dataset.tab}`);
      if (panel) panel.hidden = !active;
    });

    // Keep Date Ribbon visible on date-specific tabs, hide only on Goals overview if desired
    const dateRibbon = $('date-ribbon');
    if (dateRibbon) {
      dateRibbon.hidden = tabId === 'goals';
    }

    // Re-render target tab fresh
    if (tabId === 'home') renderHome();
    if (tabId === 'journal') renderJournalAndNotes();
    if (tabId === 'money') renderMoney();
    if (tabId === 'ibadah') renderIbadah();
    if (tabId === 'goals') renderGoals();
    if (tabId === 'career') renderCareer();
    if (tabId === 'thesis') renderThesis();
    if (tabId === 'reading') renderReading();
  }

  function initTabs() {
    document.querySelectorAll('[role="tab"][data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jumpTab));
    });
  }

  /* --------------------------------------------------------------------------
   * Interactive Photo Keychain Physics & Gallery
   * ------------------------------------------------------------------------ */
  function renderKeychainCharm({ animate = false } = {}) {
    const kc = Store.getKeychain();
    const list = kc.photos || [];
    const activeIdx = list.findIndex((p) => p.id === kc.activePhotoId);
    const resolvedIdx = activeIdx >= 0 ? activeIdx : 0;
    const activePhoto = list[resolvedIdx] || null;
    const img = $('keychain-img');
    const caption = $('keychain-caption');
    const counter = $('keychain-counter');
    const frame = $('keychain-frame');
    if (!img || !caption) return;

    const applyPhoto = () => {
      img.onerror = () => {
        img.onerror = null;
        img.src = UI.DEFAULT_KEYCHAIN_SVG;
      };
      if (activePhoto) {
        img.src = activePhoto.dataUrl;
        img.alt = activePhoto.caption || 'Foto keychain pilihanmu';
        caption.textContent = activePhoto.caption || 'my favorite ♡';
        if (counter) {
          counter.hidden = false;
          counter.textContent = `${resolvedIdx + 1}/${list.length}`;
        }
      } else {
        img.src = UI.DEFAULT_KEYCHAIN_SVG;
        img.alt = 'Ilustrasi keychain 2027 memories';
        caption.textContent = '2027 memories';
        if (counter) counter.hidden = true;
      }
    };

    if (animate && activePhoto) {
      img.classList.add('kc-photo-swapping');
      if (frame) {
        frame.classList.remove('keychain-tap-bounce');
        void frame.offsetWidth;
        frame.classList.add('keychain-tap-bounce');
      }
      setTimeout(() => {
        applyPhoto();
        requestAnimationFrame(() => img.classList.remove('kc-photo-swapping'));
      }, 140);
    } else {
      applyPhoto();
    }
  }

  function renderKeychainGallery() {
    const grid = $('keychain-gallery-grid');
    const countEl = $('keychain-gallery-count');
    if (!grid) return;
    const kc = Store.getKeychain();
    if (countEl) countEl.textContent = String(kc.photos.length);
    if (!kc.photos.length) {
      grid.innerHTML = `
        <div class="col-span-full text-center py-8 px-4 rounded-2xl border border-dashed border-rosecoq/65 bg-rosecoq-soft/25">
          <p class="font-hand text-2xl text-rosecoq-deep">belum ada foto yang digantung</p>
          <p class="text-xs text-ink-muted mt-1">Unggah foto baru di atas atau klik "Pulihkan foto folder keychain".</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = kc.photos.map((photo) => {
      const isActive = photo.id === kc.activePhotoId;
      const isFolder = photo.source === 'folder';
      return `
        <div class="coquette-subcard p-2.5 flex flex-col gap-2 ${isActive ? 'ring-2 ring-sage-deep bg-sage-soft/40' : ''}">
          <div class="relative aspect-square rounded-xl overflow-hidden bg-rosecoq-soft/40 border border-rosecoq/40">
            <img src="${escapeHtml(photo.dataUrl)}" alt="${escapeHtml(photo.caption || 'Foto galeri keychain')}" class="w-full h-full object-cover object-[50%_26%]" loading="lazy" />
            ${isActive ? '<span class="absolute top-1.5 left-1.5 text-[0.62rem] font-bold px-2 py-0.5 rounded-full bg-sage-deep text-white shadow">Aktif</span>' : ''}
            ${isFolder ? '<span class="absolute bottom-1.5 right-1.5 text-[0.58rem] font-semibold px-1.5 py-0.5 rounded-full bg-ivory/85 text-ink-muted border border-rosecoq/40">folder</span>' : ''}
          </div>
          <input
            type="text"
            value="${escapeHtml(photo.caption)}"
            maxlength="60"
            data-caption-id="${photo.id}"
            placeholder="Tambah caption..."
            class="coquette-input px-2 py-1 text-xs font-hand text-base text-center w-full"
            aria-label="Caption foto"
          />
          <div class="flex gap-1.5">
            <button
              type="button"
              data-activate-photo="${photo.id}"
              class="flex-1 py-1.5 rounded-lg text-[0.7rem] font-bold transition ${isActive ? 'bg-sage-soft text-sage-deep border border-sage/50' : 'btn-sage'}"
            >
              ${isActive ? '✓ Dipasang' : 'Pasang'}
            </button>
            <button
              type="button"
              data-delete-photo="${photo.id}"
              class="px-2.5 py-1.5 rounded-lg text-[0.7rem] font-bold bg-rosecoq-soft text-[#944253] border border-rosecoq/50 hover:bg-rosecoq/60 transition"
              aria-label="Hapus foto"
            >
              🗑
            </button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-activate-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.setActiveKeychainPhoto(btn.dataset.activatePhoto);
        renderKeychainCharm();
        renderKeychainGallery();
        Toast.show('Foto utama keychain berhasil diganti! 🎀', { allowOverModal: true });
      });
    });

    grid.querySelectorAll('[data-delete-photo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteKeychainPhoto(btn.dataset.deletePhoto);
        renderKeychainCharm();
        renderKeychainGallery();
        Toast.show('Foto dihapus dari galeri keychain.', { icon: '🍃', allowOverModal: true });
      });
    });

    grid.querySelectorAll('[data-caption-id]').forEach((inp) => {
      const saveCaption = () => {
        Store.updateKeychainCaption(inp.dataset.captionId, inp.value);
        renderKeychainCharm();
      };
      inp.addEventListener('blur', saveCaption);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          inp.blur();
          Toast.show('Caption keychain diperbarui ✨', { allowOverModal: true });
        }
      });
    });
  }

  function initKeychainPhysics() {
    const anchor = $('keychain-anchor');
    const swing = $('keychain-swing');
    const frame = $('keychain-frame');
    const decorLayer = $('keychain-decor-layer');
    if (!anchor || !swing || !frame) return;

    let angle = 0;         // main photo keychain rotation in degrees
    let velocity = 0;      // main photo keychain angular velocity
    let dragging = false;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let dragDistance = 0;
    let rafId = null;

    const SPRING = 0.085;
    const DAMPING = 0.89;

    // Independent spring-pendulum controllers for every decorative dangling charm
    const charmControllers = [];

    // Unified gold-ring pivot layout: every charm hooks directly onto the single main gold ring (x=0, y≈20px)
    // and fans outward/downward cleanly so nothing gets buried behind the polaroid frame
    const DANGLING_SLOTS = [
      // Slot 0: pppp.png (transparent square Sandy Liang charm — enlarged ~28%, carabiner locked at ring, fanned left-outward)
      {
        left: -109, top: -5, width: 218, origin: '50% 25px',
        leftSm: -84, topSm: -1, widthSm: 168, originSm: '50% 19px',
        z: 5, baseRot: 24, amp: 3.4, dur: 4.5, delay: -0.8, spring: 0.068, damping: 0.91
      },
      // Slot 1: charm.svg (silver star clasp + pearl bow + heart key — enlarged ~25%, star clasp locked at ring, draped below/right)
      {
        left: -97, top: 5, width: 142, origin: '68% 14px',
        leftSm: -76, topSm: 7, widthSm: 112, originSm: '68% 11px',
        z: 2, baseRot: -15, amp: 3.1, dur: 5.3, delay: -2.2, spring: 0.058, damping: 0.92
      },
      // Extra auto-discovered charms also hook right onto the shared gold ring (x=0, y=18px) and fan out
      {
        left: -62, top: 18, width: 124, origin: 'top center',
        leftSm: -48, topSm: 18, widthSm: 96, originSm: 'top center',
        z: 4, baseRot: -26, amp: 3.5, dur: 4.1, delay: -1.5, spring: 0.072, damping: 0.905
      },
      {
        left: -58, top: 18, width: 116, origin: 'top center',
        leftSm: -45, topSm: 18, widthSm: 90, originSm: 'top center',
        z: 3, baseRot: 34, amp: 2.9, dur: 4.9, delay: -2.9, spring: 0.062, damping: 0.915
      }
    ];

    function isJpgCharmPath(url) {
      return /\.(?:jpe?g)(?:[?#].*)?$/i.test(String(url || ''));
    }

    function updatePhotoVisuals(deg) {
      swing.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      const rad = (deg * Math.PI) / 180;
      const sx = 4 + Math.sin(rad) * 18;
      const sy = 12 + Math.abs(Math.sin(rad)) * 6;
      const gx = 30 - deg * 1.9;
      const gy = 20 + Math.abs(deg) * 1.1;
      frame.style.setProperty('--kc-shadow-x', `${sx.toFixed(1)}px`);
      frame.style.setProperty('--kc-shadow-y', `${sy.toFixed(1)}px`);
      frame.style.setProperty('--kc-glare-x', `${gx.toFixed(1)}%`);
      frame.style.setProperty('--kc-glare-y', `${gy.toFixed(1)}%`);
    }

    function stepPhysics() {
      if (!dragging) {
        const accel = -SPRING * angle;
        velocity = (velocity + accel) * DAMPING;
        angle += velocity;
      }
      updatePhotoVisuals(angle);

      let anyMoving = dragging || Math.abs(angle) > 0.06 || Math.abs(velocity) > 0.06;

      charmControllers.forEach((c, idx) => {
        if (!c.dragging) {
          // Subtle coupling when main photo keychain is being dragged
          const coupling = dragging ? (angle * (0.58 + (idx % 2) * 0.14) - c.angle) * 0.075 : 0;
          const accel = -c.spring * c.angle + coupling;
          c.velocity = (c.velocity + accel) * c.damping;
          c.angle += c.velocity;
        }
        c.swingEl.style.transform = `rotate(${c.angle.toFixed(2)}deg)`;

        if (c.dragging || Math.abs(c.angle) > 0.06 || Math.abs(c.velocity) > 0.06) {
          anyMoving = true;
        } else {
          c.angle = 0;
          c.velocity = 0;
          c.swingEl.style.transform = '';
          c.el.classList.remove('keychain-dragging');
        }
      });

      if (anyMoving) {
        rafId = requestAnimationFrame(stepPhysics);
      } else {
        angle = 0;
        velocity = 0;
        swing.style.transform = '';
        anchor.classList.remove('keychain-dragging');
        rafId = null;
      }
    }

    function ensureAnimating(includeCharms = true) {
      anchor.classList.add('keychain-dragging');
      if (includeCharms) {
        charmControllers.forEach((c) => c.el.classList.add('keychain-dragging'));
      }
      if (!rafId) rafId = requestAnimationFrame(stepPhysics);
    }

    function nudgeAllCharms(baseImpulse) {
      charmControllers.forEach((c, idx) => {
        const sign = idx % 2 === 0 ? 1 : -0.82;
        c.velocity += baseImpulse * sign;
        c.el.classList.add('keychain-dragging');
      });
    }

    function mountDecorCharms(charmList) {
      if (!decorLayer) return;
      decorLayer.innerHTML = '';
      charmControllers.length = 0;
      const swayPaused = !Store.getSettings().keychainSway;

      charmList.forEach((charm, idx) => {
        const slot = DANGLING_SLOTS[idx % DANGLING_SLOTS.length];
        const extraTier = Math.floor(idx / DANGLING_SLOTS.length);
        const isJpg = isJpgCharmPath(charm.src);

        const itemEl = document.createElement('div');
        itemEl.className = `keychain-decor-item keychain-decor-sway-ambient outline-none focus:outline-none focus-visible:outline-none${isJpg ? ' charm-is-jpg' : ''}${swayPaused ? ' keychain-paused' : ''}`;
        itemEl.setAttribute('role', 'button');
        itemEl.setAttribute('tabindex', '-1');
        itemEl.setAttribute('aria-label', `Ayunkan charm ${charm.label || 'dekoratif'}`);
        itemEl.style.setProperty('--charm-left', `${slot.left}px`);
        itemEl.style.setProperty('--charm-top', `${slot.top}px`);
        itemEl.style.setProperty('--charm-width', `${slot.width}px`);
        itemEl.style.setProperty('--charm-origin', slot.origin || 'top center');
        itemEl.style.setProperty('--charm-left-sm', `${slot.leftSm}px`);
        itemEl.style.setProperty('--charm-top-sm', `${slot.topSm}px`);
        itemEl.style.setProperty('--charm-width-sm', `${slot.widthSm}px`);
        itemEl.style.setProperty('--charm-origin-sm', slot.originSm || 'top center');
        itemEl.style.setProperty('--charm-z', String(slot.z));
        itemEl.style.setProperty('--charm-base-rot', `${slot.baseRot + extraTier * 10}deg`);
        itemEl.style.setProperty('--charm-amp', `${slot.amp}deg`);
        itemEl.style.setProperty('--charm-dur', `${slot.dur}s`);
        itemEl.style.setProperty('--charm-delay', `${slot.delay}s`);

        const swingEl = document.createElement('div');
        swingEl.className = 'keychain-decor-swing outline-none focus:outline-none';

        const imgEl = document.createElement('img');
        imgEl.className = 'keychain-decor-img outline-none focus:outline-none';
        imgEl.src = charm.src;
        imgEl.alt = charm.label || 'Charm keychain dekoratif';
        imgEl.draggable = false;
        imgEl.addEventListener('error', () => {
          itemEl.hidden = true;
        }, { once: true });

        swingEl.appendChild(imgEl);
        itemEl.appendChild(swingEl);
        decorLayer.appendChild(itemEl);

        const ctrl = {
          el: itemEl,
          swingEl,
          angle: 0,
          velocity: 0,
          spring: slot.spring,
          damping: slot.damping,
          dragging: false,
          startX: 0,
          startY: 0,
          dragDist: 0
        };
        charmControllers.push(ctrl);

        itemEl.addEventListener('pointerenter', (e) => {
          if (ctrl.dragging) return;
          const rect = itemEl.getBoundingClientRect();
          const side = e.clientX < rect.left + rect.width / 2 ? 1 : -1;
          ctrl.velocity += side * 4.4;
          velocity += side * 0.9;
          ctrl.el.classList.add('keychain-dragging');
          ensureAnimating(false);
        });

        itemEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          ctrl.dragging = true;
          ctrl.dragDist = 0;
          ctrl.startX = e.clientX;
          ctrl.startY = e.clientY;
          ctrl.el.classList.add('keychain-dragging');
          ensureAnimating(false);
          try { itemEl.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        });

        itemEl.addEventListener('pointermove', (e) => {
          if (!ctrl.dragging) return;
          const dx = e.clientX - ctrl.startX;
          const dy = e.clientY - ctrl.startY;
          ctrl.dragDist = Math.hypot(dx, dy);
          const targetAngle = Math.max(-38, Math.min(38, -dx * 0.48));
          ctrl.velocity = (targetAngle - ctrl.angle) * 0.5;
          ctrl.angle = targetAngle;
          ctrl.swingEl.style.transform = `rotate(${ctrl.angle.toFixed(2)}deg)`;
        });

        const endCharmDrag = (e) => {
          if (!ctrl.dragging) return;
          ctrl.dragging = false;
          if (e && typeof e.pointerId === 'number') {
            try { itemEl.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
          }
          if (ctrl.dragDist < 8) {
            const dir = ctrl.angle >= 0 ? -1 : 1;
            ctrl.velocity += dir * 6.8;
            velocity += dir * 1.4;
          }
          ensureAnimating(false);
        };

        itemEl.addEventListener('pointerup', endCharmDrag);
        itemEl.addEventListener('pointercancel', endCharmDrag);
      });
    }

    async function loadAllDecorCharms() {
      let list = (Store.DEFAULT_DECOR_CHARMS || []).map((c) => ({ ...c }));

      // Auto-discover all decorative charm images currently in ./keychain/ (excluding IMG_* gallery photos)
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        try {
          const resp = await fetch('./keychain/', { cache: 'no-cache' });
          if (resp.ok) {
            const htmlText = await resp.text();
            const matches = [...htmlText.matchAll(/href=["']([^"']+\.(?:png|jpe?g|webp|svg))["']/gi)];
            const liveByLower = new Map();
            matches.forEach((m) => {
              const rawName = m[1].split('/').pop();
              if (!rawName) return;
              const decodedName = decodeURIComponent(rawName);
              if (/^IMG_\d+\./i.test(decodedName)) return;
              const url = `./keychain/${encodeURIComponent(decodedName)}`;
              liveByLower.set(decodedName.toLowerCase(), {
                src: url,
                label: decodedName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
              });
            });

            if (liveByLower.size > 0) {
              // Keep preferred ordering from DEFAULT_DECOR_CHARMS for existing files, then append any new files
              const ordered = [];
              const used = new Set();
              list.forEach((c) => {
                const name = decodeURIComponent(c.src.replace(/^\.\/keychain\//, '')).toLowerCase();
                if (liveByLower.has(name)) {
                  ordered.push(c);
                  used.add(name);
                }
              });
              let idx = 0;
              liveByLower.forEach((meta, key) => {
                if (!used.has(key)) {
                  ordered.push({ id: `decor_auto_${idx++}`, src: meta.src, label: meta.label });
                }
              });
              list = ordered;
            }
          }
        } catch (_) { /* keep DEFAULT_DECOR_CHARMS */ }
      }

      mountDecorCharms(list);
    }

    loadAllDecorCharms();

    anchor.addEventListener('pointerenter', (e) => {
      if (dragging) return;
      const rect = anchor.getBoundingClientRect();
      const side = e.clientX < rect.left + rect.width / 2 ? 1 : -1;
      velocity += side * 2.4;
      nudgeAllCharms(side * 3.1);
      ensureAnimating(true);
    });

    anchor.addEventListener('pointermove', (e) => {
      const rect = frame.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
      if (dragging) {
        const dx = e.clientX - pointerStartX;
        const dy = e.clientY - pointerStartY;
        dragDistance = Math.hypot(dx, dy);
        // Pulling left rotates positive
        const targetAngle = Math.max(-34, Math.min(34, -dx * 0.42));
        velocity = (targetAngle - angle) * 0.5;
        angle = targetAngle;
        updatePhotoVisuals(angle);
      } else {
        // Subtle glare follow on hover
        frame.style.setProperty('--kc-glare-x', `${(relX * 100).toFixed(1)}%`);
        frame.style.setProperty('--kc-glare-y', `${(relY * 100).toFixed(1)}%`);
      }
    });

    anchor.addEventListener('pointerdown', (e) => {
      dragging = true;
      dragDistance = 0;
      pointerStartX = e.clientX;
      pointerStartY = e.clientY;
      anchor.classList.add('keychain-dragging');
      ensureAnimating(true);
      anchor.setPointerCapture(e.pointerId);
    });

    function cyclePhotoWithBounce() {
      const kc = Store.getKeychain();
      if (!kc.photos.length) {
        renderKeychainGallery();
        openDialog('modal-keychain');
        return;
      }
      const next = Store.cycleNextKeychainPhoto();
      if (next) {
        // Playful tap sway/bounce impulse across both main photo & all dangling charms
        const dir = next.index % 2 === 0 ? 1 : -1;
        velocity += dir * 6.2;
        nudgeAllCharms(-dir * 5.2);
        ensureAnimating(true);
        renderKeychainCharm({ animate: true });
      }
    }

    anchor.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      try { anchor.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      if (dragDistance < 8) {
        // Direct click on keychain cycles to the next photo smoothly
        cyclePhotoWithBounce();
      }
      ensureAnimating();
    });

    anchor.addEventListener('pointercancel', () => {
      dragging = false;
      ensureAnimating();
    });

    anchor.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        cyclePhotoWithBounce();
      }
    });

    // Dedicated Gallery / Manage Photos button beneath the keychain
    const openGalleryBtn = $('btn-open-keychain-gallery');
    if (openGalleryBtn) {
      openGalleryBtn.addEventListener('click', () => {
        renderKeychainGallery();
        openDialog('modal-keychain');
      });
    }

    // Restore deleted default folder photos button inside modal
    const restoreBtn = $('btn-restore-folder-photos');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', () => {
        const res = Store.restoreDefaultKeychainPhotos();
        renderKeychainCharm();
        renderKeychainGallery();
        Toast.show(
          res.added > 0
            ? `${res.added} foto folder keychain berhasil dipulihkan! 🌸`
            : 'Semua foto folder keychain sudah ada di galeri.',
          { tone: 'sage', allowOverModal: true }
        );
      });
    }

    // Upload form inside Keychain Gallery modal
    $('keychain-upload-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInp = $('keychain-file-input');
      const capInp = $('keychain-caption-input');
      const file = fileInp.files && fileInp.files[0];
      if (!file) return;
      try {
        const dataUrl = await UI.compressImageFile(file, 540, 0.82);
        const res = Store.addKeychainPhoto({ dataUrl, caption: capInp.value });
        if (!res.ok) {
          Toast.show(
            res.quotaExceeded
              ? 'Penyimpanan lokal penuh. Hapus beberapa foto lama dulu ya 🌷'
              : 'Gagal menyimpan foto.',
            { icon: '⚠️', tone: 'error', allowOverModal: true }
          );
          return;
        }
        fileInp.value = '';
        capInp.value = '';
        renderKeychainCharm();
        renderKeychainGallery();
        Toast.show('Foto baru berhasil digantung di keychain! 📸', { tone: 'sage', allowOverModal: true });
      } catch (err) {
        Toast.show(err.message || 'Gagal memproses gambar.', { icon: '⚠️', tone: 'error', allowOverModal: true });
      }
    });
  }

  /* --------------------------------------------------------------------------
   * Shared Date Context & Render Coordinator
   * ------------------------------------------------------------------------ */
  function renderDateContext() {
    $('active-date-label').textContent = formatDateID(appState.selectedDate);
    $('quick-date-picker').value = appState.selectedDate;
    const shortLabel = formatDateID(appState.selectedDate, { withDay: false, short: true });
    const moneyDate = $('money-form-date-label');
    if (moneyDate) moneyDate.textContent = shortLabel;
  }

  function renderAllDateBound() {
    renderHomeSummaries();
    if (appState.activeTab === 'home') renderHome();
    if (appState.activeTab === 'journal') renderJournalAndNotes();
    if (appState.activeTab === 'money') renderMoney();
    if (appState.activeTab === 'ibadah') renderIbadah();
    if (appState.activeTab === 'career') renderCareer();
    if (appState.activeTab === 'thesis') renderThesis();
    if (appState.activeTab === 'reading') renderReading();
  }

  /* --------------------------------------------------------------------------
   * Panel 1: BERANDA
   * ------------------------------------------------------------------------ */
  function renderHomeSummaries() {
    const day = Store.getDay(appState.selectedDate);
    const donePrayers = Store.CORE_PRAYERS.filter((p) => day.ibadahChecks?.[p.id]).length;
    $('home-summary-prayer').textContent = `${donePrayers}/5`;

    const goals = Store.getState().goals;
    const avgGoal = goals.length
      ? Math.round(goals.reduce((s, g) => s + (g.done ? 100 : (g.progress || 0)), 0) / goals.length)
      : 0;
    $('home-summary-goals').textContent = `${avgGoal}%`;

    const ym = appState.selectedDate.slice(0, 7);
    const monthTx = Store.getState().transactions.filter((t) => t.date && t.date.startsWith(ym));
    const totalIn = monthTx.filter((t) => t.type === 'in').reduce((s, t) => s + t.amount, 0);
    const totalOut = monthTx.filter((t) => t.type === 'out').reduce((s, t) => s + t.amount, 0);
    $('home-summary-balance').textContent = formatRupiah(totalIn - totalOut);
  }

  function renderMainCalendar() {
    const month = appState.mainCalMonth;
    $('main-cal-month-label').textContent = `${UI.MONTHS_ID[month]} 2027`;
    $('main-cal-prev').disabled = month <= 0;
    $('main-cal-next').disabled = month >= 11;

    const cells = UI.buildMonthMatrix(2027, month);
    const grid = $('main-cal-grid');
    grid.innerHTML = cells.map((cell) => {
      if (!cell.inMonth) {
        return `<div class="cal-day cal-day-muted text-xs text-ink-muted" aria-hidden="true">${cell.day}</div>`;
      }
      const isSelected = cell.dateKey === appState.selectedDate;
      const act = Store.hasDayActivity(cell.dateKey);
      const dots = [];
      if (act.agenda) dots.push('<span class="cal-dot bg-[#BD6F7F]" title="Ada agenda"></span>');
      if (act.mood) dots.push('<span class="cal-dot bg-[#7FA07C]" title="Ada mood"></span>');
      if (act.journal) dots.push('<span class="cal-dot bg-[#CFAF7E]" title="Ada jurnal"></span>');
      return `
        <button
          type="button"
          data-main-date="${cell.dateKey}"
          aria-pressed="${isSelected}"
          aria-label="${formatDateID(cell.dateKey)}"
          class="cal-day text-xs sm:text-sm font-medium ${isSelected ? 'cal-day-selected' : 'text-ink'}"
        >
          <span>${cell.day}</span>
          <span class="cal-dots">${dots.join('')}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-main-date]').forEach((btn) => {
      btn.addEventListener('click', () => setSelectedDate(btn.dataset.mainDate));
    });
  }

  function renderMoodTracker() {
    const day = Store.getDay(appState.selectedDate);
    const grid = $('mood-grid');
    const pill = $('mood-saved-pill');
    const activeMoodObj = UI.MOODS.find((m) => m.id === day.mood);
    pill.textContent = activeMoodObj ? `${activeMoodObj.emoji} ${activeMoodObj.label}` : '';

    grid.innerHTML = UI.MOODS.map((m) => {
      const selected = day.mood === m.id;
      return `
        <button
          type="button"
          data-mood-id="${m.id}"
          aria-pressed="${selected}"
          class="mood-chip rounded-2xl py-2.5 px-2 flex flex-col items-center gap-1 text-center"
        >
          <span class="text-2xl leading-none" aria-hidden="true">${m.emoji}</span>
          <span class="text-[0.72rem] font-semibold text-ink">${m.label}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-mood-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMood = day.mood === btn.dataset.moodId ? '' : btn.dataset.moodId;
        Store.updateDayFields(appState.selectedDate, { mood: nextMood });
        renderMoodTracker();
        renderMainCalendar();
        if (nextMood) {
          const obj = UI.MOODS.find((m) => m.id === nextMood);
          Toast.show(`Mood hari ini dicatat: ${obj.label} ${obj.emoji}`, { icon: '💗' });
          if (nextMood === 'senang' || nextMood === 'bersemangat' || nextMood === 'tenang') {
            CatMascot.reactHappy();
          } else if (nextMood === 'sedih' || nextMood === 'lelah') {
            CatMascot.reactEncourage('Meow~ Istirahat sebentar ya, kamu udah hebat hari ini 🤍🐾');
          }
        }
      });
    });
  }

  function renderAgendas() {
    const day = Store.getDay(appState.selectedDate);
    const list = $('agenda-list');
    const badge = $('agenda-count-badge');
    const items = day.agendas || [];
    badge.textContent = `${items.length} agenda`;

    if (!items.length) {
      list.innerHTML = `
        <li class="text-center py-5 px-3 rounded-xl border border-dashed border-rosecoq/50 bg-rosecoq-soft/20 text-xs text-ink-muted">
          Belum ada agenda pada tanggal ini. Tambahkan rencana kecilmu di atas ya 🌷
        </li>
      `;
      return;
    }

    list.innerHTML = items.map((ag) => `
      <li class="flex items-center gap-2.5 p-2.5 rounded-xl bg-ivory/90 border border-rosecoq/40">
        <input type="checkbox" class="coquette-check coquette-check-pink" data-toggle-agenda="${ag.id}" ${ag.done ? 'checked' : ''} aria-label="Tandai ${escapeHtml(ag.title)} selesai" />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium ${ag.done ? 'line-through text-ink-muted' : 'text-ink'} break-words">${escapeHtml(ag.title)}</p>
          ${ag.time ? `<span class="text-[0.68rem] font-semibold text-rosecoq-deep">🕒 ${escapeHtml(ag.time)}</span>` : ''}
        </div>
        <button type="button" data-delete-agenda="${ag.id}" aria-label="Hapus agenda ${escapeHtml(ag.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition shrink-0">✕</button>
      </li>
    `).join('');

    list.querySelectorAll('[data-toggle-agenda]').forEach((chk) => {
      chk.addEventListener('change', () => {
        Store.toggleAgenda(appState.selectedDate, chk.dataset.toggleAgenda);
        renderAgendas();
        if (chk.checked) CatMascot.reactHappy();
      });
    });

    list.querySelectorAll('[data-delete-agenda]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteAgenda(appState.selectedDate, btn.dataset.deleteAgenda);
        renderAgendas();
        renderMainCalendar();
        Toast.show('Agenda dihapus.', { icon: '🍃' });
      });
    });
  }

  function renderHabits() {
    const habits = Store.getState().habits;
    const day = Store.getDay(appState.selectedDate);
    const checks = day.habitChecks || {};
    const doneCount = habits.filter((h) => checks[h.id]).length;
    const pct = habits.length ? Math.round((doneCount / habits.length) * 100) : 0;

    $('habit-progress-text').textContent = `${doneCount}/${habits.length} selesai`;
    $('habit-progress-bar').style.width = `${pct}%`;

    const list = $('habit-list');
    if (!habits.length) {
      list.innerHTML = `
        <li class="col-span-full text-center py-5 text-xs text-ink-muted border border-dashed border-sage/55 rounded-xl bg-sage-soft/25">
          Belum ada tracker kebiasaan. Buat target harian pertamamu di atas!
        </li>
      `;
      return;
    }

    list.innerHTML = habits.map((h) => {
      const checked = Boolean(checks[h.id]);
      return `
        <li class="flex items-center gap-2.5 p-3 rounded-xl border transition ${checked ? 'bg-sage-soft/75 border-sage/60' : 'bg-ivory/85 border-rosecoq/45'}">
          <input type="checkbox" class="coquette-check" data-toggle-habit="${h.id}" ${checked ? 'checked' : ''} aria-label="Tandai ${escapeHtml(h.title)}" />
          <span class="flex-1 text-sm font-medium min-w-0 break-words ${checked ? 'line-through text-sage-deep' : 'text-ink'}">${escapeHtml(h.title)}</span>
          <button type="button" data-delete-habit="${h.id}" aria-label="Hapus kebiasaan ${escapeHtml(h.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition shrink-0">✕</button>
        </li>
      `;
    }).join('');

    list.querySelectorAll('[data-toggle-habit]').forEach((chk) => {
      chk.addEventListener('change', () => {
        Store.toggleHabit(appState.selectedDate, chk.dataset.toggleHabit);
        renderHabits();
        Toast.show('Progres tracker harian diperbarui 🌿', { tone: 'sage' });
        if (chk.checked) CatMascot.reactHappy();
      });
    });

    list.querySelectorAll('[data-delete-habit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteHabit(btn.dataset.deleteHabit);
        renderHabits();
        Toast.show('Kebiasaan dihapus dari daftar.', { icon: '🍃' });
      });
    });
  }

  function renderHome() {
    renderKeychainCharm();
    renderMainCalendar();
    renderMoodTracker();
    renderAgendas();
    renderHabits();
    renderHomeSummaries();
  }

  /* --------------------------------------------------------------------------
   * Panel 2: JURNAL, DUAL NOTES & INTERACTIVE CORKBOARD
   * ------------------------------------------------------------------------ */
  function renderJournalAndNotes() {
    const day = Store.getDay(appState.selectedDate);
    $('journal-day-input').value = day.journalDay || '';
    $('journal-insight-input').value = day.journalInsight || '';
    $('notes-self-input').value = day.notesSelf || '';
    $('notes-other-input').value = day.notesOther || '';
    renderCorkboard();
  }

  function getCorkboardBounds(surface, itemEl) {
    const padLeft = 10;
    const padTop = 16;   // keeps top pushpin strictly inside wooden frame
    const padRight = 28; // keeps clear of vertical white lace trim on right edge
    const padBottom = 12;
    const surfaceW = surface.clientWidth || 640;
    const surfaceH = surface.clientHeight || 420;
    const itemW = itemEl.offsetWidth || 150;
    const itemH = itemEl.offsetHeight || 150;
    const minX = padLeft;
    const maxX = Math.max(minX, surfaceW - itemW - padRight);
    const minY = padTop;
    const maxY = Math.max(minY, surfaceH - itemH - padBottom);
    return { minX, maxX, minY, maxY };
  }

  function positionCorkItemFromPct(el, surface, xPct, yPct) {
    const { minX, maxX, minY, maxY } = getCorkboardBounds(surface, el);
    const clampedXPct = Math.min(1, Math.max(0, Number(xPct) || 0));
    const clampedYPct = Math.min(1, Math.max(0, Number(yPct) || 0));
    const left = minX + clampedXPct * (maxX - minX);
    const top = minY + clampedYPct * (maxY - minY);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function isJpgStickerUrl(url) {
    const s = String(url || '').trim().toLowerCase();
    return s.startsWith('data:image/jpeg') || s.startsWith('data:image/jpg') || /\.(?:jpe?g)(?:[?#].*)?$/.test(s);
  }

  function renderCorkboard() {
    const surface = $('corkboard-surface');
    const layer = $('corkboard-items-layer');
    if (!surface || !layer) return;

    const items = Store.getCorkboard().items || [];
    layer.innerHTML = '';

    if (!items.length) {
      layer.innerHTML = `
        <div class="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div class="px-5 py-3 rounded-2xl bg-ivory/80 border border-rosecoq/50 text-center shadow-sm">
            <p class="font-hand text-2xl text-ink">papan jurnal masih kosong 📌</p>
            <p class="text-xs text-ink-muted mt-0.5">Klik "+ Catatan Pin" atau "+ Tambah Foto" untuk mulai menghias papanmu.</p>
          </div>
        </div>
      `;
      return;
    }

    let topZ = 10 + items.length;

    items.forEach((item, idx) => {
      const el = document.createElement('div');
      const isJpg = item.type === 'sticker' && isJpgStickerUrl(item.dataUrl);
      el.className = item.type === 'sticker'
        ? `cork-item cork-item-sticker${isJpg ? ' cork-sticker-jpg' : ''}`
        : 'cork-item';
      el.dataset.corkId = item.id;
      el.style.zIndex = String(10 + idx);
      el.style.transform = `rotate(${Number(item.rotate || 0)}deg)`;
      el.setAttribute('aria-label', item.type === 'photo'
        ? `Foto pin: ${item.caption || 'Foto polaroid'}`
        : item.type === 'sticker'
          ? `Stiker: ${item.caption || 'Stiker papan jurnal'}`
          : `Catatan pin: ${item.text || ''}`
      );

      const pinColor = escapeHtml(item.pinColor || '#D97B8E');
      const pinHtml = `<span class="cork-pin" style="background: radial-gradient(circle at 35% 30%, #ffffff 0%, ${pinColor} 45%, ${pinColor} 100%);" aria-hidden="true"></span>`;
      const deleteHtml = `<button type="button" class="cork-item-delete" data-cork-delete="${item.id}" aria-label="Hapus item dari papan" title="Hapus">✕</button>`;

      if (item.type === 'photo') {
        el.innerHTML = `
          ${pinHtml}
          ${deleteHtml}
          <div class="cork-polaroid">
            <div class="cork-polaroid-img">
              <img src="${escapeHtml(item.dataUrl)}" alt="${escapeHtml(item.caption || 'Foto papan jurnal')}" draggable="false" />
            </div>
            <input
              type="text"
              class="font-hand text-[0.98rem] leading-tight text-center text-ink mt-1.5 px-1 w-full bg-transparent border-0 border-b border-transparent focus:border-rosecoq/65 focus:outline-none truncate"
              value="${escapeHtml(item.caption || '')}"
              placeholder="tulis caption ♡"
              maxlength="48"
              data-cork-caption="${item.id}"
              aria-label="Caption foto polaroid"
            />
          </div>
        `;
      } else if (item.type === 'sticker') {
        el.innerHTML = `
          ${deleteHtml}
          <div class="cork-sticker-wrap">
            <img src="${escapeHtml(item.dataUrl)}" alt="${escapeHtml(item.caption || 'Stiker papan jurnal')}" draggable="false" />
          </div>
        `;
      } else {
        const paper = ['cream', 'pink', 'sage', 'blue'].includes(item.paperColor) ? item.paperColor : 'cream';
        el.innerHTML = `
          ${pinHtml}
          ${deleteHtml}
          <div class="cork-note cork-note-${paper}">
            <p class="font-hand text-[1.12rem] leading-snug break-words">${escapeHtml(item.text)}</p>
          </div>
        `;
      }

      layer.appendChild(el);

      // Position strictly inside wooden frame bounds (also re-position once image loads)
      positionCorkItemFromPct(el, surface, item.xPct, item.yPct);
      const photoImg = el.querySelector('img');
      if (photoImg) {
        photoImg.addEventListener('load', () => {
          positionCorkItemFromPct(el, surface, item.xPct, item.yPct);
        }, { once: true });
      }

      // Delete button handler (never triggers drag)
      const delBtn = el.querySelector('[data-cork-delete]');
      if (delBtn) {
        delBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          Store.deleteCorkItem(item.id);
          renderCorkboard();
          Toast.show('Item dihapus dari papan jurnal.', { icon: '🍃' });
        });
      }

      // Inline caption editing on polaroid photos
      const capInput = el.querySelector('[data-cork-caption]');
      if (capInput) {
        capInput.addEventListener('pointerdown', (e) => e.stopPropagation());
        const saveCap = () => {
          const clean = capInput.value.trim().slice(0, 48);
          if (clean !== (item.caption || '')) {
            Store.updateCorkItem(item.id, { caption: clean });
            item.caption = clean;
          }
        };
        capInput.addEventListener('blur', saveCap);
        capInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            capInput.blur();
            Toast.show('Caption foto disimpan 📌', { tone: 'sage' });
          }
        });
      }

      // Drag & Drop using Pointer Events (mouse + touch) with strict boundary clamping
      let dragging = false;
      let startClientX = 0;
      let startClientY = 0;
      let origLeft = 0;
      let origTop = 0;
      let bounds = null;
      let moved = false;

      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, input, textarea')) return;
        e.preventDefault();
        // Mark touched/clicked sticker active so delete button is easy to tap on touch screens
        layer.querySelectorAll('.cork-sticker-active').forEach((node) => {
          if (node !== el) node.classList.remove('cork-sticker-active');
        });
        if (item.type === 'sticker') {
          el.classList.add('cork-sticker-active');
        }
        dragging = true;
        moved = false;
        topZ += 1;
        el.style.zIndex = String(topZ);
        el.classList.add('cork-dragging');

        bounds = getCorkboardBounds(surface, el);
        origLeft = parseFloat(el.style.left) || bounds.minX;
        origTop = parseFloat(el.style.top) || bounds.minY;
        startClientX = e.clientX;
        startClientY = e.clientY;
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      });

      el.addEventListener('pointermove', (e) => {
        if (!dragging || !bounds) return;
        const dx = e.clientX - startClientX;
        const dy = e.clientY - startClientY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
        const nextLeft = Math.min(bounds.maxX, Math.max(bounds.minX, origLeft + dx));
        const nextTop = Math.min(bounds.maxY, Math.max(bounds.minY, origTop + dy));
        el.style.left = `${Math.round(nextLeft)}px`;
        el.style.top = `${Math.round(nextTop)}px`;
      });

      const finishDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        el.classList.remove('cork-dragging');
        if (e && typeof e.pointerId === 'number') {
          try { el.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        }
        const b = getCorkboardBounds(surface, el);
        const curLeft = Math.min(b.maxX, Math.max(b.minX, parseFloat(el.style.left) || b.minX));
        const curTop = Math.min(b.maxY, Math.max(b.minY, parseFloat(el.style.top) || b.minY));
        el.style.left = `${Math.round(curLeft)}px`;
        el.style.top = `${Math.round(curTop)}px`;
        const xPct = b.maxX > b.minX ? (curLeft - b.minX) / (b.maxX - b.minX) : 0;
        const yPct = b.maxY > b.minY ? (curTop - b.minY) / (b.maxY - b.minY) : 0;
        if (moved) {
          Store.updateCorkItem(item.id, {
            xPct: Number(xPct.toFixed(4)),
            yPct: Number(yPct.toFixed(4))
          });
          Store.bringCorkItemToFront(item.id);
        }
      };

      el.addEventListener('pointerup', finishDrag);
      el.addEventListener('pointercancel', finishDrag);
    });
  }

  function repositionCorkboardOnResize() {
    const panel = $('panel-journal');
    const surface = $('corkboard-surface');
    const layer = $('corkboard-items-layer');
    if (!panel || panel.hidden || !surface || !layer) return;
    const items = Store.getCorkboard().items || [];
    const byId = new Map(items.map((i) => [i.id, i]));
    layer.querySelectorAll('.cork-item').forEach((el) => {
      const item = byId.get(el.dataset.corkId);
      if (item) positionCorkItemFromPct(el, surface, item.xPct, item.yPct);
    });
  }

  async function discoverLocalStickers() {
    if (Array.isArray(appState.localStickersCache)) {
      return appState.localStickersCache;
    }
    const baseList = (Store.DEFAULT_LOCAL_STICKERS || []).map((s) => ({ ...s }));
    const seen = new Set(baseList.map((s) => s.dataUrl.toLowerCase()));

    // When served via local HTTP server, auto-discover any extra .jpg/.jpeg/.png files in ./stickers/
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      try {
        const resp = await fetch('./stickers/', { cache: 'no-cache' });
        if (resp.ok) {
          const htmlText = await resp.text();
          const hrefMatches = [...htmlText.matchAll(/href=["']([^"']+\.(?:png|jpe?g))["']/gi)];
          hrefMatches.forEach((m, i) => {
            const rawHref = decodeURIComponent(m[1]).replace(/^\.?\//, '');
            const filename = rawHref.split('/').pop();
            if (!filename) return;
            const url = `./stickers/${filename}`;
            if (seen.has(url.toLowerCase())) return;
            seen.add(url.toLowerCase());
            const prettyLabel = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
            baseList.push({
              id: `dir_st_${i}_${filename}`,
              dataUrl: url,
              label: prettyLabel,
              source: 'folder'
            });
          });
        }
      } catch (_) { /* Fallback silently to DEFAULT_LOCAL_STICKERS */ }
    }

    appState.localStickersCache = baseList;
    return baseList;
  }

  function stampStickerOnBoard(dataUrl, label = 'Stiker') {
    const xPct = Number((0.10 + Math.random() * 0.72).toFixed(3));
    const yPct = Number((0.10 + Math.random() * 0.68).toFixed(3));
    const rotate = Number((Math.random() * 14 - 7).toFixed(1));
    const res = Store.addCorkItem({
      type: 'sticker',
      dataUrl,
      caption: label,
      xPct,
      yPct,
      rotate
    });
    if (!res.ok) {
      Toast.show(
        res.quotaExceeded
          ? 'Memori lokal penuh. Hapus beberapa item lama dulu ya 🌷'
          : 'Gagal menempelkan stiker ke papan.',
        { icon: '⚠️', tone: 'error', allowOverModal: true }
      );
      return false;
    }
    closeDialog('modal-cork-sticker');
    renderCorkboard();
    Toast.show(`Stiker "${label || 'lucu'}" ditempel ke papan! ✨`, { tone: 'sage' });
    return true;
  }

  async function renderStickerModal() {
    const localGrid = $('cork-local-stickers-grid');
    const customSection = $('cork-custom-stickers-section');
    const customGrid = $('cork-custom-stickers-grid');
    if (!localGrid) return;

    const localStickers = await discoverLocalStickers();
    localGrid.innerHTML = localStickers.map((st, idx) => `
      <button
        type="button"
        data-pick-local-sticker="${idx}"
        class="sticker-picker-tile text-center"
        title="Tempel stiker ${escapeHtml(st.label)}"
      >
        <div class="sticker-picker-thumb">
          <img src="${escapeHtml(st.dataUrl)}" alt="${escapeHtml(st.label)}" class="${isJpgStickerUrl(st.dataUrl) ? 'sticker-img-jpg' : ''}" loading="lazy" />
        </div>
        <span class="text-[0.68rem] font-semibold text-ink truncate w-full">${escapeHtml(st.label)}</span>
      </button>
    `).join('');

    localGrid.querySelectorAll('[data-pick-local-sticker]').forEach((btn) => {
      const idx = Number(btn.dataset.pickLocalSticker);
      const st = localStickers[idx];
      const img = btn.querySelector('img');
      if (img) {
        img.addEventListener('error', () => {
          btn.hidden = true;
        }, { once: true });
      }
      btn.addEventListener('click', () => {
        if (st) stampStickerOnBoard(st.dataUrl, st.label);
      });
    });

    if (customSection && customGrid) {
      const customStickers = Store.getCustomStickers();
      customSection.hidden = customStickers.length === 0;
      customGrid.innerHTML = customStickers.map((st) => `
        <div class="relative">
          <button
            type="button"
            data-pick-custom-sticker="${st.id}"
            class="sticker-picker-tile text-center w-full"
            title="Tempel stiker ${escapeHtml(st.label)}"
          >
            <div class="sticker-picker-thumb">
              <img src="${escapeHtml(st.dataUrl)}" alt="${escapeHtml(st.label)}" class="${isJpgStickerUrl(st.dataUrl) ? 'sticker-img-jpg' : ''}" loading="lazy" />
            </div>
            <span class="text-[0.68rem] font-semibold text-ink truncate w-full">${escapeHtml(st.label)}</span>
          </button>
          <button
            type="button"
            data-delete-custom-sticker="${st.id}"
            aria-label="Hapus stiker ${escapeHtml(st.label)} dari koleksi"
            title="Hapus dari koleksi"
            class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-ivory border border-rosecoq/70 text-[#8E3F50] text-[0.62rem] font-bold flex items-center justify-center shadow hover:bg-rosecoq-soft transition"
          >✕</button>
        </div>
      `).join('');

      customGrid.querySelectorAll('[data-pick-custom-sticker]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const st = Store.getCustomStickers().find((x) => x.id === btn.dataset.pickCustomSticker);
          if (st) stampStickerOnBoard(st.dataUrl, st.label);
        });
      });

      customGrid.querySelectorAll('[data-delete-custom-sticker]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          Store.deleteCustomSticker(btn.dataset.deleteCustomSticker);
          renderStickerModal();
          Toast.show('Stiker dihapus dari koleksi.', { icon: '🍃', allowOverModal: true });
        });
      });
    }
  }

  function bindAutoSaveTextarea(elementId, fieldKey, label) {
    const el = $(elementId);
    if (!el) return;
    const saveNow = (showToast = true) => {
      const current = Store.getDay(appState.selectedDate)[fieldKey] || '';
      if (current === el.value) return;
      Store.updateDayFields(appState.selectedDate, { [fieldKey]: el.value });
      if (fieldKey === 'journalDay' || fieldKey === 'journalInsight') {
        renderMainCalendar();
      }
      if (showToast) {
        Toast.show(`${label} tersimpan otomatis`, { icon: '💌', tone: 'sage' });
      }
    };
    const debounced = debounce(() => saveNow(true), 700);
    el.addEventListener('input', debounced);
    el.addEventListener('blur', () => saveNow(false));
  }

  /* --------------------------------------------------------------------------
   * Panel 3: MONEY MANAGEMENT
   * ------------------------------------------------------------------------ */
  function renderMoney() {
    const isDay = appState.moneyFilter === 'day';
    const dayBtn = $('money-filter-day');
    const monthBtn = $('money-filter-month');
    dayBtn.setAttribute('aria-pressed', String(isDay));
    monthBtn.setAttribute('aria-pressed', String(!isDay));
    dayBtn.className = `px-4 py-1.5 rounded-full text-xs font-bold transition ${isDay ? 'bg-rosecoq/75 text-[#4A2D33] shadow-sm' : 'text-ink-muted hover:text-ink'}`;
    monthBtn.className = `px-4 py-1.5 rounded-full text-xs font-bold transition ${!isDay ? 'bg-sage/75 text-[#273726] shadow-sm' : 'text-ink-muted hover:text-ink'}`;

    const isOut = appState.moneyTxType === 'out';
    $('tx-type-out').setAttribute('aria-pressed', String(isOut));
    $('tx-type-in').setAttribute('aria-pressed', String(!isOut));
    $('tx-type-out').className = `py-2 rounded-xl border text-xs font-bold transition ${isOut ? 'bg-rosecoq-soft border-rosecoq-deep text-[#7D3646] shadow-sm' : 'bg-ivory border-rosecoq/45 text-ink-muted'}`;
    $('tx-type-in').className = `py-2 rounded-xl border text-xs font-bold transition ${!isOut ? 'bg-sage-soft border-sage-deep text-[#2F4A2E] shadow-sm' : 'bg-ivory border-rosecoq/45 text-ink-muted'}`;

    const monthPrefix = appState.selectedDate.slice(0, 7);
    const monthLabel = `Bulan ${UI.MONTHS_ID[parseDateKey(appState.selectedDate).getMonth()]} 2027`;
    const periodLabel = isDay ? formatDateID(appState.selectedDate, { withDay: false }) : monthLabel;

    const filtered = Store.getState().transactions
      .filter((t) => (isDay ? t.date === appState.selectedDate : (t.date || '').startsWith(monthPrefix)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

    const totalIn = filtered.filter((t) => t.type === 'in').reduce((s, t) => s + t.amount, 0);
    const totalOut = filtered.filter((t) => t.type === 'out').reduce((s, t) => s + t.amount, 0);
    const balance = totalIn - totalOut;

    $('money-total-in').textContent = formatRupiah(totalIn);
    $('money-total-out').textContent = formatRupiah(totalOut);
    $('money-balance').textContent = formatRupiah(balance);
    $('money-period-label-1').textContent = periodLabel;
    $('money-period-label-2').textContent = periodLabel;
    $('money-period-label-3').textContent = periodLabel;
    $('money-tx-count').textContent = `${filtered.length} transaksi`;

    const list = $('money-tx-list');
    if (!filtered.length) {
      list.innerHTML = `
        <li class="text-center py-8 px-4 rounded-2xl border border-dashed border-rosecoq/50 bg-rosecoq-soft/20 text-xs text-ink-muted">
          Belum ada catatan transaksi untuk periode ini.
        </li>
      `;
    } else {
      list.innerHTML = filtered.map((tx) => {
        const isIn = tx.type === 'in';
        return `
          <li class="flex items-center gap-3 p-3.5 rounded-2xl border ${isIn ? 'bg-[#F3F8F2]/90 border-sage/55' : 'bg-[#FDF1F3]/90 border-rosecoq/65'}">
            <div class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${isIn ? 'bg-sage-soft text-sage-deep' : 'bg-rosecoq-soft text-[#9E4F60]'}" aria-hidden="true">
              ${isIn ? '↓' : '↑'}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-bold text-ink truncate">${escapeHtml(tx.category)}</span>
                <span class="text-[0.68rem] px-2 py-0.5 rounded-full bg-ivory/80 border border-rosecoq/35 text-ink-muted">${formatDateID(tx.date, { withDay: false, short: true })}</span>
              </div>
              ${tx.note ? `<p class="text-xs text-ink-muted truncate mt-0.5">${escapeHtml(tx.note)}</p>` : ''}
            </div>
            <div class="text-right shrink-0">
              <p class="font-bold text-sm ${isIn ? 'text-[#2F4A2E]' : 'text-[#8C394B]'}">${isIn ? '+' : '-'}${formatRupiah(tx.amount)}</p>
            </div>
            <button type="button" data-delete-tx="${tx.id}" aria-label="Hapus transaksi ${escapeHtml(tx.category)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-ivory hover:text-[#944253] transition shrink-0">✕</button>
          </li>
        `;
      }).join('');

      list.querySelectorAll('[data-delete-tx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          Store.deleteTransaction(btn.dataset.deleteTx);
          renderMoney();
          renderHomeSummaries();
          Toast.show('Transaksi dihapus.', { icon: '🍃' });
        });
      });
    }

    renderDebts();
  }

  function renderDebts() {
    const isHutang = appState.debtKind !== 'piutang';
    const hutangBtn = $('debt-kind-hutang');
    const piutangBtn = $('debt-kind-piutang');
    const hintEl = $('debt-kind-hint');
    if (hutangBtn && piutangBtn) {
      hutangBtn.setAttribute('aria-pressed', String(isHutang));
      piutangBtn.setAttribute('aria-pressed', String(!isHutang));
      hutangBtn.className = `py-2 rounded-xl border text-xs font-bold transition ${isHutang ? 'bg-rosecoq-soft border-rosecoq-deep text-[#7D3646] shadow-sm' : 'bg-ivory border-rosecoq/45 text-ink-muted'}`;
      piutangBtn.className = `py-2 rounded-xl border text-xs font-bold transition ${!isHutang ? 'bg-sage-soft border-sage-deep text-[#2F4A2E] shadow-sm' : 'bg-ivory border-rosecoq/45 text-ink-muted'}`;
    }
    if (hintEl) {
      hintEl.textContent = isHutang
        ? 'Aku berhutang ke orang lain.'
        : 'Orang lain berhutang ke aku.';
    }

    const debts = Store.getDebts();
    const unpaidHutang = debts.filter((d) => d.kind !== 'piutang' && !d.paid).reduce((s, d) => s + d.amount, 0);
    const unpaidPiutang = debts.filter((d) => d.kind === 'piutang' && !d.paid).reduce((s, d) => s + d.amount, 0);
    const unpaidCount = debts.filter((d) => !d.paid).length;
    const paidCount = debts.length - unpaidCount;

    const totalHutangEl = $('debt-total-hutang');
    const totalPiutangEl = $('debt-total-piutang');
    const countEl = $('debt-count');
    if (totalHutangEl) totalHutangEl.textContent = formatRupiah(unpaidHutang);
    if (totalPiutangEl) totalPiutangEl.textContent = formatRupiah(unpaidPiutang);
    if (countEl) {
      countEl.textContent = `${debts.length} catatan (${unpaidCount} belum lunas)`;
    }

    // Filter chips
    const filterBar = $('debt-filter-bar');
    if (filterBar) {
      const filters = [
        { id: 'all', label: `Semua (${debts.length})` },
        { id: 'unpaid', label: `Belum Lunas (${unpaidCount})` },
        { id: 'paid', label: `Lunas (${paidCount})` }
      ];
      filterBar.innerHTML = filters.map((f) => {
        const active = appState.debtFilter === f.id;
        return `
          <button
            type="button"
            data-debt-filter="${f.id}"
            class="px-3 py-1 rounded-full text-[0.72rem] font-semibold border transition ${active ? 'bg-sage/75 text-[#273726] border-sage-deep/45 shadow-sm' : 'bg-ivory/80 text-ink-muted border-rosecoq/45 hover:bg-rosecoq-soft/50'}"
          >
            ${escapeHtml(f.label)}
          </button>
        `;
      }).join('');

      filterBar.querySelectorAll('[data-debt-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          appState.debtFilter = btn.dataset.debtFilter;
          renderDebts();
        });
      });
    }

    const filtered = debts
      .filter((d) => {
        if (appState.debtFilter === 'unpaid') return !d.paid;
        if (appState.debtFilter === 'paid') return d.paid;
        return true;
      })
      .sort((a, b) => Number(a.paid) - Number(b.paid) || (b.createdAt || '').localeCompare(a.createdAt || ''));

    const list = $('debt-list');
    if (!list) return;

    if (!filtered.length) {
      list.innerHTML = `
        <li class="text-center py-8 px-4 rounded-2xl border border-dashed border-rosecoq/50 bg-rosecoq-soft/20 text-xs text-ink-muted">
          ${debts.length ? 'Tidak ada catatan di filter ini.' : 'Belum ada catatan hutang atau piutang. Semoga keuanganmu selalu tenang &amp; lega! 🌸'}
        </li>
      `;
      return;
    }

    list.innerHTML = filtered.map((d) => {
      const isPiutang = d.kind === 'piutang';
      const cardTone = d.paid
        ? 'bg-sage-soft/55 border-sage/55 opacity-90'
        : isPiutang
          ? 'bg-[#F3F8F2]/90 border-sage/55'
          : 'bg-[#FDF1F3]/90 border-rosecoq/65';
      const kindBadge = isPiutang
        ? '<span class="text-[0.64rem] font-bold px-2 py-0.5 rounded-full bg-sage-soft text-sage-deep border border-sage/50">Piutang</span>'
        : '<span class="text-[0.64rem] font-bold px-2 py-0.5 rounded-full bg-rosecoq-soft text-[#8A4654] border border-rosecoq/50">Hutang</span>';
      const paidBadge = d.paid
        ? '<span class="text-[0.64rem] font-bold px-2 py-0.5 rounded-full bg-[#DCE8DA] text-[#2F4A2E] border border-[#8CA88A]">✓ Lunas</span>'
        : '';
      const dueStr = d.dueDate
        ? `<span class="text-[0.66rem] px-2 py-0.5 rounded-full bg-ivory/85 border border-rosecoq/35 text-ink-muted">📅 ${formatDateID(d.dueDate, { withDay: false, short: true })}</span>`
        : '';

      return `
        <li class="flex items-start gap-3 p-3.5 rounded-2xl border transition ${cardTone}">
          <input
            type="checkbox"
            class="coquette-check mt-1"
            data-toggle-debt="${d.id}"
            ${d.paid ? 'checked' : ''}
            aria-label="Tandai catatan ${escapeHtml(d.person)} lunas"
          />
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
              ${kindBadge}
              ${paidBadge}
              ${dueStr}
            </div>
            <p class="text-sm font-bold break-words ${d.paid ? 'line-through text-sage-deep' : 'text-ink'}">${escapeHtml(d.person)}</p>
            ${d.note ? `<p class="text-xs mt-0.5 break-words ${d.paid ? 'line-through text-ink-muted/75' : 'text-ink-muted'}">${escapeHtml(d.note)}</p>` : ''}
          </div>
          <div class="text-right shrink-0">
            <p class="font-bold text-sm ${d.paid ? 'line-through text-sage-deep/80' : isPiutang ? 'text-[#2F4A2E]' : 'text-[#8C394B]'}">${formatRupiah(d.amount)}</p>
          </div>
          <button
            type="button"
            data-delete-debt="${d.id}"
            aria-label="Hapus catatan hutang ${escapeHtml(d.person)}"
            class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-ivory hover:text-[#944253] transition shrink-0"
          >✕</button>
        </li>
      `;
    }).join('');

    list.querySelectorAll('[data-toggle-debt]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const res = Store.toggleDebtPaid(chk.dataset.toggleDebt);
        renderDebts();
        if (res.debt) {
          if (res.debt.paid) CatMascot.reactHappy();
          Toast.show(
            res.debt.paid
              ? `Alhamdulillah, catatan dengan ${res.debt.person} ditandai Lunas! ✨`
              : `Catatan dengan ${res.debt.person} dikembalikan ke belum lunas.`,
            { icon: res.debt.paid ? '🌿' : '💌', tone: res.debt.paid ? 'sage' : 'default' }
          );
        }
      });
    });

    list.querySelectorAll('[data-delete-debt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteDebt(btn.dataset.deleteDebt);
        renderDebts();
        Toast.show('Catatan hutang dihapus.', { icon: '🍃' });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Panel 4: IBADAH
   * ------------------------------------------------------------------------ */
  function renderIbadah() {
    const day = Store.getDay(appState.selectedDate);
    const checks = day.ibadahChecks || {};

    // Sholat 5 Waktu
    const donePrayers = Store.CORE_PRAYERS.filter((p) => checks[p.id]).length;
    const prayerPct = Math.round((donePrayers / 5) * 100);
    $('prayer-progress-pill').textContent = `${donePrayers}/5 selesai`;
    $('prayer-progress-bar').style.width = `${prayerPct}%`;

    const prayerList = $('prayer-list');
    prayerList.innerHTML = Store.CORE_PRAYERS.map((p) => {
      const checked = Boolean(checks[p.id]);
      return `
        <li>
          <label class="flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition ${checked ? 'bg-sage-soft/85 border-sage/65' : 'bg-ivory/85 border-rosecoq/45 hover:bg-rosecoq-soft/35'}">
            <div class="flex items-center gap-3">
              <input type="checkbox" class="coquette-check" data-toggle-ibadah="${p.id}" ${checked ? 'checked' : ''} />
              <div>
                <p class="text-sm font-bold ${checked ? 'text-[#2F4A2E]' : 'text-ink'}">${p.label}</p>
                <p class="text-[0.7rem] text-ink-muted">${p.timeHint}</p>
              </div>
            </div>
            <span class="font-hand text-lg ${checked ? 'text-sage-deep' : 'text-ink-muted/60'}">${checked ? 'Alhamdulillah ✓' : 'belum'}</span>
          </label>
        </li>
      `;
    }).join('');

    // Amalan Custom
    const customList = Store.getState().customIbadah;
    const doneCustom = customList.filter((c) => checks[c.id]).length;
    $('amalan-progress-pill').textContent = `${doneCustom}/${customList.length} selesai`;

    const customEl = $('custom-ibadah-list');
    if (!customList.length) {
      customEl.innerHTML = `
        <li class="text-center py-6 px-3 rounded-2xl border border-dashed border-rosecoq/50 bg-rosecoq-soft/20 text-xs text-ink-muted">
          Tambahkan target amalanmu sendiri (misal: Tilawah, Dhuha, Sedekah).
        </li>
      `;
    } else {
      customEl.innerHTML = customList.map((c) => {
        const checked = Boolean(checks[c.id]);
        return `
          <li class="flex items-center gap-2.5 p-3 rounded-2xl border transition ${checked ? 'bg-rosecoq-soft/70 border-rosecoq-deep/45' : 'bg-ivory/85 border-rosecoq/45'}">
            <input type="checkbox" class="coquette-check coquette-check-pink" data-toggle-ibadah="${c.id}" ${checked ? 'checked' : ''} aria-label="Tandai ${escapeHtml(c.title)}" />
            <span class="flex-1 text-sm font-medium min-w-0 break-words ${checked ? 'line-through text-[#7D3646]' : 'text-ink'}">${escapeHtml(c.title)}</span>
            <button type="button" data-delete-ibadah="${c.id}" aria-label="Hapus amalan ${escapeHtml(c.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition shrink-0">✕</button>
          </li>
        `;
      }).join('');
    }

    document.querySelectorAll('[data-toggle-ibadah]').forEach((chk) => {
      chk.addEventListener('change', () => {
        Store.toggleIbadah(appState.selectedDate, chk.dataset.toggleIbadah);
        renderIbadah();
        renderHomeSummaries();
        Toast.show('Checklist ibadah diperbarui 🕌', { tone: 'sage' });
        if (chk.checked) CatMascot.reactHappy();
      });
    });

    customEl.querySelectorAll('[data-delete-ibadah]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteCustomIbadah(btn.dataset.deleteIbadah);
        renderIbadah();
        Toast.show('Amalan dihapus dari daftar.', { icon: '🍃' });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Panel 5: GOALS 2027
   * ------------------------------------------------------------------------ */
  function renderGoals() {
    const goals = Store.getState().goals;
    const doneCount = goals.filter((g) => g.done).length;
    const avgPct = goals.length
      ? Math.round(goals.reduce((s, g) => s + (g.done ? 100 : (g.progress || 0)), 0) / goals.length)
      : 0;

    $('goals-percent-label').textContent = `${avgPct}%`;
    $('goals-count-label').textContent = `${doneCount} dari ${goals.length} tercapai`;
    const circumference = 97.4;
    $('goals-ring-progress').style.strokeDashoffset = String(circumference - (circumference * avgPct) / 100);

    // Filter chips
    const filterCategories = ['Semua', ...UI.GOAL_CATEGORIES];
    const filterBar = $('goal-filter-bar');
    filterBar.innerHTML = filterCategories.map((cat) => {
      const active = appState.goalFilter === cat;
      return `
        <button type="button" data-goal-filter="${cat}" class="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${active ? 'bg-sage/75 text-[#273726] border-sage-deep/45 shadow-sm' : 'bg-ivory/80 text-ink-muted border-rosecoq/45 hover:bg-rosecoq-soft/50'}">
          ${cat}
        </button>
      `;
    }).join('');
    filterBar.querySelectorAll('[data-goal-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.goalFilter = btn.dataset.goalFilter;
        renderGoals();
      });
    });

    const filtered = appState.goalFilter === 'Semua'
      ? goals
      : goals.filter((g) => g.category === appState.goalFilter);

    const list = $('goals-list');
    if (!filtered.length) {
      list.innerHTML = `
        <li class="col-span-full coquette-card p-8 text-center text-sm text-ink-muted">
          Belum ada goal di kategori ini. Yuk tulis impianmu untuk 2027! 🌸
        </li>
      `;
      return;
    }

    list.innerHTML = filtered.map((g) => {
      const pct = g.done ? 100 : (g.progress || 0);
      return `
        <li class="coquette-card p-5 flex flex-col gap-3 ${g.done ? 'bg-sage-soft/65 border-sage/60' : ''}">
          <div class="flex items-start gap-3">
            <input type="checkbox" class="coquette-check mt-0.5" data-toggle-goal="${g.id}" ${g.done ? 'checked' : ''} aria-label="Tandai ${escapeHtml(g.title)} tercapai" />
            <div class="flex-1 min-w-0">
              <span class="inline-block text-[0.66rem] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rosecoq-soft text-[#8A4654] border border-rosecoq/40 mb-1">${escapeHtml(g.category)}</span>
              <h3 class="text-base font-bold leading-snug break-words ${g.done ? 'line-through text-sage-deep' : 'text-ink'}">${escapeHtml(g.title)}</h3>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-edit-goal="${g.id}" aria-label="Edit goal ${escapeHtml(g.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-sage-soft hover:text-sage-deep transition">✎</button>
              <button type="button" data-delete-goal="${g.id}" aria-label="Hapus goal ${escapeHtml(g.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition">✕</button>
            </div>
          </div>
          <div class="space-y-1">
            <div class="flex justify-between text-[0.72rem] font-semibold text-ink-muted">
              <span>Progress</span>
              <span class="text-sage-deep">${pct}%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-rosecoq-soft/80 overflow-hidden">
              <div class="progress-fill h-full rounded-full bg-gradient-to-r from-[#9EB39C] to-[#E8B9C1]" style="width: ${pct}%"></div>
            </div>
          </div>
        </li>
      `;
    }).join('');

    list.querySelectorAll('[data-toggle-goal]').forEach((chk) => {
      chk.addEventListener('change', () => {
        Store.updateGoal(chk.dataset.toggleGoal, { done: chk.checked });
        renderGoals();
        renderHomeSummaries();
        if (chk.checked) CatMascot.reactHappy();
        Toast.show(chk.checked ? 'Yeay! Satu goal 2027 tercapai! 🎉' : 'Status goal diperbarui.', { tone: 'sage' });
      });
    });

    list.querySelectorAll('[data-edit-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const goal = Store.getState().goals.find((x) => x.id === btn.dataset.editGoal);
        if (!goal) return;
        $('goal-edit-id').value = goal.id;
        $('goal-edit-title-input').value = goal.title;
        $('goal-edit-category-select').value = goal.category;
        const pct = goal.done ? 100 : (goal.progress || 0);
        $('goal-edit-progress-range').value = pct;
        $('goal-edit-progress-val').textContent = `${pct}%`;
        openDialog('modal-goal-edit');
      });
    });

    list.querySelectorAll('[data-delete-goal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteGoal(btn.dataset.deleteGoal);
        renderGoals();
        renderHomeSummaries();
        Toast.show('Goal dihapus.', { icon: '🍃' });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Panel 6: KARIR (KALENDER KERJA & KARIR BEBAS 2027)
   * ------------------------------------------------------------------------ */
  function populateCareerCategoryOptions(selectedCat = '') {
    const sel = $('content-type-select');
    if (!sel) return;
    const cats = Store.getCareerCategories();
    sel.innerHTML = [
      '<option value="">— Tanpa kategori —</option>',
      ...cats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    ].join('');
    if (selectedCat && cats.includes(selectedCat)) {
      sel.value = selectedCat;
    } else {
      sel.value = '';
    }
  }

  function openCareerTaskModal(task = null, targetDate = null) {
    const dateVal = task ? task.date : (targetDate || appState.selectedDate);
    $('content-edit-id').value = task ? task.id : '';
    $('modal-content-title').textContent = task ? 'Edit Catatan Kerja' : 'Tambah Catatan Kerja';
    const subEl = $('modal-content-date-subtitle');
    if (subEl) subEl.textContent = formatDateID(dateVal);
    $('content-date-input').value = dateVal;
    $('content-title-input').value = task ? task.title : '';
    $('content-custom-type-input').value = '';
    populateCareerCategoryOptions(task ? (task.category || '') : '');
    $('content-status-select').value = task ? (task.status || 'Belum Mulai') : 'Belum Mulai';
    $('content-note-input').value = task ? (task.note || '') : '';
    openDialog('modal-content-plan');
    setTimeout(() => {
      const titleInp = $('content-title-input');
      if (titleInp) titleInp.focus();
    }, 60);
  }

  function renderCareer() {
    const month = appState.contentCalMonth;
    $('content-cal-month-label').textContent = `${UI.MONTHS_ID[month]} 2027`;
    $('content-cal-prev').disabled = month <= 0;
    $('content-cal-next').disabled = month >= 11;
    $('content-selected-date-label').textContent = formatDateID(appState.selectedDate);

    // Status Legend
    $('content-status-legend').innerHTML = UI.CAREER_STATUSES.map((st) => `
      <span class="inline-flex items-center gap-1.5">
        <span class="w-2.5 h-2.5 rounded-full" style="background:${st.dot}"></span> ${st.id}
      </span>
    `).join('');

    const tasks = Store.getCareerTasks();
    const byDate = {};
    tasks.forEach((t) => {
      if (!byDate[t.date]) byDate[t.date] = [];
      byDate[t.date].push(t);
    });

    const cells = UI.buildMonthMatrix(2027, month);
    const grid = $('content-cal-grid');
    grid.innerHTML = cells.map((cell) => {
      if (!cell.inMonth) {
        return `<div class="cal-day cal-day-career cal-day-muted text-xs text-ink-muted" aria-hidden="true"><span class="cal-day-career-top"><span>${cell.day}</span></span></div>`;
      }
      const isSelected = cell.dateKey === appState.selectedDate;
      const dayTasks = byDate[cell.dateKey] || [];
      const dots = dayTasks.slice(0, 3).map((t) => {
        const meta = UI.CAREER_STATUSES.find((s) => s.id === t.status) || UI.CAREER_STATUSES[0];
        return `<span class="cal-dot" style="background:${meta.dot}" title="${escapeHtml(t.title)}"></span>`;
      }).join('');

      const visiblePills = dayTasks.slice(0, 2).map((t) => {
        const meta = UI.CAREER_STATUSES.find((s) => s.id === t.status) || UI.CAREER_STATUSES[0];
        const isDone = t.done || t.status === 'Selesai';
        return `<span class="cal-career-pill ${meta.pill} ${isDone ? 'cal-career-pill-done' : ''}" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>`;
      }).join('');
      const extraCount = dayTasks.length > 2
        ? `<span class="cal-career-more">+${dayTasks.length - 2} lagi</span>`
        : '';

      return `
        <button
          type="button"
          data-content-date="${cell.dateKey}"
          aria-pressed="${isSelected}"
          aria-label="${formatDateID(cell.dateKey)}${dayTasks.length ? `, ${dayTasks.length} catatan kerja` : ', klik untuk tambah catatan kerja'}"
          class="cal-day cal-day-career text-xs sm:text-sm font-medium ${isSelected ? 'cal-day-selected' : 'text-ink'}"
        >
          <span class="cal-day-career-top">
            <span class="font-semibold">${cell.day}</span>
            <span class="flex items-center gap-0.5">${dots}</span>
          </span>
          ${dayTasks.length ? `<span class="cal-career-pills">${visiblePills}${extraCount}</span>` : ''}
        </button>
      `;
    }).join('');

    // Clicking any date selects it AND opens the add work/career note modal directly for that date
    grid.querySelectorAll('[data-content-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const clickedDate = btn.dataset.contentDate;
        setSelectedDate(clickedDate);
        openCareerTaskModal(null, clickedDate);
      });
    });

    // Selected Date Tasks & Notes List
    const dayTasks = (byDate[appState.selectedDate] || [])
      .slice()
      .sort((a, b) => Number(a.done || a.status === 'Selesai') - Number(b.done || b.status === 'Selesai'));
    const list = $('content-day-list');
    if (!dayTasks.length) {
      list.innerHTML = `
        <li class="text-center py-7 px-3 rounded-2xl border border-dashed border-rosecoq/55 bg-rosecoq-soft/20 text-xs text-ink-muted">
          Belum ada catatan kerja pada tanggal ini. Klik tanggal di kalender atau tombol "+ Tambah" untuk mulai mencatat! 🌷
        </li>
      `;
    } else {
      list.innerHTML = dayTasks.map((t) => {
        const meta = UI.CAREER_STATUSES.find((s) => s.id === t.status) || UI.CAREER_STATUSES[0];
        const isDone = Boolean(t.done || t.status === 'Selesai');
        return `
          <li class="coquette-subcard p-3.5 transition ${isDone ? 'bg-sage-soft/55 border-sage/60' : ''}">
            <div class="flex items-start gap-2.5">
              <input
                type="checkbox"
                class="coquette-check mt-1"
                data-toggle-career="${t.id}"
                ${isDone ? 'checked' : ''}
                aria-label="Tandai ${escapeHtml(t.title)} selesai"
              />
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 mb-1">
                  ${t.category ? `<span class="text-[0.65rem] font-bold px-2 py-0.5 rounded-full bg-ivory border border-rosecoq/50 text-ink">${escapeHtml(t.category)}</span>` : ''}
                  <span class="text-[0.65rem] font-bold px-2 py-0.5 rounded-full border ${meta.badge}">${escapeHtml(t.status)}</span>
                </div>
                <p class="text-sm font-bold break-words ${isDone ? 'line-through text-sage-deep' : 'text-ink'}">${escapeHtml(t.title)}</p>
                ${t.note ? `<p class="text-xs mt-1 break-words whitespace-pre-line leading-relaxed ${isDone ? 'line-through text-ink-muted/75' : 'text-ink-muted'}">${escapeHtml(t.note)}</p>` : ''}
              </div>
              <div class="flex gap-1 shrink-0">
                <button type="button" data-edit-content="${t.id}" aria-label="Edit catatan ${escapeHtml(t.title)}" title="Edit" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-sage-soft hover:text-sage-deep transition">✎</button>
                <button type="button" data-delete-content="${t.id}" aria-label="Hapus catatan ${escapeHtml(t.title)}" title="Hapus" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition">✕</button>
              </div>
            </div>
          </li>
        `;
      }).join('');
    }

    list.querySelectorAll('[data-toggle-career]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const res = Store.toggleCareerTaskDone(chk.dataset.toggleCareer);
        renderCareer();
        if (res.task) {
          if (res.task.done) CatMascot.reactHappy();
          Toast.show(
            res.task.done
              ? `"${res.task.title}" ditandai selesai! ✨`
              : `Status "${res.task.title}" dikembalikan ke Belum Mulai.`,
            { icon: res.task.done ? '🌿' : '📝', tone: res.task.done ? 'sage' : 'default' }
          );
        }
      });
    });

    list.querySelectorAll('[data-edit-content]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const task = Store.getCareerTasks().find((c) => c.id === btn.dataset.editContent);
        if (task) openCareerTaskModal(task);
      });
    });

    list.querySelectorAll('[data-delete-content]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteCareerTask(btn.dataset.deleteContent);
        renderCareer();
        Toast.show('Catatan kerja dihapus.', { icon: '🍃' });
      });
    });

    // Saved Career Categories chips
    $('content-types-chips').innerHTML = Store.getCareerCategories().map((c) =>
      `<span class="text-[0.68rem] font-semibold px-2.5 py-0.5 rounded-full bg-sage-soft/75 border border-sage/40 text-sage-deep">${escapeHtml(c)}</span>`
    ).join('');
  }

  /* --------------------------------------------------------------------------
   * Panel 7: SKRIPSI
   * ------------------------------------------------------------------------ */
  function showThesisMotivation({ openPopup = false } = {}) {
    const q = UI.getRandomMotivation(appState.lastMotivationIdx);
    appState.lastMotivationIdx = q.index;
    $('thesis-motivation-inline').hidden = false;
    $('thesis-motivation-inline-text').textContent = q.text;
    $('modal-motivation-text').textContent = q.text;
    if (openPopup) {
      openDialog('modal-thesis-motivation');
    }
  }

  function openThesisEventModal(ev = null) {
    $('thesis-event-edit-id').value = ev ? ev.id : '';
    $('modal-thesis-event-title').textContent = ev ? 'Edit Agenda Skripsi' : 'Tambah Agenda Skripsi';
    $('thesis-event-date-input').value = ev ? ev.date : appState.selectedDate;
    $('thesis-event-title-input').value = ev ? ev.title : '';
    $('thesis-event-kind-select').value = ev ? ev.kind : 'target';
    $('thesis-event-note-input').value = ev ? (ev.note || '') : '';
    openDialog('modal-thesis-event');
  }

  function renderThesis() {
    const day = Store.getDay(appState.selectedDate);
    $('thesis-progress-input').value = day.thesisProgress || '';

    // Mood buttons
    const moodGrid = $('thesis-mood-grid');
    moodGrid.innerHTML = UI.THESIS_MOODS.map((m) => {
      const active = day.thesisMood === m.id;
      return `
        <button
          type="button"
          data-thesis-mood="${m.id}"
          aria-pressed="${active}"
          class="mood-chip rounded-2xl py-2.5 px-2 flex flex-col items-center gap-1 text-center"
        >
          <span class="text-xl leading-none" aria-hidden="true">${m.emoji}</span>
          <span class="text-[0.72rem] font-semibold text-ink leading-tight">${m.label}</span>
        </button>
      `;
    }).join('');

    const activeMeta = UI.THESIS_MOODS.find((m) => m.id === day.thesisMood);
    if (activeMeta && activeMeta.needsMotivation) {
      if ($('thesis-motivation-inline').hidden) {
        showThesisMotivation({ openPopup: false });
      }
    } else {
      $('thesis-motivation-inline').hidden = true;
    }

    moodGrid.querySelectorAll('[data-thesis-mood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosenId = btn.dataset.thesisMood;
        const nextVal = day.thesisMood === chosenId ? '' : chosenId;
        Store.updateDayFields(appState.selectedDate, { thesisMood: nextVal });
        const meta = UI.THESIS_MOODS.find((m) => m.id === nextVal);
        if (meta && meta.needsMotivation) {
          showThesisMotivation({ openPopup: true });
          CatMascot.reactEncourage('Meow... pelan-pelan ya! Tulis 1 kalimat aja dulu, kamu udah hebat kok 🌷🐾');
        } else if (meta && meta.id === 'semangat') {
          CatMascot.reactHappy();
        }
        renderThesis();
        if (meta && !meta.needsMotivation) {
          Toast.show(`Mood skripsi dicatat: ${meta.label} ${meta.emoji}`, { tone: 'sage' });
        }
      });
    });

    // Notes Revisi Bimbingan checklist
    const revisions = Store.getState().thesisRevisions;
    const revList = $('thesis-revision-list');
    if (!revisions.length) {
      revList.innerHTML = `
        <li class="text-center py-4 px-3 rounded-xl border border-dashed border-rosecoq/50 bg-rosecoq-soft/20 text-xs text-ink-muted">
          Belum ada poin revisi. Semoga bimbinganmu selalu lancar! 🌸
        </li>
      `;
    } else {
      revList.innerHTML = revisions.map((r) => `
        <li class="flex items-start gap-2.5 p-2.5 rounded-xl border transition ${r.done ? 'bg-sage-soft/70 border-sage/55' : 'bg-ivory/90 border-rosecoq/45'}">
          <input type="checkbox" class="coquette-check mt-0.5" data-toggle-rev="${r.id}" ${r.done ? 'checked' : ''} aria-label="Tandai revisi ${escapeHtml(r.text)}" />
          <div class="flex-1 min-w-0">
            <p class="text-sm break-words ${r.done ? 'line-through text-sage-deep' : 'text-ink'}">${escapeHtml(r.text)}</p>
            ${r.date ? `<span class="text-[0.66rem] text-ink-muted">${formatDateID(r.date, { withDay: false, short: true })}</span>` : ''}
          </div>
          <button type="button" data-delete-rev="${r.id}" aria-label="Hapus revisi" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] shrink-0">✕</button>
        </li>
      `).join('');
    }

    revList.querySelectorAll('[data-toggle-rev]').forEach((chk) => {
      chk.addEventListener('change', () => {
        Store.toggleThesisRevision(chk.dataset.toggleRev);
        renderThesis();
        Toast.show('Progres revisi diperbarui ✨', { tone: 'sage' });
        if (chk.checked) CatMascot.reactHappy();
      });
    });

    revList.querySelectorAll('[data-delete-rev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteThesisRevision(btn.dataset.deleteRev);
        renderThesis();
        Toast.show('Poin revisi dihapus.', { icon: '🍃' });
      });
    });

    // Skripsi Calendar
    const month = appState.thesisCalMonth;
    $('thesis-cal-month-label').textContent = `${UI.MONTHS_ID[month]} 2027`;
    $('thesis-cal-prev').disabled = month <= 0;
    $('thesis-cal-next').disabled = month >= 11;
    $('thesis-selected-date-label').textContent = formatDateID(appState.selectedDate);

    $('thesis-kind-legend').innerHTML = UI.THESIS_EVENT_KINDS.map((k) => `
      <span class="inline-flex items-center gap-1.5">
        <span class="w-2.5 h-2.5 rounded-full" style="background:${k.dot}"></span> ${k.label}
      </span>
    `).join('');

    const events = Store.getState().thesisEvents;
    const byDate = {};
    events.forEach((ev) => {
      if (!byDate[ev.date]) byDate[ev.date] = [];
      byDate[ev.date].push(ev);
    });

    const cells = UI.buildMonthMatrix(2027, month);
    const grid = $('thesis-cal-grid');
    grid.innerHTML = cells.map((cell) => {
      if (!cell.inMonth) {
        return `<div class="cal-day cal-day-muted text-xs text-ink-muted" aria-hidden="true">${cell.day}</div>`;
      }
      const isSelected = cell.dateKey === appState.selectedDate;
      const dayEvs = byDate[cell.dateKey] || [];
      const dots = dayEvs.slice(0, 4).map((ev) => {
        const meta = UI.THESIS_EVENT_KINDS.find((k) => k.id === ev.kind) || UI.THESIS_EVENT_KINDS[2];
        return `<span class="cal-dot" style="background:${meta.dot}" title="${escapeHtml(ev.title)}"></span>`;
      }).join('');
      return `
        <button
          type="button"
          data-thesis-date="${cell.dateKey}"
          aria-pressed="${isSelected}"
          class="cal-day text-xs sm:text-sm font-medium ${isSelected ? 'cal-day-sage-selected' : 'text-ink'}"
        >
          <span>${cell.day}</span>
          <span class="cal-dots">${dots}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('[data-thesis-date]').forEach((btn) => {
      btn.addEventListener('click', () => setSelectedDate(btn.dataset.thesisDate));
    });

    // Selected Date Thesis Events
    const dayEvs = byDate[appState.selectedDate] || [];
    const evList = $('thesis-event-list');
    if (!dayEvs.length) {
      evList.innerHTML = `
        <li class="text-center py-5 px-3 rounded-2xl border border-dashed border-sage/55 bg-sage-soft/25 text-xs text-ink-muted">
          Belum ada agenda skripsi di tanggal ini. Tambahkan target, jadwal bimbingan, atau deadline bab.
        </li>
      `;
    } else {
      evList.innerHTML = dayEvs.map((ev) => {
        const meta = UI.THESIS_EVENT_KINDS.find((k) => k.id === ev.kind) || UI.THESIS_EVENT_KINDS[2];
        return `
          <li class="coquette-subcard p-3 flex items-start justify-between gap-2">
            <div class="min-w-0">
              <span class="inline-block text-[0.65rem] font-bold px-2 py-0.5 rounded-full border ${meta.badge} mb-1">${meta.label}</span>
              <p class="text-sm font-bold text-ink break-words">${escapeHtml(ev.title)}</p>
              ${ev.note ? `<p class="text-xs text-ink-muted mt-0.5 break-words">${escapeHtml(ev.note)}</p>` : ''}
            </div>
            <div class="flex gap-1 shrink-0">
              <button type="button" data-edit-thesis-ev="${ev.id}" aria-label="Edit agenda ${escapeHtml(ev.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-sage-soft hover:text-sage-deep">✎</button>
              <button type="button" data-delete-thesis-ev="${ev.id}" aria-label="Hapus agenda ${escapeHtml(ev.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253]">✕</button>
            </div>
          </li>
        `;
      }).join('');
    }

    evList.querySelectorAll('[data-edit-thesis-ev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ev = Store.getState().thesisEvents.find((x) => x.id === btn.dataset.editThesisEv);
        if (ev) openThesisEventModal(ev);
      });
    });

    evList.querySelectorAll('[data-delete-thesis-ev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteThesisEvent(btn.dataset.deleteThesisEv);
        renderThesis();
        Toast.show('Agenda skripsi dihapus.', { icon: '🍃' });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Panel 8: READING LIST (Daftar Bacaan, Key Takeaways & Reading Mood)
   * ------------------------------------------------------------------------ */
  function showReadingMotivation() {
    const q = UI.getRandomReadingMotivation(appState.lastReadingMotivationIdx);
    appState.lastReadingMotivationIdx = q.index;
    const box = $('reading-motivation-box');
    const txt = $('reading-motivation-text');
    if (box) box.hidden = false;
    if (txt) txt.textContent = q.text;
  }

  function renderReading() {
    const books = Store.getState().readingList || [];
    const day = Store.getDay(appState.selectedDate);

    // Header counts
    const readingCount = books.filter((b) => b.status === 'sedang').length;
    const doneCount = books.filter((b) => b.status === 'selesai').length;
    const statReading = $('reading-stat-reading');
    const statDone = $('reading-stat-done');
    if (statReading) statReading.textContent = String(readingCount);
    if (statDone) statDone.textContent = String(doneCount);

    // Reading Mood Tracker
    const dateBadge = $('reading-mood-date-badge');
    if (dateBadge) {
      dateBadge.textContent = formatDateID(appState.selectedDate, { withDay: false, short: true });
    }

    const moodGrid = $('reading-mood-grid');
    if (moodGrid) {
      moodGrid.innerHTML = UI.READING_MOODS.map((m) => {
        const active = day.readingMood === m.id;
        return `
          <button
            type="button"
            data-reading-mood="${m.id}"
            aria-pressed="${active}"
            class="mood-chip rounded-2xl py-2.5 px-2 flex flex-col items-center gap-1 text-center"
          >
            <span class="text-xl leading-none" aria-hidden="true">${m.emoji}</span>
            <span class="text-[0.72rem] font-semibold text-ink leading-tight">${m.label}</span>
          </button>
        `;
      }).join('');

      const activeMoodMeta = UI.READING_MOODS.find((m) => m.id === day.readingMood);
      const motBox = $('reading-motivation-box');
      if (activeMoodMeta && activeMoodMeta.needsMotivation) {
        if (motBox && motBox.hidden) {
          showReadingMotivation();
        }
      } else if (motBox) {
        motBox.hidden = true;
      }

      moodGrid.querySelectorAll('[data-reading-mood]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const chosenId = btn.dataset.readingMood;
          const nextVal = day.readingMood === chosenId ? '' : chosenId;
          Store.updateDayFields(appState.selectedDate, { readingMood: nextVal });
          const meta = UI.READING_MOODS.find((m) => m.id === nextVal);
          if (meta && meta.needsMotivation) {
            showReadingMotivation();
            CatMascot.reactEncourage('Meow~ Yuk buka 1 halaman dulu buat versi terbaikmu di 2027! 🌱🐾');
          } else if (meta && meta.id === 'semangat') {
            CatMascot.reactHappy();
          }
          renderReading();
          if (meta && !meta.needsMotivation) {
            Toast.show(`Mood membaca dicatat: ${meta.label} ${meta.emoji}`, { tone: 'sage' });
          }
        });
      });
    }

    // Status Filter Bar
    const filterBar = $('reading-filter-bar');
    if (filterBar) {
      const filters = [
        { id: 'Semua', label: `Semua (${books.length})` },
        ...UI.READING_STATUSES.map((s) => ({
          id: s.id,
          label: `${s.label} (${books.filter((b) => b.status === s.id).length})`
        }))
      ];
      filterBar.innerHTML = filters.map((f) => {
        const active = appState.readingFilter === f.id;
        return `
          <button
            type="button"
            data-reading-filter="${f.id}"
            class="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${active ? 'bg-sage/75 text-[#273726] border-sage-deep/45 shadow-sm' : 'bg-ivory/80 text-ink-muted border-rosecoq/45 hover:bg-rosecoq-soft/50'}"
          >
            ${escapeHtml(f.label)}
          </button>
        `;
      }).join('');

      filterBar.querySelectorAll('[data-reading-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          appState.readingFilter = btn.dataset.readingFilter;
          renderReading();
        });
      });
    }

    // Book Cards Grid
    const grid = $('reading-list-grid');
    if (!grid) return;

    const filtered = appState.readingFilter === 'Semua'
      ? books
      : books.filter((b) => b.status === appState.readingFilter);

    if (!filtered.length) {
      grid.innerHTML = `
        <li class="col-span-full coquette-card p-8 text-center text-sm text-ink-muted">
          Belum ada buku di daftar ini. Tambahkan buku yang ingin kamu baca di 2027! 📚
        </li>
      `;
      return;
    }

    grid.innerHTML = filtered.map((book) => {
      const statusMeta = UI.READING_STATUSES.find((s) => s.id === book.status) || UI.READING_STATUSES[0];
      const takeaways = Array.isArray(book.takeaways) ? book.takeaways : [];
      const statusOptions = UI.READING_STATUSES.map((s) =>
        `<option value="${s.id}" ${s.id === book.status ? 'selected' : ''}>${escapeHtml(s.label)}</option>`
      ).join('');

      const takeawaysHtml = takeaways.length
        ? takeaways.map((tk) => `
            <li class="flex items-start gap-2 text-xs text-ink bg-ivory/90 border border-rosecoq/35 rounded-xl px-3 py-2">
              <span class="text-rosecoq-deep mt-0.5 shrink-0" aria-hidden="true">✿</span>
              <span class="flex-1 break-words leading-relaxed">${escapeHtml(tk.text)}</span>
              <button type="button" data-delete-takeaway="${tk.id}" data-book-id="${book.id}" aria-label="Hapus poin pembelajaran" class="w-5 h-5 rounded-md text-[0.68rem] text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition shrink-0">✕</button>
            </li>
          `).join('')
        : `<li class="text-xs text-ink-muted/85 italic py-1.5">Belum ada poin tercatat. Tambahkan hal berkesan yang kamu dapat dari buku ini ✨</li>`;

      return `
        <li class="coquette-card p-5 flex flex-col gap-3.5 ${book.status === 'selesai' ? 'bg-sage-soft/55 border-sage/60' : ''}">
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 flex-1">
              <span class="inline-block text-[0.66rem] font-bold px-2.5 py-0.5 rounded-full border ${statusMeta.badge} mb-1.5">${escapeHtml(statusMeta.label)}</span>
              <h3 class="font-serif-title font-bold text-2xl text-ink leading-snug break-words">${escapeHtml(book.title)}</h3>
              ${book.author ? `<p class="font-hand text-lg text-sage-deep leading-tight mt-0.5">oleh ${escapeHtml(book.author)}</p>` : ''}
            </div>
            <button type="button" data-delete-book="${book.id}" aria-label="Hapus buku ${escapeHtml(book.title)}" class="w-7 h-7 rounded-lg text-xs text-ink-muted hover:bg-rosecoq-soft hover:text-[#944253] transition shrink-0">✕</button>
          </div>

          <div class="flex items-center gap-2">
            <label for="book-status-${book.id}" class="text-[0.72rem] font-semibold text-ink-muted shrink-0">Status baca:</label>
            <select id="book-status-${book.id}" data-book-status="${book.id}" class="coquette-input px-2.5 py-1 text-xs font-semibold flex-1 max-w-[175px]">
              ${statusOptions}
            </select>
          </div>

          <!-- Poin Pembelajaran (Key Takeaways) -->
          <div class="pt-3 border-t border-rosecoq/35 space-y-2.5 mt-auto">
            <div>
              <p class="font-hand text-lg text-rosecoq-deep leading-none">key takeaways</p>
              <p class="text-xs font-bold text-ink mt-0.5">Poin penting apa yang aku dapat dari baca buku ini?</p>
            </div>
            <ul class="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
              ${takeawaysHtml}
            </ul>
            <form data-takeaway-form="${book.id}" class="flex gap-1.5 pt-0.5">
              <label for="tk-input-${book.id}" class="sr-only">Tambah poin pembelajaran</label>
              <input
                type="text"
                id="tk-input-${book.id}"
                placeholder="Tulis poin penting / kutipan favorit..."
                class="coquette-input flex-1 px-3 py-1.5 text-xs min-w-0"
                required
              />
              <button type="submit" class="btn-pink px-3 py-1.5 rounded-xl text-xs font-bold shrink-0">+ Poin</button>
            </form>
          </div>
        </li>
      `;
    }).join('');

    grid.querySelectorAll('[data-book-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        Store.updateBook(sel.dataset.bookStatus, { status: sel.value });
        renderReading();
        const meta = UI.READING_STATUSES.find((s) => s.id === sel.value);
        Toast.show(`Status buku diubah menjadi "${meta?.label || sel.value}" 📚`, { tone: 'sage' });
      });
    });

    grid.querySelectorAll('[data-delete-book]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteBook(btn.dataset.deleteBook);
        renderReading();
        Toast.show('Buku dihapus dari Reading List.', { icon: '🍃' });
      });
    });

    grid.querySelectorAll('[data-takeaway-form]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const bookId = form.dataset.takeawayForm;
        const inp = form.querySelector('input');
        if (!inp || !inp.value.trim()) return;
        Store.addBookTakeaway(bookId, inp.value);
        inp.value = '';
        renderReading();
        Toast.show('Poin pembelajaran tersimpan! ✨', { tone: 'sage' });
      });
    });

    grid.querySelectorAll('[data-delete-takeaway]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Store.deleteBookTakeaway(btn.dataset.bookId, btn.dataset.deleteTakeaway);
        renderReading();
        Toast.show('Poin pembelajaran dihapus.', { icon: '🍃' });
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Event Binding & Initialization
   * ------------------------------------------------------------------------ */
  function populateStaticSelects() {
    $('money-category').innerHTML = UI.MONEY_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    const goalCatOptions = UI.GOAL_CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    $('goal-category-select').innerHTML = goalCatOptions;
    $('goal-edit-category-select').innerHTML = goalCatOptions;
    $('content-status-select').innerHTML = UI.CAREER_STATUSES.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.id)}</option>`).join('');
    $('thesis-event-kind-select').innerHTML = UI.THESIS_EVENT_KINDS.map((k) => `<option value="${escapeHtml(k.id)}">${escapeHtml(k.label)}</option>`).join('');
    const bookStatusSel = $('book-status-select');
    if (bookStatusSel) {
      bookStatusSel.innerHTML = UI.READING_STATUSES.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`).join('');
    }
  }

  function bindGlobalEvents() {
    // Dialog close buttons & pending toast flush
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => closeDialog(btn.dataset.closeDialog));
    });
    document.querySelectorAll('dialog.coquette-dialog').forEach((dlg) => {
      dlg.addEventListener('close', () => {
        dlg.returnValue = '';
        setTimeout(() => Toast.flushPending(), 120);
      });
    });

    // Date Ribbon
    $('btn-prev-day').addEventListener('click', () => shiftSelectedDate(-1));
    $('btn-next-day').addEventListener('click', () => shiftSelectedDate(1));
    $('quick-date-picker').addEventListener('change', (e) => {
      if (e.target.value && e.target.value.startsWith('2027-')) {
        setSelectedDate(e.target.value, { syncMonths: true });
      }
    });

    // Main Calendar Month Switch
    $('main-cal-prev').addEventListener('click', () => {
      if (appState.mainCalMonth > 0) {
        appState.mainCalMonth--;
        renderMainCalendar();
      }
    });
    $('main-cal-next').addEventListener('click', () => {
      if (appState.mainCalMonth < 11) {
        appState.mainCalMonth++;
        renderMainCalendar();
      }
    });

    // Agenda Form
    $('agenda-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInp = $('agenda-title-input');
      const timeInp = $('agenda-time-input');
      if (!titleInp.value.trim()) return;
      Store.addAgenda(appState.selectedDate, { title: titleInp.value, time: timeInp.value });
      titleInp.value = '';
      timeInp.value = '';
      renderAgendas();
      renderMainCalendar();
      Toast.show('Agenda baru ditambahkan! 📅', { tone: 'sage' });
    });

    // Habit Form
    $('habit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('habit-input');
      if (!inp.value.trim()) return;
      Store.addHabit(inp.value);
      inp.value = '';
      renderHabits();
      Toast.show('Kebiasaan baru ditambahkan ke tracker ✨', { tone: 'sage' });
    });

    // Auto-save Journal & Notes & Thesis progress
    bindAutoSaveTextarea('journal-day-input', 'journalDay', 'Jurnal harian');
    bindAutoSaveTextarea('journal-insight-input', 'journalInsight', 'Catatan insight');
    bindAutoSaveTextarea('notes-self-input', 'notesSelf', 'Notes untuk diri sendiri');
    bindAutoSaveTextarea('notes-other-input', 'notesOther', 'Notes untuk orang lain');
    bindAutoSaveTextarea('thesis-progress-input', 'thesisProgress', 'Refleksi skripsi');

    // Money Management
    $('money-filter-day').addEventListener('click', () => { appState.moneyFilter = 'day'; renderMoney(); });
    $('money-filter-month').addEventListener('click', () => { appState.moneyFilter = 'month'; renderMoney(); });
    $('tx-type-out').addEventListener('click', () => { appState.moneyTxType = 'out'; renderMoney(); });
    $('tx-type-in').addEventListener('click', () => { appState.moneyTxType = 'in'; renderMoney(); });
    $('money-amount').addEventListener('input', (e) => {
      const val = parseRupiahInput(e.target.value);
      e.target.value = val ? val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
    });
    $('money-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseRupiahInput($('money-amount').value);
      if (amount <= 0) {
        Toast.show('Masukkan nominal lebih dari Rp 0 ya.', { icon: '⚠️', tone: 'error' });
        return;
      }
      Store.addTransaction({
        date: appState.selectedDate,
        type: appState.moneyTxType,
        amount,
        category: $('money-category').value,
        note: $('money-note').value
      });
      $('money-amount').value = '';
      $('money-note').value = '';
      renderMoney();
      renderHomeSummaries();
      Toast.show(
        appState.moneyTxType === 'in'
          ? `Pemasukan ${formatRupiah(amount)} tersimpan! 🌿`
          : `Pengeluaran ${formatRupiah(amount)} tercatat 🌷`,
        { tone: appState.moneyTxType === 'in' ? 'sage' : 'default' }
      );
    });

    // Catatan Hutang & Piutang
    const debtHutangBtn = $('debt-kind-hutang');
    const debtPiutangBtn = $('debt-kind-piutang');
    if (debtHutangBtn) {
      debtHutangBtn.addEventListener('click', () => {
        appState.debtKind = 'hutang';
        renderDebts();
      });
    }
    if (debtPiutangBtn) {
      debtPiutangBtn.addEventListener('click', () => {
        appState.debtKind = 'piutang';
        renderDebts();
      });
    }
    const debtAmountInp = $('debt-amount');
    if (debtAmountInp) {
      debtAmountInp.addEventListener('input', (e) => {
        const val = parseRupiahInput(e.target.value);
        e.target.value = val ? val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
      });
    }
    const debtForm = $('debt-form');
    if (debtForm) {
      debtForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const person = $('debt-person').value.trim();
        const amount = parseRupiahInput($('debt-amount').value);
        const dueDate = $('debt-due-date').value;
        const note = $('debt-note').value.trim();
        if (!person) {
          Toast.show('Tuliskan nama orang/pihak terkait dulu ya 🌷', { icon: '⚠️', tone: 'error' });
          return;
        }
        if (amount <= 0) {
          Toast.show('Masukkan nominal lebih dari Rp 0 ya.', { icon: '⚠️', tone: 'error' });
          return;
        }
        Store.addDebt({
          kind: appState.debtKind,
          person,
          amount,
          dueDate,
          note
        });
        $('debt-person').value = '';
        $('debt-amount').value = '';
        $('debt-due-date').value = '';
        $('debt-note').value = '';
        renderDebts();
        Toast.show(
          appState.debtKind === 'piutang'
            ? `Catatan piutang dari ${person} (${formatRupiah(amount)}) tersimpan 🌿`
            : `Catatan hutang ke ${person} (${formatRupiah(amount)}) tersimpan 💌`,
          { tone: appState.debtKind === 'piutang' ? 'sage' : 'default' }
        );
      });
    }

    // Ibadah Form
    $('ibadah-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('ibadah-input');
      if (!inp.value.trim()) return;
      Store.addCustomIbadah(inp.value);
      inp.value = '';
      renderIbadah();
      Toast.show('Target amalan baru ditambahkan 🕌', { tone: 'sage' });
    });

    // Goals Forms
    $('goal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInp = $('goal-title-input');
      if (!titleInp.value.trim()) return;
      Store.addGoal({ title: titleInp.value, category: $('goal-category-select').value, progress: 0 });
      titleInp.value = '';
      renderGoals();
      renderHomeSummaries();
      Toast.show('Goal 2027 baru ditambahkan! Semangat ✨', { tone: 'sage' });
    });
    $('goal-edit-progress-range').addEventListener('input', (e) => {
      $('goal-edit-progress-val').textContent = `${e.target.value}%`;
    });
    $('goal-edit-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('goal-edit-id').value;
      const title = $('goal-edit-title-input').value.trim();
      if (!id || !title) return;
      Store.updateGoal(id, {
        title,
        category: $('goal-edit-category-select').value,
        progress: Number($('goal-edit-progress-range').value)
      });
      closeDialog('modal-goal-edit');
      renderGoals();
      renderHomeSummaries();
      Toast.show('Goal berhasil diperbarui! 🎯', { tone: 'sage' });
    });

    // Karir: Kalender Kerja & Karir Bebas
    $('content-cal-prev').addEventListener('click', () => {
      if (appState.contentCalMonth > 0) {
        appState.contentCalMonth--;
        renderCareer();
      }
    });
    $('content-cal-next').addEventListener('click', () => {
      if (appState.contentCalMonth < 11) {
        appState.contentCalMonth++;
        renderCareer();
      }
    });
    $('btn-open-add-content').addEventListener('click', () => openCareerTaskModal(null));
    $('btn-add-content-inline').addEventListener('click', () => openCareerTaskModal(null));
    $('content-date-input').addEventListener('change', (e) => {
      const subEl = $('modal-content-date-subtitle');
      if (subEl && e.target.value) subEl.textContent = formatDateID(e.target.value);
    });
    $('content-plan-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = $('content-edit-id').value;
      const customCategory = $('content-custom-type-input').value.trim();
      const payload = {
        date: $('content-date-input').value,
        title: $('content-title-input').value.trim(),
        category: customCategory || $('content-type-select').value,
        status: $('content-status-select').value,
        note: $('content-note-input').value.trim()
      };
      if (!payload.title || !payload.date) return;
      if (editId) {
        Store.updateCareerTask(editId, payload);
        Toast.show('Catatan kerja berhasil diperbarui! 🌷', { tone: 'sage' });
      } else {
        Store.addCareerTask(payload);
        Toast.show('Catatan kerja tersimpan di kalender! ✨', { tone: 'sage' });
      }
      appState.selectedDate = payload.date;
      appState.contentCalMonth = parseDateKey(payload.date).getMonth();
      closeDialog('modal-content-plan');
      renderDateContext();
      renderCareer();
    });

    // Skripsi
    $('btn-shuffle-motivation-inline').addEventListener('click', () => showThesisMotivation({ openPopup: false }));
    $('btn-shuffle-motivation-modal').addEventListener('click', () => showThesisMotivation({ openPopup: false }));
    $('thesis-revision-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('thesis-revision-input');
      if (!inp.value.trim()) return;
      Store.addThesisRevision(inp.value, appState.selectedDate);
      inp.value = '';
      renderThesis();
      Toast.show('Poin revisi ditambahkan ke checklist 📝', { tone: 'sage' });
    });
    $('thesis-cal-prev').addEventListener('click', () => {
      if (appState.thesisCalMonth > 0) {
        appState.thesisCalMonth--;
        renderThesis();
      }
    });
    $('thesis-cal-next').addEventListener('click', () => {
      if (appState.thesisCalMonth < 11) {
        appState.thesisCalMonth++;
        renderThesis();
      }
    });
    $('btn-open-add-thesis-event').addEventListener('click', () => openThesisEventModal(null));
    $('thesis-event-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = $('thesis-event-edit-id').value;
      const payload = {
        date: $('thesis-event-date-input').value,
        title: $('thesis-event-title-input').value.trim(),
        kind: $('thesis-event-kind-select').value,
        note: $('thesis-event-note-input').value.trim()
      };
      if (!payload.title || !payload.date) return;
      if (editId) {
        Store.updateThesisEvent(editId, payload);
        Toast.show('Agenda skripsi diperbarui! 🎓', { tone: 'sage' });
      } else {
        Store.addThesisEvent(payload);
        Toast.show('Agenda skripsi tersimpan! 🎓', { tone: 'sage' });
      }
      appState.selectedDate = payload.date;
      appState.thesisCalMonth = parseDateKey(payload.date).getMonth();
      closeDialog('modal-thesis-event');
      renderDateContext();
      renderThesis();
    });

    // Reading List
    const bookForm = $('reading-book-form');
    if (bookForm) {
      bookForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const titleInp = $('book-title-input');
        const authorInp = $('book-author-input');
        const statusSel = $('book-status-select');
        if (!titleInp.value.trim()) return;
        Store.addBook({
          title: titleInp.value,
          author: authorInp.value,
          status: statusSel.value
        });
        titleInp.value = '';
        authorInp.value = '';
        statusSel.value = 'belum';
        renderReading();
        Toast.show('Buku baru ditambahkan ke Reading List! 📚', { tone: 'sage' });
      });
    }
    const shuffleReadingMotBtn = $('btn-shuffle-reading-motivation');
    if (shuffleReadingMotBtn) {
      shuffleReadingMotBtn.addEventListener('click', () => showReadingMotivation());
    }

    // Journal Interactive Corkboard
    const openCorkPhotoBtn = $('btn-open-cork-photo');
    if (openCorkPhotoBtn) {
      openCorkPhotoBtn.addEventListener('click', () => {
        $('cork-photo-form').reset();
        openDialog('modal-cork-photo');
      });
    }
    const openCorkNoteBtn = $('btn-open-cork-note');
    if (openCorkNoteBtn) {
      openCorkNoteBtn.addEventListener('click', () => {
        $('cork-note-form').reset();
        openDialog('modal-cork-note');
      });
    }
    const openCorkStickerBtn = $('btn-open-cork-sticker');
    if (openCorkStickerBtn) {
      openCorkStickerBtn.addEventListener('click', () => {
        const upForm = $('cork-sticker-upload-form');
        if (upForm) upForm.reset();
        appState.localStickersCache = null; // refresh folder listing in case new files were added
        renderStickerModal();
        openDialog('modal-cork-sticker');
      });
    }
    const corkStickerForm = $('cork-sticker-upload-form');
    if (corkStickerForm) {
      corkStickerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInp = $('cork-sticker-file');
        const labelInp = $('cork-sticker-label');
        const file = fileInp.files && fileInp.files[0];
        if (!file) return;
        try {
          const dataUrl = await UI.compressStickerFile(file, 240, 0.85);
          const fallbackName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 32);
          const label = labelInp.value.trim() || fallbackName || 'Stikerku';
          const savedLib = Store.addCustomSticker({ dataUrl, label });
          if (!savedLib.ok) {
            Toast.show(
              savedLib.quotaExceeded
                ? 'Memori lokal penuh. Hapus beberapa foto atau stiker lama dulu ya 🌷'
                : 'Gagal menyimpan stiker.',
              { icon: '⚠️', tone: 'error', allowOverModal: true }
            );
            return;
          }
          corkStickerForm.reset();
          stampStickerOnBoard(dataUrl, label);
        } catch (err) {
          Toast.show(err.message || 'Gagal memproses gambar stiker.', { icon: '⚠️', tone: 'error', allowOverModal: true });
        }
      });
    }
    const corkSurfaceEl = $('corkboard-surface');
    if (corkSurfaceEl) {
      corkSurfaceEl.addEventListener('pointerdown', (e) => {
        if (!e.target.closest('.cork-item-sticker')) {
          corkSurfaceEl.querySelectorAll('.cork-sticker-active').forEach((n) => n.classList.remove('cork-sticker-active'));
        }
      });
    }
    const corkPhotoForm = $('cork-photo-form');
    if (corkPhotoForm) {
      corkPhotoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fileInp = $('cork-photo-file');
        const capInp = $('cork-photo-caption');
        const pinSel = $('cork-photo-pin-color');
        const file = fileInp.files && fileInp.files[0];
        if (!file) return;
        try {
          const dataUrl = await UI.compressImageFile(file, 440, 0.8);
          const xPct = Number((0.12 + Math.random() * 0.62).toFixed(3));
          const yPct = Number((0.10 + Math.random() * 0.56).toFixed(3));
          const res = Store.addCorkItem({
            type: 'photo',
            dataUrl,
            caption: capInp.value,
            pinColor: pinSel.value,
            xPct,
            yPct
          });
          if (!res.ok) {
            Toast.show(
              res.quotaExceeded
                ? 'Memori lokal penuh. Hapus beberapa foto lama dulu ya 🌷'
                : 'Gagal menempelkan foto ke papan.',
              { icon: '⚠️', tone: 'error', allowOverModal: true }
            );
            return;
          }
          corkPhotoForm.reset();
          closeDialog('modal-cork-photo');
          renderCorkboard();
          Toast.show('Foto polaroid berhasil ditempel di papan! 📌', { tone: 'sage' });
        } catch (err) {
          Toast.show(err.message || 'Gagal memproses foto.', { icon: '⚠️', tone: 'error', allowOverModal: true });
        }
      });
    }
    const corkNoteForm = $('cork-note-form');
    if (corkNoteForm) {
      corkNoteForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const txtInp = $('cork-note-text');
        const paperSel = $('cork-note-paper');
        const pinSel = $('cork-note-pin');
        if (!txtInp.value.trim()) return;
        const xPct = Number((0.10 + Math.random() * 0.66).toFixed(3));
        const yPct = Number((0.10 + Math.random() * 0.60).toFixed(3));
        Store.addCorkItem({
          type: 'note',
          text: txtInp.value,
          paperColor: paperSel.value,
          pinColor: pinSel.value,
          xPct,
          yPct
        });
        corkNoteForm.reset();
        closeDialog('modal-cork-note');
        renderCorkboard();
        Toast.show('Catatan pin berhasil disematkan! 📌', { tone: 'sage' });
      });
    }
    window.addEventListener('resize', debounce(repositionCorkboardOnResize, 120));

    // Settings Modal
    $('btn-open-settings').addEventListener('click', () => {
      applySettings();
      $('change-password-error').textContent = '';
      $('change-password-form').reset();
      openDialog('modal-settings');
    });
    $('setting-custom-cursor').addEventListener('change', (e) => {
      Store.updateSettings({ customCursor: e.target.checked });
      applySettings();
      Toast.show(e.target.checked ? 'Kursor pita diaktifkan 🎀' : 'Kursor standar diaktifkan.', { allowOverModal: true });
    });
    $('setting-keychain-sway').addEventListener('change', (e) => {
      Store.updateSettings({ keychainSway: e.target.checked });
      applySettings();
      Toast.show(e.target.checked ? 'Ayunan lembut keychain aktif ✨' : 'Ayunan otomatis dijeda.', { allowOverModal: true });
    });
    $('change-password-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const oldPw = $('old-password-input').value;
      const newPw = $('new-password-input').value;
      const confirmPw = $('confirm-password-input').value;
      const errEl = $('change-password-error');
      errEl.textContent = '';

      if (newPw !== confirmPw) {
        errEl.textContent = 'Konfirmasi kata sandi baru belum cocok.';
        return;
      }
      const res = Store.changePassword(oldPw, newPw);
      if (!res.ok) {
        if (res.reason === 'wrong_old') errEl.textContent = 'Kata sandi lama salah, coba periksa lagi ya.';
        else if (res.reason === 'too_short') errEl.textContent = 'Kata sandi baru minimal 3 karakter.';
        else errEl.textContent = 'Gagal menyimpan kata sandi.';
        return;
      }
      $('change-password-form').reset();
      const hint = $('lock-default-hint');
      if (hint) hint.hidden = true;
      closeDialog('modal-settings');
      Toast.show('Kata sandi berhasil diperbarui! 🔒', { tone: 'sage' });
    });

    // Backup Export / Import
    $('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `daily-planner-2027-backup-${appState.selectedDate}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.show('File backup JSON berhasil diunduh 💾', { tone: 'sage', allowOverModal: true });
    });
    $('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = Store.importJSON(String(reader.result || ''));
        if (!res.ok) {
          Toast.show('File backup tidak valid.', { icon: '⚠️', tone: 'error', allowOverModal: true });
          return;
        }
        applySettings();
        renderAllDateBound();
        renderGoals();
        renderReading();
        renderDebts();
        renderCorkboard();
        renderKeychainCharm();
        Toast.show('Backup data berhasil dipulihkan! 🌸', { tone: 'sage', allowOverModal: true });
      };
      reader.readAsText(file);
      e.target.value = '';
    });
  }

  /* --------------------------------------------------------------------------
   * Floating Interactive Cat Mascot Controller
   * ------------------------------------------------------------------------ */
  const CatMascot = (() => {
    let baseMood = 'idle';      // 'idle' | 'happy' | 'wink' | 'sleepy' | 'encourage'
    let hovering = false;
    let bubbleVisible = false;
    let moodResetTimer = null;
    let bubbleAutoTimer = null;
    let idleSleepTimer = null;
    let lastQuoteIdx = -1;
    let lastClickMoodIdx = -1;
    const SLEEP_DELAY_MS = 35000;

    const SWEET_QUOTES = [
      'Meow! Semangat terus ya hari ini~ 🐾',
      'Jangan lupa minum air putih dulu! 💧',
      'Kamu udah keren banget sejauh ini. ✨',
      'Purr... pelan-pelan aja, nggak usah buru-buru. 🌿',
      'Ayo selesaikan satu tugas kecil lagi! 🎀',
      'Istirahat sebentar juga nggak apa-apa kok. 🤍',
      'Meow~ Aku bangga banget sama usahamu hari ini! 💕',
      'Tarik napas pelan, senyum tipis dulu ya~ 🌸'
    ];

    const CLICK_EXPRESSIONS = ['wink', 'happy', 'encourage'];

    function pickNextIndex(len, lastIdx) {
      if (len <= 1) return 0;
      let idx = Math.floor(Math.random() * len);
      if (idx === lastIdx) idx = (idx + 1) % len;
      return idx;
    }

    function applyVisualMood() {
      const stage = $('cat-mascot-stage');
      if (!stage) return;
      // Let active click/reaction expressions (happy, wink, encourage) shine even while cursor is still on the cat
      const effective = hovering && (baseMood === 'idle' || baseMood === 'sleepy') ? 'excited' : baseMood;
      stage.dataset.mood = effective;
    }

    function bounce() {
      const btn = $('cat-mascot-btn');
      if (!btn) return;
      btn.classList.remove('cat-bounce');
      void btn.offsetWidth;
      btn.classList.add('cat-bounce');
    }

    function resetIdleSleepTimer() {
      clearTimeout(idleSleepTimer);
      if (baseMood === 'sleepy') {
        baseMood = 'idle';
        applyVisualMood();
      }
      idleSleepTimer = setTimeout(() => {
        if (!appState.unlocked || bubbleVisible || hovering) return;
        if (baseMood === 'idle') {
          baseMood = 'sleepy';
          applyVisualMood();
        }
      }, SLEEP_DELAY_MS);
    }

    function setMood(mood, durationMs = 0) {
      clearTimeout(moodResetTimer);
      baseMood = mood;
      applyVisualMood();
      if (durationMs > 0) {
        moodResetTimer = setTimeout(() => {
          baseMood = 'idle';
          applyVisualMood();
          resetIdleSleepTimer();
        }, durationMs);
      }
    }

    function hideBubble() {
      const bubble = $('cat-speech-bubble');
      clearTimeout(bubbleAutoTimer);
      if (bubble) bubble.hidden = true;
      bubbleVisible = false;
      resetIdleSleepTimer();
    }

    function showBubble(text, autoHideMs = 4000) {
      const bubble = $('cat-speech-bubble');
      const textEl = $('cat-bubble-text');
      if (!bubble || !textEl) return;

      clearTimeout(bubbleAutoTimer);
      textEl.textContent = text;
      bubble.hidden = true;
      void bubble.offsetWidth;
      bubble.hidden = false;
      bubbleVisible = true;

      if (autoHideMs > 0) {
        bubbleAutoTimer = setTimeout(hideBubble, autoHideMs);
      }
    }

    function handleCatClick() {
      lastQuoteIdx = pickNextIndex(SWEET_QUOTES.length, lastQuoteIdx);
      lastClickMoodIdx = pickNextIndex(CLICK_EXPRESSIONS.length, lastClickMoodIdx);
      const chosenMood = CLICK_EXPRESSIONS[lastClickMoodIdx];
      const chosenQuote = SWEET_QUOTES[lastQuoteIdx];

      bounce();
      setMood(chosenMood, 3800);
      showBubble(chosenQuote, 3800);
    }

    function syncVisibility() {
      const widget = $('cat-mascot-widget');
      const stage = $('cat-mascot-stage');
      const restorePill = $('cat-restore-pill');
      if (!widget || !stage || !restorePill) return;

      if (!appState.unlocked) {
        widget.hidden = true;
        return;
      }
      widget.hidden = false;
      const isHidden = Boolean(Store.getSettings().catMascotHidden);
      stage.hidden = isHidden;
      restorePill.hidden = !isHidden;
      if (isHidden) {
        hideBubble();
      }
    }

    function init() {
      const btn = $('cat-mascot-btn');
      const hideBtn = $('cat-toggle-hide');
      const restorePill = $('cat-restore-pill');
      if (!btn) return;

      syncVisibility();
      resetIdleSleepTimer();

      // Wake up from sleepy on any user activity
      ['pointerdown', 'keydown', 'scroll', 'input'].forEach((evt) => {
        window.addEventListener(evt, resetIdleSleepTimer, { passive: true });
      });

      // Hover -> Excited / Surprised (wider round eyes + ears perked up)
      btn.addEventListener('pointerenter', () => {
        hovering = true;
        if (baseMood === 'sleepy') baseMood = 'idle';
        applyVisualMood();
      });
      btn.addEventListener('pointerleave', () => {
        hovering = false;
        applyVisualMood();
        resetIdleSleepTimer();
      });

      // Click -> Bounce + random expression (wink / happy / tilt) + instant auto-hiding sweet quote
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleCatClick();
      });

      // Hide / Show Toggle persisted in localStorage
      if (hideBtn) {
        hideBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          Store.updateSettings({ catMascotHidden: true });
          syncVisibility();
        });
      }
      if (restorePill) {
        restorePill.addEventListener('click', () => {
          Store.updateSettings({ catMascotHidden: false });
          syncVisibility();
          bounce();
          setMood('happy', 2600);
          resetIdleSleepTimer();
        });
      }
    }

    return {
      init,
      syncVisibility,
      reactHappy(optionalMsg = '') {
        if (!appState.unlocked || Store.getSettings().catMascotHidden) return;
        bounce();
        setMood('happy', 4200);
        if (optionalMsg) {
          showBubble(optionalMsg, 3800);
        }
      },
      reactEncourage(msg) {
        if (!appState.unlocked || Store.getSettings().catMascotHidden) return;
        setMood('encourage', 6000);
        showBubble(
          msg || 'Purr... pelan-pelan aja, istirahat sebentar juga nggak apa-apa kok. 🤍',
          5200
        );
      }
    };
  })();

  function init() {
    UI.setupDialogFallbacks();
    populateStaticSelects();
    applySettings();
    initLockScreen();
    initTabs();
    initKeychainPhysics();
    bindGlobalEvents();
    CatMascot.init();
    renderDateContext();
    renderHome();
    renderGoals();
    renderReading();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
