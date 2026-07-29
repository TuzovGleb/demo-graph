/* Нормализация, поиск и дедуп навыков.

   Дока прямо ставит вопрос: «ИИ и ИскИн — вроде одно и то же, но нет».
   В прототипе это решается нормализацией + словарём синонимов + расстоянием
   Левенштейна. В продакшене на это место встают эмбеддинги и куратор онтологии —
   механика интерфейса от этого не меняется. */

(function (X) {
  'use strict';

  var S = {};

  /** Приведение к канону: регистр, ё/е, пунктуация, лишние пробелы. */
  S.norm = function (s) {
    return String(s || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[.,;:!?()"'`]/g, ' ')
      .replace(/[-–—_/\\]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  /* ---------- Индекс навыков ---------- */

  /**
   * Строит индекс по каноническим навыкам.
   * people может быть null — тогда счётчики нулевые (используется до генерации).
   */
  S.buildIndex = function (people) {
    var byNorm = {};   // нормализованное имя/синоним → каноническая запись
    var list = [];     // канонические записи

    X.ALL_SKILLS.forEach(function (s) {
      var rec = { name: s.name, group: s.group, groupTitle: s.groupTitle, syn: s.syn, count: 0, top: 0 };
      list.push(rec);
      byNorm[S.norm(s.name)] = rec;
      s.syn.forEach(function (a) {
        if (!byNorm[S.norm(a)]) byNorm[S.norm(a)] = rec;
      });
    });

    if (people) {
      people.forEach(function (p) {
        p.skills.forEach(function (sk) {
          var rec = byNorm[S.norm(sk.name)];
          if (!rec) {
            rec = { name: sk.name, group: 'custom', groupTitle: 'Добавлено людьми', syn: [], count: 0, top: 0 };
            list.push(rec);
            byNorm[S.norm(sk.name)] = rec;
          }
          rec.count++;
          if (sk.level > rec.top) rec.top = sk.level;
        });
      });
    }

    return { list: list, byNorm: byNorm };
  };

  /* ---------- Поиск ---------- */

  /**
   * Насколько запрос q подходит навыку rec.
   * 0 — не подходит. Больше — лучше.
   */
  S.score = function (q, rec) {
    if (!q) return 0;
    var n = S.norm(rec.name);
    if (n === q) return 100;
    if (n.indexOf(q) === 0) return 80;
    if (n.indexOf(q) > 0) return 60;

    for (var i = 0; i < rec.syn.length; i++) {
      var a = S.norm(rec.syn[i]);
      if (a === q) return 90;
      if (a.indexOf(q) === 0) return 70;
      if (a.indexOf(q) > 0) return 40;
    }

    // «машинное обучение» найдётся по «обучение машин»
    var words = q.split(' ').filter(Boolean);
    if (words.length > 1 && words.every(function (w) { return n.indexOf(w) >= 0; })) return 50;

    return 0;
  };

  /** Автодополнение: топ подходящих навыков. */
  S.suggest = function (query, index, limit) {
    var q = S.norm(query);
    if (!q) return [];
    var out = [];
    index.list.forEach(function (rec) {
      var sc = S.score(q, rec);
      if (sc > 0) out.push({ rec: rec, score: sc });
    });
    out.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (b.rec.count !== a.rec.count) return b.rec.count - a.rec.count;
      return a.rec.name.localeCompare(b.rec.name);
    });
    return out.slice(0, limit || 6).map(function (o) { return o.rec; });
  };

  /**
   * Разрешает поисковый запрос в набор канонических имён навыков.
   * Возвращает { names: Set-подобный объект, label: 'Криптография', hits: n }
   */
  S.resolveQuery = function (query, index) {
    var q = S.norm(query);
    if (!q) return null;
    var matched = S.suggest(query, index, 4);
    if (!matched.length) return { names: {}, label: query, empty: true };

    var names = {};
    // Берём лучший + все с тем же скором (чтобы «дизайн» ловил и продуктовый, и моушн)
    var best = S.score(q, matched[0]);
    matched.forEach(function (rec) {
      if (S.score(q, rec) >= Math.min(best, 60)) names[rec.name] = true;
    });
    return { names: names, label: matched[0].name, list: matched, empty: false };
  };

  /* ---------- Дедуп ---------- */

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1), cur = new Array(b.length + 1), i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[b.length];
  }

  /**
   * Что делать с введённым пользователем навыком.
   *   { kind:'exact',  rec }              — это ровно существующий навык
   *   { kind:'merge',  rec, via:'синоним'}— похоже на существующий, предложить объединить
   *   { kind:'new',    name }             — правда новый, заводим в базу
   */
  S.classifyInput = function (raw, index) {
    var q = S.norm(raw);
    if (!q) return null;

    var direct = index.byNorm[q];
    if (direct) {
      return S.norm(direct.name) === q
        ? { kind: 'exact', rec: direct }
        : { kind: 'merge', rec: direct, via: raw.trim(), reason: 'synonym' };
    }

    // Близкое написание: «крпитография», «кубернетис»
    var best = null, bestD = 99;
    index.list.forEach(function (rec) {
      var cands = [S.norm(rec.name)].concat(rec.syn.map(S.norm));
      cands.forEach(function (c) {
        if (Math.abs(c.length - q.length) > 3) return;
        var d = levenshtein(q, c);
        var limit = c.length <= 5 ? 1 : (c.length <= 10 ? 2 : 3);
        if (d <= limit && d < bestD) { bestD = d; best = rec; }
      });
    });
    if (best) return { kind: 'merge', rec: best, via: raw.trim(), reason: 'typo' };

    // Вложенность: «продуктовый дизайн интерфейсов» ⊃ «продуктовый дизайн»
    var sub = null;
    index.list.forEach(function (rec) {
      var n = S.norm(rec.name);
      if (n.length >= 5 && (q.indexOf(n) >= 0 || n.indexOf(q) >= 0)) {
        if (!sub || rec.count > sub.count) sub = rec;
      }
    });
    if (sub) return { kind: 'merge', rec: sub, via: raw.trim(), reason: 'contains' };

    return { kind: 'new', name: raw.trim() };
  };

  S.levenshtein = levenshtein;
  X.Skills = S;

})(window.ExPa);
