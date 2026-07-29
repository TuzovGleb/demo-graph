/* Детерминированный генератор случайных чисел.
   Один и тот же seed → один и тот же граф при каждой загрузке.
   Это важно для демо: показ не должен зависеть от удачи. */

window.ExPa = window.ExPa || {};

(function (X) {
  'use strict';

  function Rng(seed) {
    this.s = seed >>> 0 || 1;
  }

  // mulberry32
  Rng.prototype.next = function () {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    var t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /** Целое в [a, b] включительно. */
  Rng.prototype.int = function (a, b) {
    return a + Math.floor(this.next() * (b - a + 1));
  };

  /** Дробное в [a, b). */
  Rng.prototype.float = function (a, b) {
    return a + this.next() * (b - a);
  };

  /** Событие с вероятностью p. */
  Rng.prototype.chance = function (p) {
    return this.next() < p;
  };

  /** Случайный элемент массива. */
  Rng.prototype.pick = function (arr) {
    return arr[Math.floor(this.next() * arr.length)];
  };

  /** n случайных элементов без повторов (не портит исходный массив). */
  Rng.prototype.sample = function (arr, n) {
    var copy = arr.slice();
    this.shuffle(copy);
    return copy.slice(0, Math.min(n, copy.length));
  };

  /** Перемешивание на месте (Фишер–Йетс). */
  Rng.prototype.shuffle = function (arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(this.next() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };

  /** Выбор по весам: items — массив, weight — функция веса. */
  Rng.prototype.weighted = function (items, weight) {
    var total = 0, i;
    for (i = 0; i < items.length; i++) total += weight(items[i]);
    var r = this.next() * total;
    for (i = 0; i < items.length; i++) {
      r -= weight(items[i]);
      if (r <= 0) return items[i];
    }
    return items[items.length - 1];
  };

  /**
   * Степенное распределение уровня навыка: много середняков, мало гуру.
   * Возвращает целое в [min, max] со смещением к нижней границе.
   */
  Rng.prototype.powerLevel = function (min, max, power) {
    var u = Math.pow(this.next(), power || 2.1);
    return Math.round(min + u * (max - min));
  };

  X.Rng = Rng;
})(window.ExPa);
