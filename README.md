# Formember · Forms that remember

**You spent 45 minutes writing an answer. The site spent one second timing out.**

Formember saves encrypted drafts in your browser on sites you choose. After a reload, find the answer, check the version and put it back in the empty field. No account, telemetry or cloud storage.

[Download source ZIP](https://github.com/JOEL-JOSEPH-KB/Formember/archive/refs/heads/main.zip) · [Help build Formember](CONTRIBUTING.md) · [Report a bug](https://github.com/JOEL-JOSEPH-KB/Formember/issues/new/choose) · [MIT licence](LICENSE)

| What happened? | What to do |
| --- | --- |
| The application portal logged you out | Return to the same page, open Formember and select **Restore**. |
| A character limit cut off the end of a paste | Look for the **!** badge. Choose **Long pastes** and copy the original to edit it. |
| Yesterday's opening sentence was better | Pick an earlier version and expand **Compare** to see the changed passage. |
| Another form asks a familiar question | Search your saved answers by phrase or site, then copy the version you want. |

## Try it in two minutes

1. Download and unzip the source. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, select **Load unpacked** and choose the **extension** folder. Keep this folder in place.
2. Pin Formember. Create a unique passphrase of at least 12 characters. **A lost passphrase cannot be recovered.**
3. From the repository root, run `python -m http.server 8080 --bind 127.0.0.1 --directory demo`. Open [the practice form](http://localhost:8080) and enable that site in Formember.
4. Type a fictional answer, pause for a second, then paste a long sentence into the 20-character box. Reload and try restoring the first answer and copying the full second answer.

Lock the vault when finished. Unlock it again after restarting your browser. Under **Privacy & storage** you can pause a site, change retention, delete drafts or export filtered versions as plaintext Markdown.

## Help someone save their next answer

We welcome first-time contributors. Test the practice form with a keyboard, improve the recovery instructions or add a fictional example of a field that should be excluded. [Browse starter issues](https://github.com/JOEL-JOSEPH-KB/Formember/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) and [read the contribution guide](CONTRIBUTING.md). Please keep real form contents out of public reports.

## Privacy and boundaries

- Only enable sites you trust. Top-level HTTPS and localhost, ordinary text inputs and textareas only. No frames, rich editors or private browsing. Site access is optional. Chrome host grants can cover multiple ports. The worker checks exact origin before storing.
- Filtering is heuristic. Password forms, common sensitive labels, autocomplete-off fields, login and payment routes and some numeric patterns are skipped. Arbitrary confidential text can still be saved. A full paste can include content the website did not accept. Avoid sensitive sites.
- AES-GCM encrypts answers, paths, labels and timestamps locally with fresh IVs. PBKDF2-SHA256 uses a random salt and 600,000 iterations. Enabled origins, retention and salt are visible. The derived key is in extension session storage until lock or browser restart. No recovery for lost passphrases. Uninstalling clears extension storage. Clipboard, exports and restored content are outside the vault. This cannot protect an unlocked profile from local compromise.
- Up to 15 snapshots per field, 250 total, roughly 900,000 serialized characters and 50,000 per answer. Consecutive extensions of a response within 30 seconds coalesce. Oldest drafts can be evicted. Default 14 days. Expiry runs during unlocked operations and hourly while unlocked. Locked ciphertext remains until unlock. Submission does not erase answers.
- Restore requires an empty unique match on the same origin and path, ignores query strings and hashes and never submits. Different accounts or steps can share a path. Verify the selected version and destination. Dynamic forms may require Copy. Sudden navigation within the 450 ms debounce can lose edits. Only native maxlength overflow is monitored.

## Development

No build. Node 22+ runs `node --test tests/vault.test.js`. Optional `npm install --no-save playwright` then `node tests/browser.cjs` uses installed Chrome with mocked extension messaging and a synthetic clipboard. Run `node tests/installed.cjs` for an isolated Chrome extension smoke test with pre-granted localhost and a fixed target tab. CI packages the extension. Also test permissions, restart and site revocation manually before publishing. MIT licensed.

## Licence

[MIT](LICENSE) © 2026 Joel Joseph K B and contributors. You can use, modify and redistribute this project with the copyright and licence notice included.
