/**
 * SC.final — итоговая и «сколько нужно на экзамене» (без DOM).
 */
(function (SC) {
  'use strict';

  var LEVELS = [
    { min: 90, tone: 'success', badge: 'Отлично' },
    { min: 70, tone: 'info', badge: 'Хорошо' },
    { min: 50, tone: 'warning', badge: 'Удовлетворительно' },
    { min: 0, tone: 'danger', badge: 'Низкий результат' }
  ];
  var CALC_FORMULA = 'Итог = РК × вес РК + экзамен × вес экзамена';
  var NEED_FORMULA = 'Экзамен = (цель − РК × вес РК) / вес экзамена';

  function isBlank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function toNumber(v) { return isBlank(v) ? NaN : Number(String(v).trim().replace(',', '.')); }
  function inRange(n) { return n >= 0 && n <= 100; }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function clamp(n, min, max) { return Math.min(Math.max(n, min), max); }
  function levelFor(value) { return LEVELS.filter(function (l) { return value >= l.min; })[0]; }

  function checkScore(raw, field, label, errors) {
    var n = toNumber(raw);
    if (!isBlank(raw) && !inRange(n)) errors.push({ field: field, message: label + ': от 0 до 100' });
    return n;
  }

  function parseWeights(raw, errors) {
    var n = toNumber(raw);
    if (!inRange(n)) { errors.push({ field: 'weightRk', message: 'Вес РК: от 0 до 100' }); return { w1: null, w2: null }; }
    var w1 = round2(n);
    return { w1: w1, w2: round2(100 - w1) };
  }

  function calc(rk, exam, weightRk) {
    var errors = [];
    var r = checkScore(rk, 'rk', 'РК', errors);
    var e = checkScore(exam, 'exam', 'Экзамен', errors);
    var weights = parseWeights(weightRk, errors);
    var w1 = weights.w1, w2 = weights.w2;

    var stats = { contributionRk: null, contributionExam: null, w1: w1, w2: w2, errors: errors };

    function result(value, badge, tone, sub, formula) {
      return { value: value, badge: badge, tone: tone, sub: sub, progress: value === null ? 0 : value, max: 100, formula: formula, stats: stats, weights: weights };
    }
    function empty(sub) { return result(null, 'Нет данных', 'info', sub, CALC_FORMULA); }

    if (errors.length) return empty('Проверьте введённые значения');
    if (isBlank(rk)) return empty('Введите баллы за РК');

    stats.contributionRk = round2(r * w1 / 100);
    if (isBlank(exam)) return empty('Введите баллы за экзамен');

    stats.contributionExam = round2(e * w2 / 100);
    var value = round2((r * w1 + e * w2) / 100);
    var level = levelFor(value);

    return result(value, level.badge, level.tone,
      'РК: ' + stats.contributionRk + ' · экзамен: ' + stats.contributionExam,
      'Итог = ' + r + ' × ' + w1 + '% + ' + e + ' × ' + w2 + '% = ' + value.toFixed(2));
  }

  function need(rk, target, weightRk) {
    var errors = [];
    var r = checkScore(rk, 'rk', 'РК', errors);
    var t = checkScore(target, 'target', 'Желаемый итог', errors);
    var weights = parseWeights(weightRk, errors);
    var w1 = weights.w1, w2 = weights.w2;

    if (w2 === 0) errors.push({ field: 'weightRk', message: 'Вес экзамена равен 0' });

    var stats = { contributionRk: null, required: null, w1: w1, w2: w2, errors: errors };

    function result(status, value, badge, tone, sub, formula) {
      return { value: value, badge: badge, tone: tone, sub: sub, progress: value === null ? 0 : clamp(value, 0, 100), max: 100, formula: formula, stats: stats, status: status };
    }
    function empty(sub) { return result('empty', null, 'Нет данных', 'info', sub, NEED_FORMULA); }

    if (errors.length) return empty(w2 === 0 ? 'Вес экзамена равен 0' : 'Проверьте введённые значения');
    if (isBlank(rk) || isBlank(target)) return empty('Введите РК и желаемый итог');

    var required = round2((t * 100 - r * w1) / w2);
    var formula = 'Экзамен = (' + t + ' − ' + r + ' × ' + w1 + '%) / ' + w2 + '% = ' + required.toFixed(2);
    stats.contributionRk = round2(r * w1 / 100);
    stats.required = required;

    if (required > 100) {
      return result('impossible', required, 'Недостижимо', 'danger', 'Даже при 100 на экзамене итог будет ' + round2((r * w1 + 100 * w2) / 100), formula);
    }
    if (required <= 0) {
      return result('guaranteed', 0, 'Гарантировано', 'success', 'Нужный итог уже достигнут', formula);
    }
    return result('ok', required, 'Нужно на экзамене', levelFor(required).tone, 'Минимум ' + required + ' из 100 для итога ' + t, formula);
  }

  SC.final = { calc: calc, need: need };
})(window.SC = window.SC || {});