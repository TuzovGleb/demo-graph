/* Три раскладки графа из доки:
     Команда    — кто под кем работает, цвет = подразделение
     Продукт    — кто на каком продукте (человек может быть на нескольких)
     Экспертиза — двудольный граф: узлы-навыки и люди вокруг, эксперт ближе к центру

   Каждая возвращает { nodes, links } для d3-force. */

(function (X) {
  'use strict';

  var L = {};
  var R_MIN = 4.5, R_MAX = 17;

  /* ---------- Вес и «подтверждённость» человека ---------- */

  /**
   * Если активен поиск — считаем по найденному навыку (важно: узел показывает
   * экспертизу именно в том, что ищут). Если нет — по всей подтверждённой экспертизе.
   */
  L.personWeight = function (p, names) {
    if (names) {
      var s = X.Data.skillOf(p, names);
      if (!s) return 0;
      return (s.level / 100) * (1 + Math.min(s.confirmedBy.length, 12));
    }
    return p.confirmedScore + p.selfScore * 0.35;
  };

  /**
   * 0 — только самооценка, 1 — подтверждён, 2 — подтверждён многими.
   *
   * Без поиска «многими» — это не «хоть где-то насобирал подтверждений»
   * (так золотыми становятся почти все), а «есть сильный навык, который
   * подтвердили многие»: уровень ≥75 и ≥7 подтверждений.
   * При активном поиске считаем по найденному навыку — там достаточно 5.
   */
  L.personTier = function (p, names) {
    if (names) {
      var s = X.Data.skillOf(p, names);
      var c = s ? s.confirmedBy.length : 0;
      return c >= 5 ? 2 : (c >= 1 ? 1 : 0);
    }
    if (p.topValidated >= 7) return 2;
    return p.topConfirms >= 1 ? 1 : 0;
  };

  function scaleRadii(nodes, names) {
    var max = 0;
    nodes.forEach(function (nd) {
      if (nd.kind !== 'person') return;
      nd.w = L.personWeight(nd.p, names);
      if (nd.w > max) max = nd.w;
    });
    if (max <= 0) max = 1;
    nodes.forEach(function (nd) {
      if (nd.kind !== 'person') return;
      nd.r = R_MIN + (R_MAX - R_MIN) * Math.sqrt(nd.w / max);
      nd.tier = L.personTier(nd.p, names);
    });
  }

  function personNode(p) {
    return {
      id: p.id, kind: 'person', p: p,
      label: p.name,
      color: (X.DEPTS.filter(function (d) { return d.id === p.dept; })[0] || { color: '#6b7690' }).color,
      r: 6, tier: 0, w: 0,
      phase: (p.id.charCodeAt(1) || 1) * 0.7
    };
  }

  /* ---------- Команда ---------- */

  L.team = function (ds, names) {
    var nodes = ds.people.map(personNode);
    var index = {};
    nodes.forEach(function (nd) { index[nd.id] = nd; });

    var links = [];
    ds.people.forEach(function (p) {
      if (p.managerId && index[p.managerId]) {
        links.push({ source: p.id, target: p.managerId, kind: 'reports', strength: 1 });
      }
    });

    scaleRadii(nodes, names);
    // CEO крупнее — иначе центр иерархии теряется среди экспертов
    nodes.forEach(function (nd) {
      if (nd.p.level === 0) nd.r = Math.max(nd.r, 15);
      else if (nd.p.level === 1) nd.r = Math.max(nd.r, 10);
      nd.ring = nd.p.level;
    });

    return { nodes: nodes, links: links, hasHubs: false };
  };

  /* ---------- Продукт ---------- */

  L.product = function (ds, names) {
    var nodes = ds.people.map(personNode);
    var index = {};
    nodes.forEach(function (nd) { index[nd.id] = nd; });

    var counts = {};
    ds.people.forEach(function (p) {
      p.products.forEach(function (pr) { counts[pr] = (counts[pr] || 0) + 1; });
    });

    var links = [];
    X.PRODUCTS.forEach(function (pr) {
      if (!counts[pr.id]) return;
      var hub = {
        id: 'prod:' + pr.id, kind: 'product',
        label: pr.name, color: pr.color,
        r: 15 + Math.min(13, Math.sqrt(counts[pr.id]) * 3.4),
        count: counts[pr.id], tier: 0, phase: 0
      };
      nodes.push(hub);
      index[hub.id] = hub;
    });

    ds.people.forEach(function (p) {
      p.products.forEach(function (pr) {
        if (index['prod:' + pr]) {
          links.push({ source: p.id, target: 'prod:' + pr, kind: 'works', strength: 1 });
        }
      });
    });

    scaleRadii(nodes, names);
    // цвет человека — по основному продукту, так команды читаются
    nodes.forEach(function (nd) {
      if (nd.kind !== 'person') return;
      var main = nd.p.products[0];
      var pr = X.PRODUCTS.filter(function (x) { return x.id === main; })[0];
      if (pr) nd.color = pr.color;
    });

    return { nodes: nodes, links: links, hasHubs: true };
  };

  /* ---------- Экспертиза ---------- */

  L.expertise = function (ds, names) {
    var MIN_LEVEL = 55;
    var HUBS = ds.people.length > 200 ? 16 : 12;

    /* Центры выбираем по одному из каждой области по кругу, а не просто топ по
       численности: иначе наверх всплывают навыки из самых маленьких групп
       (в группе «Продукт» их 6, значит на каждый приходится больше людей),
       и вместо карты компетенций компании получаются «Статистика» и «Гроус-хакинг». */
    var byGroup = {};
    ds.skillIndex.list.forEach(function (rec) {
      if (rec.count < 2) return;
      (byGroup[rec.group] = byGroup[rec.group] || []).push(rec);
    });
    Object.keys(byGroup).forEach(function (g) {
      byGroup[g].sort(function (a, b) { return b.count - a.count; });
    });

    var groups = Object.keys(byGroup).sort();
    var chosen = [], round = 0;
    while (chosen.length < HUBS && round < 6) {
      var added = 0;
      for (var gi = 0; gi < groups.length && chosen.length < HUBS; gi++) {
        var rec = byGroup[groups[gi]][round];
        if (rec) { chosen.push(rec); added++; }
      }
      if (!added) break;
      round++;
    }

    // найденный навык всегда среди центров, даже если он редкий
    if (names) {
      Object.keys(names).forEach(function (nm) {
        if (!chosen.some(function (r) { return r.name === nm; })) {
          var rec = ds.skillIndex.byNorm[X.Skills.norm(nm)];
          if (rec) chosen.unshift(rec);
        }
      });
      chosen = chosen.slice(0, HUBS + 2);
    }

    var hubSet = {};
    var nodes = [], links = [], index = {};

    chosen.forEach(function (rec) {
      hubSet[rec.name] = true;
      var grp = X.SKILL_GROUPS.filter(function (g) { return g.id === rec.group; })[0];
      var dept = X.DEPTS.filter(function (d) { return d.groups.indexOf(rec.group) >= 0; })[0];
      var hub = {
        id: 'skill:' + rec.name, kind: 'skill',
        label: rec.name,
        color: dept ? dept.color : '#7d88a6',
        r: 12 + Math.min(12, Math.sqrt(rec.count) * 2.6),
        count: rec.count, tier: 0, phase: 0,
        group: grp ? grp.title : ''
      };
      nodes.push(hub); index[hub.id] = hub;
    });

    ds.people.forEach(function (p) {
      var mine = p.skills.filter(function (s) {
        return hubSet[s.name] && s.level >= MIN_LEVEL;
      });
      if (!mine.length) return;

      var nd = personNode(p);
      nodes.push(nd); index[nd.id] = nd;

      mine.forEach(function (s) {
        links.push({
          source: p.id,
          target: 'skill:' + s.name,
          kind: 'knows',
          level: s.level,
          confirms: s.confirmedBy.length,
          // чем выше уровень, тем короче связь — эксперты садятся ближе к центру навыка
          dist: 130 - (s.level - MIN_LEVEL) * 1.5,
          strength: 0.35 + (s.level / 100) * 0.5
        });
      });
    });

    scaleRadii(nodes, names);
    return { nodes: nodes, links: links, hasHubs: true, minLevel: MIN_LEVEL };
  };

  /* ---------- Диспетчер ---------- */

  L.build = function (mode, ds, names) {
    if (mode === 'product') return L.product(ds, names);
    if (mode === 'expertise') return L.expertise(ds, names);
    return L.team(ds, names);
  };

  L.R_MIN = R_MIN;
  L.R_MAX = R_MAX;
  X.Layouts = L;

})(window.ExPa);
