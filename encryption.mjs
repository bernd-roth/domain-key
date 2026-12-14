const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const backupFormat = "Domain Key backup v1";

function base64(bytes) {
  // Chunk conversion so a backup with many sites fits the call stack.
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== "string") throw new Error("Invalid encrypted data.");
  return Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
}

export async function seal(key, context, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(context) }, key, encoder.encode(text),
  );
  return { iv: base64(iv), ciphertext: base64(new Uint8Array(encrypted)) };
}

export async function unseal(key, context, encrypted) {
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(encrypted.iv), additionalData: encoder.encode(context) },
    key, fromBase64(encrypted.ciphertext),
  );
  return decoder.decode(bytes);
}

async function backupKey(phrase, salt) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(phrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, hash: "SHA-256", iterations: 600000 }, material,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

export async function encryptBackup(sites, phrase) {
  if (!phrase.trim()) throw new Error("Enter a backup passphrase.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const encrypted = await seal(await backupKey(phrase, salt), backupFormat, JSON.stringify(sites));
  return { format: backupFormat, salt: base64(salt), ...encrypted };
}

export async function decryptBackup(file, phrase) {
  if (file?.format !== backupFormat) throw new Error("Choose a Domain Key backup file.");
  try {
    const salt = fromBase64(file.salt);
    if (salt.length !== 16) throw new Error();
    const text = await unseal(await backupKey(phrase, salt), backupFormat, file);
    return JSON.parse(text);
  } catch {
    throw new Error("Could not unlock this backup. Check the backup passphrase and file.");
  }
}
