import assert from "node:assert/strict";
import { test } from "node:test";

globalThis.window = {};
await import("../cop-scop-card_scr.js");
const Card = customElements.get("cop-scop-card");

const category = {
  key: "dhw", enabled: true, produced_entity: "sensor.heat", consumed_entity: "sensor.power",
};
const baseline = {
  "sensor.heat": [{ change: 8 }],
  "sensor.power": [{ change: 4 }],
  "sensor.aux": [{ change: 1000 }],
};
const state = {
  "sensor.heat": { attributes: { unit_of_measurement: "kWh" } },
  "sensor.power": { attributes: { unit_of_measurement: "kWh" } },
  "sensor.aux": { attributes: { unit_of_measurement: "Wh" } },
};
function makeCard(t, config = {}, hass = {}) {
  const card = new Card();
  card.setConfig({ categories: [category], ...config });
  card.hass = { states: state, callWS: async () => baseline, ...hass };
  card.isConnected = true;
  t.after(() => {
    card.isConnected = false;
    card.disconnectedCallback();
  });
  return card;
}
function day(card) { return card._data.categories.dhw.periods.day; }

test("normalizes bounds and issues matching period queries", async (t) => {
  const windows = [];
  const card = makeCard(t, { refresh_minutes: 0, precision: 101, month_days: 21, year_days: 300 }, {
    async callWS(request) {
      windows.push((Date.parse(request.end_time) - Date.parse(request.start_time)) / 86400000);
      return baseline;
    },
  });
  await card._fetchStatistics();
  assert.equal(card._config.refresh_minutes, 5);
  assert.equal(card._config.precision, 4);
  assert.deepEqual(windows, [1, 7, 21, 300]);
});

test("handles opted-in auxiliary heat, zero, and missing measurements independently", async (t) => {
  let response = baseline;
  const card = makeCard(t, {
    categories: [{ ...category, aux_entity: "sensor.aux", add_aux_heat: true }],
  }, { callWS: async () => response });
  await card._fetchStatistics();
  assert.equal(day(card).ratio, 9 / 5);
  response = { ...baseline, "sensor.aux": [{ change: 0 }] };
  await card._fetchStatistics();
  assert.equal(day(card).ratio, 2);
  assert.deepEqual(card._warnings, []);
  response = { ...baseline, "sensor.aux": [{ change: null, sum: null, state: null }] };
  await card._fetchStatistics();
  assert.equal(day(card).ratio, null);
  assert.deepEqual([...card._warnings[0][1]], ["sensor.aux"]);

  card.setConfig({ categories: [{ ...category, aux_entity: "sensor.aux", aux_included: true }] });
  await card._fetchStatistics();
  assert.equal(day(card).ratio, 2);
  response = { ...baseline, "sensor.heat": [{ sum: 0 }, { sum: 6 }] };
  await card._fetchStatistics();
  assert.equal(day(card).ratio, 1.5);
  response = { ...baseline, "sensor.heat": [{ sum: null }, { sum: 6 }] };
  await card._fetchStatistics();
  assert.equal(day(card).ratio, null);
});

test("shares simultaneous identical requests only within the same connection and account", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-01-01T00:00:00Z") });
  const calls = [];
  const connection = {};
  const user = { id: "viewer" };
  const makeHass = (connection, user, response) => ({
    connection, user,
    async callWS(request) {
      calls.push({ connection, user, request });
      return response;
    },
  });
  const first = makeCard(t, {}, makeHass(connection, user, baseline));
  const identical = makeCard(t, {}, makeHass(connection, user, baseline));
  const different = { ...baseline, "sensor.heat": [{ change: 16 }] };
  const otherAccount = makeCard(t, {}, makeHass(connection, { id: "other" }, different));
  const otherConnection = makeCard(t, {}, makeHass({}, user, different));
  await Promise.all([first, identical, otherAccount, otherConnection].map(card => card._fetchStatistics()));
  assert.equal(calls.length, 12);
  assert.equal(day(first).ratio, 2);
  assert.equal(day(identical).ratio, 2);
  assert.equal(day(otherAccount).ratio, 4);
  assert.equal(day(otherConnection).ratio, 4);
});

