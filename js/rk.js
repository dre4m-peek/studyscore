/**
 * SC.rk — чистая логика РК (без DOM).
 */
(function (SC) {
  'use strict';

  var LEVELS = [
    { min: 90, tone: 'success', badge: 'Отлично' },
    { min: 70, tone: 'info', badge: 'Хорошо' },
    { min: 50, tone: 'warning', badge: 'Удовлетворительно' },
    { min: 0, tone: 'danger', badge: 'Низкий результат' }
  ];
  var BASE_FORMULA = 'РК = текущий × вес₁ + рубежный × вес₂';

  function isBlank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function toNumber(v) { return isBlank(v) ? NaN : Number(String(v).trim().replace(',', '.')); }
  function inRange(n) { return n >= 0 && n <= 100; }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function calc(current, boundary, weight1) {
    var errors = [];
    var cur = toNumber(current), bound = toNumber(boundary), rawW1 = toNumber(weight1);

    if (!isBlank(current) && !inRange(cur)) errors.push({ field: 'current', message: 'Текущий контроль: 0–100' });
    if (!isBlank(boundary) && !inRange(bound)) errors.push({ field: 'boundary', message: 'Рубежный контроль: 0–100' });
    if (!inRange(rawW1)) errors.push({ field: 'weight1', message: 'Вес: от 0 до 100' });

    var w1 = inRange(rawW1) ? round2(rawW1) : null;
    var w2 = w1 === null ? null : round2(100 - w1);
    var stats = { contributionCurrent: null, contributionBoundary: null, w1: w1, w2: w2, errors: errors };
    var weights = { w1: w1, w2: w2 };

    if (errors.length || isBlank(current) || isBlank(boundary)) {
      var sub = errors.length ? 'Проверьте введённые значения' : (isBlank(current) && isBlank(boundary) ? 'Введите баллы' : 'Введите оба балла');
      return { value: null, badge: 'Нет данных', tone: 'info', sub: sub, progress: 0, max: 100, formula: BASE_FORMULA, stats: stats, weights: weights };
    }

    var value = round2((cur * w1 + bound * w2) / 100);
    var level = LEVELS.filter(function (l) { return value >= l.min; })[0];

    stats.contributionCurrent = round2(cur * w1 / 100);
    stats.contributionBoundary = round2(bound * w2 / 100);

    return {
      value: value, badge: level.badge, tone: level.tone,
      sub: 'Текущий: ' + stats.contributionCurrent + ' · рубежный: ' + stats.contributionBoundary,
      progress: value, max: 100,
      formula: 'РК = ' + cur + ' × ' + w1 + '% + ' + bound + ' × ' + w2 + '% = ' + value.toFixed(2),
      stats: stats, weights: weights
    };
  }

  SC.rk = { calc: calc };
})(window.SC = window.SC || {});