/**
 * SC.gpa — чистая логика расчёта GPA (без DOM).
 */
(function (SC) {
  'use strict';

  var ECTS = { A: 4, B: 3, C: 2, D: 1, F: 0 };
  var SCALES = { '5': 5, '4': 4, ects: 4, '100': 100 };
  var LEVELS = [
    { min: 90, tone: 'success', badge: 'Отлично' },
    { min: 70, tone: 'info', badge: 'Хорошо' },
    { min: 50, tone: 'warning', badge: 'Удовлетворительно' },
    { min: 0, tone: 'danger', badge: 'Низкий результат' }
  ];

  function isBlank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function toNumber(v) {
    if (isBlank(v)) return NaN;
    return Number(String(v).trim().replace(',', '.'));
  }
  function parseScore(raw, scale) {
    if (scale === 'ects') {
      var letter = isBlank(raw) ? '' : String(raw).trim().toUpperCase();
      return Object.prototype.hasOwnProperty.call(ECTS, letter) ? ECTS[letter] : NaN;
    }
    var n = toNumber(raw);
    return n >= 0 && n <= SCALES[scale] ? n : NaN;
  }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function calc(rows, scale) {
    var key = String(scale).toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(SCALES, key)) {
      throw new Error('SC.gpa: неизвестная шкала «' + scale + '»');
    }
    var max = SCALES[key];
    var valid = [];
    var errors = [];

    (rows || []).forEach(function (row, index) {
      if (!row || (isBlank(row.score) && isBlank(row.credits))) return;
      var score = parseScore(row.score, key);
      var credits = toNumber(row.credits);
      var scoreOk = !isNaN(score);
      var creditsOk = isFinite(credits) && credits > 0;
      if (!scoreOk) {
        errors.push({ index: index, field: 'score', message: key === 'ects' ? 'Оценка A, B, C, D или F' : 'Балл от 0 до ' + max });
      }
      if (!creditsOk) {
        errors.push({ index: index, field: 'credits', message: 'Кредиты должны быть больше 0' });
      }
      if (scoreOk && creditsOk) valid.push({ score: score, credits: credits });
    });

    var totalPoints = 0, totalCredits = 0;
    valid.forEach(function (r) { totalPoints += r.score * r.credits; totalCredits += r.credits; });

    var stats = { count: valid.length, totalCredits: round2(totalCredits), totalPoints: round2(totalPoints), percent: 0, best: null, worst: null, errors: errors };

    if (!valid.length) {
      return { value: null, badge: 'Нет данных', tone: 'info', sub: errors.length ? 'Проверьте введённые значения' : 'Добавьте оценки и кредиты', progress: 0, max: max, formula: 'GPA = Σ(балл × кредиты) / Σ(кредиты)', stats: stats };
    }

    var value = round2(totalPoints / totalCredits);
    var percent = round2(value / max * 100);
    var level = LEVELS.filter(function (l) { return percent >= l.min; })[0];
    var scores = valid.map(function (r) { return r.score; });
    stats.percent = percent;
    stats.best = Math.max.apply(null, scores);
    stats.worst = Math.min.apply(null, scores);

    var badRows = errors.filter(function (e, i) { return i === 0 || errors[i - 1].index !== e.index; }).length;

    return {
      value: value, badge: level.badge, tone: level.tone,
      sub: 'Предметов: ' + valid.length + ' · кредитов: ' + stats.totalCredits + (badRows ? ' · строк с ошибками: ' + badRows : ''),
      progress: percent, max: max,
      formula: 'GPA = Σ(балл × кредиты) / Σ(кредиты) = ' + stats.totalPoints + ' / ' + stats.totalCredits + ' = ' + value.toFixed(2),
      stats: stats
    };
  }

  SC.gpa = { calc: calc };
})(window.SC = window.SC || {});