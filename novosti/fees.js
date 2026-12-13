/* Сравнение двух вариантов при одинаковом объёме продаж. Денежные суммы в копейках. */
(function () {
  'use strict';
  function parse(raw, percent = false) {
    const input = raw.trim();
    if (!/^(?:[0-9]{1,12}|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3}){1,3})(?:[,.][0-9]{1,2})?$/.test(input)) return null;
    const [whole, fraction = ''] = input.replace(/[ \u00a0\u202f]/g, '').split(/[,.]/);
    const value = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    return percent && value > 10000 ? null : value;
  }
  function compare(turnover, card, qr, cardExtra = '', qrExtra = '') {
    const amount = parse(turnover);
    const first = parse(card, true), second = parse(qr, true);
    const a = parse(cardExtra.trim() || '0'), b = parse(qrExtra.trim() || '0');
    const invalid = [amount === null || amount === 0, first === null, second === null, a === null, b === null];
    if (invalid.some(Boolean)) return {invalid};
    // Округление один раз за месяц, до копейки. Проценты даны в сотых долях.
    const expense = (rate, extra) => Number((BigInt(amount) * BigInt(rate) + 5000n) / 10000n) + extra;
    return {card: expense(first, a), qr: expense(second, b)};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = compare;
    return;
  }
  const get = id => document.getElementById(id);
  const box = get('fees');
  if (!box) return;
  const fields = ['turnover', 'card-rate', 'qr-rate', 'card-extra', 'qr-extra'].map(get);
  const result = get('fee-output'), warning = get('fee-warning');
  const rubles = new Intl.NumberFormat('ru-RU', {minimumFractionDigits:0, maximumFractionDigits:2});
  const price = v => rubles.format(v / 100) + ' ₽';
  const example = get('fee-example');
  function update() {
    const values = fields.map(input => input.value.trim());
    const costs = compare(...values);
    result.hidden = true;
    warning.hidden = true;
    warning.textContent = '';
    for (const input of fields) input.removeAttribute('aria-invalid');
    example.hidden = values.some(Boolean);
    get('fee-clear').hidden = !example.hidden;
    if (costs.invalid) {
      const bad = costs.invalid.findIndex((v, i) => v && values[i]);
      if (bad < 0) return;
      fields[bad].setAttribute('aria-invalid', 'true');
      const info = ['Оборот должен быть больше нуля.', 'Комиссия по карте — от 0 до 100%.',
        'Комиссия по QR — от 0 до 100%.', 'Укажите расходы по карте от 0 ₽.', 'Укажите расходы по QR от 0 ₽.'];
      warning.textContent = info[bad] + ' Введите число без знаков валюты и процента, до двух цифр после запятой.';
      warning.hidden = false;
      return;
    }
    get('fee-card-total').textContent = price(costs.card);
    get('fee-qr-total').textContent = price(costs.qr);
    const diff = costs.card - costs.qr;
    get('fee-conclusion').textContent = !diff ? 'Расходы одинаковые' :
      (diff > 0 ? 'По QR дешевле на ' : 'По карте дешевле на ') + price(Math.abs(diff)) + ' в месяц';
    result.hidden = false;
  }
  box.addEventListener('input', () => {get('fee-demo').hidden = true; update();});
  example.onclick = () => {
    ['100 000', '1,5', '0,7', '', ''].forEach((value,i) => {fields[i].value = value;});
    get('fee-demo').hidden = false;
    update();
    fields[0].focus({preventScroll:true});
  };
  get('fee-clear').onclick = () => {
    for (const input of fields) input.value = '';
    get('fee-demo').hidden = true;
    update();
    fields[0].focus();
  };
  update();
  box.hidden = false;
  get('cover-action').textContent = 'Сравнить комиссии';
})();
