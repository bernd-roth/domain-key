import { generatePassword, siteFromUrl } from "./generator.mjs";
import { fillPassword } from "./fill.mjs";
import { loadSite, saveSite, forgetPassphrase } from "./sites.mjs";

const byId = id => document.getElementById(id);
const form = byId("form");
const controls = byId("controls");
const master = byId("master");
const remember = byId("remember");
const length = byId("length");
const symbols = byId("symbols");
const password = byId("password");
const result = byId("result");
const status = byId("status");
const generate = byId("generate");
let tabId, site, origin;

byId("backups").addEventListener("click", () => chrome.runtime.openOptionsPage());

function showSecret(input, visible, name) {
  input.type = visible ? "text" : "password";
  const action = visible ? "Hide" : "Show";
  const button = byId("reveal-" + input.id);
  button.textContent = action;
  button.setAttribute("aria-label", action + " " + name);
}

for (const [input, name] of [[master, "master passphrase"], [password, "site password"]]) {
  byId("reveal-" + input.id).addEventListener("click", () => showSecret(input, input.type === "password", name));
}

function clearResult() {
  password.value = "";
  showSecret(password, false, "site password");
  result.hidden = true;
  status.textContent = "";
}

async function initialize() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) throw new Error("Open a website and click the Domain Key toolbar icon.");
  try {
    ({ site, origin } = siteFromUrl(tab.url));
  } catch {
    throw new Error("Open a website and click the Domain Key toolbar icon.");
  }
  tabId = tab.id;
  byId("site").textContent = site;
  const saved = await loadSite(site);
  length.value = String(saved.length);
  symbols.checked = saved.symbols;
  master.value = saved.passphrase ?? "";
  remember.checked = saved.remember;
  controls.disabled = false;
  (master.value ? generate : master).focus();
}

for (const field of [master, length, symbols]) field.addEventListener("input", clearResult);
remember.addEventListener("change", async () => {
  if (remember.checked) return;
  controls.disabled = true;
  try {
    await forgetPassphrase(site);
    status.textContent = "The passphrase for this website will stay unsaved.";
  } catch {
    remember.checked = true;
    status.textContent = "Could not remove the saved passphrase. Please try again.";
  } finally {
    controls.disabled = false;
    remember.focus();
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (controls.disabled) return;
  clearResult();
  controls.disabled = true;
  generate.textContent = "Generating…";
  const rules = { length: Number(length.value), symbols: symbols.checked };
  try {
    if (!master.value.trim()) throw new Error("Enter a master passphrase.");
    const derived = await generatePassword(master.value, site, rules);
    await saveSite(site, rules, remember.checked ? master.value : null);
    password.value = derived;
    result.hidden = false;
    status.textContent = remember.checked ? "Password ready. Passphrase saved for this website." : "Password ready.";
    byId("fill").focus();
  } catch (error) {
    status.textContent = error.message || "Could not generate the password. Try again.";
  } finally {
    generate.textContent = "Generate password";
    controls.disabled = false;
  }
});

byId("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(password.value);
    status.textContent = "Password copied.";
  } catch {
    password.focus();
    password.select();
    status.textContent = "Use Show, select the password, and copy it manually.";
  }
});

byId("fill").addEventListener("click", async () => {
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId }, func: fillPassword, args: [origin, password.value],
    });
    status.textContent = frame?.result || "Could not fill this field. Use Copy.";
  } catch {
    status.textContent = "Chrome could not access the page. Use Copy or reopen Domain Key on the intended site.";
  }
});

initialize().catch(error => {
  if (!site) byId("site").textContent = "No website selected";
  status.textContent = error.message || "Could not read the site's settings. Reopen Domain Key to retry.";
});
