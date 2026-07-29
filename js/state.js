/* Состояние приложения + сохранение своего профиля в localStorage. */

(function (X) {
  'use strict';

  var KEY_ME = 'expa.me.v1';
  var KEY_N  = 'expa.n.v1';
  var KEY_OB = 'expa.onboarded.v1';

  var S = {
    dataset: null,
    n: 150,
    seed: 20260729,

    mode: 'team',
    query: '',
    resolved: null,      // { names:{...}, label:'Криптография' }
    minLevel: 1,
    onlyReachable: false,

    selectedId: null,
    me: null             // { name, dept, status, skills:[{name,level}], hobbies:[...] }
  };

  /* ---------- Хранилище ---------- */

  function safeGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function safeSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* приватный режим — переживём */ }
  }
  function safeDel(k) {
    try { localStorage.removeItem(k); } catch (e) { /* ignore */ }
  }

  S.load = function () {
    var raw = safeGet(KEY_ME);
    if (raw) { try { S.me = JSON.parse(raw); } catch (e) { S.me = null; } }
    var n = parseInt(safeGet(KEY_N), 10);
    if (n === 60 || n === 150 || n === 400) S.n = n;
  };

  S.saveMe = function () {
    if (S.me) safeSet(KEY_ME, JSON.stringify(S.me));
  };

  S.saveN = function () { safeSet(KEY_N, String(S.n)); };

  S.isOnboarded = function () { return safeGet(KEY_OB) === '1'; };
  S.markOnboarded = function () { safeSet(KEY_OB, '1'); };

  S.resetMe = function () {
    S.me = null;
    safeDel(KEY_ME);
    safeDel(KEY_OB);
  };

  /* ---------- Данные ---------- */

  S.regenerate = function () {
    S.dataset = X.Data.generate(S.n, S.seed);
    if (S.me) S.injectMe();
    return S.dataset;
  };

  /**
   * Добавляет пользователя в граф как настоящего сотрудника.
   * Это замыкает онбординг: заполнил профиль — увидел себя среди людей.
   */
  S.injectMe = function () {
    var ds = S.dataset, me = S.me;
    if (!ds || !me) return;
    if (ds.byId['me']) return;

    var head = null;
    ds.people.forEach(function (p) {
      if (p.dept === me.dept && p.level === 1) head = p;
    });
    if (!head) head = ds.people[0];

    var node = {
      id: 'me',
      name: me.name || 'Вы',
      female: false,
      initials: (me.name || 'Вы').split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase(),
      color: 'hsl(215 80% 55%)',
      dept: me.dept,
      role: 'Это вы',
      level: 3,
      managerId: head.id,
      products: [head.products[0] || X.PRODUCTS[0].id],
      skills: (me.skills || []).map(function (s) {
        return { name: s.name, group: s.group || 'custom', level: s.level, confirmedBy: [] };
      }).sort(function (a, b) { return b.level - a.level; }),
      hobbies: (me.hobbies || []).slice(),
      reads: (me.reads || []).slice(),
      status: me.status || 'free',
      motto: me.motto || 'Только что появился в ExPa',
      hometown: '',
      birthday: '',
      isMe: true
    };

    X.Data.recompute(node);
    ds.people.push(node);
    ds.byId['me'] = node;
    ds.skillIndex = X.Skills.buildIndex(ds.people);
  };

  /** Пересобрать узел «я» после правки профиля. */
  S.refreshMe = function () {
    var ds = S.dataset;
    if (!ds) return;
    if (ds.byId['me']) {
      var i = ds.people.indexOf(ds.byId['me']);
      if (i >= 0) ds.people.splice(i, 1);
      delete ds.byId['me'];
    }
    S.injectMe();
  };

  /* ---------- Фильтрация ---------- */

  /** Проходит ли человек текущие фильтры (поиск, уровень, доступность). */
  S.passes = function (p) {
    if (S.onlyReachable && !p.reachable) return false;
    var lvl = S.resolved && !S.resolved.empty
      ? X.Data.levelIn(p, S.resolved.names)
      : p.maxLevel;
    if (S.resolved && !S.resolved.empty && lvl === 0) return false;
    return lvl >= S.minLevel;
  };

  S.activeNames = function () {
    return (S.resolved && !S.resolved.empty) ? S.resolved.names : null;
  };

  X.State = S;

})(window.ExPa);
