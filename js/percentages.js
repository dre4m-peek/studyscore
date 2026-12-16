/**
 * SC.percentages — чистая логика процентов (без DOM).
 */
(function (SC) {
  'use strict';

  var LEVELS = [
    { min: 90, tone: 'success', badge: 'Отлично' },
    { min: 70, tone: 'info', badge: 'Хорошо' },
    { min: 50, tone: 'warning', badge: 'Удовлетворительно' },
    { min: 0, tone: 'danger', badge: 'Низкий результат' }
  ];
  var BASE_FORMULA = 'Процент = Σ(набрано) / Σ(максимум) × 100';

  function isBlank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function toNumber(v) { return isBlank(v) ? NaN : Number(String(v).trim().replace(',', '.')); }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function calc(rows) {
    var errors = [];
    var rowResults = [];
    var totalEarned = 0, totalMax = 0, count = 0, badRows = 0;

    Array.from(rows || []).forEach(function (row, index) {
      rowResults.push(null);
      if (!row || (isBlank(row.earned) && isBlank(row.max))) return;

      var earned = toNumber(row.earned);
      var max = toNumber(row.max);
      var earnedOk = isFinite(earned) && earned >= 0;
      var maxOk = isFinite(max) && max > 0;
      var message = '';

      if (!earnedOk) errors.push({ index: index, field: 'earned', message: 'Набранный балл должен быть не меньше 0' });
      if (!maxOk) errors.push({ index: index, field: 'max', message: 'Максимум должен быть больше 0' });
      if (earnedOk && maxOk && earned > max) {
        message = 'Набранный балл не может превышать максимум';
        errors.push({ index: index, field: 'earned', message: message });
      }
      if (!earnedOk || !maxOk || message) { badRows += 1; return; }

      rowResults[index] = round2(earned / max * 100);
      totalEarned += earned; totalMax += max; count += 1;
    });

    var stats = { count: count, totalEarned: round2(totalEarned), totalMax: round2(totalMax), errors: errors };

    if (!count) {
      return {
        value: null, badge: 'Нет данных', tone: 'info',
        sub: errors.length ? 'Проверьте введённые значения' : 'Добавьте набранные и максимальные баллы',
        progress: 0, max: 100, formula: BASE_FORMULA, stats: stats, rowResults: rowResults
      };
    }

    var value = round2(totalEarned / totalMax * 100);
    var level = LEVELS.filter(function (l) { return value >= l.min; })[0];

    return {
      value: value, badge: level.badge, tone: level.tone,
      sub: 'Набрано ' + stats.totalEarned + ' из ' + stats.totalMax + (badRows ? ' · строк с ошибками: ' + badRows : ''),
      progress: value, max: 100,
      formula: BASE_FORMULA + ' = ' + stats.totalEarned + ' / ' + stats.totalMax + ' × 100 = ' + value.toFixed(2) + '%',
      stats: stats, rowResults: rowResults
    };
  }

  SC.percentages = { calc: calc };
})(window.SC = window.SC || {});