/* Генератор синтетической компании.

   Задача — не «случайные люди», а правдоподобная компания: пирамида подчинения,
   навыки коррелируют с подразделением, экспертов мало (степенное распределение),
   подтверждения приходят от тех, кто рядом по команде или продукту.

   Сценарий демо (криптография) досеивается явно — показ не должен зависеть от удачи. */

(function (X) {
  'use strict';

  var D = {};

  /* ---------- Вспомогательное ---------- */

  function initials(name) {
    var parts = name.split(' ');
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function avatarColor(id) {
    var h = 0;
    for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360;
    return 'hsl(' + h + ' 58% 46%)';
  }

  function makeName(rng, used) {
    for (var tries = 0; tries < 60; tries++) {
      var female = rng.chance(0.42);
      var first = rng.pick(female ? X.NAMES_F : X.NAMES_M);
      var last = rng.pick(X.SURNAMES) + (female ? 'а' : '');
      var full = first + ' ' + last;
      if (!used[full]) { used[full] = true; return { name: full, female: female }; }
    }
    return { name: 'Сотрудник ' + Object.keys(used).length, female: false };
  }

  /* ---------- Основной генератор ---------- */

  /**
   * @param {number} n     сколько человек
   * @param {number} seed  зерно — один и тот же seed даёт один и тот же граф
   */
  D.generate = function (n, seed) {
    var rng = new X.Rng(seed || 20260729);
    var used = {};
    var people = [];
    var idc = 0;

    function newId() { return 'p' + (++idc); }

    /* --- сколько подразделений при таком размере --- */
    var deptCount = n < 80 ? 6 : X.DEPTS.length;
    var depts = X.DEPTS.slice(0, deptCount);

    /* --- CEO --- */
    var ceoName = makeName(rng, used);
    var ceo = blank(newId(), ceoName, 'ceo', 'CEO', 0, null);
    people.push(ceo);

    /* --- Распределяем остальных по подразделениям --- */
    var rest = n - 1;
    var weights = depts.map(function () { return rng.float(0.7, 1.4); });
    var wsum = weights.reduce(function (a, b) { return a + b; }, 0);
    var sizes = weights.map(function (w) { return Math.max(3, Math.round(rest * w / wsum)); });

    // подгоняем сумму под rest
    var diff = rest - sizes.reduce(function (a, b) { return a + b; }, 0);
    var gi = 0;
    while (diff !== 0) {
      var idx = gi % sizes.length;
      if (diff > 0) { sizes[idx]++; diff--; }
      else if (sizes[idx] > 3) { sizes[idx]--; diff++; }
      gi++;
    }

    /* --- Внутри подразделения: глава → лиды → инженеры --- */
    depts.forEach(function (dept, di) {
      var size = sizes[di];

      var headName = makeName(rng, used);
      var head = blank(newId(), headName, dept.id, X.CHIEF_ROLES[dept.id], 1, ceo.id);
      people.push(head);

      var remaining = size - 1;
      var leadCount = Math.max(1, Math.round(remaining / 7));
      var leads = [];
      for (var l = 0; l < leadCount && remaining > 0; l++) {
        var ln = makeName(rng, used);
        var lead = blank(newId(), ln, dept.id, rng.pick(X.ROLES[dept.id]), 2, head.id);
        lead.isLead = true;
        people.push(lead); leads.push(lead); remaining--;
      }

      for (var k = 0; k < remaining; k++) {
        var pn = makeName(rng, used);
        var boss = leads.length ? leads[k % leads.length] : head;
        people.push(blank(newId(), pn, dept.id, rng.pick(X.ROLES[dept.id]), 3, boss.id));
      }
    });

    function blank(id, nm, deptId, role, level, managerId) {
      return {
        id: id,
        name: nm.name,
        female: nm.female,
        initials: initials(nm.name),
        color: avatarColor(id),
        dept: deptId,
        role: role,
        level: level,
        managerId: managerId,
        products: [],
        skills: [],
        hobbies: [],
        reads: [],
        status: 'work',
        motto: '',
        hometown: '',
        birthday: ''
      };
    }

    /* --- Продукты: собираем сбалансированные кросс-функциональные команды --- */
    var prodLoad = {};
    X.PRODUCTS.forEach(function (p) { prodLoad[p.id] = 0; });
    people.forEach(function (p) {
      if (p.dept === 'ceo') { p.products = X.PRODUCTS.slice(0, 3).map(function (x) { return x.id; }); return; }
      var first = rng.weighted(X.PRODUCTS, function (pr) { return 1 / (1 + prodLoad[pr.id] * 0.35); });
      p.products.push(first.id); prodLoad[first.id]++;
      if (rng.chance(0.28)) {
        var second = rng.weighted(X.PRODUCTS, function (pr) {
          return pr.id === first.id ? 0 : 1 / (1 + prodLoad[pr.id] * 0.35);
        });
        if (second.id !== first.id) { p.products.push(second.id); prodLoad[second.id]++; }
      }
    });

    /* --- Навыки --- */
    people.forEach(function (p) {
      var dept = X.DEPTS.filter(function (d) { return d.id === p.dept; })[0];
      var homeGroups = dept ? dept.groups : ['product', 'backend'];
      var pool = [];
      homeGroups.forEach(function (g) { pool = pool.concat(X.SKILL_BY_GROUP[g]); });

      var count = p.level === 0 ? 5 : (p.level === 1 ? rng.int(5, 7) : rng.int(3, 6));
      var core = rng.sample(pool, Math.max(2, count - 1));

      // одна-две компетенции из соседней области — так граф экспертизы становится связным
      var foreign = rng.sample(X.ALL_SKILLS.filter(function (s) {
        return homeGroups.indexOf(s.group) < 0;
      }), rng.chance(0.35) ? 2 : 1);

      var chosen = core.concat(foreign);
      var seen = {};
      chosen.forEach(function (s) {
        if (seen[s.name]) return;
        seen[s.name] = true;
        var isHome = homeGroups.indexOf(s.group) >= 0;
        // руководители чуть выше по своей области, но не «боги всего»
        var min = isHome ? 40 : 20;
        var max = isHome ? (p.level <= 1 ? 96 : 92) : 68;
        p.skills.push({ name: s.name, group: s.group, level: rng.powerLevel(min, max, 1.7), confirmedBy: [] });
      });

      p.skills.sort(function (a, b) { return b.level - a.level; });

      // хобби
      rng.sample(X.HOBBIES, rng.int(1, 3)).forEach(function (h) {
        p.hobbies.push({ name: h, level: rng.powerLevel(25, 100, 1.5) });
      });

      p.status = rng.weighted(X.STATUSES, function (s) { return s.w; }).id;
      p.motto = rng.pick(X.MOTTOS);
      p.hometown = rng.pick(X.CITIES);
      p.birthday = rng.int(1, 28) + ' ' + rng.pick(
        ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']);
    });

    /* --- Подтверждения ---
       Подтверждают те, кто рядом: своё подразделение, общий продукт,
       и особенно те, кто сам владеет этим навыком (им есть с чем сравнить). */
    var byDept = {}, bySkill = {};
    people.forEach(function (p) {
      (byDept[p.dept] = byDept[p.dept] || []).push(p);
      p.skills.forEach(function (s) { (bySkill[s.name] = bySkill[s.name] || []).push(p); });
    });

    people.forEach(function (p) {
      p.skills.forEach(function (s) {
        // вероятность и объём подтверждений растут с уровнем
        var t = Math.max(0, (s.level - 45) / 55);          // 0..1
        if (!rng.chance(0.12 + t * 0.8)) return;
        var want = Math.round(rng.powerLevel(1, 3 + t * 14, 1.4));

        var pool = (bySkill[s.name] || []).concat(byDept[p.dept] || []);
        var confirmers = {};
        for (var i = 0; i < want * 3 && Object.keys(confirmers).length < want; i++) {
          var c = rng.pick(pool);
          if (!c || c.id === p.id) continue;
          confirmers[c.id] = true;
        }
        s.confirmedBy = Object.keys(confirmers);
      });
    });

    /* --- Досев сценария демо --- */
    plantCryptoScenario(people, rng);

    /* --- Что читают ---
       Строго после досева: у героя сценария навыки меняются, а список
       читаемого должен опираться на итоговые сильнейшие темы. */
    people.forEach(function (p) { p.reads = pickReading(p, rng); });

    /* --- Производные величины --- */
    people.forEach(recompute);

    var byId = {};
    people.forEach(function (p) { byId[p.id] = p; });

    return {
      n: n,
      seed: seed,
      people: people,
      byId: byId,
      depts: depts,
      skillIndex: X.Skills.buildIndex(people)
    };
  };

  /**
   * Гарантирует убедительную историю про криптографию:
   * несколько носителей навыка, из них ровно один — сильный И доступный.
   * Без этого демо зависело бы от случайности генерации.
   */
  function plantCryptoScenario(people, rng) {
    var SKILL = 'Криптография';
    var sec = people.filter(function (p) { return p.dept === 'sec'; });
    var others = people.filter(function (p) { return p.dept !== 'sec' && p.level >= 2; });
    if (sec.length < 3) sec = people.slice(1, 6);

    var cast = rng.sample(sec, Math.min(4, sec.length))
      .concat(rng.sample(others, 2));

    // Роли в сценарии: герой — сильный и свободный; остальные — слабее либо заняты.
    var plan = [
      { level: 96, confirms: 13, status: 'free',     role: 'Криптограф' },
      { level: 88, confirms: 9,  status: 'fire',     role: null },
      { level: 81, confirms: 4,  status: 'focus',    role: null },
      { level: 74, confirms: 2,  status: 'vacation', role: null },
      { level: 58, confirms: 1,  status: 'work',     role: null },
      { level: 41, confirms: 0,  status: 'coffee',   role: null }
    ];

    cast.forEach(function (p, i) {
      var spec = plan[i];
      if (!spec) return;

      var sk = p.skills.filter(function (s) { return s.name === SKILL; })[0];
      if (!sk) {
        sk = { name: SKILL, group: 'sec', level: 0, confirmedBy: [] };
        p.skills.push(sk);
      }
      sk.level = spec.level;

      var pool = people.filter(function (q) { return q.id !== p.id; });
      sk.confirmedBy = rng.sample(pool, spec.confirms).map(function (q) { return q.id; });

      p.status = spec.status;
      if (spec.role) p.role = spec.role;
      p.skills.sort(function (a, b) { return b.level - a.level; });
    });
  }

  /**
   * Что человек читает и советует по своим темам.
   * Навыки отсортированы по убыванию уровня, поэтому источник достаётся
   * самому сильному навыку, который его «притянул»: курс по криптографии
   * подписан «Криптография», а не соседним навыком из той же области.
   */
  function pickReading(p, rng) {
    var pool = [], seen = {};
    p.skills.slice(0, 3).forEach(function (s) {
      (X.READING[s.group] || []).forEach(function (it) {
        if (seen[it.title]) return;
        seen[it.title] = true;
        pool.push({ kind: it.kind, title: it.title, by: it.by, src: it.src, topic: s.name });
      });
    });
    if (!pool.length) return [];

    // хотя бы одна книга: без книг список выглядит куцым именно там,
    // где карточка эксперта — главный экран демо
    var books = pool.filter(function (r) { return r.kind === 'book'; });
    var picked = books.length ? rng.sample(books, rng.int(1, 2)) : [];
    var taken = {};
    picked.forEach(function (r) { taken[r.title] = true; });

    var want = rng.int(4, 6) - picked.length;
    if (want > 0) {
      rng.sample(pool.filter(function (r) { return !taken[r.title]; }), want)
         .forEach(function (r) { picked.push(r); });
    }
    return picked;
  }

  /* ---------- Производные метрики ---------- */

  function recompute(p) {
    var confirmed = 0, self = 0, top = 0, validated = 0;
    p.skills.forEach(function (s) {
      var c = s.confirmedBy.length;
      self += s.level / 100;
      confirmed += (s.level / 100) * Math.min(c, 12);
      if (c > top) top = c;
      // «сильный подтверждённый навык»: и уровень высокий, и подтверждали многие
      if (s.level >= 75 && c > validated) validated = c;
    });
    p.selfScore = self;
    p.confirmedScore = confirmed;
    p.topConfirms = top;
    p.topValidated = validated;
    p.maxLevel = p.skills.length ? p.skills[0].level : 0;
    p.reachable = X.STATUS_BY_ID[p.status].reachable;
  }

  /** Уровень человека в конкретном навыке (0, если навыка нет). */
  D.levelIn = function (person, skillNames) {
    var best = 0;
    person.skills.forEach(function (s) {
      if (skillNames[s.name] && s.level > best) best = s.level;
    });
    return best;
  };

  /** Запись о навыке по имени. */
  D.skillOf = function (person, skillNames) {
    var best = null;
    person.skills.forEach(function (s) {
      if (skillNames[s.name] && (!best || s.level > best.level)) best = s;
    });
    return best;
  };

  D.recompute = recompute;
  X.Data = D;

})(window.ExPa);
