# Domain Key

Domain Key is a Chrome extension that generates a repeatable password from a website's hostname, a master passphrase, and the site's password settings. You can save one default passphrase for new sites and a separate phrase for any site that needs one.

## Install

1. If using the ZIP, extract it to a folder you can keep.
2. Open `chrome://extensions` in desktop Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Open Chrome's Extensions menu and pin **Domain Key** for easy access.

To update an existing unpacked installation, keep the extension in the same folder and click **Reload** on its card at `chrome://extensions`.

## Set up a default master passphrase

Open **Domain Key** from the toolbar, enter a long, unique phrase in **Master passphrase**, and click **Save as default**. You can do this before visiting a sign-in page. The next time you open the popup, even after restarting Chrome, Domain Key chooses the value for that field as follows.

| Website setting | What appears in the popup |
| --- | --- |
| A passphrase is saved for this website | The website's saved phrase, masked |
| You cleared **Save passphrase for this website** | An empty field |
| The website has no saved preference | Your masked default, or an empty field if you haven't set one |

To replace the default, enter a new phrase and click **Save as default** again. **Forget default** removes the shared phrase from this Chrome profile. Sites with individually saved phrases continue to use them. Anyone using your unlocked Chrome profile can open the extension and reveal a saved phrase.

## Use on a website

1. Open the site's sign-up or change-password page. For an existing account, use the site's normal password-change or reset process to set the generated password once.
2. Open **Domain Key** from the toolbar and check the displayed website. With a saved site passphrase or default, the popup automatically generates the site password and shows it as masked characters. You can fill or copy it while masked. Choose **Show** to read it and **Hide** to mask it again.
3. Choose 8–18 characters. The extension preselects 18 unless the site has a saved length. To reproduce a password created with the version 1.0 default, select 16. Every password includes uppercase letters, lowercase letters, and digits. **Include special characters** guarantees at least one of `!@#$%&*?-`. You can turn it off for sites that accept only letters and numbers.
4. If the master passphrase field is empty, enter your phrase and press **Enter**. If you change the length or symbol setting, click **Generate password** to apply it.
5. Choose **Fill password field** or **Copy** to use the displayed password. Fill targets a focused password field or the only editable password field on the main page of a secure site. For embedded forms or a confirmation field, use **Copy** and paste. The website saves the password when you submit its sign-up or change-password form.

**Save passphrase for this website** starts checked. Generating with it checked saves the phrase currently in the popup for that site. Clearing it removes the site's saved phrase immediately. **Copy** places the generated site password on the system clipboard.

## Export and restore all websites

1. Click **Backups** in the extension. Enter and confirm a separate, long backup passphrase.
2. Click **Export all websites** to download an encrypted JSON file. It contains each recorded website, its settings, and its saved phrase if present. Keep the backup passphrase somewhere you can retrieve it.
3. To use the file in another Chrome profile, install Domain Key, open **Backups → Restore a backup**, choose the file, enter its backup passphrase and click **Restore websites**. Existing site records in the destination profile are skipped.

The export covers individual site records. The default master passphrase is a profile setting. Choose **Save as default** again after moving to another profile. If you previously used version 1.0 with the default settings, visit those sites, select 16 characters, and generate once to include them.

## Reproducing a password

- `www.some-domain-name.com` and `some-domain-name.com` use the same site key. The suffix stays in the key, so `some-domain-name.net` gets a different password. Other subdomains, including `login.some-domain-name.com`, get their own passwords. Use the same displayed website at registration and sign-in.
- Paths, query strings, and ports are ignored. Accounts on the same site with the same phrase and settings receive the same password.
- Your exact passphrase, including capitalization and spaces, matters. Changing the phrase, length, or symbol setting gives a different password. The website keeps its current password until you change it there.
- Keep a backup before uninstalling or moving to a new device. If a phrase is lost and you have no backup, use the website's account recovery process.

## Implementation

Password derivation uses Web Crypto PBKDF2-HMAC-SHA-256 with 600,000 iterations. Its salt is a versioned encoding of the site and rules. HMAC-SHA-256 expands the derived key into a deterministic byte stream. Rejection sampling produces passwords with the selected length and required character classes.

The extension encrypts each saved phrase with AES-256-GCM using a non-extractable Web Crypto key held in the extension's IndexedDB. Its local settings and site names are readable in the Chrome profile. The profile can use the key automatically. Exports encrypt the entire site list with AES-256-GCM, using a fresh salt and a key derived from the backup passphrase with PBKDF2-HMAC-SHA-256 at 600,000 iterations. The extension works offline.

Run `node --test` from this folder with Node.js 22 or newer to check password compatibility, formatting and backup encryption.
