const test = require("node:test");
const assert = require("node:assert/strict");
const nds = require("../js/bez-nds.js");
const usn = require("../js/usn-limit.js");

const inn = "7707083893";
const spaces = text => text.replace(/\s+/gu, " ");
function company(year, value, previous) {
  const revenue = [{ year, value }];
  if (previous !== undefined) revenue.unshift({ year: year - 1, value: previous });
  return { company: { inn }, dossier: {
    sections: [{ id: "activity", rows: [["Налоговый режим", "УСН"]] }],
    charts: { revenue }
  } };
}

test("НДС. Прогноз ровно 20 млн не означает превышения", () => {
  const predict = (a, b) => nds.prognoz(company(2025, b, a), new Date(2026, 9, 3));
  const equal = predict(16_744_500, 18_300_000);
  assert.equal(equal.kod, "u_poroga");
  assert.doesNotMatch(equal.detail, /Если рост сохранится/);
  // При выручке 10 000 × i прогноз ровно 20 млн, если годом ранее было 5 × i².
  // На рубль меньше даёт превышение, на рубль больше — нет.
  for (let i = 1501; i <= 2000; i++) {
    for (const delta of [-1, 0, 1]) {
      const a = 5 * i * i + delta, b = 10_000 * i;
      assert.equal(predict(a, b).kod, delta < 0 ? "u_poroga_rost" : "u_poroga", `${a} → ${b}`);
    }
  }
});

test("НДС. Малый рост, достаточный для превышения, не превращается в 0 %", () => {
  const row = nds.prognoz(company(2025, 19_999_999, 19_999_997), new Date(2026, 9, 3));
  assert.equal(row.kod, "u_poroga_rost");
  assert.match(spaces(row.detail), /менее чем на 0,1 %/);
});

test("НДС. Счёт и выписка показывают рубли, если округление скроет превышение", () => {
  const supplier = { inn, kind: "org", noVatGod: { 2027: 1000 } };
  for (const [value, expected] of [[19_999_999, null], [20_000_000, null],
    [20_000_000.01, "20 000 000,01 ₽"], [20_000_001, "20 000 001 ₽"], [20_001_000, "20 001 000 ₽"]]) {
    const invoice = nds.stroka(true, company(2026, value), new Date(2027, 5, 1));
    const statement = nds.strokaVypiski(supplier, { inn, rezhim: "usn", dohod: value, dohod_na: "2026-12-31" });
    if (expected === null) {
      assert.equal(invoice, null);
      assert.equal(statement, null);
    } else {
      assert.ok(spaces(invoice.detail).includes(expected), invoice.detail);
      assert.ok(spaces(statement.text).includes(expected), statement.text);
    }
  }
});

for (const [year, limit, exact, below] of [
  [2026, 490_500_000, "490,5 млн ₽", "490 499 999 ₽"],
  [2027, 518_850_000, "518,85 млн ₽", "518 849 999 ₽"]
]) {
  test(`УСН ${year}. На рубль ниже лимита, ровно лимит и на рубль выше`, () => {
    const row = value => usn.stroka(company(year - 1, value), new Date(year, 5, 1));
    for (const [value, shown] of [[limit - 1, below], [limit, exact]]) {
      const result = row(value);
      assert.equal(result.kod, "u_limita");
      const text = spaces(result.detail);
      assert.ok(text.includes(`Выручка за ${year - 1} год — ${shown},`), text);
      assert.ok(text.includes(`(${exact})`), text);
    }
    const above = row(limit + 1);
    assert.equal(above.kod, "vyshe_limita");
    assert.match(above.detail, /выше лимита/);
    assert.doesNotMatch(above.detail, /₽|млн/);
  });
}
