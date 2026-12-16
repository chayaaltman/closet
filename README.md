# The Closet

A small online shop for my barely-worn clothes.

- **Shop (send this link to groups):** https://chayaaltman.github.io/closet/
- **My admin page (only I can edit):** https://chayaaltman.github.io/closet/admin.html

Buyers don't need to sign in and can't change anything. They browse, filter by type, size, condition, style, length, season, pickup place and price, and tap **Message on WhatsApp**. That opens a chat with me about the exact item.

## Adding and editing items

1. Open the admin page on your phone or computer.
2. The first time on each device, paste a GitHub key. The page explains how to make one: a fine-grained token with access to this repository only and **Contents: Read and write**.
3. Tap **Add an item**, add photos (they're shrunk automatically), fill in the details and save.
4. The shop updates about a minute later.

Use **Mark sold** when something sells. It stays in the shop marked as sold and is hidden unless buyers choose "show sold items". Use **Delete** to remove it completely.

Set the shop name and your WhatsApp number under **Settings** in the admin page.

## How it works

It's a static site on GitHub Pages, with no server or database. Items are in `data/items.json`, photos in `images/`, and settings in `data/settings.json`. The admin page saves each change as a commit to this repo through the GitHub API.
