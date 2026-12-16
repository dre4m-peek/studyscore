/**
 * SC.storage — localStorage, экспорт/импорт JSON (без DOM).
 */
(function (SC) {
  'use strict';

  var KEYS = { theme: 'sc.theme', tab: 'sc.tab', data: 'sc.data' };
  var THEME_AS_JSON = true;
  var THEMES = ['light', 'dark'];
  var TABS = ['gpa', 'pct', 'rk', 'final'];
  var SCALES = ['5', '4', 'ects', '100'];
  var SECTIONS = ['gpa', 'pct', 'rk', 'final'];
  var memory = Object.create(null);

  function warn(message, error) { console.warn('SC.storage: ' + message, error || ''); }
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  function read(key) {
    if (key in memory) return memory[key];
    try { return window.localStorage.getItem(key); } catch (e) { warn('не удалось прочитать ' + key, e); return null; }
  }
  function write(key, raw) {
    try { window.localStorage.setItem(key, raw); delete memory[key]; return true; }
    catch (e) { memory[key] = raw; warn('не удалось сохранить ' + key, e); return false; }
  }
  function get(key) {
    var raw = read(key);
    if (raw === null) return null;
    try { return JSON.parse(raw); } catch (e) { warn('повреждённые данные в ' + key, e); return null; }
  }
  function set(key, value) {
    try { var raw = JSON.stringify(value); return raw === undefined ? false : write(key, raw); }
    catch (e) { warn('значение не переводится в JSON: ' + key, e); return false; }
  }
  function remove(key) {
    delete memory[key];
    try { window.localStorage.removeItem(key); return true; } catch (e) { warn('не удалось удалить ' + key, e); return false; }
  }
  function isAvailable() {
    try { var probe = 'sc.__probe__'; window.localStorage.setItem(probe, '1'); window.localStorage.removeItem(probe); return true; }
    catch (e) { warn('localStorage недоступен', e); return false; }
  }

  function getTheme() {
    var raw = read(KEYS.theme);
    var theme = raw === null ? '' : String(raw).replace(/"/g, '');
    return THEMES.indexOf(theme) === -1 ? 'light' : theme;
  }
  function setTheme(theme) {
    if (THEMES.indexOf(theme) === -1) return false;
    return write(KEYS.theme, THEME_AS_JSON ? JSON.stringify(theme) : theme);
  }
  function getTab() {
    var tab = get(KEYS.tab);
    return TABS.indexOf(tab) === -1 ? 'gpa' : tab;
  }
  function setTab(tab) { return TABS.indexOf(tab) === -1 ? false : set(KEYS.tab, tab); }

  function field(v, fallback) {
    if (typeof v === 'string' || (typeof v === 'number' && isFinite(v))) return v;
    return fallback === undefined ? '' : fallback;
  }
  function rows(list, keys) {
    if (!Array.isArray(list)) return [];
    return list.filter(isObject).map(function (row) {
      var clean = {};
      keys.forEach(function (k) { clean[k] = field(row[k]); });
      return clean;
    });
  }

  function normalize(data) {
    var src = isObject(data) ? data : {};
    var gpa = isObject(src.gpa) ? src.gpa : {};
    var pct = isObject(src.pct) ? src.pct : {};
    var rk = isObject(src.rk) ? src.rk : {};
    var fin = isObject(src['final']) ? src['final'] : {};
    var scale = String(gpa.scale);

    return {
      gpa: { scale: SCALES.indexOf(scale) === -1 ? '5' : scale, rows: rows(gpa.rows, ['name', 'score', 'credits']) },
      pct: { rows: rows(pct.rows, ['name', 'earned', 'max']) },
      rk: { current: field(rk.current), boundary: field(rk.boundary), weight: field(rk.weight, 60) },
      'final': { rk: field(fin.rk), exam: field(fin.exam), weightRk: field(fin.weightRk, 60), target: field(fin.target), preset: field(fin.preset) }
    };
  }

  function hasShape(data) {
    return isObject(data) && SECTIONS.every(function (s) { return has(data, s) && isObject(data[s]); });
  }

  function getData() { return normalize(get(KEYS.data)); }
  function setData(data) {
    try {
      if (!hasShape(data)) { warn('setData: неверная форма данных'); return false; }
      return set(KEYS.data, normalize(data));
    } catch (e) { warn('setData: ошибка', e); return false; }
  }

  function patch(path, value) {
    try {
      var parts = String(path).split('.');
      var data = getData();
      var node = data;
      var last = parts.pop();
      for (var i = 0; i < parts.length; i++) {
        if (!has(node, parts[i])) return false;
        node = node[parts[i]];
        if (node === null || typeof node !== 'object') return false;
      }
      if (!has(node, last)) return false;
      var old = node[last];
      var valid;
      if (Array.isArray(old)) valid = Array.isArray(value);
      else if (isObject(old)) valid = isObject(value);
      else if (last === 'scale') valid = SCALES.indexOf(String(value)) !== -1;
      else valid = typeof value === 'string' || (typeof value === 'number' && isFinite(value));
      if (!valid) return false;
      node[last] = value;
      return setData(data);
    } catch (e) { warn('patch: ошибка для ' + path, e); return false; }
  }

  function clearData() { return remove(KEYS.data); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function exportJSON() {
    var data = getData();
    var now = new Date();
    var date = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    return { filename: 'student-calculator-' + date + '.json', content: JSON.stringify(data, null, 2), data: data };
  }

  function importJSON(text) {
    function fail(message) { return { ok: false, data: null, error: message }; }
    try {
      var parsed = JSON.parse(String(text).replace(/^\uFEFF/, ''));
      if (!hasShape(parsed)) return fail('В файле нет разделов gpa, pct, rk и final');
      return { ok: true, data: normalize(parsed), error: null };
    } catch (e) { return fail('Файл не является корректным JSON'); }
  }

  SC.storage = {
    get: get, set: set, remove: remove, getTheme: getTheme, setTheme: setTheme,
    getTab: getTab, setTab: setTab, getData: getData, setData: setData,
    patch: patch, clearData: clearData, exportJSON: exportJSON, importJSON: importJSON,
    isAvailable: isAvailable
  };
})(window.SC = window.SC || {});