/* =========================================================
   Coffee Beans and Tea Leaf — menu app
   - menu data: menu.json, cached in localStorage
   - accounts: localStorage demo auth (SHA-256 + per-user salt)
   - roles: admin (manage menu) / user (favorites) / guest
   ========================================================= */

const MENU_URL = "menu.json";
const MENU_KEY = "menuItems";
const USERS_KEY = "cbtl_users_v1";
const SESSION_KEY = "cbtl_session_v1";
const FALLBACK_IMAGE = "images/default.svg";
const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "admin123";

/* Used when menu.json cannot be fetched (for example when index.html
   is opened directly from disk, where file:// blocks fetch). */
const DEFAULT_MENU = [
    { id: "mocha", name: "The Original Mocha", price: 1250, description: "Signature mocha with rich chocolate & espresso", image: "images/mocha.svg" },
    { id: "vanilla-latte", name: "Vanilla Latte", price: 1150, description: "Smooth espresso blended with creamy vanilla", image: "images/vanilla-latte.svg" },
    { id: "caramel-ice-blended", name: "Caramel Ice Blended", price: 1200, description: "CBTL iconic iced treat with caramel flavor", image: "images/caramel-ice-blended.svg" },
    { id: "hazelnut-latte", name: "Hazelnut Latte", price: 1050, description: "Perfect balance of espresso with nutty sweetness", image: "images/hazelnut-latte.svg" },
    { id: "americano", name: "Americano", price: 1100, description: "Strong & bold handcrafted espresso with water", image: "images/americano.svg" }
];

const ICONS = {
    heart: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.3 4.9 13.5a4.6 4.6 0 0 1 6.5-6.5l.6.6.6-.6a4.6 4.6 0 0 1 6.5 6.5L12 20.3Z"/></svg>`,
    edit: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`,
    logout: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M15 16l4-4-4-4M19 12H9"/></svg>`
};

const state = {
    menu: [],
    users: [],
    user: null,
    query: "",
    filter: "all" // "all" | "favorites"
};

let searchTimer = null;
let currentAuthMode = "signin";
let authBusy = false;
let pendingDeleteId = null;

const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const prefersReducedMotion = () => reduceMotionQuery.matches;

/* =========================================================
   Small helpers
   ========================================================= */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[ch]);
}

function formatPrice(price) {
    const value = Number(price);
    return Number.isFinite(value) ? value.toLocaleString("en-PK") : String(price);
}

function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

function readJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
        console.warn(`Could not read "${key}" from localStorage.`, error);
        return fallback;
    }
}

function writeJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.warn(`Could not save "${key}" to localStorage.`, error);
        return false;
    }
}

function removeKey(key) {
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.warn(`Could not remove "${key}" from localStorage.`, error);
    }
}

