const encoder = new TextEncoder();
const lettersAndDigits = [
  "abcdefghijklmnopqrstuvwxyz",
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  "0123456789",
];
const punctuation = "!@#$%&*?-";

export function siteFromUrl(rawUrl) {
  const url = new URL(rawUrl);
  if (!["https:", "http:"].includes(url.protocol)) {
    throw new Error("Open a website to generate its password.");
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  const site = hostname.replace(/^www\.(?=.+\.)/, "");
  if (!site) throw new Error("This tab has no website domain.");
  return { site, origin: url.origin };
}

export function validRules(rules) {
  return Number.isInteger(rules?.length) && rules.length >= 8 && rules.length <= 18
    && typeof rules.symbols === "boolean";
}

export async function generatePassword(passphrase, site, rules) {
  if (typeof passphrase !== "string" || !passphrase.trim() || !site || !validRules(rules)) {
    throw new Error("Enter a master passphrase and choose a length from 8 to 18.");
  }
  // Version the format and the domain treatment together. Existing accounts rely on both.
  const salt = JSON.stringify(["Domain Key", 1, site, rules.length, rules.symbols]);
  const master = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: encoder.encode(salt) },
    master, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"],
  );
  const groups = rules.symbols ? [...lettersAndDigits, punctuation] : lettersAndDigits;
  const alphabet = groups.join("");
  const limit = 256 - (256 % alphabet.length);
  const counter = new DataView(new ArrayBuffer(4));
  let candidate = "";
  for (let block = 0; ; block++) {
    counter.setUint32(0, block);
    const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter.buffer));
    for (const byte of bytes) {
      if (byte >= limit) continue;
      candidate += alphabet[byte % alphabet.length];
      if (candidate.length === rules.length) {
        if (groups.every(group => [...candidate].some(char => group.includes(char)))) return candidate;
        candidate = "";
      }
    }
  }
}
