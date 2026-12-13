/* Сравнение цен поставщиков. Валюта и рубли в сотых долях, курс — в десятитысячных. */
(function () {
  'use strict';
  function parse(raw, digits) {
    const s = String(raw ?? '').trim();
    if (!/^(?:\d{1,12}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,3})(?:[,.]\d{1,4})?$/.test(s)) return null;
    const [whole, fraction = ''] = s.replace(/[ \u00a0\u202f]/g, '').split(/[,.]/);
    return fraction.length > digits ? null : BigInt(whole + fraction.padEnd(digits, '0'));
  }

  function compare(amount, offer, rate, extra) {
    const a = parse(amount, 2), b = parse(offer, 2), r = parse(rate, 4), p = parse(extra, 2);
    const invalid = [!a, !b, !r, p === null || p > 10000n];
    if (invalid.some(Boolean)) return {invalid};
    // В договоре надбавка применяется к исходному курсу. Округление только у итоговой суммы.
    const first = (a * r * (10000n + p) + 50000000n) / 100000000n;
    if (!first) return {tooSmall:true};
    // Порог для итогового курса с надбавкой, без промежуточного округления в сравнении.
    const limit = (b * 10000n + a / 2n) / a;
    return {first, second:b, limit, approximate: b * 10000n % a !== 0n};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = compare;
    return;
  }
  const get = name => document.getElementById('yuan-' + name);
  const box = document.getElementById('yuan');
  if (!box) return;
  const inputs = ['amount','offer','rate','extra'].map(get);
  const names = ['Цена в юанях', 'Цена в рублях', 'Курс за юань', 'Надбавка к курсу'];
  const numbers = new Intl.NumberFormat('ru-RU');
  function format(v, digits = 2) {
    const unit = 10n ** BigInt(digits);
    const part = String(v % unit).padStart(digits, '0').replace(/0+$/, '').padEnd(2, '0');
    return numbers.format(v / unit) + ',' + part + ' ₽';
  }
  function update() {
    const values = inputs.map(el => el.value.trim());
    const result = compare(...values);
    inputs.forEach(el => el.removeAttribute('aria-invalid'));
    const output = get('output'), warning = get('warning');
    output.hidden = true;
    warning.hidden = true;
    if (result.invalid || result.tooSmall) {
      let text = 'У первого поставщика получилось меньше копейки. Проверьте сумму и курс.';
      if (result.invalid) {
        const i = result.invalid.indexOf(true);
        inputs[i].setAttribute('aria-invalid', 'true');
        text = names[i] + (i === 3 ? ' — от 0 до 100%. Если надбавки нет, введите 0.' :
          ' — введите число больше нуля. После запятой до ' + (i === 2 ? 'четырёх' : 'двух') + ' цифр.');
      }
      warning.textContent = text;
      warning.hidden = false;
      return;
    }
    const {first, second, limit, approximate} = result;
    get('result').textContent = first === second ? 'Стоимость одинакова' :
      (first < second ? 'У первого дешевле на ' + format(second - first) : 'У второго дешевле на ' + format(first - second));
    get('total').textContent = 'Первый — ' + format(first) + '. Второй — ' + format(second) + '.';
    const threshold = !limit ? 'менее 0,0001 ₽' : (approximate ? 'около ' : '') + format(limit, 4);
    get('limit').textContent = 'Цены равны, если курс с надбавкой — ' + threshold + ' за юань.';
    output.hidden = false;
  }
  box.addEventListener('input', update);
  get('reset').onclick = () => {
    inputs.forEach(el => {el.value = el.defaultValue;});
    update();
    inputs[0].focus();
  };
  update();
  box.hidden = false;
})();
