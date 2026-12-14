import assert from "node:assert/strict";
import test from "node:test";
import { decryptBackup, encryptBackup, seal, unseal } from "../encryption.mjs";

const sites = [
  { site: "one.example", length: 18, symbols: true, passphrase: " first test phrase 🗝 " },
  { site: "two.example", length: 8, symbols: false, passphrase: null },
];
const phrase = "only a backup test fixture";

test("the portable backup encrypts domains and phrases and recovers both records exactly", async () => {
  const first = await encryptBackup(sites, phrase);
  const second = await encryptBackup(sites, phrase);
  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.ciphertext, second.ciphertext);
  const text = JSON.stringify(first);
  for (const value of ["one.example", "two.example", "first test phrase", phrase]) assert.ok(!text.includes(value));
  assert.deepEqual(await decryptBackup(JSON.parse(text), phrase), sites);
});

test("rejects a wrong passphrase, a damaged file and an unknown backup format", async () => {
  const backup = await encryptBackup(sites, phrase);
  await assert.rejects(decryptBackup(backup, phrase + " "), /unlock/);
  const first = backup.ciphertext[0] === "A" ? "B" : "A";
  await assert.rejects(decryptBackup({ ...backup, ciphertext: first + backup.ciphertext.slice(1) }, phrase), /unlock/);
  await assert.rejects(decryptBackup({ format: "other" }, phrase), /backup file/);
  await assert.rejects(encryptBackup(sites, " "), /passphrase/);
});

test("a locally saved passphrase is bound to the profile key and website", async () => {
  const makeKey = () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const key = await makeKey();
  const encrypted = await seal(key, "rules:one.example", sites[0].passphrase);
  assert.equal(await unseal(key, "rules:one.example", encrypted), sites[0].passphrase);
  await assert.rejects(unseal(key, "rules:two.example", encrypted));
  await assert.rejects(unseal(await makeKey(), "rules:one.example", encrypted));
});
