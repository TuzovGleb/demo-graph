/* Граф: d3-force для раскладки + собственный рендер на canvas.

   Canvas, а не SVG, сознательно: 400 узлов с ореолами и анимацией статусов
   в DOM будут дёргаться. Симуляция тикается вручную внутри requestAnimationFrame,
   чтобы раскладка, анимация статусов и плавное затухание при поиске
   шли одним кадром. */

(function (X) {
  'use strict';

  var G = {
    canvas: null, ctx: null,
    W: 0, H: 0, dpr: 1,

    nodes: [], links: [], index: {},
    sim: null, fx: null, fy: null,
    hasHubs: false,

    tr: { x: 0, y: 0, k: 1 },
    selectedId: null, hoverId: null,

    onSelect: null, onEmpty: null,

    fps: 0, _frames: 0, _fpsT: 0,
    _needFit: false, _running: false
  };

  // Отсеянные не исчезают, а гаснут: на глаз видно, какую долю компании отсекли.
  var DIM = 0.1;

  /* ---------- Цвет ---------- */

  var rgbCache = {};
  function rgb(hex) {
    if (rgbCache[hex]) return rgbCache[hex];
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    rgbCache[hex] = v;
    return v;
  }
  function rgba(hex, a) {
    if (hex.charAt(0) !== '#') return hex;           // hsl(...) — отдаём как есть
    var c = rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')';
  }

  /* ---------- Спрайты свечения (дешевле, чем shadowBlur на каждый узел) ---------- */

  var glowCache = {};
  function glow(color) {
    if (glowCache[color]) return glowCache[color];
    var size = 128, c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    var base = color.charAt(0) === '#' ? rgb(color) : [255, 255, 255];
    grad.addColorStop(0,   'rgba(' + base.join(',') + ',0.55)');
    grad.addColorStop(0.35,'rgba(' + base.join(',') + ',0.22)');
    grad.addColorStop(1,   'rgba(' + base.join(',') + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    glowCache[color] = c;
    return c;
  }

  /* ---------- Инициализация ---------- */

  G.init = function (canvas) {
    G.canvas = canvas;
    G.ctx = canvas.getContext('2d');
    resize();

    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(canvas.parentElement);
    }
    // ResizeObserver и rAF не работают, пока вкладка скрыта или экран display:none.
    // Поэтому размер холста не должен зависеть только от них.
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', resize);

    bindPointer();
    if (!G._running) { G._running = true; requestAnimationFrame(loop); }
  };

  function resize() {
    var el = G.canvas.parentElement;
    var w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    G.dpr = Math.min(window.devicePixelRatio || 1, 2);
    G.W = w; G.H = h;
    G.canvas.width = Math.round(w * G.dpr);
    G.canvas.height = Math.round(h * G.dpr);
    G.canvas.style.width = w + 'px';
    G.canvas.style.height = h + 'px';
    G.ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  }

  /* ---------- Сборка графа ---------- */

  G.resize = resize;

  /** Полная пересборка (смена режима или набора данных). */
  G.setGraph = function (built, keepView) {
    resize();                       // экран мог только что стать видимым
    var prev = G.index;
    G.nodes = built.nodes;
    G.links = built.links;
    G.hasHubs = built.hasHubs;
    G.index = {};

    G.nodes.forEach(function (nd) {
      G.index[nd.id] = nd;
      var old = prev && prev[nd.id];
      if (old && typeof old.x === 'number') {   // при смене режима узлы не прыгают с нуля
        nd.x = old.x; nd.y = old.y; nd.vx = 0; nd.vy = 0;
      }
      nd.alpha = old ? old.alpha : 1;
      nd.targetAlpha = 1;
    });

    buildSim();
    G.update();

    // прогреваем раскладку без отрисовки, чтобы граф появился уже собранным
    var warm = G.nodes.length > 300 ? 170 : 220;
    for (var i = 0; i < warm; i++) G.sim.tick();
    G.nodes.forEach(function (nd) { nd.alpha = nd.targetAlpha; });

    if (!keepView) G._needFit = true;
    G.sim.alpha(0.16);
  };

  function buildSim() {
    var n = G.nodes.length;
    var chargeBase = n > 300 ? -58 : (n > 150 ? -78 : -105);

    var link = d3.forceLink(G.links)
      .id(function (d) { return d.id; })
      .distance(function (l) { return l.dist || (G.hasHubs ? 62 : 36); })
      .strength(linkStrength);
    G.linkForce = link;

    var charge = d3.forceManyBody()
      .strength(function (nd) {
        // концентраторы расталкиваются сильно, но не настолько, чтобы граф
        // расползался на пол-экрана пустоты вокруг
        if (nd.kind === 'product') return -820;
        if (nd.kind === 'skill') return -520;
        return chargeBase;
      })
      .distanceMax(620);

    var collide = d3.forceCollide()
      .radius(function (nd) { return nd.r + (nd.kind === 'person' ? 2.5 : 10); })
      .strength(0.85);

    G.fx = d3.forceX(0).strength(searchPull);
    G.fy = d3.forceY(0).strength(searchPull);

    G.sim = d3.forceSimulation(G.nodes)
      .force('link', link)
      .force('charge', charge)
      .force('collide', collide)
      .force('x', G.fx)
      .force('y', G.fy)
      .velocityDecay(0.34)
      .alphaDecay(0.022);

    // в режиме «Команда» уровень подчинения задаёт кольцо — иерархия читается сразу
    if (!G.hasHubs) {
      G.radialForce = d3.forceRadial(function (nd) {
        return (nd.ring || 0) * (n > 300 ? 128 : 112);
      }, 0, 0).strength(radialStrength);
      G.sim.force('radial', G.radialForce);
    } else {
      G.radialForce = null;
    }

    G.sim.stop();
  }

  /** Найденные подтягиваются к центру, остальные почти не держатся. */
  function searchPull(nd) {
    if (nd.kind !== 'person') return 0.02;
    return nd.match ? 0.3 : 0.004;
  }

  /**
   * Пока идёт поиск, связи с погашенными почти отпускаются.
   * Иначе подчинение держит найденного рядом с его руководителем сильнее,
   * чем притяжение к центру, и «оставшиеся слетаются» не получается.
   */
  /** Кольца иерархии держат найденных на своих радиусах — при поиске отпускаем. */
  function radialStrength(nd) {
    return (G.searching && nd.match) ? 0 : 0.075;
  }

  function linkStrength(l) {
    var base = l.strength != null ? l.strength * 0.6 : 0.55;
    if (!G.searching) return base;
    return (l.source.match && l.target.match) ? base : base * 0.12;
  }

  /* ---------- Визуальное состояние (без пересборки симуляции) ---------- */

  G.update = function () {
    var S = X.State;
    var names = S.activeNames();
    var searching = !!names;
    G.searching = searching;
    var shown = 0, total = 0;

    G.nodes.forEach(function (nd) {
      if (nd.kind === 'person') {
        total++;
        var ok = S.passes(nd.p);
        nd.match = searching && ok;
        nd.visible = ok;
        nd.targetAlpha = ok ? 1 : DIM;
        if (ok) shown++;
      } else if (nd.kind === 'skill') {
        var hit = searching && names[nd.label];
        nd.match = !!hit;
        nd.visible = true;
        nd.targetAlpha = searching ? (hit ? 1 : 0.22) : 1;
      } else {
        nd.visible = true;
        nd.match = false;
        nd.targetAlpha = searching ? 0.45 : 1;
      }
    });

    // перечитываем силы и подогреваем — найденные слетаются в центр.
    // Переприсваивание аккцессора заставляет d3 пересчитать силы заново.
    if (G.fx) { G.fx.strength(searchPull); G.fy.strength(searchPull); }
    if (G.linkForce) G.linkForce.strength(linkStrength);
    if (G.radialForce) G.radialForce.strength(radialStrength);
    if (G.sim) G.sim.alpha(Math.max(G.sim.alpha(), 0.3));

    G.shown = shown;
    G.total = total;
  };

  /** Пересчёт радиусов/ореолов под текущий поиск, без смены раскладки. */
  G.rescale = function (built) {
    built.nodes.forEach(function (nd) {
      var live = G.index[nd.id];
      if (live) { live.r = nd.r; live.tier = nd.tier; live.w = nd.w; }
    });
  };

  /* ---------- Камера ---------- */

  function clampK(k) { return Math.max(0.18, Math.min(4.5, k)); }

  // Снизу холста лежит легенда, сверху — счётчик: вписываем граф между ними.
  // Тур и карточка человека временно поднимают нижнюю границу, чтобы граф
  // не уезжал под них — иначе на показе половина экрана впустую.
  var BOTTOM_BASE = 62;
  var INSET = { x: 26, top: 30, bottom: BOTTOM_BASE };

  /** Сколько пикселей снизу занято плашкой поверх графа. */
  G.setBottomInset = function (px) {
    // плашка не имеет права съесть больше половины холста — иначе показывать нечего
    var v = Math.max(BOTTOM_BASE, Math.min(px || 0, G.H * 0.5));
    if (Math.abs(v - INSET.bottom) < 2) return;
    INSET.bottom = v;
    G._needFit = true;
  };
  G.resetBottomInset = function () { G.setBottomInset(BOTTOM_BASE); INSET.bottom = BOTTOM_BASE; };

  /**
   * Подогнать камеру не сейчас, а когда раскладка успокоится.
   * После поиска найденные ещё летят к центру — подгонка «сразу» даёт
   * крошечный комок в середине пустого экрана.
   */
  G.fitWhenSettled = function () {
    G._fitTicks = 0;        // страховка считается тиками, а не миллисекундами:
    G._fitPending = true;   // при просевшем FPS таймер сработал бы до схождения
  };

  /** Видимый центр холста с учётом плашек. */
  function viewCenter() {
    return { x: INSET.x + (G.W - INSET.x * 2) / 2, y: INSET.top + (G.H - INSET.top - INSET.bottom) / 2 };
  }

  G.fit = function () {
    var vis = G.nodes.filter(function (nd) { return nd.targetAlpha > 0.5; });
    if (!vis.length) vis = G.nodes;
    if (!vis.length || !G.W) return;

    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    vis.forEach(function (nd) {
      x0 = Math.min(x0, nd.x - nd.r); y0 = Math.min(y0, nd.y - nd.r);
      x1 = Math.max(x1, nd.x + nd.r); y1 = Math.max(y1, nd.y + nd.r);
    });

    // При поиске отходим чуть дальше: вокруг найденных должна остаться видна
    // погашенная масса — иначе теряется главное «сколько мы только что отсекли».
    if (G.searching) {
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = 1.5;
      x0 = cx + (x0 - cx) * z; x1 = cx + (x1 - cx) * z;
      y0 = cy + (y0 - cy) * z; y1 = cy + (y1 - cy) * z;
    }

    var availW = Math.max(60, G.W - INSET.x * 2);
    var availH = Math.max(60, G.H - INSET.top - INSET.bottom);

    var k = clampK(Math.min(availW / Math.max(1, x1 - x0),
                            availH / Math.max(1, y1 - y0)));
    G.tr.k = k;
    G.tr.x = INSET.x + availW / 2 - ((x0 + x1) / 2) * k;
    G.tr.y = INSET.top + availH / 2 - ((y0 + y1) / 2) * k;
  };

  /** Плавно подвести камеру к узлу. */
  G.focus = function (id, targetK) {
    var nd = G.index[id];
    if (!nd) return;
    var k = clampK(targetK || Math.max(G.tr.k, 1.5));
    var c = viewCenter();
    animateTo(c.x - nd.x * k, c.y - nd.y * k, k);
  };

  var anim = null;
  function animateTo(x, y, k) {
    anim = { fx: G.tr.x, fy: G.tr.y, fk: G.tr.k, tx: x, ty: y, tk: k, t0: performance.now(), dur: 520 };
  }
  function stepAnim(now) {
    if (!anim) return;
    var u = Math.min(1, (now - anim.t0) / anim.dur);
    var e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    G.tr.x = anim.fx + (anim.tx - anim.fx) * e;
    G.tr.y = anim.fy + (anim.ty - anim.fy) * e;
    G.tr.k = anim.fk + (anim.tk - anim.fk) * e;
    if (u >= 1) anim = null;
  }

  /* ---------- Указатель ---------- */

  function toWorld(sx, sy) {
    return { x: (sx - G.tr.x) / G.tr.k, y: (sy - G.tr.y) / G.tr.k };
  }

  G.nodeAt = function (sx, sy) {
    var best = null, bestD = Infinity;
    for (var i = G.nodes.length - 1; i >= 0; i--) {
      var nd = G.nodes[i];
      if (nd.alpha < 0.25) continue;
      var dx = nd.x * G.tr.k + G.tr.x - sx;
      var dy = nd.y * G.tr.k + G.tr.y - sy;
      var d = Math.sqrt(dx * dx + dy * dy);
      var hit = Math.max(nd.r * G.tr.k, 9) + 5;
      if (d < hit && d < bestD) { bestD = d; best = nd; }
    }
    return best;
  };

  function bindPointer() {
    var c = G.canvas;
    var pts = {};                 // активные указатели
    var drag = null;              // перетаскивание узла
    var pan = null;               // сдвиг холста
    var pinch = null;
    var moved = 0, downNode = null;

    c.addEventListener('pointerdown', function (e) {
      c.setPointerCapture(e.pointerId);
      pts[e.pointerId] = { x: e.offsetX, y: e.offsetY };
      var count = Object.keys(pts).length;

      if (count === 2) {
        var k = Object.keys(pts);
        pinch = {
          d: dist(pts[k[0]], pts[k[1]]),
          k: G.tr.k,
          cx: (pts[k[0]].x + pts[k[1]].x) / 2,
          cy: (pts[k[0]].y + pts[k[1]].y) / 2
        };
        pan = null; drag = null;
        return;
      }
      if (count > 2) return;

      anim = null;
      moved = 0;
      var nd = G.nodeAt(e.offsetX, e.offsetY);
      downNode = nd;
      if (nd) {
        drag = { nd: nd };
        nd.fx = nd.x; nd.fy = nd.y;
        G.sim.alpha(Math.max(G.sim.alpha(), 0.3));
      } else {
        pan = { x: e.offsetX, y: e.offsetY, tx: G.tr.x, ty: G.tr.y };
        c.classList.add('is-drag');
      }
    });

    c.addEventListener('pointermove', function (e) {
      if (pts[e.pointerId]) { pts[e.pointerId].x = e.offsetX; pts[e.pointerId].y = e.offsetY; }

      if (pinch) {
        var k = Object.keys(pts);
        if (k.length >= 2) {
          var nd2 = dist(pts[k[0]], pts[k[1]]);
          var nk = clampK(pinch.k * (nd2 / pinch.d));
          zoomAt(pinch.cx, pinch.cy, nk);
        }
        return;
      }

      if (drag) {
        moved += Math.abs(e.movementX) + Math.abs(e.movementY);
        var w = toWorld(e.offsetX, e.offsetY);
        drag.nd.fx = w.x; drag.nd.fy = w.y;
        G.sim.alpha(Math.max(G.sim.alpha(), 0.22));
        return;
      }

      if (pan) {
        moved += Math.abs(e.movementX) + Math.abs(e.movementY);
        G.tr.x = pan.tx + (e.offsetX - pan.x);
        G.tr.y = pan.ty + (e.offsetY - pan.y);
        return;
      }

      var hov = G.nodeAt(e.offsetX, e.offsetY);
      var id = hov ? hov.id : null;
      if (id !== G.hoverId) {
        G.hoverId = id;
        c.style.cursor = id ? 'pointer' : 'grab';
      }
    });

    function end(e) {
      delete pts[e.pointerId];
      if (Object.keys(pts).length < 2) pinch = null;

      if (drag) {
        drag.nd.fx = null; drag.nd.fy = null;
        if (moved < 6) select(drag.nd);
        drag = null;
      } else if (pan) {
        if (moved < 6 && !downNode) select(null);
        pan = null;
        c.classList.remove('is-drag');
      }
      downNode = null;
    }
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);

    c.addEventListener('wheel', function (e) {
      e.preventDefault();
      anim = null;
      var f = Math.pow(1.0016, -e.deltaY);
      zoomAt(e.offsetX, e.offsetY, clampK(G.tr.k * f));
    }, { passive: false });

    c.addEventListener('dblclick', function () { G.fit(); });
  }

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function zoomAt(px, py, nk) {
    var w = toWorld(px, py);
    G.tr.k = nk;
    G.tr.x = px - w.x * nk;
    G.tr.y = py - w.y * nk;
  }

  function select(nd) {
    G.selectedId = nd ? nd.id : null;
    if (nd && nd.kind === 'person' && G.onSelect) G.onSelect(nd.p);
    else if (!nd && G.onEmpty) G.onEmpty();
    else if (nd && G.onSelect === null) { /* noop */ }
  }

  G.select = function (id) {
    G.selectedId = id;
  };

  /* ---------- Цикл ---------- */

  function loop(now) {
    requestAnimationFrame(loop);
    if (!G.ctx || !G.W) return;

    if (G.sim && G.sim.alpha() > G.sim.alphaMin()) { G.sim.tick(); G._fitTicks++; }
    // немедленная подгонка (смена режима/отступа) не отменяет отложенную:
    // после поиска узлы ещё летят к центру, и финальный кадр важнее
    if (G._needFit) { G.fit(); G._needFit = false; }
    if (G._fitPending && (G.sim.alpha() < 0.06 || G._fitTicks > 150)) {
      G.fit(); G._fitPending = false;
    }
    stepAnim(now);

    // плавное затухание/проявление
    for (var i = 0; i < G.nodes.length; i++) {
      var nd = G.nodes[i];
      var d = nd.targetAlpha - nd.alpha;
      if (Math.abs(d) > 0.002) nd.alpha += d * 0.16;
      else nd.alpha = nd.targetAlpha;
    }

    render(now / 1000);

    G._frames++;
    if (now - G._fpsT > 700) {
      G.fps = Math.round(G._frames * 1000 / (now - G._fpsT));
      G._frames = 0; G._fpsT = now;
    }
  }

  /* ---------- Отрисовка ---------- */

  function render(t) {
    var ctx = G.ctx, tr = G.tr;
    ctx.clearRect(0, 0, G.W, G.H);

    var k = tr.k;

    /* --- связи --- */
    ctx.lineWidth = Math.max(0.5, 0.75 * Math.min(k, 1.6));
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      var any = false;
      for (var i = 0; i < G.links.length; i++) {
        var l = G.links[i];
        var s = l.source, tg = l.target;
        if (typeof s !== 'object' || typeof tg !== 'object') continue;
        var a = Math.min(s.alpha, tg.alpha);
        var bright = a > 0.55;
        if ((pass === 0) === bright) continue;
        ctx.moveTo(s.x * k + tr.x, s.y * k + tr.y);
        ctx.lineTo(tg.x * k + tr.x, tg.y * k + tr.y);
        any = true;
      }
      if (any) {
        ctx.strokeStyle = pass === 0 ? 'rgba(120,140,190,0.055)' : 'rgba(140,165,225,0.20)';
        ctx.stroke();
      }
    }

    /* --- ореолы подтверждённой экспертизы --- */
    for (var g = 0; g < G.nodes.length; g++) {
      var ng = G.nodes[g];
      if (ng.alpha < 0.5 || ng.kind !== 'person' || ng.tier < 2) continue;
      var gr = Math.max(ng.r * k, 4) * 3.6;
      var sprite = glow('#ffd166');
      ctx.globalAlpha = 0.62 * ng.alpha;
      ctx.drawImage(sprite, ng.x * k + tr.x - gr, ng.y * k + tr.y - gr, gr * 2, gr * 2);
    }
    ctx.globalAlpha = 1;

    /* --- узлы --- */
    var labels = [];
    for (var n = 0; n < G.nodes.length; n++) {
      var nd = G.nodes[n];
      var x = nd.x * k + tr.x, y = nd.y * k + tr.y;
      var r = Math.max(1.6, Math.min(70, nd.r * k));
      if (x < -80 || x > G.W + 80 || y < -80 || y > G.H + 80) continue;

      var a = nd.alpha;
      var sel = nd.id === G.selectedId;
      var hov = nd.id === G.hoverId;

      if (nd.kind !== 'person') {
        // концентратор: продукт или навык
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        ctx.fillStyle = rgba(nd.color, 0.14);
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = rgba(nd.color, nd.match ? 0.95 : 0.5);
        ctx.stroke();
        if (nd.match) {
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = rgba(nd.color, 0.28);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        labels.push({ x: x, y: y - r - 7, text: nd.label, sub: nd.count + ' чел.', a: a, hub: true, color: nd.color });
        continue;
      }

      var p = nd.p;
      var st = X.STATUS_BY_ID[p.status];

      // кольцо статуса (философия Adium: видно, что с человеком, не открывая карточку)
      if (a > 0.45 && r > 3) {
        var ringA = 1, extra = 0;
        if (st.anim === 'pulse') {
          var s1 = 0.5 + 0.5 * Math.sin(t * 4.2 + nd.phase);
          ringA = 0.4 + 0.6 * s1; extra = s1 * 2.4;
        } else if (st.anim === 'breathe') {
          var s2 = 0.5 + 0.5 * Math.sin(t * 1.5 + nd.phase);
          ringA = 0.38 + 0.5 * s2; extra = s2 * 1.1;
        } else if (st.anim === 'dim') {
          ringA = 0.3;
        }
        ctx.beginPath();
        ctx.arc(x, y, r + 2.6 + extra, 0, 6.2832);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = rgba(st.color, ringA * a);
        ctx.stroke();
      }

      // тело
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.2832);
      ctx.fillStyle = nd.color.charAt(0) === '#'
        ? rgba(nd.color, (nd.tier === 0 ? 0.42 : 0.82) * a)
        : nd.color;
      ctx.fill();

      // подтверждённость: обод
      if (nd.tier > 0 && a > 0.4) {
        ctx.lineWidth = nd.tier === 2 ? 2.2 : 1.5;
        ctx.strokeStyle = rgba(nd.tier === 2 ? '#ffd166' : '#3ddc97', (nd.tier === 2 ? 0.95 : 0.7) * a);
        ctx.stroke();
      } else if (a > 0.4) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = rgba('#ffffff', 0.16 * a);
        ctx.stroke();
      }

      if (p.isMe && a > 0.4) {
        ctx.beginPath();
        ctx.arc(x, y, r + 5.5, 0, 6.2832);
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = rgba('#ffffff', 0.55 * a);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (sel || hov) {
        ctx.beginPath();
        ctx.arc(x, y, r + (sel ? 7 : 5), 0, 6.2832);
        ctx.lineWidth = sel ? 2 : 1.2;
        ctx.strokeStyle = rgba('#ffffff', sel ? 0.92 : 0.4);
        ctx.stroke();
      }

      // инициалы — только когда физически влезают
      if (r >= 10 && a > 0.6) {
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.font = '600 ' + Math.round(r * 0.82) + 'px ' + FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.initials, x, y + 0.5);
        ctx.globalAlpha = 1;
      }

      var wantLabel = sel || hov || p.isMe || nd.match ||
        (k > 1.35 && r > 11 && a > 0.9);
      if (wantLabel) {
        labels.push({
          x: x, y: y - r - 6, text: p.name, a: a,
          sub: nd.match ? matchedSub(nd) : null,
          strong: sel || nd.match,
          // приоритет решает, чью подпись оставить при наложении
          prio: (sel ? 1000 : 0) + (hov ? 500 : 0) + (p.isMe ? 300 : 0) + (nd.match ? 100 : 0) + r
        });
      }
    }

    drawLabels(labels);
  }

  /**
   * Подписи с отсевом перекрытий: при поиске в кадре может оказаться
   * десяток найденных, и без отсева их имена сливаются в кашу.
   * Порядок — по приоритету: выбранный, под курсором, «я», найденные, крупные.
   */
  function drawLabels(labels) {
    var ctx = G.ctx;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';

    labels.sort(function (a, b) { return (b.prio || 900) - (a.prio || 900); });

    // счётчик в правом верхнем углу и легенда снизу — занятые зоны
    var placed = [
      { x0: G.W - 175, y0: 0, x1: G.W, y1: 34 },
      { x0: 0, y0: G.H - 52, x1: G.W, y1: G.H }
    ];

    for (var li = 0; li < labels.length; li++) {
      var L = labels[li];
      ctx.font = (L.hub ? '600 12px ' : (L.strong ? '600 11.5px ' : '500 11px ')) + FONT;
      var w = ctx.measureText(L.text).width;
      var subW = L.sub ? ctx.measureText(L.sub).width : 0;
      var boxW = Math.max(w, subW) + 12;
      var boxH = L.sub ? 30 : 17;

      var box = { x0: L.x - boxW / 2, y0: L.y - boxH, x1: L.x + boxW / 2, y1: L.y };
      if (box.x1 < 0 || box.x0 > G.W || box.y1 < 0 || box.y0 > G.H) continue;

      var clash = false;
      for (var pi = 0; pi < placed.length; pi++) {
        var q = placed[pi];
        if (box.x0 < q.x1 + 3 && box.x1 > q.x0 - 3 && box.y0 < q.y1 + 2 && box.y1 > q.y0 - 2) {
          clash = true; break;
        }
      }
      if (clash) continue;
      placed.push(box);

      ctx.globalAlpha = Math.min(1, L.a * 1.15);
      ctx.fillStyle = 'rgba(6,10,18,0.82)';
      roundRect(ctx, box.x0, box.y0, boxW, boxH, 5);
      ctx.fill();

      ctx.fillStyle = L.hub ? rgba(L.color, 1) : (L.strong ? '#ffffff' : 'rgba(220,230,250,.85)');
      ctx.fillText(L.text, L.x, L.y - (L.sub ? 13 : 4));

      if (L.sub) {
        ctx.font = '600 10px ' + FONT;
        ctx.fillStyle = L.hub ? 'rgba(150,165,200,.8)' : '#3ddc97';
        ctx.fillText(L.sub, L.x, L.y - 3);
      }
      ctx.globalAlpha = 1;
    }
  }

  var FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif';

  function matchedSub(nd) {
    var names = X.State.activeNames();
    if (!names) return null;
    var s = X.Data.skillOf(nd.p, names);
    if (!s) return null;
    var c = s.confirmedBy.length;
    return s.level + ' · ' + (c ? ('подтв. ' + c) : 'без подтверждений');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  X.Graph = G;

})(window.ExPa);
