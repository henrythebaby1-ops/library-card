# Library Card

A password-protected 3D library card for the web. Turn it, flip it, change its theme, switch between day and dark mode, put rain, snow or your own photo or video behind it, blur the background, show the card full screen, and bring up a full-screen barcode to scan.

This is a personal project and isn't affiliated with any library.

## How the lock works

The card's number, barcode and artwork are only in this repository as `vault.json`, encrypted with AES-256-GCM. The key comes from the password through PBKDF2 (600,000 rounds of SHA-256). After the first sign-in, the browser keeps a non-extractable key so that device doesn't ask again.

Anyone can download `vault.json` and try passwords on their own computer, so a long password matters.

A background photo or video you choose stays in that browser and is never uploaded.

## Credits

The clips in `media/` are trimmed and looped versions of videos from [Pixabay](https://pixabay.com/service/license-summary/):
[Snowy woods](https://pixabay.com/videos/snow-snowfall-winter-forest-pine-142577/) by RuslanSikunov,
[Snowy cabin](https://pixabay.com/videos/snow-covered-cabin-wooden-cabin-143199/) by New1one,
[Ocean](https://pixabay.com/videos/ocean-sea-wave-beach-shoreline-24216/) by javlemus,
[Forest stream](https://pixabay.com/videos/forest-stream-flowing-water-tree-287510/) by Thamnguyen_TBVN,
[Fireplace](https://pixabay.com/videos/fireplace-fire-flame-burning-wood-322806/) by KlausHausmann and
[Library](https://pixabay.com/videos/library-book-bookshelf-aisle-846/) by klimkin.

The team themes are fan designs that use colors only. They aren't affiliated with or endorsed by any team.

## Location

My library asks the browser for your location once per tap and compares it with the library list on your device. The location isn't sent or saved.

## Change the password

This needs the unencrypted `private/card.json`, which is never committed.

    node tools/set-password.mjs --publish

After editing `private/card.json`, save it without signing anyone out:

    node tools/set-password.mjs --update --publish
