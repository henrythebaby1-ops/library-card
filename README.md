# Library Card

A password-protected 3D library card for the web. Turn it, flip it, change its theme, switch between day and dark mode, put rain, snow, northern lights or your own photo or video behind it, and bring up a full-screen barcode to scan.

This is a personal project and isn't affiliated with any library.

## How the lock works

The card's number, barcode and artwork are only in this repository as `vault.json`, encrypted with AES-256-GCM. The key comes from the password through PBKDF2 (600,000 rounds of SHA-256). After the first sign-in, the browser keeps a non-extractable key so that device doesn't ask again.

Anyone can download `vault.json` and try passwords on their own computer, so a long password matters.

A background photo or video you choose stays in that browser and is never uploaded.

## Change the password

This needs the unencrypted `private/card.json`, which is never committed.

    node tools/set-password.mjs --publish
