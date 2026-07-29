/* Экраны, поиск, карточка человека, профиль, демо-панель. */

(function (X) {
  'use strict';

  var S = X.State, U = {};
  var el = function (id) { return document.getElementById(id); };
  var lastResolvedKey = '';
  var searchTimer = null, profileTimer = null, toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function deptOf(id) {
    return X.DEPTS.filter(function (d) { return d.id === id; })[0] ||
           { id: id, name: 'Руководство', color: '#8b96b4' };
  }

  /* ================= Загрузка ================= */

  X.boot = function () {
    S.load();
    S.regenerate();

    X.Graph.init(el('graph-canvas'));
    X.Graph.onSelect = openPerson;
    X.Graph.onEmpty = closeSheet;

    fillDeptSelects();
    wireNav();
    wireGraphScreen();
    wireProfile();
    wireDemoPanel();
    wireOnboarding();
    wireSheets();
    X.Tour.init(U);

    if (S.isOnboarded()) {
      showScreen('graph');
      rebuildGraph(false);
    } else {
      showScreen('onboarding');
      rebuildGraph(false);
    }

    setInterval(function () {
      var f = el('fps');
      if (f && !el('panel-demo').hidden) {
        f.textContent = X.Graph.fps + ' FPS · ' + X.Graph.nodes.length + ' узлов на холсте';
      }
    }, 500);
  };

  /* ================= Экраны ================= */

  function showScreen(name) {
    ['onboarding', 'graph', 'profile'].forEach(function (n) {
      el('screen-' + n).hidden = (n !== name);
    });
    if (name === 'profile') renderProfile();
    if (name === 'graph') X.Graph.resize();
  }
  U.showScreen = showScreen;

  function wireNav() {
    Array.prototype.forEach.call(document.querySelectorAll('.bn'), function (b) {
      b.addEventListener('click', function () {
        var target = b.dataset.screen;
        if (target === 'profile' && !S.me) {
          S.me = { name: '', dept: 'platform', status: 'free', skills: [], hobbies: [] };
        }
        showScreen(target);
      });
    });
  }

  /* ================= Граф ================= */

  function wireGraphScreen() {
    Array.prototype.forEach.call(document.querySelectorAll('#mode-tabs .tab'), function (tab) {
      tab.addEventListener('click', function () {
        if (tab.classList.contains('is-active')) return;
        document.querySelector('#mode-tabs .tab.is-active').classList.remove('is-active');
        tab.classList.add('is-active');
        S.mode = tab.dataset.mode;
        closeSheet();
        rebuildGraph(false);
      });
    });

    var input = el('search-input');
    input.addEventListener('input', function () {
      el('search-clear').hidden = !input.value;
      renderSearchSuggest(input.value);
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { applyQuery(input.value); }, 170);
    });
    input.addEventListener('focus', function () { renderSearchSuggest(input.value); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { input.value = ''; el('search-suggest').hidden = true; applyQuery(''); }
      if (e.key === 'Enter') { el('search-suggest').hidden = true; input.blur(); }
    });
    el('search-clear').addEventListener('click', function () {
      input.value = ''; el('search-clear').hidden = true;
      el('search-suggest').hidden = true;
      applyQuery('');
    });
    document.addEventListener('pointerdown', function (e) {
      if (!e.target.closest('.search')) el('search-suggest').hidden = true;
      if (!e.target.closest('.adder')) {
        el('skill-suggest').hidden = true;
        el('hobby-suggest').hidden = true;
      }
    });

    var slider = el('level-slider');
    slider.addEventListener('input', function () {
      S.minLevel = +slider.value;
      el('level-val').textContent = slider.value;
      X.Graph.update();
      updateCounter();
    });

    el('toggle-reachable').addEventListener('click', function () {
      setReachable(!S.onlyReachable);
    });

    el('btn-tour').addEventListener('click', function () { X.Tour.start(); });
    el('btn-demo').addEventListener('click', openDemo);
  }

  function rebuildGraph(keepView) {
    var built = X.Layouts.build(S.mode, S.dataset, S.activeNames());
    X.Graph.setGraph(built, keepView);
    updateCounter();
  }

  /** Пересчёт размеров/ореолов под текущий поиск без пересборки раскладки. */
  function refreshVisual() {
    var built = X.Layouts.build(S.mode, S.dataset, S.activeNames());
    X.Graph.rescale(built);
    X.Graph.update();
    updateCounter();
  }

  function applyQuery(raw) {
    S.query = raw;
    S.resolved = raw.trim() ? X.Skills.resolveQuery(raw, S.dataset.skillIndex) : null;

    var key = S.resolved ? Object.keys(S.resolved.names || {}).sort().join('|') : '';
    var changed = key !== lastResolvedKey;
    lastResolvedKey = key;

    // в режиме «Экспертиза» найденный навык становится новым центром — нужна пересборка
    if (S.mode === 'expertise' && changed) rebuildGraph(true);
    else refreshVisual();

    // найденные ещё летят к центру — подгоняем камеру, когда раскладка успокоится
    if (changed) X.Graph.fitWhenSettled();
  }
  U.setQuery = function (q) {
    el('search-input').value = q;
    el('search-clear').hidden = !q;
    el('search-suggest').hidden = true;
    applyQuery(q);
  };

  U.setMode = function (mode) {
    var tab = document.querySelector('#mode-tabs .tab[data-mode="' + mode + '"]');
    if (tab && !tab.classList.contains('is-active')) tab.click();
  };

  U.setLevel = function (v) {
    el('level-slider').value = v;
    S.minLevel = +v;
    el('level-val').textContent = v;
    X.Graph.update();
    updateCounter();
  };

  function setReachable(on) {
    S.onlyReachable = on;
    el('toggle-reachable').setAttribute('aria-pressed', on ? 'true' : 'false');
    X.Graph.update();
    updateCounter();
  }
  U.setReachable = setReachable;

  function updateCounter() {
    var c = el('counter');
    var shown = X.Graph.shown || 0, total = X.Graph.total || 0;
    var searching = S.resolved && !S.resolved.empty;
    c.innerHTML = searching
      ? '<b>' + shown + '</b> из ' + total + ' · ' + esc(S.resolved.label)
      : '<b>' + shown + '</b> из ' + total + ' человек';
    c.classList.toggle('is-hot', !!searching && shown > 0 && shown <= 8);
    el('empty-hint').hidden = shown !== 0;
  }
  U.updateCounter = updateCounter;

  function renderSearchSuggest(raw) {
    var box = el('search-suggest');
    if (!raw.trim()) { box.hidden = true; return; }
    var items = X.Skills.suggest(raw, S.dataset.skillIndex, 6)
      .filter(function (r) { return r.count > 0; });
    if (!items.length) { box.hidden = true; return; }

    box.innerHTML = items.map(function (r) {
      return '<button class="suggest-item" data-name="' + esc(r.name) + '">' +
             '<span>' + esc(r.name) + '</span>' +
             '<span class="cnt">' + r.count + ' чел.</span></button>';
    }).join('');
    box.hidden = false;
    Array.prototype.forEach.call(box.querySelectorAll('.suggest-item'), function (b) {
      b.addEventListener('click', function () { U.setQuery(b.dataset.name); });
    });
  }

  /* ================= Карточка человека ================= */

  function openPerson(p) {
    X.Graph.select(p.id);
    S.selectedId = p.id;
    el('sheet-body').innerHTML = personCard(p);
    el('sheet-person').hidden = false;
    el('sheet-backdrop').hidden = false;

    var ping = el('sheet-body').querySelector('[data-act=ping]');
    if (ping) ping.addEventListener('click', function () {
      toast('Ping уйдёт в <b>следующей версии</b> — вместе с ответом и подтверждением навыка в один тап');
    });
    var goto = el('sheet-body').querySelector('[data-act=locate]');
    if (goto) goto.addEventListener('click', function () { X.Graph.focus(p.id, 1.9); });
  }
  U.openPerson = openPerson;

  function closeSheet() {
    el('sheet-person').hidden = true;
    el('sheet-backdrop').hidden = true;
    X.Graph.select(null);
    S.selectedId = null;
  }
  U.closeSheet = closeSheet;

  function wireSheets() {
    el('sheet-backdrop').addEventListener('click', closeSheet);
    el('demo-backdrop').addEventListener('click', closeDemo);
  }

  function personCard(p) {
    var st = X.STATUS_BY_ID[p.status];
    var dept = deptOf(p.dept);
    var mgr = p.managerId ? S.dataset.byId[p.managerId] : null;
    var names = S.activeNames();

    var skills = p.skills.map(function (s) {
      var c = s.confirmedBy.length;
      var tier = c >= 5 ? 'many' : (c >= 1 ? 'conf' : 'self');
      var isMatch = names && names[s.name];
      var faces = s.confirmedBy.slice(0, 5).map(function (id) {
        var q = S.dataset.byId[id];
        if (!q) return '';
        return '<i class="sk-face" style="background:' + q.color + '" title="' + esc(q.name) + '">' +
               esc(q.initials) + '</i>';
      }).join('');

      return '<div class="sk">' +
        '<div class="sk-top">' +
          '<span class="sk-name' + (isMatch ? ' is-match' : '') + '">' + esc(s.name) + '</span>' +
          '<span class="sk-val">' + s.level + '</span>' +
        '</div>' +
        '<div class="sk-bar"><div class="sk-fill ' + tier + '" style="width:' + s.level + '%"></div></div>' +
        '<div class="sk-conf' + (c ? ' has' : '') + '">' +
          (c ? '<span class="sk-faces">' + faces + '</span>' : '') +
          '<span>' + (c ? ('подтвердили: ' + c) : 'только самооценка') + '</span>' +
        '</div>' +
      '</div>';
    }).join('');

    var hobbies = p.hobbies.map(function (h) {
      return '<span class="tag">' + esc(h.name) + ' <b>' + h.level + '</b></span>';
    }).join('');

    var products = p.products.map(function (id) {
      var pr = X.PRODUCTS.filter(function (x) { return x.id === id; })[0];
      return pr ? '<span class="tag">' + esc(pr.name) + '</span>' : '';
    }).join('');

    return '' +
    '<div class="pc-head" style="--st-color:' + st.color + '">' +
      '<div class="pc-avatar" style="background:' + p.color + '">' + esc(p.initials) + '</div>' +
      '<div class="pc-id">' +
        '<div class="pc-name">' + esc(p.name) + (p.isMe ? ' <span class="demo-badge">это вы</span>' : '') + '</div>' +
        '<div class="pc-role">' + esc(p.role) + '</div>' +
        '<div class="pc-dept">' + esc(dept.name) + (mgr ? ' · руководитель: ' + esc(mgr.name) : '') + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="pc-status" style="--st-color:' + st.color + '"><i></i>' + esc(st.name) + '</div>' +

    (p.motto ? '<div class="pc-motto">«' + esc(p.motto) + '»</div>' : '') +

    '<div class="pc-meta">' +
      (p.hometown ? '<span>родом из ' + esc(p.hometown) + '</span>' : '') +
      (p.birthday ? '<span>др ' + esc(p.birthday) + '</span>' : '') +
      products +
    '</div>' +

    '<div class="pc-section">' +
      '<h3>Компетенции</h3>' + (skills || '<div class="sk-conf">пока пусто</div>') +
    '</div>' +

    (hobbies ? '<div class="pc-section"><h3>Хобби</h3><div class="tag-row">' + hobbies + '</div></div>' : '') +

    '<div class="pc-actions">' +
      '<button class="btn btn-primary" data-act="ping">Ping — спросить</button>' +
      '<button class="btn btn-ghost" data-act="locate">На графе</button>' +
    '</div>';
  }

  /* ================= Профиль ================= */

  function fillDeptSelects() {
    var opts = X.DEPTS.map(function (d) {
      return '<option value="' + d.id + '">' + esc(d.name) + '</option>';
    }).join('');
    el('ob-dept').innerHTML = opts;
    el('pf-dept').innerHTML = opts;
  }

  function wireProfile() {
    el('pf-name').addEventListener('input', function () {
      S.me.name = el('pf-name').value;
      el('pf-avatar').textContent = initialsOf(S.me.name);
      saveProfileSoon();
    });
    el('pf-dept').addEventListener('change', function () {
      S.me.dept = el('pf-dept').value;
      saveProfileSoon();
    });

    attachAdder(el('skill-input'), el('skill-suggest'), 'skill');
    attachAdder(el('hobby-input'), el('hobby-suggest'), 'hobby');
  }

  function initialsOf(name) {
    var t = (name || 'Вы').trim().split(/\s+/);
    return ((t[0] || 'В')[0] + (t[1] ? t[1][0] : '')).toUpperCase();
  }

  function renderProfile() {
    if (!S.me) S.me = { name: '', dept: 'platform', status: 'free', skills: [], hobbies: [] };
    el('pf-name').value = S.me.name || '';
    el('pf-dept').value = S.me.dept || 'platform';
    el('pf-avatar').textContent = initialsOf(S.me.name);

    el('pf-status-row').innerHTML = X.STATUSES.map(function (st) {
      return '<button class="st-btn' + (S.me.status === st.id ? ' is-on' : '') + '" data-st="' + st.id + '">' +
             '<i style="background:' + st.color + '"></i>' + esc(st.name) + '</button>';
    }).join('');
    Array.prototype.forEach.call(el('pf-status-row').querySelectorAll('.st-btn'), function (b) {
      b.addEventListener('click', function () {
        S.me.status = b.dataset.st;
        renderProfile();
        saveProfileSoon();
      });
    });

    el('pf-skills-count').textContent = (S.me.skills || []).length + ' шт.';
    renderLevelList(el('pf-skills'), S.me.skills, 'skill');
    renderLevelList(el('pf-hobbies'), S.me.hobbies, 'hobby');
  }

  function renderLevelList(box, arr, kind) {
    if (!arr || !arr.length) {
      box.innerHTML = '<div class="lvl-hint">Пока пусто. Начните печатать выше — подскажем.</div>';
      return;
    }
    box.innerHTML = arr.map(function (s, i) {
      return '<div class="lvl">' +
        '<div class="lvl-top">' +
          '<span class="lvl-name">' + esc(s.name) + '</span>' +
          '<span class="lvl-right">' +
            '<span class="lvl-val" data-val="' + i + '">' + s.level + '</span>' +
            '<button class="lvl-del" data-del="' + i + '" aria-label="Удалить">✕</button>' +
          '</span>' +
        '</div>' +
        '<input type="range" min="1" max="100" value="' + s.level + '" data-lvl="' + i + '">' +
      '</div>';
    }).join('');

    Array.prototype.forEach.call(box.querySelectorAll('input[data-lvl]'), function (r) {
      r.addEventListener('input', function () {
        var i = +r.dataset.lvl;
        arr[i].level = +r.value;
        box.querySelector('[data-val="' + i + '"]').textContent = r.value;
        saveProfileSoon();
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll('[data-del]'), function (b) {
      b.addEventListener('click', function () {
        arr.splice(+b.dataset.del, 1);
        renderProfile();
        saveProfileSoon();
      });
    });
  }

  /** Поле добавления навыка/хобби с автодополнением и проверкой на дубль. */
  function attachAdder(input, box, kind) {
    function items(q) {
      if (kind === 'hobby') {
        var qq = X.Skills.norm(q);
        return X.HOBBIES.filter(function (h) { return X.Skills.norm(h).indexOf(qq) >= 0; })
          .slice(0, 6).map(function (h) { return { name: h, count: 0 }; });
      }
      return X.Skills.suggest(q, S.dataset.skillIndex, 6);
    }

    input.addEventListener('input', function () {
      var q = input.value.trim();
      el('merge-note').hidden = true;
      if (!q) { box.hidden = true; return; }
      var list = items(q);
      if (!list.length) { box.hidden = true; return; }
      box.innerHTML = list.map(function (r) {
        return '<button class="suggest-item" data-name="' + esc(r.name) + '">' +
               '<span>' + esc(r.name) + '</span>' +
               (r.count ? '<span class="cnt">' + r.count + ' чел.</span>' : '') + '</button>';
      }).join('');
      box.hidden = false;
      Array.prototype.forEach.call(box.querySelectorAll('.suggest-item'), function (b) {
        b.addEventListener('click', function () {
          addEntry(kind, b.dataset.name);
          input.value = ''; box.hidden = true;
        });
      });
    });

    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var raw = input.value.trim();
      if (!raw) return;
      box.hidden = true;

      if (kind === 'hobby') { addEntry('hobby', raw); input.value = ''; return; }

      var verdict = X.Skills.classifyInput(raw, S.dataset.skillIndex);
      if (verdict.kind === 'merge') {
        showMerge(verdict, raw, input);
      } else {
        addEntry('skill', verdict.kind === 'exact' ? verdict.rec.name : raw, verdict.kind === 'new');
        input.value = '';
      }
    });
  }

  /** Дедуп: «ИскИн» — это «Искусственный интеллект»? Ключевой вопрос из доки. */
  function showMerge(verdict, raw, input) {
    var why = verdict.reason === 'synonym' ? 'это другое название'
            : verdict.reason === 'typo' ? 'похоже на опечатку'
            : 'выглядит как частный случай';
    var note = el('merge-note');
    note.innerHTML =
      'Похоже, <b>«' + esc(raw) + '»</b> — ' + why + ' навыка <b>«' + esc(verdict.rec.name) + '»</b>' +
      ' (' + verdict.rec.count + ' чел. в компании).<br>Объединить, чтобы граф не двоился?' +
      '<div class="merge-actions">' +
        '<button class="btn btn-primary" data-m="merge">Объединить</button>' +
        '<button class="btn btn-ghost" data-m="keep">Нет, это другое</button>' +
      '</div>';
    note.hidden = false;

    note.querySelector('[data-m=merge]').addEventListener('click', function () {
      addEntry('skill', verdict.rec.name);
      note.hidden = true; input.value = '';
    });
    note.querySelector('[data-m=keep]').addEventListener('click', function () {
      addEntry('skill', raw, true);
      note.hidden = true; input.value = '';
      toast('Навык <b>«' + esc(raw) + '»</b> заведён отдельно. В продакшене такие развилки уходят куратору онтологии');
    });
  }

  function addEntry(kind, name, isNew) {
    var arr = kind === 'hobby' ? S.me.hobbies : S.me.skills;
    if (arr.some(function (s) { return X.Skills.norm(s.name) === X.Skills.norm(name); })) {
      toast('«' + esc(name) + '» уже есть в списке');
      return;
    }
    var rec = kind === 'skill' ? S.dataset.skillIndex.byNorm[X.Skills.norm(name)] : null;
    arr.push({ name: name, level: 60, group: rec ? rec.group : 'custom' });
    renderProfile();
    saveProfileSoon();
    if (isNew) toast('Новый навык <b>«' + esc(name) + '»</b> добавлен в общую базу');
  }

  function saveProfileSoon() {
    S.saveMe();
    clearTimeout(profileTimer);
    profileTimer = setTimeout(function () {
      S.refreshMe();
      if (!el('screen-graph').hidden) rebuildGraph(true);
    }, 420);
  }

  /* ================= Онбординг ================= */

  var obDraft = { name: '', dept: 'platform', picked: [] };

  function wireOnboarding() {
    el('ob-next-0').addEventListener('click', function () {
      obDraft.name = el('ob-name').value.trim() || 'Вы';
      obDraft.dept = el('ob-dept').value;
      renderChips();
      goStep(1);
    });
    el('ob-skip').addEventListener('click', function () {
      S.markOnboarded();
      showScreen('graph');
      rebuildGraph(false);
    });
    el('ob-back-1').addEventListener('click', function () { goStep(0); });
    el('ob-next-1').addEventListener('click', function () { renderObLevels(); goStep(2); });
    el('ob-back-2').addEventListener('click', function () { goStep(1); });
    el('ob-done').addEventListener('click', finishOnboarding);
  }

  function goStep(i) {
    Array.prototype.forEach.call(document.querySelectorAll('.ob-step'), function (s) {
      s.hidden = (+s.dataset.step !== i);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.ob-progress i'), function (b, bi) {
      b.classList.toggle('on', bi <= i);
    });
  }

  /** Подсказываем навыки под выбранное подразделение — тапать, а не печатать. */
  function renderChips() {
    var dept = deptOf(obDraft.dept);
    var pool = [];
    (dept.groups || []).forEach(function (g) { pool = pool.concat(X.SKILL_BY_GROUP[g] || []); });
    var extra = X.ALL_SKILLS.filter(function (s) { return (dept.groups || []).indexOf(s.group) < 0; });
    pool = pool.concat(extra.slice(0, 8));

    el('ob-skill-chips').innerHTML = pool.slice(0, 26).map(function (s) {
      return '<button class="chip" data-name="' + esc(s.name) + '">' + esc(s.name) + '</button>';
    }).join('');

    Array.prototype.forEach.call(el('ob-skill-chips').querySelectorAll('.chip'), function (c) {
      c.addEventListener('click', function () {
        var n = c.dataset.name, i = obDraft.picked.indexOf(n);
        if (i >= 0) obDraft.picked.splice(i, 1); else obDraft.picked.push(n);
        c.classList.toggle('is-on', i < 0);
        el('ob-skill-note').textContent = 'Выбрано: ' + obDraft.picked.length;
        el('ob-next-1').disabled = obDraft.picked.length === 0;
      });
    });
    el('ob-next-1').disabled = true;
    el('ob-skill-note').textContent = 'Выбрано: 0';
  }

  function renderObLevels() {
    var arr = obDraft.picked.map(function (n) { return { name: n, level: 60 }; });
    obDraft.levels = arr;
    renderLevelList(el('ob-levels'), arr, 'skill');
  }

  function finishOnboarding() {
    S.me = {
      name: obDraft.name,
      dept: obDraft.dept,
      status: 'free',
      motto: 'Только что появился в ExPa',
      skills: (obDraft.levels || []).map(function (s) {
        var rec = S.dataset.skillIndex.byNorm[X.Skills.norm(s.name)];
        return { name: s.name, level: s.level, group: rec ? rec.group : 'custom' };
      }),
      hobbies: []
    };
    S.saveMe();
    S.markOnboarded();
    S.refreshMe();

    showScreen('graph');
    rebuildGraph(false);
    setTimeout(function () {
      X.Graph.focus('me', 1.7);
      toast('Вы в графе. Тапните <b>Тур</b> вверху, чтобы увидеть, зачем всё это');
    }, 700);
  }

  /* ================= Демо-панель ================= */

  function wireDemoPanel() {
    Array.prototype.forEach.call(el('seg-size').querySelectorAll('button'), function (b) {
      b.classList.toggle('is-active', +b.dataset.n === S.n);
      b.addEventListener('click', function () {
        el('seg-size').querySelector('.is-active').classList.remove('is-active');
        b.classList.add('is-active');
        S.n = +b.dataset.n;
        S.saveN();
        regenerate();
      });
    });

    el('btn-reseed').addEventListener('click', function () {
      S.seed = (S.seed * 1103515245 + 12345) % 2147483647;
      regenerate();
    });

    el('btn-reset').addEventListener('click', function () {
      S.resetMe();
      S.regenerate();
      closeDemo();
      obDraft = { name: '', dept: 'platform', picked: [] };
      el('ob-name').value = '';
      goStep(0);
      showScreen('onboarding');
      rebuildGraph(false);
    });
  }

  function regenerate() {
    S.regenerate();
    lastResolvedKey = '';
    if (S.query) S.resolved = X.Skills.resolveQuery(S.query, S.dataset.skillIndex);
    closeSheet();
    rebuildGraph(false);
    renderDemoStats();
  }

  function openDemo() {
    renderDemoStats();
    el('panel-demo').hidden = false;
    el('demo-backdrop').hidden = false;
    el('btn-demo').classList.add('is-on');
  }
  function closeDemo() {
    el('panel-demo').hidden = true;
    el('demo-backdrop').hidden = true;
    el('btn-demo').classList.remove('is-on');
  }

  function renderDemoStats() {
    var ds = S.dataset;
    var skills = 0, confirms = 0, distinct = {};
    ds.people.forEach(function (p) {
      skills += p.skills.length;
      p.skills.forEach(function (s) {
        confirms += s.confirmedBy.length;
        distinct[s.name] = true;
      });
    });
    el('demo-stats').innerHTML =
      stat(ds.people.length, 'человек') +
      stat(Object.keys(distinct).length, 'навыков в базе') +
      stat(confirms, 'подтверждений') +
      stat((skills / ds.people.length).toFixed(1), 'навыков на человека');
  }
  function stat(v, l) { return '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>'; }

  /* ================= Тост ================= */

  function toast(html, ms) {
    var t = el('toast');
    t.innerHTML = html;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 4200);
  }
  U.toast = toast;

  /* ================= Поиск героя для тура ================= */

  /** Самый сильный носитель навыка среди доступных — им заканчивается тур. */
  U.bestFor = function (skillName) {
    var names = {}; names[skillName] = true;
    var best = null, bestLvl = -1;
    S.dataset.people.forEach(function (p) {
      if (!p.reachable) return;
      var lvl = X.Data.levelIn(p, names);
      if (lvl > bestLvl) { bestLvl = lvl; best = p; }
    });
    return best;
  };

  U.state = S;
  X.UI = U;

})(window.ExPa);
