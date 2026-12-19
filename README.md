# Coffee Beans and Tea Leaf — Menu

A responsive menu page built with plain HTML, CSS, JavaScript and Bootstrap 5.
Browse illustrated drinks, search and filter, save favorites with a **user account**, or sign in
as an **admin** to add, edit and delete drinks. Everything runs in the browser — no server needed.

## Features

- Responsive card grid: 1 column on phones, 2 on small tablets, 3 on laptops/desktops
- Custom illustrated artwork for every drink plus a decorative header banner (all local SVG, works offline)
- Accounts with two roles:
  - **Guest** — browse, search
  - **User (Member)** — browse, search, favorite drinks, filter by favorites
  - **Admin** — everything a user can do, plus add / edit / delete menu items
- Sticky search bar on mobile, number-keyboard-friendly price input, accessible dialogs
- Smooth animations: staggered card reveals, hover lift + image zoom, heart pop, dialog and toast transitions
- Respects `prefers-reduced-motion`
- Resilient: works when opened straight from disk (`file://`), survives missing `menu.json` and corrupt storage

## Demo accounts

| Role | Username | Password | How to get it |
|---|---|---|---|
| Admin | `admin` | `admin123` | Seeded automatically on first load |
| User | — | — | Click **Sign in → Create account** (pick any username + password) |

> **Note:** this is a front-end demo. Accounts live in this browser's `localStorage` and passwords are
> hashed with SHA-256 + a random salt, but there is no server — anyone with access to the browser
> profile can inspect or edit the stored data. Don't use real passwords.

### What admins can do

Sign in as `admin` to see **Edit / Delete** buttons on every drink card and the **Manage Menu** form.
New drinks you add are saved to `localStorage` and shown with the default cup illustration.

## Run locally

**Option 1 — just open it**

Double-click `index.html`. Works straight from disk because `script.js` falls back to a built-in
menu when `menu.json` can't be fetched over `file://`.

**Option 2 — tiny local server (recommended)**

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000>. Any static server works (`npx serve .`, VS Code Live Server, …).

## Publish with GitHub Pages

1. Push the code to GitHub.
2. Repo page → **Settings → Pages**.
3. **Source:** Deploy from a branch → branch `main`, folder `/ (root)` → **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

Push from this machine:

```powershell
git push -u origin main
```

## Project structure

```
index.html   markup (header, toolbar, menu grid, manage form, dialogs, toasts)
style.css    responsive layout, animations, themes
script.js    accounts, roles, favorites, admin CRUD, search, storage
menu.json    default menu data (ids, names, prices, descriptions, images)
images/      header.svg + one illustration per drink + default.svg fallback
```

## Customizing

- **Drinks:** edit `menu.json` (or use the admin UI once signed in as `admin`).
- **Photos:** replace any file in `images/` with your own (keep the same filename), or point the
  `image` field in `menu.json` at a new file inside `images/`. Large photos work fine — cards crop
  them to a 4:3 frame. To change the header image, replace `images/header.svg` or edit the
  `background-image` in `.menu-header` in `style.css`.
- **First admin password:** change `ADMIN_PASSWORD` at the top of `script.js`, then clear the
  saved accounts (see below) so the admin is re-seeded.

## Reset saved data

Everything is stored per browser in `localStorage`:

| Key | Contents |
|---|---|
| `menuItems` | menu shown on the page |
| `cbtl_users_v1` | accounts (hashed passwords, roles, favorites) |
| `cbtl_session_v1` | current signed-in user |

To reset: DevTools → Application → Local Storage → delete the keys above → reload.
Old menu data from earlier versions is upgraded automatically (ids and artwork are filled in).

## Notes

- Bootstrap CSS is loaded from a CDN, so styling needs internet access on first load.
- The app is entirely client-side; there is no real authentication or shared backend.
