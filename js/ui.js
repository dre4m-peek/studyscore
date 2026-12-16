/**
 * js/ui.js — DOM-хелперы и UI-компоненты → window.SC.ui
 *
 * Только интерфейс, без бизнес-логики.
 * Зависимость: SC.storage (необязательная; все обращения защищены try/catch).
 */
(function (global) {
  'use strict';

  const SC = (global.SC = global.SC || {});

  const DASH = '—';
  const noop = () => {};

  /* ======================================================================
   * Базовые хелперы
   * ==================================================================== */

  function $(sel, root) {
    if (root === null) return null;
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    if (root === null) return [];
    return Array.from((root || document).querySelectorAll(sel));
  }

  function on(el, type, fn, opts) {
    if (!el || typeof el.addEventListener !== 'function' || typeof fn !== 'function') return noop;
    el.addEventListener(type, fn, opts);
    return () => el.removeEventListener(type, fn, opts);
  }

  const DELEGATE_ALIAS = { focus: 'focusin', blur: 'focusout' };

  function delegate(root, type, sel, fn, opts) {
    if (!root || typeof root.addEventListener !== 'function' || typeof fn !== 'function') return noop;
    const evType = DELEGATE_ALIAS[type] || type;

    const handler = (e) => {
      const t = e.target;
      const start = t instanceof Element ? t : t && t.parentElement;
      if (!start) return;
      const match = start.closest(sel);
      if (!match || match === root || !root.contains(match)) return;
      fn.call(match, e, match);
    };

    root.addEventListener(evType, handler, opts);
    return () => root.removeEventListener(evType, handler, opts);
  }

  const disposers = Object.create(null);

  function register(name, offs) {
    if (disposers[name]) disposers[name]();
    let done = false;
    const dispose = () => {
      if (done) return;
      done = true;
      offs.forEach((off) => off());
      if (disposers[name] === dispose) delete disposers[name];
    };
    disposers[name] = dispose;
    return dispose;
  }

  function storageCall(name, ...args) {
    try {
      const s = SC.storage;
      if (s && typeof s[name] === 'function') return s[name](...args);
    } catch (e) {}
    return undefined;
  }

  /* ======================================================================
   * Утилиты
   * ==================================================================== */

  function clamp(n, min, max) {
    const lo0 = Number(min);
    const hi0 = Number(max);
    let lo = Number.isNaN(lo0) ? -Infinity : lo0;
    let hi = Number.isNaN(hi0) ? Infinity : hi0;
    if (lo > hi) [lo, hi] = [hi, lo];
    const x = Number(n);
    if (Number.isNaN(x)) return lo;
    return Math.min(Math.max(x, lo), hi);
  }

  function formatNumber(n, digits = 2) {
    if (n === null || n === undefined || n === '') return DASH;
    const x = typeof n === 'number' ? n : Number(n);
    if (!Number.isFinite(x)) return DASH;
    const d = clamp(Math.trunc(Number(digits) || 0), 0, 20);
    let s = x.toFixed(d);
    if (/^-0(\.0+)?$/.test(s)) s = s.slice(1);
    return s;
  }

  function debounce(fn, ms = 150) {
    if (typeof fn !== 'function') throw new TypeError('debounce: fn должен быть функцией');
    const delay = Math.max(0, Number(ms) || 0);
    let timer = null;

    function debounced(...args) {
      const ctx = this;
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn.apply(ctx, args);
      }, delay);
    }
    debounced.cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    return debounced;
  }

  /* ======================================================================
   * setOut — заполнение [data-out]
   * ==================================================================== */

  const STAT_KEYS = {
    gpa: ['count', 'totalCredits', 'totalPoints'],
    pct: ['totalEarned', 'totalMax', 'count'],
    rk: ['contributionCurrent', 'contributionBoundary', 'weights'],
    final: ['contributionRk', 'contributionExam', 'weights'],
  };

  function detectStatsKind(stats) {
    if ('totalCredits' in stats) return 'gpa';
    if ('totalEarned' in stats) return 'pct';
    if ('contributionCurrent' in stats) return 'rk';
    if ('contributionRk' in stats) return 'final';
    return null;
  }

  function pickStats(data) {
    const st = data.stats;
    if (!st || typeof st !== 'object') return [];
    const keys = STAT_KEYS[data.kind] || STAT_KEYS[detectStatsKind(st)];
    return keys ? keys.map((k) => st[k]) : Object.values(st).slice(0, 3);
  }

  function toText(v, fallback = '') {
    if (v === null || v === undefined || v === '') return fallback;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return fallback;
      return Number.isInteger(v) ? String(v) : formatNumber(v, 2);
    }
    return String(v);
  }

  function statText(v) {
    if (Array.isArray(v)) return v.map((x) => toText(x, DASH)).join(' / ');
    if (v && typeof v === 'object') return Object.values(v).map((x) => toText(x, DASH)).join(' / ');
    return toText(v, DASH);
  }

  function toProgress(v) {
    if (v === null || v === undefined || v === '') return 0;
    const x = Number(v);
    return Number.isNaN(x) ? 0 : clamp(x, 0, 100);
  }

  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  function setOut(container, data) {
    if (!container) return;
    const d = data || {};
    const stats = pickStats(d);

    if (d.tone) container.setAttribute('data-tone', String(d.tone));
    else container.removeAttribute('data-tone');

    $$('[data-out]', container).forEach((el) => {
      switch (el.dataset.out) {
        case 'value':
          setText(el, formatNumber(d.value, 2));
          break;
        case 'badge':
          setText(el, toText(d.badge));
          break;
        case 'sub':
          setText(el, toText(d.sub));
          break;
        case 'bar':
          el.style.setProperty('--p', (toProgress(d.progress) / 100).toFixed(4));
          break;
        case 'progress':
          el.setAttribute('aria-valuenow', String(Math.round(toProgress(d.progress))));
          break;
        case 'max':
          setText(el, toText(d.max, DASH));
          break;
        case 'formula':
          setText(el, toText(d.formula));
          break;
        case 's1':
          setText(el, statText(stats[0]));
          break;
        case 's2':
          setText(el, statText(stats[1]));
          break;
        case 's3':
          setText(el, statText(stats[2]));
          break;
        case 'text':
          setText(el, toText(d.sub != null ? d.sub : d.text));
          break;
        default:
          break;
      }
    });
  }

  /* ======================================================================
   * Toast
   * ==================================================================== */

  const TOAST_TONES = ['success', 'info', 'warning', 'danger'];
  const TOAST_DURATION = 3500;
  const TOAST_MAX = 4;
  const TOAST_LEAVE_MS = 200;
  const activeToasts = new Map();

  function prefersReducedMotion() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function getToastHost() {
    let host = document.getElementById('toasts');
    if (!host) {
      if (!document.body) return null;
      host = document.createElement('div');
      host.id = 'toasts';
      host.className = 'toasts';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    return host;
  }

  function toast(message, tone = 'info', opts) {
    const host = getToastHost();
    if (!host) return null;

    const t = TOAST_TONES.includes(tone) ? tone : 'info';
    const o = opts || {};
    const duration = Number.isFinite(o.duration) ? Math.max(0, o.duration) : TOAST_DURATION;
    const action = o.action && typeof o.action.onClick === 'function' ? o.action : null;

    const el = document.createElement('div');
    el.className = 'toast toast--' + t;
    el.setAttribute('data-tone', t);
    el.setAttribute('role', t === 'danger' ? 'alert' : 'status');

    const text = document.createElement('span');
    text.className = 'toast__text';
    text.textContent = message === null || message === undefined ? '' : String(message);
    el.appendChild(text);

    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast__action';
      btn.textContent = action.label || 'Отменить';
      el.appendChild(btn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast__close';
    closeBtn.setAttribute('aria-label', 'Закрыть');
    closeBtn.textContent = '×';
    el.appendChild(closeBtn);

    let timer = null;
    let closed = false;

    function stopTimer() { clearTimeout(timer); timer = null; }
    function startTimer() { stopTimer(); if (closed || duration <= 0) return; timer = setTimeout(dismiss, duration); }
    function dismiss() {
      if (closed) return;
      closed = true;
      stopTimer();
      activeToasts.delete(el);
      el.setAttribute('data-leaving', 'true');
      if (prefersReducedMotion()) el.remove();
      else setTimeout(() => el.remove(), TOAST_LEAVE_MS);
    }

    el.addEventListener('click', (e) => {
      const btn = e.target instanceof Element ? e.target.closest('button') : null;
      if (!btn || !el.contains(btn)) return;
      if (btn.classList.contains('toast__action')) {
        try { action.onClick(e); } finally { dismiss(); }
      } else if (btn.classList.contains('toast__close')) {
        dismiss();
      }
    });

    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') stopTimer(); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') startTimer(); });
    el.addEventListener('focusin', stopTimer);
    el.addEventListener('focusout', startTimer);

    host.appendChild(el);
    activeToasts.set(el, dismiss);
    startTimer();

    while (activeToasts.size > TOAST_MAX) {
      const oldest = activeToasts.keys().next().value;
      activeToasts.get(oldest)();
    }

    return { el, dismiss };
  }

  /* ======================================================================
   * Модальные окна
   * ==================================================================== */

  function resolveDialog(ref) {
    if (!ref) return null;
    let el = ref;
    if (typeof ref === 'string') el = document.getElementById(ref.replace(/^#/, ''));
    if (el instanceof Element && el.tagName !== 'DIALOG') el = el.closest('dialog');
    return el && el.tagName === 'DIALOG' ? el : null;
  }

  function openModal(id) {
    const dlg = resolveDialog(id);
    if (!dlg) return null;
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
    return dlg;
  }

  function closeModal(dialog) {
    const dlg = resolveDialog(dialog);
    if (!dlg || !dlg.open) return;
    if (typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  }

  function initModals() {
    let downTarget = null;

    const offs = [
      on(document, 'pointerdown', (e) => { downTarget = e.target; }, true),

      delegate(document, 'click', '[data-open-modal]', (e, el) => {
        if (el.tagName === 'A') e.preventDefault();
        openModal(el.dataset.openModal);
      }),

      delegate(document, 'click', '[data-close-modal]', (e, el) => {
        const ref = el.dataset.closeModal;
        closeModal(ref || el.closest('dialog'));
      }),

      on(document, 'click', (e) => {
        const t = e.target;
        const startedOn = downTarget;
        downTarget = null;
        if (!t || t.tagName !== 'DIALOG' || !t.open || startedOn !== t) return;
        const r = t.getBoundingClientRect();
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (outside) closeModal(t);
      }),
    ];

    return register('modals', offs);
  }

  /* ======================================================================
   * Тема
   * ==================================================================== */

  const THEMES = ['light', 'dark'];
  const THEME_COLORS = { light: '#ffffff', dark: '#0f1115' };

  function systemTheme() {
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function currentTheme() {
    const a = document.documentElement.getAttribute('data-theme');
    return THEMES.includes(a) ? a : systemTheme();
  }

  function applyThemeColor(theme) {
    let metas = $$('meta[name="theme-color"]');
    if (!metas.length && document.head) {
      const m = document.createElement('meta');
      m.setAttribute('name', 'theme-color');
      document.head.appendChild(m);
      metas = [m];
    }
    metas.forEach((m) => {
      m.removeAttribute('media');
      m.setAttribute('content', THEME_COLORS[theme]);
    });
  }

  function setTheme(theme, opts) {
    const t = THEMES.includes(theme) ? theme : systemTheme();
    const root = document.documentElement;
    root.setAttribute('data-theme', t);
    root.style.colorScheme = t;
    applyThemeColor(t);
    if (!opts || opts.persist !== false) storageCall('setTheme', t);
    return t;
  }

  function toggleTheme() {
    return setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  }

  function initTheme() {
    const saved = storageCall('getTheme');
    const hasSaved = THEMES.includes(saved);
    setTheme(hasSaved ? saved : systemTheme(), { persist: false });

    const offs = [];
    if (!hasSaved && global.matchMedia) {
      const mq = global.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => {
        if (!THEMES.includes(storageCall('getTheme'))) {
          setTheme(mq.matches ? 'dark' : 'light', { persist: false });
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', handler);
        offs.push(() => mq.removeEventListener('change', handler));
      }
    }
    return register('theme', offs);
  }

  /* ======================================================================
   * Вкладки
   * ==================================================================== */

  function selectTab(name, opts) {
    const tabs = $$('[data-tab]');
    if (!tabs.some((t) => t.dataset.tab === name)) return false;

    tabs.forEach((t) => {
      const selected = t.dataset.tab === name;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
    });
    $$('[data-panel]').forEach((p) => {
      p.hidden = p.dataset.panel !== name;
    });

    if (!opts || opts.persist !== false) storageCall('setTab', name);
    return true;
  }

  function initTabs() {
    const tabs = $$('[data-tab]');

    tabs.forEach((tab) => {
      const panel = $('[data-panel="' + tab.dataset.tab + '"]');
      if (!panel) return;
      if (panel.id && !tab.hasAttribute('aria-controls')) tab.setAttribute('aria-controls', panel.id);
      if (tab.id && !panel.hasAttribute('aria-labelledby')) panel.setAttribute('aria-labelledby', tab.id);
    });

    if (tabs.length) {
      const saved = storageCall('getTab');
      const marked = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
      const initial = [saved, marked && marked.dataset.tab, tabs[0].dataset.tab].find(
        (n) => n && tabs.some((t) => t.dataset.tab === n)
      );
      selectTab(initial, { persist: false });
    }

    const offs = [
      delegate(document, 'click', '[data-tab]', (e, tab) => {
        if (tab.disabled || tab.getAttribute('aria-disabled') === 'true') return;
        if (tab.tagName === 'A') e.preventDefault();
        selectTab(tab.dataset.tab);
      }),

      delegate(document, 'keydown', '[data-tab]', (e, tab) => {
        if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
        const list = tab.closest('[role="tablist"]') || tab.parentElement;
        const group = $$('[data-tab]', list).filter((t) => !t.hidden && !t.disabled);
        const idx = group.indexOf(tab);
        if (idx === -1) return;

        let next = null;
        switch (e.key) {
          case 'ArrowRight': next = group[(idx + 1) % group.length]; break;
          case 'ArrowLeft': next = group[(idx - 1 + group.length) % group.length]; break;
          case 'Home': next = group[0]; break;
          case 'End': next = group[group.length - 1]; break;
          default: return;
        }
        e.preventDefault();
        if (next) {
          selectTab(next.dataset.tab);
          next.focus();
        }
      }),
    ];

    return register('tabs', offs);
  }

  /* ======================================================================
   * FAQ
   * ==================================================================== */

  function initFaq() {
    $$('.faq__q').forEach((q) => {
      if (!q.hasAttribute('aria-expanded')) q.setAttribute('aria-expanded', 'false');
    });

    const off = delegate(document, 'click', '.faq__q', (e, q) => {
      q.setAttribute('aria-expanded', String(q.getAttribute('aria-expanded') !== 'true'));
    });

    return register('faq', [off]);
  }

  /* ======================================================================
   * Экспорт
   * ==================================================================== */

  SC.ui = {
    $, $$, on, delegate, setOut, toast, openModal, closeModal,
    setTheme, toggleTheme, initTheme, initTabs, selectTab, initFaq, initModals,
    debounce, formatNumber, clamp,
  };
})(window);