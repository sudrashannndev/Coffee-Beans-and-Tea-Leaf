let menuData = [];

async function loadMenu() {
    const localData = localStorage.getItem("menuItems");

    if (localData) {
        menuData = JSON.parse(localData);
        displayMenu(menuData);
    } else {
        const response = await fetch("menu.json");
        menuData = await response.json();
        saveToLocalStorage();
        displayMenu(menuData);
    }
}

function displayMenu(items) {
    const container = document.getElementById("menuContainer");
    container.innerHTML = "";

    items.forEach(item => {
        container.innerHTML += `
        <div class="col-md-4">
            <div class="card shadow p-3">
                <h4>${item.name}</h4>
                <p>${item.description}</p>
                <p class="price">PKR ${item.price}</p>
            </div>
        </div>
        `;
    });
}

function searchMenu() {
    const value = document.getElementById("searchBox").value.toLowerCase();
    const filtered = menuData.filter(item =>
        item.name.toLowerCase().includes(value)
    );
    displayMenu(filtered);
}

document.getElementById("searchBox").addEventListener("keyup", searchMenu);

document.getElementById("addForm").addEventListener("submit", (e) => {
    e.preventDefault();
    
    const newItem = {
        name: document.getElementById("name").value,
        price: Number(document.getElementById("price").value),
        description: document.getElementById("description").value
    };

    menuData.push(newItem);
    saveToLocalStorage();
    displayMenu(menuData);
    e.target.reset();
});

function saveToLocalStorage() {
    localStorage.setItem("menuItems", JSON.stringify(menuData));
}

loadMenu();
