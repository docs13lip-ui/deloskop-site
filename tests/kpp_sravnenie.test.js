// node --test tests/kpp_sravnenie.test.js — локальная проверка без браузера и сети.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const DlkKppInn = require("../js/kpp-inn.js");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const html = read("nalogi/chto-oznachayut-cifry-inn-i-kpp/index.html");
const js = read("js/kpp-inn-stranica.js");

// Только используемая виджетом часть DOM. Идентификаторы берём из реальной страницы.
function setup() {
  const calls = [], goals = [], nodes = {};
  function node(id) {
    const listeners = {}, children = [];
    let text = "";
    return {
      id, value: "", attrs: {},
      get textContent() { return text + children.map(c => c.textContent).join(" "); },
      set textContent(t) { text = t; children.length = 0; },
      appendChild(child) { children.push(child); },
      setAttribute(k,v) { this.attrs[k] = v; },
      addEventListener(type, cb) { listeners[type] = cb; },
      fire(type, params = {}) {
        let prevented = false;
        listeners[type]({ target: this, isTrusted: true, preventDefault() { prevented = true; }, ...params });
        if (type === "submit") assert.ok(prevented);
      },
      focus() { this.focused = true; }
    };
  }
  for (const [tag, id] of html.matchAll(/<[^>]*\bid="(ras-[\w-]+)"[^>]*>/g)) {
    nodes[id] = node(id);
    nodes[id].hidden = /\bhidden\b/.test(tag);
  }
  const el = key => nodes["ras-" + key];
  const document = {
    querySelector: sel => sel === "[data-ras]" ? el("single") : el("result"),
    getElementById: id => nodes[id], createElement: node, createDocumentFragment: node
  };
  const window = { DlkKppInn, dlkGoal(...args) { goals.push(args); } };
  vm.runInNewContext(js, { window, document, DlkKppInn, fetch(...args) { calls.push(args); throw Error(); } });
  function compare(a, b, manual = true) {
    el("a").value = a;
    el("b").value = b;
    el("submit").fire("click", { isTrusted: manual });
    el("compare").fire("submit");
    assert.deepEqual(calls, []);
    return el("result").textContent;
  }
  return { goals, calls, el, compare };
}

test("Выбор режима явный, поля без имён, пример не затирает введённые данные", () => {
  const { el, goals, calls } = setup();
  const inputs = html.match(/<input id="ras-[abv]"[^>]*>/g);
  assert.equal(inputs.length, 3);
  assert.ok(inputs.every(i => !/\bname=/.test(i) && i.includes('autocomplete="off"')));
  assert.ok(!el("modes").hidden && el("compare").hidden && !el("single").hidden);
  el("two").fire("click");
  assert.ok(el("single").hidden && !el("compare").hidden);
  el("a").value = "770701009";
  el("example").fire("click");
  assert.match(el("result").textContent,/Пример.*две группы/);
  assert.equal(el("a").value,"770701009");
  el("one").fire("click");
  assert.ok(el("compare").hidden && !el("single").hidden);
  assert.deepEqual(goals, []);
  assert.deepEqual(calls, []);
});

test("Различия по группам, совпадение, очистка результата и цель только при ручном действии", () => {
  const { el, compare, goals } = setup();
  el("two").fire("click");
  assert.match(compare("7707 ab 001","7707-AB-001",false),/Все три группы совпадают/);
  assert.deepEqual(goals, []);
  assert.match(compare("770701001","770701001"),/Все три группы совпадают/);
  assert.match(compare("770701001","500101001"),/одна группа.*7707 \/ 5001.*какая инспекция/);
  assert.match(compare("7707AB001","770701001"),/одна группа.*AB \/ 01.*подразделение/);
  assert.match(compare("770701002","770701001"),/одна группа.*002 \/ 001.*полный КПП/);
  assert.match(compare("7707AB002","500101001"),/все три группы/);
  assert.deepEqual(goals, Array(5).fill(["kpp_sravnenie"]));
  el("compare").fire("input",{target:el("a")});
  assert.equal(el("result").textContent,"");
  el("compare").fire("reset");
  assert.equal(el("a").attrs["aria-invalid"],"false");
});

test("Пустые поля, ИНН, неверные знаки и причина 00 не дают цели", () => {
  const { el, compare, goals } = setup();
  el("two").fire("click");
  for (const bad of ["","77070100","7707083893","770700001","7707ß001","7707АВ001","A70701001","<i>"]) {
    assert.equal(compare(bad,"770701001"),"");
    assert.equal(el("a").attrs["aria-invalid"],"true");
    assert.equal(compare("770701001",bad),"");
    assert.equal(el("b").attrs["aria-invalid"],"true");
  }
  assert.deepEqual(goals, []);
});