function cssEscape(value) {
    return window.CSS && typeof window.CSS.escape === "function" ? window.CSS.escape(value) : String(value).replace(/["\\]/g, "\\$&");
}

/* =========================================================
   Menu data
   ========================================================= */

const MENU_IMAGES_BY_ID = Object.fromEntries(DEFAULT_MENU.map(item => [item.id, item.image]));
const MENU_IMAGES_BY_NAME = Object.fromEntries(DEFAULT_MENU.map(item => [item.name.toLowerCase(), item.image]));
const LOCAL_IMAGE_PATTERN = /^images\/[a-zA-Z0-9._-]+$/;

function normalizeMenuItem(raw) {
    const name = String(raw?.name ?? "").trim();
    const description = String(raw?.description ?? "").trim();
    const parsedPrice = Number(raw?.price);
    const price = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
    const existingId = typeof raw?.id === "string" ? raw.id.trim() : "";
    const seed = DEFAULT_MENU.find(item => item.name.toLowerCase() === name.toLowerCase());
    const id = existingId || seed?.id || uid("item");
    const rawImage = typeof raw?.image === "string" ? raw.image.trim() : "";
    const image = LOCAL_IMAGE_PATTERN.test(rawImage)
        ? rawImage
        : (MENU_IMAGES_BY_ID[id] || MENU_IMAGES_BY_NAME[name.toLowerCase()] || seed?.image || FALLBACK_IMAGE);
    return { id, name, price, description, image };
}

function normalizeMenu(list) {
    const seen = new Set();
    return list
        .filter(item => item && typeof item === "object")
        .map(item => {
            const normalized = normalizeMenuItem(item);
            while (seen.has(normalized.id)) normalized.id = uid("item");
            seen.add(normalized.id);
            return normalized;
        });
}

function saveMenu() {
    writeJSON(MENU_KEY, state.menu);
}

async function loadMenu() {
    let stored = null;
    try {
        const raw = localStorage.getItem(MENU_KEY);
        if (raw) stored = JSON.parse(raw);
    } catch (error) {
        console.warn("Stored menu data was invalid; reloading defaults.", error);
        removeKey(MENU_KEY);
    }

    if (Array.isArray(stored)) {
        state.menu = normalizeMenu(stored);
        renderMenu();
        return;
    }

    try {
        const response = await fetch(MENU_URL);
        if (!response.ok) throw new Error(`Could not load ${MENU_URL} (HTTP ${response.status})`);
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Menu data is not a list");
        state.menu = normalizeMenu(data);
    } catch (error) {
        console.warn(`Could not load ${MENU_URL}; using the built-in menu instead.`, error);
        state.menu = normalizeMenu(DEFAULT_MENU);
    }

    saveMenu();
    renderMenu();
}

/* =========================================================
   Accounts (demo auth stored in this browser)
   ========================================================= */

function randomSalt() {
    const bytes = new Uint8Array(12);
    if (globalThis.crypto && typeof crypto.getRandomValues === "function") {
        crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    }
    return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, salt) {
    const data = new TextEncoder().encode(`${salt}:${password}`);

    if (globalThis.crypto && crypto.subtle && typeof crypto.subtle.digest === "function") {
        try {
            const digest = await crypto.subtle.digest("SHA-256", data);
            return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
        } catch (error) {
            console.warn("Web Crypto unavailable, using fallback hash.", error);
        }
    }

    // Fallback for browsers without crypto.subtle (demo-grade only)
    let h1 = 0x811c9dc5;
    let h2 = 0x1b873593;
    for (const byte of data) {
        h1 = Math.imul(h1 ^ byte, 16777619);
        h2 = Math.imul(h2 ^ byte, 2246822519);
    }
    return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

function loadUsers() {
    const raw = readJSON(USERS_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(user => user && typeof user === "object" && typeof user.username === "string")
        .map(user => ({
            ...user,
            favorites: Array.isArray(user.favorites) ? user.favorites : []
        }));
}

function saveUsers() {
    writeJSON(USERS_KEY, state.users);
}

function canManage() {
    return Boolean(state.user && state.user.role === "admin");
}

function isFavorite(id) {
    return Boolean(state.user && state.user.favorites.includes(id));
}

async function ensureAdminSeeded() {
    if (state.users.some(user => user.username.toLowerCase() === ADMIN_USERNAME)) return;
    const salt = randomSalt();
    state.users.push({
        id: uid("user"),
        name: "Admin",
        username: ADMIN_USERNAME,
        role: "admin",
        salt,
        passwordHash: await hashPassword(ADMIN_PASSWORD, salt),
        favorites: [],
        createdAt: Date.now()
    });
    saveUsers();
}

function restoreSession() {
    const session = readJSON(SESSION_KEY, null);
    const userId = session && typeof session === "object" ? session.userId : null;
    state.user = userId ? state.users.find(user => user.id === userId) || null : null;
    if (!state.user) removeKey(SESSION_KEY);
}

function setSignedInUser(user) {
    state.user = user;
    if (user) writeJSON(SESSION_KEY, { userId: user.id });
    else removeKey(SESSION_KEY);
}

/* =========================================================
   Rendering
   ========================================================= */

function getVisibleItems() {
    const query = state.query.trim().toLowerCase();
    let items = state.menu;

    if (state.filter === "favorites") {
        items = items.filter(item => isFavorite(item.id));
    }

    if (query) {
        items = items.filter(item =>
            item.name.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query)
        );
    }

    return items;
}

function renderMenu() {
    const container = $("#menuContainer");
    if (!container) return;

    const items = getVisibleItems();
    const admin = canManage();

    container.innerHTML = items.map((item, index) => {
        const favorite = isFavorite(item.id);
        const safeName = escapeHtml(item.name);
        const favLabel = favorite
            ? `Remove ${safeName} from favorites`
            : `Add ${safeName} to favorites`;

        return `
        <div class="col-12 col-sm-6 col-lg-4">
            <article class="card drink-card" data-id="${escapeHtml(item.id)}" style="--i:${Math.min(index, 8)}">
                <div class="drink-media">
                    <img src="${escapeHtml(item.image)}" alt="" width="400" height="300" loading="lazy" decoding="async">
                    <button type="button" class="fav-btn${favorite ? " is-fav" : ""}" data-card-action="favorite"
                            aria-pressed="${favorite}" aria-label="${favLabel}" title="${favorite ? "Remove from favorites" : "Save to favorites"}">
                        ${ICONS.heart}
                    </button>
                </div>
                <div class="drink-body">
                    <h4 class="card-title">${safeName}</h4>
                    <p class="card-text">${escapeHtml(item.description)}</p>
                    <div class="drink-foot">
                        <span class="price">PKR ${escapeHtml(formatPrice(item.price))}</span>
                        ${admin ? `
                        <div class="admin-actions">
                            <button type="button" class="icon-btn" data-card-action="edit" aria-label="Edit ${safeName}">${ICONS.edit}<span>Edit</span></button>
                            <button type="button" class="icon-btn icon-btn--danger" data-card-action="delete" aria-label="Delete ${safeName}">${ICONS.trash}<span>Delete</span></button>
                        </div>` : ""}
                    </div>
                </div>
            </article>
        </div>`;
    }).join("");

    updateResultsInfo(items);
    updateEmptyState(items);
    updateFavCount();
}

function updateResultsInfo(items) {
    const info = $("#resultsInfo");
    if (!info) return;

    const total = state.menu.length;
    const query = state.query.trim();

    if (total === 0) {
        info.textContent = "";
    } else if (query) {
        info.textContent = `${items.length} of ${total} drinks match “${query}”`;
    } else if (state.filter === "favorites") {
        info.textContent = `Your favorites · ${items.length} saved`;
    } else {
        info.textContent = `Showing all ${total} drinks`;
    }
}

function updateEmptyState(items) {
    const empty = $("#emptyState");
    const title = $("#emptyTitle");
    const text = $("#emptyText");
    const button = $("#emptyAction");
    if (!empty) return;

    if (items.length > 0) {
        empty.classList.add("d-none");
        return;
    }

    const query = state.query.trim();
    const admin = canManage();
    let heading;
    let message;
    let action = "";
    let actionLabel = "";

    if (state.menu.length === 0) {
        heading = "The menu is empty";
        message = admin
            ? "Add your first drink using the Manage Menu form below."
            : "An admin can add drinks from the Manage Menu section.";
        if (admin) {
            action = "go-add";
            actionLabel = "Add a drink";
        }
    } else if (state.filter === "favorites" && !query) {
        heading = "No favorites yet";
        message = "Tap the heart on any drink to keep it here.";
        action = "browse-all";
        actionLabel = "Browse all drinks";
    } else if (state.filter === "favorites") {
        heading = `No favorites match “${query}”`;
        message = "Try another search or clear the search to see all your favorites.";
        action = "clear-search";
        actionLabel = "Clear search";
    } else {
        heading = "No drinks found";
        message = `Nothing matches “${query}”. Try a different name or flavour.`;
        action = "clear-search";
        actionLabel = "Clear search";
    }

    title.textContent = heading;
    text.textContent = message;

    if (action) {
        button.dataset.emptyAction = action;
        button.textContent = actionLabel;
        button.classList.remove("d-none");
    } else {
        delete button.dataset.emptyAction;
        button.classList.add("d-none");
    }

    empty.classList.remove("d-none");
}

function updateFavCount() {
    const badge = $("#favCount");
    if (!badge) return;
    const existing = new Set(state.menu.map(item => item.id));
    const count = state.user ? state.user.favorites.filter(id => existing.has(id)).length : 0;
    badge.textContent = String(count);
}

function updateFavoriteButton(id, favorite) {
    const button = document.querySelector(`.drink-card[data-id="${cssEscape(id)}"] .fav-btn`);
    if (!button) return;
    const name = state.menu.find(item => item.id === id)?.name || "drink";
    button.classList.toggle("is-fav", favorite);
    button.setAttribute("aria-pressed", String(favorite));
    button.setAttribute("aria-label", favorite ? `Remove ${name} from favorites` : `Add ${name} to favorites`);
    button.setAttribute("title", favorite ? "Remove from favorites" : "Save to favorites");
    button.classList.remove("is-bumping");
    void button.offsetWidth;
    button.classList.add("is-bumping");
}

/* =========================================================
   Account UI
   ========================================================= */

function renderAccount() {
    const area = $("#accountArea");
    if (!area) return;

    const user = state.user;
    if (!user) {
        area.innerHTML = `<button type="button" class="btn-auth" data-action="open-auth">Sign in</button>`;
        return;
    }

    const displayName = user.name || user.username;
    const initial = displayName.trim().charAt(0).toUpperCase() || "?";
    const roleLabel = user.role === "admin" ? "Admin" : "Member";
    const roleClass = user.role === "admin" ? "admin" : "user";

    area.innerHTML = `
        <span class="user-pill" title="${escapeHtml(displayName)}">
            <span class="avatar" aria-hidden="true">${escapeHtml(initial)}</span>
            <span class="who">${escapeHtml(displayName)}</span>
            <span class="role-badge role-badge--${roleClass}">${roleLabel}</span>
        </span>
        <button type="button" class="btn-icon-ghost" data-action="sign-out" title="Sign out" aria-label="Sign out">${ICONS.logout}</button>`;
}

function syncChips() {
    $$(".chip[data-filter]").forEach(chip => {
        const active = chip.dataset.filter === state.filter;
        chip.classList.toggle("is-active", active);
        chip.setAttribute("aria-pressed", String(active));
    });
}

function syncAuthUI() {
    if (!state.user && state.filter === "favorites") state.filter = "all";
    renderAccount();
    const adminSection = $("#adminSection");
    if (adminSection) adminSection.classList.toggle("d-none", !canManage());
    const favoritesChip = $("#favoritesChip");
    if (favoritesChip) favoritesChip.hidden = !state.user;
    syncChips();
    updateFavCount();
}

/* =========================================================
   Favorites
   ========================================================= */

function toggleFavorite(id) {
    if (!state.user) {
        toast("Sign in to save favorites.", "info");
        openAuth("signin");
        return;
    }

    const item = state.menu.find(entry => entry.id === id);
    if (!item) return;

    const favorites = state.user.favorites;
    const index = favorites.indexOf(id);
    const added = index === -1;

    if (added) favorites.push(id);
    else favorites.splice(index, 1);

    saveUsers();
    updateFavCount();

    if (state.filter === "favorites") {
        renderMenu();
    } else {
        updateFavoriteButton(id, added);
    }

    toast(added ? `Saved “${item.name}” to favorites.` : `Removed “${item.name}” from favorites.`);
}

/* =========================================================
   Auth dialog
   ========================================================= */

function setAuthError(message) {
    const error = $("#authError");
    if (!error) return;
    error.textContent = message || "";
    error.hidden = !message;
}

function openAuth(mode = "signin") {
    const form = $("#authForm");
    if (form) form.reset();
    setAuthMode(mode);
    showDialog($("#authDialog"), $("#authUsername"));
}

function setAuthMode(mode) {
    currentAuthMode = mode === "signup" ? "signup" : "signin";
    const signup = currentAuthMode === "signup";

    $$(".auth-tab").forEach(tab => {
        const active = tab.dataset.authTab === currentAuthMode;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
    });

    $("#authNameField").classList.toggle("d-none", !signup);
    $("#authName").required = signup;
    $("#authSubmit").textContent = signup ? "Create account" : "Sign in";
    $("#authTitle").textContent = signup ? "Create your account" : "Welcome back";
    $("#authSub").textContent = signup
        ? "Save your favorite drinks and pick up where you left off."
        : "Sign in to save favorites. Admins can manage the menu.";
    $("#authPassword").setAttribute("autocomplete", signup ? "new-password" : "current-password");
    setAuthError("");
}

function completeSignIn(user, message) {
    setSignedInUser(user);
    state.query = "";
    state.filter = "all";
    $("#searchBox").value = "";
    closeDialog($("#authDialog"));
    syncAuthUI();
    renderMenu();
    toast(message);
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    if (authBusy) return;

    const signup = currentAuthMode === "signup";
    const name = $("#authName").value.trim();
    const username = $("#authUsername").value.trim();
    const password = $("#authPassword").value;

    if (signup && name.length < 2) {
        setAuthError("Please enter a display name (at least 2 characters).");
        $("#authName").focus();
        return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username)) {
        setAuthError("Username must be 3–24 characters: letters, numbers, dots, dashes or underscores.");
        $("#authUsername").focus();
        return;
    }
    if (signup && password.length < 6) {
        setAuthError("Password must be at least 6 characters.");
        $("#authPassword").focus();
        return;
    }
    if (!signup && !password) {
        setAuthError("Please enter your password.");
        $("#authPassword").focus();
        return;
    }

    authBusy = true;
    const submitButton = $("#authSubmit");
    const previousLabel = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = signup ? "Creating account…" : "Signing in…";

    try {
        if (signup) {
            const taken = state.users.some(user => user.username.toLowerCase() === username.toLowerCase());
            if (taken) {
                setAuthError("That username is already taken. Try another one.");
                $("#authUsername").focus();
                return;
            }

            const salt = randomSalt();
            const user = {
                id: uid("user"),
                name,
                username,
                role: "user",
                salt,
                passwordHash: await hashPassword(password, salt),
                favorites: [],
                createdAt: Date.now()
            };

            state.users.push(user);
            saveUsers();
            completeSignIn(user, `Welcome, ${name}! Your account is ready.`);
        } else {
            const user = state.users.find(entry => entry.username.toLowerCase() === username.toLowerCase());
            const hash = user ? await hashPassword(password, user.salt) : "";

            if (!user || hash !== user.passwordHash) {
                setAuthError("Incorrect username or password.");
                $("#authPassword").select();
                return;
            }

            completeSignIn(user, `Welcome back, ${user.name || user.username}!`);
        }
    } finally {
        authBusy = false;
        submitButton.disabled = false;
        submitButton.textContent = previousLabel;
    }
}

function signOut() {
    setSignedInUser(null);
    state.filter = "all";
    closeDialog($("#editDialog"));
    closeDialog($("#confirmDialog"));
    syncAuthUI();
    renderMenu();
    toast("Signed out. See you soon!", "info");
}

/* =========================================================
   Admin: add / edit / delete
   ========================================================= */

function handleAddSubmit(event) {
    event.preventDefault();
    if (!canManage()) return;

    const nameInput = $("#name");
    const priceInput = $("#price");
    const descriptionInput = $("#description");
    const name = nameInput.value.trim();
    const description = descriptionInput.value.trim();
    const price = Number(priceInput.value);
    const priceGiven = priceInput.value !== "" && Number.isFinite(price) && price >= 0;

    if (!name || !description || !priceGiven) {
        toast("Please fill in a name, a valid price and a description.", "error");
        (!name ? nameInput : !priceGiven ? priceInput : descriptionInput).focus();
        return;
    }

    const item = normalizeMenuItem({ id: uid("item"), name, price, description, image: FALLBACK_IMAGE });
    state.menu.push(item);
    saveMenu();

    if (state.filter === "favorites") {
        state.filter = "all";
        syncChips();
    }
    state.query = "";
    $("#searchBox").value = "";
    event.target.reset();
    renderMenu();
    toast(`Added “${item.name}” to the menu.`);

    const card = document.querySelector(`.drink-card[data-id="${cssEscape(item.id)}"]`);
    if (card) {
        const rect = card.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > window.innerHeight) {
            card.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
        }
    }
}

function openEdit(id) {
    if (!canManage()) return;
    const item = state.menu.find(entry => entry.id === id);
    if (!item) return;

    $("#editId").value = item.id;
    $("#editName").value = item.name;
    $("#editPrice").value = item.price;
    $("#editDescription").value = item.description;
    showDialog($("#editDialog"), $("#editName"));
}

function handleEditSubmit(event) {
    event.preventDefault();
    if (!canManage()) {
        closeDialog($("#editDialog"));
        return;
    }

    const item = state.menu.find(entry => entry.id === $("#editId").value);
    if (!item) {
        closeDialog($("#editDialog"));
        return;
    }

    const nameInput = $("#editName");
    const priceInput = $("#editPrice");
    const descriptionInput = $("#editDescription");
    const name = nameInput.value.trim();
    const description = descriptionInput.value.trim();
    const price = Number(priceInput.value);
    const priceGiven = priceInput.value !== "" && Number.isFinite(price) && price >= 0;

    if (!name || !description || !priceGiven) {
        toast("Name, a valid price and description are required.", "error");
        (!name ? nameInput : !priceGiven ? priceInput : descriptionInput).focus();
        return;
    }

    item.name = name;
    item.price = price;
    item.description = description;
    saveMenu();
    closeDialog($("#editDialog"));
    renderMenu();
    toast(`Updated “${item.name}”.`);
}

function openDelete(id) {
    if (!canManage()) return;
    const item = state.menu.find(entry => entry.id === id);
    if (!item) return;

    pendingDeleteId = id;
    $("#confirmTitle").textContent = `Remove “${item.name}”?`;
    $("#confirmText").textContent = "This drink will be removed from the menu for everyone using this browser.";
    $("#confirmOk").textContent = "Delete drink";
    showDialog($("#confirmDialog"), $("#confirmOk"));
}

function confirmDelete() {
    const id = pendingDeleteId;
    pendingDeleteId = null;
    if (!id || !canManage()) {
        closeDialog($("#confirmDialog"));
        return;
    }

    const item = state.menu.find(entry => entry.id === id);
    state.menu = state.menu.filter(entry => entry.id !== id);
    saveMenu();

    let usersChanged = false;
    state.users.forEach(user => {
        const next = user.favorites.filter(favoriteId => favoriteId !== id);
        if (next.length !== user.favorites.length) {
            user.favorites = next;
            usersChanged = true;
        }
    });
    if (usersChanged) saveUsers();

    closeDialog($("#confirmDialog"));
    renderMenu();
    toast(item ? `Removed “${item.name}” from the menu.` : "Drink removed.");
}

/* =========================================================
   Filters + empty-state actions
   ========================================================= */

function setFilter(filter) {
    state.filter = filter === "favorites" && state.user ? "favorites" : "all";
    syncChips();
    renderMenu();
}

function handleEmptyAction(action) {
    if (action === "clear-search") {
        state.query = "";
        $("#searchBox").value = "";
        renderMenu();
    } else if (action === "browse-all") {
        state.query = "";
        $("#searchBox").value = "";
        setFilter("all");
    } else if (action === "go-add") {
        const section = $("#adminSection");
        if (!section || section.classList.contains("d-none")) return;
        section.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
        window.setTimeout(() => $("#name").focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 350);
    }
}

/* =========================================================
   Dialogs + toasts
   ========================================================= */

function showDialog(dialog, focusTarget) {
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.classList.add("modal-open");

    if (focusTarget) {
        window.setTimeout(() => {
            try {
                focusTarget.focus({ preventScroll: true });
            } catch (error) {
                focusTarget.focus();
            }
            if (focusTarget.tagName === "INPUT" && focusTarget.type === "text") focusTarget.select();
        }, 40);
    }
}

function closeDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === "function") dialog.close();
    else {
        dialog.removeAttribute("open");
        if (!document.querySelector("dialog[open]")) document.body.classList.remove("modal-open");
    }
}

