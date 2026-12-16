import { validRules } from "./generator.mjs";
import { seal, unseal } from "./encryption.mjs";

const prefix = "rules:";
const defaultKey = "default-passphrase";
const writeLock = "domain-key-site-writes";
let keyPromise;

async function openProfileKey() {
  const candidate = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("domain-key", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("keys");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("keys", "readwrite");
      const keys = tx.objectStore("keys");
      const get = keys.get("profile");
      let key;
      // One transaction chooses the key even when two extension pages open together.
      get.onsuccess = () => {
        key = get.result ?? candidate;
        if (!get.result) keys.add(key, "profile");
      };
      tx.oncomplete = () => { db.close(); resolve(key); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

function profileKey() {
  keyPromise ??= openProfileKey().catch(error => { keyPromise = undefined; throw error; });
  return keyPromise;
}

async function readRecord(site, record) {
  if (!validRules(record)) throw new Error("Could not read the password settings for " + site + ".");
  let passphrase = null;
  if (record.secret != null) {
    try {
      passphrase = await unseal(await profileKey(), prefix + site, record.secret);
    } catch {
      throw new Error("Could not unlock the saved passphrase for " + site + " in this Chrome profile.");
    }
  }
  return { site, length: record.length, symbols: record.symbols, passphrase };
}

export async function loadSite(site) {
  const data = await chrome.storage.local.get(site ? [prefix + site, defaultKey] : defaultKey);
  const record = site && data[prefix + site];
  const saved = record ? await readRecord(site, record) : { length: 18, symbols: true, passphrase: null };
  const remember = record?.secret !== null;
  const hasDefault = Object.hasOwn(data, defaultKey);
  const fromDefault = hasDefault && remember && saved.passphrase === null;
  if (fromDefault) {
    try {
      saved.passphrase = await unseal(await profileKey(), defaultKey, data[defaultKey]);
    } catch {
      return { ...saved, remember, hasDefault, defaultError: "Could not read the default passphrase. Enter it again and choose Save as default." };
    }
  }
  return { ...saved, remember, hasDefault, fromDefault };
}

export async function saveDefaultPassphrase(passphrase) {
  if (!passphrase.trim()) throw new Error("Enter a master passphrase first.");
  const encrypted = await seal(await profileKey(), defaultKey, passphrase);
  await chrome.storage.local.set({ [defaultKey]: encrypted });
}

export async function forgetDefaultPassphrase() {
  await chrome.storage.local.remove(defaultKey);
}

async function makeRecord(site, rules, passphrase) {
  const secret = passphrase === null ? null : await seal(await profileKey(), prefix + site, passphrase);
  return { length: rules.length, symbols: rules.symbols, secret };
}

export async function saveSite(site, rules, passphrase) {
  const record = await makeRecord(site, rules, passphrase);
  await navigator.locks.request(writeLock, () => chrome.storage.local.set({ [prefix + site]: record }));
}

export async function forgetPassphrase(site) {
  const key = prefix + site;
  await navigator.locks.request(writeLock, async () => {
    const record = (await chrome.storage.local.get(key))[key];
    await chrome.storage.local.set({ [key]: { length: record?.length ?? 18, symbols: record?.symbols ?? true, secret: null } });
  });
}

export async function allSites() {
  const snapshot = await chrome.storage.local.get(null);
  const keys = Object.keys(snapshot).filter(key => key.startsWith(prefix)).sort();
  return Promise.all(keys.map(key => readRecord(key.slice(prefix.length), snapshot[key])));
}

function validateSites(sites) {
  if (!Array.isArray(sites)) throw new Error("The backup contains an invalid site list.");
  const seen = new Set();
  for (const item of sites) {
    let hostname;
    try { hostname = new URL("https://" + item.site).hostname; } catch { /* Invalid site below. */ }
    if (!hostname || hostname !== item.site || seen.has(hostname) || !validRules(item)
        || !(item.passphrase === null || (typeof item.passphrase === "string" && item.passphrase.trim()))) {
      throw new Error("The backup contains an invalid or duplicate site.");
    }
    seen.add(hostname);
  }
}

export async function restoreSites(sites) {
  validateSites(sites);
  return navigator.locks.request(writeLock, async () => {
    const existing = await chrome.storage.local.get(sites.map(item => prefix + item.site));
    const additions = {};
    for (const item of sites) {
      const key = prefix + item.site;
      if (!Object.hasOwn(existing, key)) additions[key] = await makeRecord(item.site, item, item.passphrase);
    }
    const count = Object.keys(additions).length;
    if (count) await chrome.storage.local.set(additions);
    return { added: count, skipped: sites.length - count };
  });
}
