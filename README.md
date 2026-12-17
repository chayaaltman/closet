# The Closet

A small online shop for my barely-worn clothes.

- **Shop (send this link to groups):** https://chayaaltman.github.io/closet/
- **My admin page (only I can edit):** https://chayaaltman.github.io/closet/admin.html

Buyers don't need to sign in and can't change anything. They browse, filter by type, size, condition, style, length, season, pickup place and price, and tap **Message on WhatsApp**. That opens a chat with me about the exact item.

## Adding and editing items

1. Open the admin page on your phone or computer.
2. Sign in with your password. The very first time, the page walks you through a one-time setup: make a GitHub key (fine-grained token, this repository only, **Contents: Read and write**) and choose a password. The key is stored encrypted with that password in `data/admin-lock.json`. Change the password under **Settings**.
3. Tap **Add an item** and add photos in this order: front (the cover), back, label, then any flaws. Open "Tips for photos that sell" for how to shoot them. The page warns you if a photo is small or dark. Fill in the details and save. Fabric, flat measurements, flaws and the price you paid new are optional, and they show on the item page.
4. The shop updates about a minute later.

Use **Mark sold** when something sells. It stays in the shop with a red "SOLD OUT" stamp, moved to the end of the list, and the WhatsApp button is removed from it. Use **Delete** to remove it completely.

Set the shop name and your WhatsApp number under **Settings** in the admin page.

## How it works

It's a static site on GitHub Pages, with no server or database. Items are in `data/items.json`, photos in `images/`, and settings in `data/settings.json`. The admin page saves each change as a commit to this repo through the GitHub API.
