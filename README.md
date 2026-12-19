# Coffee Beans and Tea Leaf — Menu

A small, fully responsive menu page built with plain HTML, CSS, JavaScript and Bootstrap 5.
Browse drinks, search by name or description, and add new drinks — your additions are saved
in the browser via `localStorage`.

## Features

- Responsive card grid: 1 column on phones, 2 on small tablets, 3 on laptops/desktops
- Fluid header that scales with the screen (`clamp()`), with a gradient fallback and optional photo
- Search by name or description (debounced, with a "no results" message)
- Add new drinks; inputs are trimmed, prices formatted (`PKR 1,250`) and values safely escaped
- Toast-style empty states, sticky search bar on mobile, reduced-motion support
- Survives missing `menu.json` (built-in defaults) and a corrupt `localStorage` entry

## Project structure

```
index.html   markup
style.css    responsive styles
script.js    menu loading, search, add form, persistence
menu.json    default menu data
images/      optional header photo (picture.jpg)
```

## Run locally

**Option 1 — just open it**

Double-click `index.html`. It works straight from disk because `script.js` falls back to a
built-in menu if `menu.json` can't be fetched over `file://`.

**Option 2 — tiny local server (recommended)**

```powershell
# from the project folder
python -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

Any static server works (`npx serve .`, VS Code Live Server, etc.).

### Reset your local menu

Added drinks are stored in your browser. To go back to `menu.json`:
DevTools → Application → Local Storage → delete the `menuItems` entry → reload.

## Publish with GitHub Pages

1. Push the code to GitHub (see below).
2. On the repo page: **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Branch: `main`, folder: `/ (root)` → **Save**.
5. Wait a minute; the site appears at `https://<your-username>.github.io/<repo-name>/`.

### Push from this machine

```powershell
git push -u origin main
```

If asked to sign in, use a GitHub Personal Access Token as the password (or sign in through
Git Credential Manager / GitHub Desktop).

## Adding a header photo

Save a wide photo as `images/picture.jpg`. It is used as the header background automatically;
if it is missing, the gradient fallback is shown.

## Notes

- `menu.json` is only read when the browser has no saved menu yet.
- Requires internet access for the Bootstrap CSS CDN.
