import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { LANGUAGES, localize } from "../localize.js";
import en from "../translations/en.json" with { type: "json" };

const expected = "en de nl fr es it pl cs sv pt pt-BR nb da fi sk".split(" ");
assert.deepEqual([...LANGUAGES].sort(), expected.sort());
assert.deepEqual(readdirSync("translations").sort(), expected.map(lang => lang + ".json").sort());
for (const language of expected) {
  const catalog = JSON.parse(readFileSync(`translations/${language}.json`, "utf8"));
  assert.deepEqual(Object.keys(catalog).sort(), Object.keys(en).sort(), language);
  const tr = localize({ language });
  for (const [key, value] of Object.entries(catalog)) {
    assert.ok(typeof value === "string" && value.trim(), `${language}: ${key}`);
    assert.equal(tr(key), value, `${language}: ${key}`);
  }
}
const source = readFileSync("cop-scop-card_scr.js", "utf8");
for (const [, key] of source.matchAll(/(?:tr\(|pickerText\(|name: )"([^"]+)"/g)) {
  if (!["aux_entity2", "aux_scale", "aux2_scale", "produced_scale", "consumed_scale"].includes(key))
    assert.ok(en[key], key);
}
console.log(`${expected.length} languages, ${Object.keys(en).length} keys each`);
