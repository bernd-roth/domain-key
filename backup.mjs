import { encryptBackup, decryptBackup } from "./encryption.mjs";
import { allSites, restoreSites } from "./sites.mjs";

const byId = id => document.getElementById(id);

function handleForm(id, action) {
  const form = byId(id);
  const status = byId(id + "-status");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const controls = form.querySelector("fieldset");
    if (controls.disabled) return;
    controls.disabled = true;
    status.textContent = "Working…";
    try {
      status.textContent = await action();
      form.reset();
    } catch (error) {
      status.textContent = error.message || "Could not finish. Please try again.";
    } finally {
      controls.disabled = false;
    }
  });
}

handleForm("export", async () => {
  const phrase = byId("phrase").value;
  if (phrase !== byId("confirm").value) throw new Error("The two backup passphrases must match.");
  const sites = await allSites();
  if (!sites.length) throw new Error("No saved websites yet. Generate a password on a website first.");
  const backup = await encryptBackup(sites, phrase);
  const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "domain-key-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return "Backup download started for " + sites.length + (sites.length === 1 ? " website." : " websites.");
});

handleForm("restore", async () => {
  const file = byId("file").files[0];
  if (!file) throw new Error("Choose a backup file.");
  let backup;
  try { backup = JSON.parse(await file.text()); } catch { throw new Error("Choose a valid Domain Key backup file."); }
  const sites = await decryptBackup(backup, byId("unlock").value);
  const { added, skipped } = await restoreSites(sites);
  return "Sites restored: " + added + ". Existing sites skipped: " + skipped + ".";
});
