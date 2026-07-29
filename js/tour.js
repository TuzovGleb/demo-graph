/* Самоигральный сценарий демо: от «весь Futurecrew одной картинкой»
   до «вот он, и вот кто подтвердил его экспертизу» за четыре тапа.

   Нужен, чтобы показ руководству не зависел от того, кто держит телефон. */

(function (X) {
  'use strict';

  var T = { i: -1, ui: null, hero: null };

  var STEPS = [
    {
      title: 'Вся экспертиза компании — одной картинкой',
      text: 'Каждый узел — человек, цвет — подразделение, связи — кто под кем работает. ' +
            'Размер узла — вес <b>подтверждённой</b> экспертизы, а не самооценки. ' +
            'Кольцо показывает статус: кто горит, кто в отпуске, к кому можно подойти.',
      run: function (ui) {
        ui.closeSheet();
        ui.setQuery('');
        ui.setLevel(1);
        ui.setReachable(false);
        ui.setMode('team');
      }
    },
    {
      title: 'Мне нужен человек по криптографии',
      text: 'Одно слово — и все, у кого этого навыка нет, гаснут. Они не исчезают: ' +
            'видно, <b>какую долю компании мы только что отсекли</b>. Оставшиеся слетаются к центру.',
      run: function (ui) {
        ui.setLevel(1);
        ui.setReachable(false);
        ui.setQuery('криптографи');
      }
    },
    {
      title: 'Но нужен не любой, а сильный и свободный',
      text: 'Ползунок режет по уровню именно в этом навыке. Тумблер убирает тех, кто в огне, ' +
            'в потоке или в отпуске — тех, кого сейчас <b>нельзя трогать</b>.',
      run: function (ui) {
        ui.setLevel(70);
        ui.setReachable(true);
      }
    },
    {
      title: 'Остался один — и это не его слова',
      text: 'Уровень 96 из 100, и экспертизу подтвердили коллеги — их видно поимённо. ' +
            'Дальше Ping: вопрос уходит человеку, а после ответа спросивший подтверждает навык в один тап. ' +
            'Так граф становится достовернее с каждым обращением.' +
            '<span class="big">Обычно это 3 дня переписки в чатах. Здесь — 20 секунд.</span>',
      run: function (ui) {
        T.hero = ui.bestFor('Криптография');
        if (T.hero) {
          X.Graph.select(T.hero.id);
          X.Graph.focus(T.hero.id, 1.7);
        }
      }
    }
  ];

  T.init = function (ui) {
    T.ui = ui;
    document.getElementById('tour-next').addEventListener('click', next);
    document.getElementById('tour-exit').addEventListener('click', function () { stop(false); });
  };

  T.start = function () {
    T.i = -1;
    document.getElementById('tour').hidden = false;
    // легенда живёт внизу холста — под карточкой тура от неё одна каша
    document.getElementById('legend').hidden = true;
    next();
  };

  function next() {
    if (T.i === STEPS.length - 1) { stop(true); return; }
    T.i++;

    var s = STEPS[T.i];
    document.getElementById('tour-step').textContent = 'ШАГ ' + (T.i + 1) + ' / ' + STEPS.length;
    document.getElementById('tour-title').innerHTML = s.title;
    document.getElementById('tour-text').innerHTML = s.text;
    document.getElementById('tour-next').textContent =
      T.i === STEPS.length - 1 ? 'Открыть карточку' : 'Дальше';

    s.run(T.ui);
    liftGraph();
  }

  /** Поднимаем граф над карточкой тура — иначе она съедает половину показа. */
  function liftGraph() {
    var card = document.querySelector('.tour-card');
    if (!card) return;
    requestAnimationFrame(function () {
      X.Graph.setBottomInset(card.offsetHeight + 96);
    });
  }

  /**
   * @param {boolean} finished true — дошли до конца (тогда открываем карточку героя),
   *                           false — вышли на полпути.
   */
  function stop(finished) {
    document.getElementById('tour').hidden = true;
    document.getElementById('legend').hidden = false;
    X.Graph.resetBottomInset();
    X.Graph._needFit = !finished;
    if (finished && T.hero) T.ui.openPerson(T.hero);
    T.i = -1;
  }

  T.stop = stop;
  X.Tour = T;

})(window.ExPa);
