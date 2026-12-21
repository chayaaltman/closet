# The Closet

**A bilingual (Hebrew/English), mobile-first resale shop with an admin panel that needs no server, no database, and no hosting bill.**

I built it to sell my barely-worn clothes in second-hand groups. Buyers open one link, browse and filter, then message me about a specific item on WhatsApp. I add and edit items from my phone through a password-protected admin page that saves straight to this repository.

**[Open the live shop](https://chayaaltman.github.io/closet/)**

![The shop on desktop, in English](docs/screenshots/shop-desktop.jpg)

<p>
  <img src="docs/screenshots/mobile-shop-hebrew.jpg" width="24%" alt="Shop on a phone, in Hebrew">
  <img src="docs/screenshots/mobile-item-english.jpg" width="24%" alt="Item page in English">
  <img src="docs/screenshots/mobile-item-hebrew.jpg" width="24%" alt="Item page in Hebrew">
  <img src="docs/screenshots/mobile-admin-login.jpg" width="24%" alt="Admin sign-in">
</p>

## Features

**For buyers**
- Browse without signing in. Search and filter by type, color, size, condition, style, length, season, pickup location and price, then sort by newest or price.
- Each item page has a photo gallery, size, condition, store, fabric, flat measurements and known flaws.
- One tap opens a WhatsApp chat with a pre-filled message naming the item, its price and a direct link to it.
- Every item has its own shareable link, and the phone's back gesture closes an item instead of leaving the site.
- Sold items stay up with a red **SOLD OUT** stamp, so the shop shows what's moved.
- Full Hebrew (right-to-left) and English (left-to-right) interface, switchable with one tap.

**For me, the owner**
- A password-protected admin page that works on a phone: add photos from the camera roll, set the price, condition and details, and save.
- Photos are resized and compressed in the browser before upload. The page warns about photos that are too small or too dark.
- Mark items sold or put them back on sale, edit, delete, and change the shop name, WhatsApp number and password.
- Every save is a real Git commit, so the full history of the shop is in this repository.

## How it works

The whole project is a static site on GitHub Pages. The repository is both the code and the database.

```mermaid
flowchart LR
    A["Admin page<br/>(my phone)"] -- "GitHub REST API<br/>one commit per save" --> R[("This repository<br/>items.json + photos")]
    R -- "GitHub Pages<br/>redeploys" --> S["Shop<br/>(static site)"]
    B["Buyers"] -- "browse & filter" --> S
    S -- "wa.me link" --> W["WhatsApp chat<br/>with me"]
```

- **Data:** items live in `data/items.json`, settings in `data/settings.json`, and photos in `images/`. The shop fetches the JSON and renders everything in the browser.
- **Saving:** the admin page writes through the GitHub Git Data API. It creates blobs for new photos, builds a tree on top of the current one, creates a commit and moves `main` to it. That means each save is **one atomic commit**, even when it adds several photos and updates the JSON at the same time. Deleting an item removes its photos in the same commit.
- **Publishing:** GitHub Pages redeploys on every commit, so changes go live in about a minute.

## Technical highlights

- **A password instead of an API token.** Writing to GitHub needs a personal access token, which no one wants to paste on a phone. The admin encrypts the token once with my password, using the Web Crypto API (PBKDF2-SHA256 with 600,000 iterations to derive an AES-256-GCM key). It stores only the encrypted result in `data/admin-lock.json`. Signing in decrypts it locally, and the token is never stored in the repo or sent anywhere except GitHub.
- **Checking real write access.** GitHub's `permissions.push` field reflects the *user's* rights, not the token's, so a read-only token looks fine until the first save fails. At sign-in, the admin tests write access by creating a harmless unreferenced blob, and explains how to fix the token if it can't.
- **Right-to-left and left-to-right done properly.** The layout uses logical CSS properties (`inset-inline-end`, `margin-inline-start`), so one stylesheet serves both directions. Mixed Hebrew and English text is wrapped in `<bdi>` to keep prices, sizes and store names in the right order.
- **Designed for phones first.** Dialogs are sized with `dvh` and `env(safe-area-inset-*)`, so buttons never hide behind mobile browser bars or the iPhone home indicator. Main actions sit where a thumb can reach them.
- **Friendly failure handling.** Form validation is custom instead of the browser's (which is invisible inside scrolling dialogs on iOS), and prices accept `49.90` or `49,90`. A failed save keeps the form open with everything typed and says why: an expired sign-in, no connection, or a read-only token.
- **Fresh content without a build step.** CSS and JS files are versioned with `?v=`, and the shop checks for a newer version on load, so phones don't keep showing an old copy.
- **Accessibility.** Visible keyboard focus, `prefers-reduced-motion` support, labelled controls, and palette contrast checked against WCAG AA.

## Tech stack

- HTML, CSS and vanilla JavaScript, with no framework, no dependencies and no build step
- GitHub Pages for hosting and the GitHub REST API (Git Data) for saving
- Web Crypto API for encryption
- Canvas API for resizing photos in the browser

## Project structure

```
index.html            Shop page
admin.html            Admin page (not indexed by search engines)
css/style.css         Shop styles and the shared design tokens
css/admin.css         Admin styles
js/labels.js          Option lists (type, condition, color...) with Hebrew and English labels
js/shop.js            Rendering, search, filters, item pages, language switch
js/admin.js           Sign-in, encryption, photo processing, commits through the GitHub API
data/items.json       The items (written by the admin page)
data/settings.json    Shop name, tagline, WhatsApp number
data/admin-lock.json  The encrypted GitHub token
images/               Item photos
docs/                 Screenshots and the admin guide
```

## Running it locally

No install is needed. Serve the folder with any static server:

```bash
python -m http.server 8000
```

Then open http://localhost:8000. The shop works fully. Saving from the admin page needs your own fork and a GitHub token for it (see the [admin guide](docs/admin-guide.md)).

## Design notes

- **Palette:** Dusty Blue `#95B2D0`, Slate `#363F54`, Blush `#F2C8BF`, Cream `#F1EDEB`, Sky `#F6FBFE`.
- **Type:** Karantina for prices and the shop name, IBM Plex Sans Hebrew for everything else. Both cover Hebrew and Latin.
- **Signature detail:** prices hang on a blush paper tag, like a tag on a real garment.

## Trade-offs I'd revisit at scale

- The encrypted token sits in a public repository, so its safety depends on the strength of the password. For a personal shop that's an acceptable trade for having no server. With more users I'd move the write path behind a small serverless function using GitHub OAuth.
- All items load as one JSON file. That's instant for dozens of items. With hundreds, I'd paginate or split the data.
