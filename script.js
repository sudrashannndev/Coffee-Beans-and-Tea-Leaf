const MENU_URL = "menu.json";
const STORAGE_KEY = "menuItems";

/* Used when menu.json cannot be fetched (for example when index.html
   is opened directly from disk, where file:// blocks fetch). */
const DEFAULT_MENU = [
    { name: "The Original Mocha", price: 1250, description: "Signature mocha with rich chocolate & espresso" },
    { name: "Vanilla Latte", price: 1150, description: "Smooth espresso blended with creamy vanilla" },
    { name: "Caramel Ice Blended", price: 1200, description: "CBTL iconic iced treat with caramel flavor" },
    { name: "Hazelnut Latte", price: 1050, description: "Perfect balance of espresso with nutty sweetness" },
    { name: "Americano", price: 1100, description: "Strong & bold handcrafted espresso with water" }
];

let menuData = [];
let searchTimer;

/* ---------- helpers ---------- */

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
    return Number.isFinite(value) ? value.toLocaleString("en-PK") : price;
}

/* ---------- data ---------- */

async function loadMenu() {
    const localData = localStorage.getItem(STORAGE_KEY);

    if (localData) {
        try {
            menuData = JSON.parse(localData);
            displayMenu(menuData);
            return;
        } catch (error) {
            console.warn("Stored menu data was invalid, reloading defaults.", error);
            localStorage.removeItem(STORAGE_KEY);
        }
    }

    try {
        const response = await fetch(MENU_URL);
        if (!response.ok) {
            throw new Error(`Could not load ${MENU_URL} (HTTP ${response.status})`);
        }
        menuData = await response.json();
        saveToLocalStorage();
    } catch (error) {
        console.warn(`Could not load ${MENU_URL}; using the built-in menu instead.`, error);
        menuData = DEFAULT_MENU.map(item => ({ ...item }));
        saveToLocalStorage();
    }

    displayMenu(menuData);
}

function saveToLocalStorage() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(menuData));
    } catch (error) {
        console.warn("Could not save the menu to localStorage.", error);
    }
}

/* ---------- rendering ---------- */

function displayMenu(items) {
    const container = document.getElementById("menuContainer");
    const emptyState = document.getElementById("emptyState");
    const query = document.getElementById("searchBox").value.trim();

    container.innerHTML = "";

    const markup = items.map(item => `
        <div class="col-12 col-sm-6 col-lg-4">
            <article class="card shadow p-3">
                <h4 class="card-title">${escapeHtml(item.name)}</h4>
                <p class="card-text">${escapeHtml(item.description)}</p>
                <p class="price">PKR ${escapeHtml(formatPrice(item.price))}</p>
            </article>
        </div>
    `).join("");

    container.innerHTML = markup;

    if (items.length === 0) {
        emptyState.textContent = query
            ? `No drinks match “${query}”.`
            : "No drinks on the menu yet. Add your first coffee below.";
    }
    emptyState.classList.toggle("d-none", items.length > 0);
}

/* ---------- search ---------- */

function searchMenu(value) {
    const query = value.trim().toLowerCase();

    const filtered = query
        ? menuData.filter(item =>
            item.name.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query)
        )
        : menuData;

    displayMenu(filtered);
}

document.getElementById("searchBox").addEventListener("input", (e) => {
    const value = e.target.value;

    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => searchMenu(value), 150);
});

/* ---------- add item ---------- */

document.getElementById("addForm").addEventListener("submit", (e) => {
    e.preventDefault();

    const newItem = {
        name: document.getElementById("name").value.trim(),
        price: Number(document.getElementById("price").value),
        description: document.getElementById("description").value.trim()
    };

    if (!newItem.name || !newItem.description || !Number.isFinite(newItem.price)) {
        return;
    }

    menuData.push(newItem);
    saveToLocalStorage();

    // Clear any active search so the new item is visible.
    document.getElementById("searchBox").value = "";
    displayMenu(menuData);
    e.target.reset();
});

loadMenu();
