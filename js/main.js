/**
 * js/main.js — связывание логики и интерфейса StudyScore
 */
(function (SC) {
  'use strict';

  const ui = SC.ui;
  const storage = SC.storage;
  const { $, $$, on, delegate, setOut, toast, debounce, formatNumber, clamp } = ui;

  SC.CONFIG = {
    repo: 'https://github.com/ВАШ_ЛОГИН/studyscore',
    issues: 'https://github.com/ВАШ_ЛОГИН/studyscore/issues',
    license: 'https://github.com/ВАШ_ЛОГИН/studyscore/blob/main/LICENSE',
    version: '1.0.0'
  };

  const ECTS_OPTIONS = ['A', 'B', 'C', 'D', 'F'];
  const TAB_LABELS = { gpa: 'GPA', pct: 'Проценты', rk: 'РК', 'final': 'Итог' };

  let state = storage.getData();
  const lastResults = { gpa: null, pct: null, rk: null, 'final': null };

  /* ---------- Утилиты ---------- */

  function isBlank(v) {
    return v === undefined || v === null || String(v).trim() === '';
  }

  function activeTab() {
    const panel = $('[data-panel]:not([hidden])');
    return panel ? panel.dataset.panel : 'gpa';
  }

  function toneForPercent(v) {
    if (v === null || v === undefined) return 'neutral';
    if (v >= 90) return 'success';
    if (v >= 70) return 'info';
    if (v >= 50) return 'warning';
    return 'danger';
  }

  function clearFieldError(input) {
    if (!input) return;
    input.removeAttribute('aria-invalid');
    const field = input.closest('.field');
    if (field) {
      field.classList.remove('is-invalid');
      const msg = $('.field-msg', field);
      if (msg && msg.dataset.base !== undefined) msg.textContent = msg.dataset.base;
      else if (msg && !msg.id) msg.textContent = '';
    }
  }

  function setFieldError(input, message) {
    if (!input) return;
    input.setAttribute('aria-invalid', 'true');
    const field = input.closest('.field');
    if (field) {
      field.classList.add('is-invalid');
      const msg = $('.field-msg', field);
      if (msg) {
        if (msg.dataset.base === undefined) msg.dataset.base = msg.textContent;
        msg.textContent = message || '';
      }
    }
  }

  function saveAuto() {
    storage.setData(state);
  }
  const saveAutoDebounced = debounce(saveAuto, 250);

  function updateLiveBar() {
    const bar = $('#live-bar');
    const label = $('#live-label');
    const valueEl = $('#live-value');
    const badge = $('#live-badge');
    if (!bar || !label || !valueEl || !badge) return;

    const tab = activeTab();
    const res = lastResults[tab];
    label.textContent = TAB_LABELS[tab] || '';
    valueEl.textContent = res ? formatNumber(res.value, 2) : '—';
    badge.textContent = res ? res.badge : 'Нет данных';
    const tone = res ? res.tone : 'neutral';
    bar.setAttribute('data-tone', tone);
    badge.setAttribute('data-tone', tone);
  }

  /* ---------- GPA ---------- */

  const gpaRowsEl = $('#gpa-rows');
  const gpaTpl = $('#tpl-gpa-row');
  const gpaEmpty = $('#gpa-empty');
  const gpaResultEl = $('#gpa-result');

  function currentGpaScale() {
    const checked = $('input[name="gpa-scale"]:checked');
    return checked ? checked.value : '5';
  }

  function fillGradeSelect(select) {
    if (!select || select.options.length) return;
    ECTS_OPTIONS.forEach((letter) => {
      const opt = document.createElement('option');
      opt.value = letter;
      opt.textContent = letter;
      select.appendChild(opt);
    });
  }

  function syncGpaRowMode(row, scale) {
    const score = $('[data-field="score"]', row);
    const grade = $('[data-field="grade"]', row);
    if (!score || !grade) return;
    const isEcts = scale === 'ects';
    score.hidden = isEcts;
    grade.hidden = !isEcts;
    if (isEcts) fillGradeSelect(grade);
  }

  function createGpaRow(data) {
    const frag = gpaTpl.content.cloneNode(true);
    const li = $('li', frag);
    const scale = currentGpaScale();

    const nameEl = $('[data-field="name"]', li);
    const scoreEl = $('[data-field="score"]', li);
    const gradeEl = $('[data-field="grade"]', li);
    const creditsEl = $('[data-field="credits"]', li);

    if (data) {
      nameEl.value = data.name || '';
      if (scale === 'ects') {
        fillGradeSelect(gradeEl);
        gradeEl.value = ECTS_OPTIONS.indexOf(String(data.score).toUpperCase()) !== -1
          ? String(data.score).toUpperCase()
          : 'A';
      } else {
        scoreEl.value = data.score ?? '';
      }
      creditsEl.value = data.credits ?? '';
    } else if (scale === 'ects') {
      fillGradeSelect(gradeEl);
    }

    syncGpaRowMode(li, scale);
    gpaRowsEl.appendChild(frag);
  }

  function renderGpaRows() {
    gpaRowsEl.innerHTML = '';
    (state.gpa.rows || []).forEach(createGpaRow);
    gpaEmpty.hidden = gpaRowsEl.children.length > 0;
    syncGpaScaleUI();
  }

  function syncGpaScaleUI() {
    const scale = currentGpaScale();
    $$('input[name="gpa-scale"]').forEach((radio) => {
      radio.checked = radio.value === scale;
    });
    $$('li', gpaRowsEl).forEach((row) => syncGpaRowMode(row, scale));
  }

  function readGpaRows() {
    const scale = currentGpaScale();
    return $$('li', gpaRowsEl).map((li) => ({
      name: $('[data-field="name"]', li).value,
      score: scale === 'ects'
        ? $('[data-field="grade"]', li).value
        : $('[data-field="score"]', li).value,
      credits: $('[data-field="credits"]', li).value
    }));
  }

  function applyGpaErrors(res) {
    const rows = $$('li', gpaRowsEl);
    rows.forEach((li) => {
      clearFieldError($('[data-field="score"]', li));
      clearFieldError($('[data-field="grade"]', li));
      clearFieldError($('[data-field="credits"]', li));
    });
    const errors = res.stats && res.stats.errors ? res.stats.errors : [];
    errors.forEach((err) => {
      const li = rows[err.index];
      if (!li) return;
      const input = err.field === 'score'
        ? $(currentGpaScale() === 'ects' ? '[data-field="grade"]' : '[data-field="score"]', li)
        : $('[data-field="credits"]', li);
      setFieldError(input, err.message);
    });
  }

  function recalcGpa() {
    const scale = currentGpaScale();
    const rows = readGpaRows();
    const res = SC.gpa.calc(rows, scale);
    lastResults.gpa = res;

    state.gpa = { scale, rows };
    saveAutoDebounced();

    applyGpaErrors(res);
    setOut(gpaResultEl, Object.assign({}, res, { kind: 'gpa' }));
    updateLiveBar();
  }

  function initGpa() {
    if (!gpaRowsEl || !gpaTpl) return;

    delegate($('#panel-gpa'), 'change', 'input[name="gpa-scale"]', () => {
      state.gpa.scale = currentGpaScale();
      syncGpaScaleUI();
      recalcGpa();
    });

    on($('#gpa-add'), 'click', () => {
      createGpaRow(null);
      gpaEmpty.hidden = true;
      recalcGpa();
    });

    delegate(gpaRowsEl, 'input', 'input', recalcGpa);
    delegate(gpaRowsEl, 'change', 'select', recalcGpa);

    delegate(gpaRowsEl, 'click', '[data-action="remove"]', (e, btn) => {
      const row = btn.closest('li');
      if (row) row.remove();
      gpaEmpty.hidden = gpaRowsEl.children.length > 0;
      recalcGpa();
    });

    renderGpaRows();
    recalcGpa();
  }

  /* ---------- ПРОЦЕНТЫ ---------- */

  const pctRowsEl = $('#pct-rows');
  const pctTpl = $('#tpl-pct-row');
  const pctEmpty = $('#pct-empty');
  const pctResultEl = $('#pct-result');

  function createPctRow(data) {
    const frag = pctTpl.content.cloneNode(true);
    const li = $('li', frag);
    const nameEl = $('[data-field="name"]', li);
    const earnedEl = $('[data-field="earned"]', li);
    const maxEl = $('[data-field="max"]', li);

    if (data) {
      nameEl.value = data.name || '';
      earnedEl.value = data.earned ?? '';
      maxEl.value = data.max ?? '';
    }
    pctRowsEl.appendChild(frag);
  }

  function renderPctRows() {
    pctRowsEl.innerHTML = '';
    (state.pct.rows || []).forEach(createPctRow);
    pctEmpty.hidden = pctRowsEl.children.length > 0;
  }

  function readPctRows() {
    return $$('li', pctRowsEl).map((li) => ({
      name: $('[data-field="name"]', li).value,
      earned: $('[data-field="earned"]', li).value,
      max: $('[data-field="max"]', li).value
    }));
  }

  function updatePctRowOutputs(rowResults) {
    const rows = $$('li', pctRowsEl);
    rows.forEach((li, index) => {
      const out = $('[data-field="out"]', li);
      const val = rowResults[index];
      if (!out) return;
      if (val === null || val === undefined) {
        out.textContent = '—';
        out.setAttribute('data-tone', 'neutral');
      } else {
        out.textContent = formatNumber(val, 1) + '%';
        out.setAttribute('data-tone', toneForPercent(val));
      }
    });
  }

  function applyPctErrors(res) {
    const rows = $$('li', pctRowsEl);
    rows.forEach((li) => {
      clearFieldError($('[data-field="earned"]', li));
      clearFieldError($('[data-field="max"]', li));
    });
    const errors = res.stats && res.stats.errors ? res.stats.errors : [];
    errors.forEach((err) => {
      const li = rows[err.index];
      if (!li) return;
      setFieldError($('[data-field="' + err.field + '"]', li), err.message);
    });
  }

  function recalcPct() {
    const rows = readPctRows();
    const res = SC.percentages.calc(rows);
    lastResults.pct = res;

    state.pct = { rows };
    saveAutoDebounced();

    applyPctErrors(res);
    updatePctRowOutputs(res.rowResults || []);
    setOut(pctResultEl, Object.assign({}, res, { kind: 'pct' }));
    updateLiveBar();
  }

  function initPct() {
    if (!pctRowsEl || !pctTpl) return;

    on($('#pct-add'), 'click', () => {
      createPctRow(null);
      pctEmpty.hidden = true;
      recalcPct();
    });

    delegate(pctRowsEl, 'input', 'input', recalcPct);

    delegate(pctRowsEl, 'click', '[data-action="remove"]', (e, btn) => {
      const row = btn.closest('li');
      if (row) row.remove();
      pctEmpty.hidden = pctRowsEl.children.length > 0;
      recalcPct();
    });

    renderPctRows();
    recalcPct();
  }

  /* ---------- РК ---------- */

  const rkCurrent = $('#rk-current');
  const rkBoundary = $('#rk-boundary');
  const rkWeightRange = $('#rk-weight');
  const rkW1 = $('#rk-w1');
  const rkW2 = $('#rk-w2');
  const rkResultEl = $('#rk-result');

  function syncRkWeights(source) {
    let w1 = Number(String(source === 'range' ? rkWeightRange.value : rkW1.value).replace(',', '.'));
    if (!Number.isFinite(w1)) return;
    w1 = clamp(w1, 0, 100);
    if (source === 'range') {
      rkW1.value = String(w1);
    } else {
      rkWeightRange.value = String(Math.round(w1));
    }
    rkW2.value = String(Math.round((100 - w1) * 100) / 100);
    state.rk.weight = w1;
  }

  function recalcRk() {
    const cur = rkCurrent.value;
    const bound = rkBoundary.value;
    const w1 = rkW1.value;

    const res = SC.rk.calc(cur, bound, w1);
    lastResults.rk = res;

    state.rk = { current: cur, boundary: bound, weight: w1 };
    saveAutoDebounced();

    clearFieldError(rkCurrent);
    clearFieldError(rkBoundary);
    clearFieldError(rkW1);

    const errors = res.stats && res.stats.errors ? res.stats.errors : [];
    errors.forEach((err) => {
      if (err.field === 'current') setFieldError(rkCurrent, err.message);
      if (err.field === 'boundary') setFieldError(rkBoundary, err.message);
      if (err.field === 'weight1') setFieldError(rkW1, err.message);
    });

    const stats = Object.assign({}, res.stats, { weights: res.weights });
    setOut(rkResultEl, Object.assign({}, res, { stats, kind: 'rk' }));
    updateLiveBar();
  }

  function initRk() {
    if (!rkCurrent || !rkBoundary) return;

    rkCurrent.value = state.rk.current ?? '';
    rkBoundary.value = state.rk.boundary ?? '';
    const initialW = isBlank(state.rk.weight) ? 50 : clamp(Number(state.rk.weight), 0, 100);
    rkW1.value = String(initialW);
    rkWeightRange.value = String(Math.round(initialW));
    rkW2.value = String(100 - initialW);

    on(rkCurrent, 'input', recalcRk);
    on(rkBoundary, 'input', recalcRk);

    on(rkWeightRange, 'input', () => {
      syncRkWeights('range');
      recalcRk();
    });

    on(rkW1, 'input', () => {
      syncRkWeights('input');
      recalcRk();
    });

    on($('#rk-to-final'), 'click', () => {
      const res = lastResults.rk;
      if (!res || res.value === null) {
        toast('Сначала введите оба балла РК', 'warning');
        return;
      }
      const finRk = $('#fin-rk');
      if (finRk) {
        finRk.value = String(res.value);
        state['final'].rk = finRk.value;
        recalcFinal();
      }
      ui.selectTab('final');
      updateLiveBar();
      toast('Баллы РК переданы в итоговую', 'success');
    });

    recalcRk();
  }

  /* ---------- ИТОГОВАЯ ---------- */

  const finRk = $('#fin-rk');
  const finExam = $('#fin-exam');
  const finW1 = $('#fin-w1');
  const finW2 = $('#fin-w2');
  const finTarget = $('#fin-target');
  const finResultEl = $('#fin-result');
  const finGoalEl = $('#fin-goal');

  function applyFinalPreset(preset) {
    if (!preset) return;
    if (preset === 'custom') {
      finW1.disabled = false;
      return;
    }
    const parts = preset.split('-');
    if (parts.length === 2) {
      finW1.value = parts[0];
      finW1.disabled = true;
      finW2.value = parts[1];
      state['final'].weightRk = parts[0];
    }
  }

  function syncFinalPresetUI(preset) {
    $$('input[name="fin-preset"]').forEach((r) => {
      r.checked = r.value === preset;
    });
    applyFinalPreset(preset);
  }

  function syncFinalWeights(source) {
    let w1 = Number(String(finW1.value).replace(',', '.'));
    if (!Number.isFinite(w1)) return;
    w1 = clamp(w1, 0, 100);
    if (source === 'input') finW1.value = String(w1);
    finW2.value = String(Math.round((100 - w1) * 100) / 100);
    state['final'].weightRk = w1;
  }

  function recalcFinal() {
    const rk = finRk.value;
    const exam = finExam.value;
    const w1 = finW1.value;
    const target = finTarget.value;
    const presetEl = $('input[name="fin-preset"]:checked');
    const preset = presetEl ? presetEl.value : '40-60';

    const res = SC.final.calc(rk, exam, w1);
    const goalRes = SC.final.need(rk, target, w1);
    lastResults['final'] = res;

    state['final'] = {
      rk: rk,
      exam: exam,
      weightRk: w1,
      target: target,
      preset: preset
    };
    saveAutoDebounced();

    clearFieldError(finRk);
    clearFieldError(finExam);
    clearFieldError(finW1);
    clearFieldError(finTarget);

    const errors = res.stats && res.stats.errors ? res.stats.errors : [];
    errors.forEach((err) => {
      if (err.field === 'rk') setFieldError(finRk, err.message);
      if (err.field === 'exam') setFieldError(finExam, err.message);
      if (err.field === 'weightRk') setFieldError(finW1, err.message);
    });

    const statsCalc = Object.assign({}, res.stats, { weights: res.weights });
    setOut(finResultEl, Object.assign({}, res, { stats: statsCalc, kind: 'final' }));

    const statsGoal = Object.assign({}, goalRes.stats, { weights: goalRes.weights });
    setOut(finGoalEl, Object.assign({}, goalRes, { stats: statsGoal, kind: 'final' }));

    updateLiveBar();
  }

  function initFinal() {
    if (!finRk || !finExam) return;

    finRk.value = state['final'].rk ?? '';
    finExam.value = state['final'].exam ?? '';
    finTarget.value = state['final'].target ?? '';

    const savedPreset = state['final'].preset || '40-60';
    syncFinalPresetUI(savedPreset);
    if (!state['final'].weightRk && savedPreset !== 'custom') {
      applyFinalPreset(savedPreset);
    } else {
      finW1.value = state['final'].weightRk ?? '40';
      if (savedPreset === 'custom') finW1.disabled = false;
      syncFinalWeights('input');
    }

    on(finRk, 'input', recalcFinal);
    on(finExam, 'input', recalcFinal);
    on(finTarget, 'input', recalcFinal);

    delegate($('#panel-final'), 'change', 'input[name="fin-preset"]', (e, radio) => {
      applyFinalPreset(radio.value);
      recalcFinal();
    });

    on(finW1, 'input', () => {
      syncFinalWeights('input');
      recalcFinal();
    });

    on($('#fin-pull-rk'), 'click', () => {
      const val = lastResults.rk && lastResults.rk.value !== null
        ? lastResults.rk.value
        : (Number(String(rkCurrent && rkCurrent.value || '').replace(',', '.')));
      if (Number.isFinite(val)) {
        finRk.value = String(val);
        recalcFinal();
        toast('РК подставлен из вкладки РК', 'info');
      } else {
        toast('Во вкладке РК пока нет результата', 'warning');
      }
    });

    delegate($('#fin-goal'), 'click', '.chip[data-target]', (e, chip) => {
      finTarget.value = chip.dataset.target;
      recalcFinal();
    });

    recalcFinal();
  }

  /* ---------- Общие действия ---------- */

  function downloadFile(filename, content) {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function applyStateToDom(newState) {
    state = storage.normalize ? storage.normalize(newState) : newState;

    $$('input[name="gpa-scale"]').forEach((r) => {
      r.checked = r.value === state.gpa.scale;
    });
    renderGpaRows();
    recalcGpa();

    renderPctRows();
    recalcPct();

    rkCurrent.value = state.rk.current ?? '';
    rkBoundary.value = state.rk.boundary ?? '';
    const w = isBlank(state.rk.weight) ? 50 : clamp(Number(state.rk.weight), 0, 100);
    rkW1.value = String(w);
    rkWeightRange.value = String(Math.round(w));
    rkW2.value = String(100 - w);
    recalcRk();

    finRk.value = state['final'].rk ?? '';
    finExam.value = state['final'].exam ?? '';
    finTarget.value = state['final'].target ?? '';
    const preset = state['final'].preset || '40-60';
    syncFinalPresetUI(preset);
    if (preset !== 'custom') {
      applyFinalPreset(preset);
    } else {
      finW1.disabled = false;
      finW1.value = state['final'].weightRk ?? '40';
      syncFinalWeights('input');
    }
    recalcFinal();
    updateLiveBar();
  }

  function initToolbar() {
    on($('#btn-save'), 'click', () => {
      const ok = storage.setData(state);
      toast(ok ? 'Данные сохранены' : 'Не удалось сохранить', ok ? 'success' : 'danger');
    });

    on($('#btn-export'), 'click', () => {
      const out = storage.exportJSON();
      downloadFile(out.filename, out.content);
      toast('Файл экспортирован', 'success');
    });

    const fileInput = $('#file-import');
    on($('#btn-import'), 'click', () => {
      if (fileInput) fileInput.click();
    });

    on(fileInput, 'change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = storage.importJSON(String(reader.result || ''));
        if (res.ok) {
          storage.setData(res.data);
          applyStateToDom(res.data);
          toast('Данные импортированы', 'success');
        } else {
          toast(res.error || 'Ошибка импорта', 'danger');
        }
        fileInput.value = '';
      };
      reader.onerror = () => {
        toast('Не удалось прочитать файл', 'danger');
        fileInput.value = '';
      };
      reader.readAsText(file);
    });

    on($('#btn-reset'), 'click', () => {
      const tab = activeTab();
      const backup = JSON.parse(JSON.stringify(storage.getData()));

      if (tab === 'gpa') {
        state.gpa = { scale: '5', rows: [] };
        $$('input[name="gpa-scale"]').forEach((r) => { r.checked = r.value === '5'; });
        renderGpaRows();
        recalcGpa();
      } else if (tab === 'pct') {
        state.pct = { rows: [] };
        renderPctRows();
        recalcPct();
      } else if (tab === 'rk') {
        state.rk = { current: '', boundary: '', weight: 50 };
        rkCurrent.value = '';
        rkBoundary.value = '';
        rkW1.value = '50';
        rkWeightRange.value = '50';
        rkW2.value = '50';
        recalcRk();
      } else if (tab === 'final') {
        state['final'] = { rk: '', exam: '', weightRk: '40', target: '', preset: '40-60' };
        finRk.value = '';
        finExam.value = '';
        finTarget.value = '';
        syncFinalPresetUI('40-60');
        applyFinalPreset('40-60');
        recalcFinal();
      }

      storage.setData(state);
      toast('Раздел очищен', 'info', {
        action: {
          label: 'Отменить',
          onClick: () => {
            storage.setData(backup);
            applyStateToDom(backup);
            toast('Действие отменено', 'success');
          }
        }
      });
    });
  }

  function initThemeToggle() {
    const btn = $('#theme-toggle');
    if (!btn) return;
    on(btn, 'click', () => {
      ui.toggleTheme();
    });
  }

  function initConfigLinks() {
    const cfg = SC.CONFIG;
    $$('[data-gh]').forEach((el) => {
      const key = el.dataset.gh;
      if (cfg && cfg[key]) el.setAttribute('href', cfg[key]);
    });
    $$('[data-app-version]').forEach((el) => {
      el.textContent = cfg.version;
    });
  }

  function initPwa() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }
  }

  function init() {
    initConfigLinks();
    ui.initTheme();
    ui.initTabs();
    ui.initFaq();
    ui.initModals();
    initThemeToggle();

    initGpa();
    initPct();
    initRk();
    initFinal();
    initToolbar();

    on(document, 'click', (e) => {
      if (e.target instanceof Element && e.target.closest('[data-tab]')) {
        setTimeout(updateLiveBar, 0);
      }
    });

    updateLiveBar();
    initPwa();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  SC.main = { init };
})(window.SC = window.SC || {});