function setupDialogs() {
    $$("dialog").forEach(dialog => {
        // click on the dimmed backdrop closes the dialog
        dialog.addEventListener("click", event => {
            if (event.target === dialog) closeDialog(dialog);
        });
        dialog.addEventListener("close", () => {
            if (!document.querySelector("dialog[open]")) document.body.classList.remove("modal-open");
            if (dialog.id === "confirmDialog") pendingDeleteId = null;
            if (dialog.id === "authDialog") {
                setAuthError("");
                $("#authPassword").value = "";
            }
        });
    });
}

function toast(message, type = "success") {
    const stack = $("#toastStack");
    if (!stack) return;

    while (stack.children.length >= 3) stack.firstElementChild.remove();

    const node = document.createElement("div");
    node.className = `toast toast--${type}`;
    node.setAttribute("role", type === "error" ? "alert" : "status");

    const dot = document.createElement("span");
    dot.className = "toast-dot";
    dot.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");
    text.textContent = message;

    node.append(dot, text);
    stack.appendChild(node);

    let dismissed = false;
    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        node.classList.add("is-leaving");
        window.setTimeout(() => node.remove(), 260);
    };

    window.setTimeout(dismiss, 2800);
    node.addEventListener("click", dismiss);
}

/* =========================================================
   Events + start
   ========================================================= */

function handleGlobalClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const closer = target.closest("[data-close-dialog]");
    if (closer) {
        closeDialog(closer.closest("dialog"));
        return;
    }

    if (target.closest('[data-action="open-auth"]')) {
        openAuth("signin");
        return;
    }

    if (target.closest('[data-action="sign-out"]')) {
        signOut();
        return;
    }

    const authTab = target.closest("[data-auth-tab]");
    if (authTab) {
        setAuthMode(authTab.dataset.authTab);
        return;
    }

    const chip = target.closest(".chip[data-filter]");
    if (chip) {
        setFilter(chip.dataset.filter);
        return;
    }

    const cardAction = target.closest("[data-card-action]");
    if (cardAction) {
        const card = cardAction.closest(".drink-card");
        const id = card?.dataset.id;
        if (!id) return;
        const action = cardAction.dataset.cardAction;
        if (action === "favorite") toggleFavorite(id);
        else if (action === "edit") openEdit(id);
        else if (action === "delete") openDelete(id);
        return;
    }

    const emptyAction = target.closest("[data-empty-action]");
    if (emptyAction) handleEmptyAction(emptyAction.dataset.emptyAction);
}

function bindEvents() {
    $("#searchBox").addEventListener("input", event => {
        const value = event.target.value;
        clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
            state.query = value;
            renderMenu();
        }, 150);
    });

    $("#addForm").addEventListener("submit", handleAddSubmit);
    $("#editForm").addEventListener("submit", handleEditSubmit);
    $("#authForm").addEventListener("submit", handleAuthSubmit);
    $("#confirmOk").addEventListener("click", confirmDelete);

    document.addEventListener("click", handleGlobalClick);

    // broken card image -> default artwork
    $("#menuContainer").addEventListener("error", event => {
        const target = event.target;
        if (target instanceof HTMLImageElement && !target.dataset.fallbackApplied) {
            target.dataset.fallbackApplied = "1";
            target.src = FALLBACK_IMAGE;
        }
    }, true);

    // "/" jumps to the search box
    document.addEventListener("keydown", event => {
        if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
        if (document.querySelector("dialog[open]")) return;
        const active = document.activeElement;
        const tag = active?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active?.isContentEditable) return;
        event.preventDefault();
        $("#searchBox").focus();
    });
}

async function init() {
    state.users = loadUsers();
    await ensureAdminSeeded();
    restoreSession();

    setupDialogs();
    bindEvents();
    syncAuthUI();
    await loadMenu();
}

init().catch(error => {
    console.error("Failed to start the menu app.", error);
    toast("Something went wrong while loading the menu.", "error");
});
