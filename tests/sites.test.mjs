import assert from "node:assert/strict";
import test from "node:test";
import { loadSite } from "../sites.mjs";

test("preselects 18 without site settings and recalls a site's saved length", async t => {
  const records = { "rules:saved.example": { length: 12, symbols: false } };
  const get = async keys => Object.fromEntries(
    [keys].flat().filter(key => Object.hasOwn(records, key)).map(key => [key, records[key]]),
  );
  globalThis.chrome = { storage: { local: { get } } };
  t.after(() => { delete globalThis.chrome; });

  assert.equal((await loadSite("new.example")).length, 18);
  assert.equal((await loadSite("saved.example")).length, 12);
});
