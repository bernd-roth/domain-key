chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Version 1.0 kept no record for sites that used its 16-character default.
  if (reason === "install") chrome.storage.local.set({ defaultLength: 18 });
});