test("configuration changes invalidate an in-flight result", async (t) => {
  let finish;
  const card = makeCard(t, {}, {
    callWS: () => new Promise(resolve => { finish = resolve; }),
  });
  const obsolete = card._fetchStatistics();
  card.setConfig({ categories: [{ ...category, produced_entity: "sensor.other" }] });
  finish(baseline);
  await obsolete;
  assert.equal(card._data, null);
});

test("account changes clear previously loaded data immediately", async (t) => {
  const card = makeCard(t, {}, { connection: {}, user: { id: "first" } });
  await card._fetchStatistics();
  assert.equal(day(card).ratio, 2);
  card.hass = { ...card.hass, user: { id: "second" } };
  assert.equal(card._data, null);
});

test("backs off on failure and stops on detachment", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  const card = makeCard(t, {}, {
    async callWS() { calls++; throw Error("Recorder unavailable"); },
  });
  await card._fetchStatistics();
  assert.equal(calls, 1);
  t.mock.timers.tick(4999);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  await Promise.resolve();
  assert.equal(calls, 2);
  t.mock.timers.tick(9999);
  assert.equal(calls, 2);
  t.mock.timers.tick(1);
  await Promise.resolve();
  assert.equal(calls, 3);

  card.isConnected = false;
  card.disconnectedCallback();
  t.mock.timers.tick(600000);
  assert.equal(calls, 3);
});

import { LANGUAGES, normLang, localize } from "../localize.js";
import cs from "../translations/cs.json" with { type: "json" };

test("language variants, explicit overrides and missing text", () => {
  assert.equal(normLang({ language: "PT_br" }), "pt-BR");
  assert.equal(normLang({ language: "pt-PT" }), "pt");
  assert.equal(normLang({ language: "de-AT" }, { language: "auto" }), "de");
  assert.equal(normLang({ language: "cs" }, { language: "en" }), "en");
  assert.equal(localize({ language: "ja" })("pump"), "Heat pump");
  const original = cs.pump;
  try {
    delete cs.pump;
    assert.equal(localize({ language: "cs" })("pump"), "Heat pump");
  } finally { cs.pump = original; }
});

// Inspect dynamic Lit bindings without requiring a browser or a running HA instance.
function bindings(template) {
  if (Array.isArray(template)) return template.flatMap(bindings);
  if (template?._$litType$) return bindings(template.values);
  return [template];
}

test("language changes update rendered messages and editor schemas", (t) => {
  const card = makeCard(t, { mode: "table" });
  const Editor = customElements.get("cop-scop-card-editor");
  const editor = new Editor();
  editor.setConfig({});
  card._error = "fetch_error";
  card._warnings = [["stats_warn", ["sensor.heat"]]];
  for (const language of LANGUAGES) {
    editor.hass = card.hass = { ...card.hass, language };
    const tr = localize(card.hass);
    const values = bindings(card.render());
    for (const key of ["fetch_error", "stats_warn", "dhw"]) {
      assert.ok(values.includes(tr(key)), language + " " + key);
    }
    const fields = bindings(editor.render());
    assert.ok(fields.includes(tr("display")));
    const options = fields.find(f => f?.name === "language").selector.select.options;
    assert.deepEqual(options.map(o => o.value), ["auto", ...LANGUAGES]);
    assert.ok(fields.some(f => f?.label === tr("add_aux_heat")));
  }
});

test("switching languages preserves statistics and custom labels", async (t) => {
  const card = makeCard(t, { show_classes: false, title: "My pump", categories: [{ ...category, name: "Tank" }] });
  await card._fetchStatistics();
  const data = card._data;
  card.hass = { ...card.hass, language: "cs" };
  assert.equal(card._data, data);
  const values = bindings(card.render());
  assert.ok(values.includes("My pump"));
  assert.ok(values.includes("2,00"));
  assert.ok(values.includes(cs.produced_entity));
  card.setConfig({ mode: "table", categories: [{ ...category, name: "Tank" }] });
  assert.ok(bindings(card.render()).includes("Tank"));
});
