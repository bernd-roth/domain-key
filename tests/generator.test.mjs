import assert from "node:assert/strict";
import test from "node:test";
import { generatePassword, siteFromUrl } from "../generator.mjs";

const phrase = "example test fixture";
const site = "some-domain-name.com";
const rules = { length: 16, symbols: true };

test("website identity ignores paths, case, port, final dot and a leading www on public-style names", () => {
  for (const url of ["https://WWW.some-domain-name.com.:443/register", "http://some-domain-name.com:8080/a?b#c"]) {
    assert.equal(siteFromUrl(url).site, site);
  }
  assert.equal(siteFromUrl("https://LOGIN.Some-Domain-Name.com").site, "login." + site);
  assert.equal(siteFromUrl("https://www.first.co.uk").site, "first.co.uk");
  assert.equal(siteFromUrl("https://bücher.example").site, "xn--bcher-kva.example");
  assert.equal(siteFromUrl("https://localhost:3000").site, "localhost");
  assert.equal(siteFromUrl("https://[::1]:8000").site, "[::1]");
  assert.equal(siteFromUrl("https://www.sample.net:8443/path").origin, "https://www.sample.net:8443");
  for (const url of ["about:blank", "chrome://extensions", "file:///test", "data:text/html,test", "invalid"]) {
    assert.throws(() => siteFromUrl(url));
  }
});

test("v1 passwords match independent Python hashlib and hmac fixtures", async () => {
  assert.equal(await generatePassword(phrase, site, rules), "lmL&apaNfC&1-HJP");
  assert.equal(await generatePassword(" example test fixture ", site, { length: 8, symbols: false }), "5NWMmLRh");
});

test("every allowed length and symbol policy produces exactly the requested format", async () => {
  for (let length = 8; length <= 18; length++) {
    for (const symbols of [true, false]) {
      const password = await generatePassword(phrase, site, { length, symbols });
      assert.equal(password.length, length);
      assert.match(password, /[A-Z]/);
      assert.match(password, /[a-z]/);
      assert.match(password, /[0-9]/);
      assert.equal(/[!@#$%&*?-]/.test(password), symbols);
      assert.match(password, /^[A-Za-z0-9!@#$%&*?-]+$/);
    }
  }
});

test("same inputs reproduce a password and changing any single input changes it", async () => {
  const first = await generatePassword(phrase, site, rules);
  assert.equal(await generatePassword(phrase, site, rules), first);
  for (const args of [
    [phrase + " ", site, rules], [phrase, "some-domain-name.net", rules],
    [phrase, site, { ...rules, length: 15 }], [phrase, site, { ...rules, symbols: false }],
  ]) {
    assert.notEqual(await generatePassword(...args), first);
  }
});

test("reject empty secrets and unusable settings", async () => {
  for (const length of [7, 19, 8.5, NaN, "12"]) {
    await assert.rejects(generatePassword(phrase, site, { length, symbols: true }));
  }
  await assert.rejects(generatePassword(phrase, "", rules));
  await assert.rejects(generatePassword("  ", site, rules));
  await assert.rejects(generatePassword(phrase, site, { length: 16 }));
});
