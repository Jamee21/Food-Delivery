// script.js
let cart = JSON.parse(localStorage.getItem('foodCart')) || [];
const API_URL = "https://jawwadarif.pythonanywhere.com";

// ============================================
// 1. CART & NOTIFICATION LOGIC
// ============================================
function updateCartBadge() {
    const badges = [document.getElementById('cart-count'), document.getElementById('cart-count-mobile')];
    let totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    badges.forEach(badge => { if (badge) badge.innerText = totalItems; });
}

function addToCart(name, price) {
    // 1. Check karein ke user login hai ya nahi
    let isLoggedIn = sessionStorage.getItem('isLoggedIn');
    
    if (isLoggedIn !== 'true') {
        showToast("Please login first to add items to cart!");
        
        // Current page ka link save karein taake login ke baad wapas aa sake
        sessionStorage.setItem('redirectAfterLogin', window.location.href);
        
        // 1 second baad login page par bhej dein
        setTimeout(() => {
            window.location.href = "login.html";
        }, 1000);
        
        return; // Function yahin rok dein, cart mein kuch add na karein
    }

    // 2. Agar login hai, toh item add karein
    const existingItem = cart.find(item => item.name === name);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ name: name, price: price, quantity: 1 });
    }
    localStorage.setItem('foodCart', JSON.stringify(cart));
    updateCartBadge();
    showToast(`${name} added to cart!`);
    
    if(typeof renderCart === "function") renderCart(); 
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'fixed-top mt-5 pt-4 d-flex justify-content-center animate__animated animate__fadeInDown';
    toast.style.zIndex = "9999";
    toast.innerHTML = `<div class="bg-dark text-white px-4 py-2 rounded-pill shadow-lg"><i class="fas fa-check-circle text-success me-2"></i> ${message}</div>`;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.replace('animate__fadeInDown', 'animate__fadeOutUp');
        setTimeout(() => toast.remove(), 500);
    }, 2000);
}

function renderCart() {
    const cartItemsDiv = document.getElementById('cart-items');
    const subtotalSpan = document.getElementById('subtotal');
    const subtotalDisplaySpan = document.getElementById('subtotal-display');
    
    if (!cartItemsDiv) return; 

    cartItemsDiv.innerHTML = '';
    let total = 0;

    if (cart.length === 0) {
        cartItemsDiv.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-muted py-5">
                    <i class="fas fa-shopping-cart fs-1 text-light mb-3"></i><br>
                    Your cart is empty. <br>
                    <a href="index.html" class="btn btn-outline-danger btn-sm mt-3 rounded-pill">Browse Menu</a>
                </td>
            </tr>`;
        if(subtotalSpan) subtotalSpan.innerText = 'Rs. 0';
        if(subtotalDisplaySpan) subtotalDisplaySpan.innerText = 'Rs. 0';
        return;
    }

    cart.forEach((item, index) => {
        let itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        cartItemsDiv.innerHTML += `
            <tr>
                <td class="fw-bold ps-4 text-dark">${item.name}</td>
                <td class="text-muted">Rs. ${item.price}</td>
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <button class="qty-btn" onclick="changeQuantity(${index}, -1)"><i class="fas fa-minus small"></i></button>
                        <span class="fw-bold px-2">${item.quantity}</span>
                        <button class="qty-btn" onclick="changeQuantity(${index}, 1)"><i class="fas fa-plus small"></i></button>
                    </div>
                </td>
                <td class="text-danger fw-bold">Rs. ${itemTotal}</td>
                <td class="pe-4 text-center">
                    <button class="btn btn-light text-danger border rounded-circle shadow-sm" style="width: 40px; height: 40px;" onclick="removeFromCart(${index})">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    if(subtotalSpan) subtotalSpan.innerText = 'Rs. ' + total;
    if(subtotalDisplaySpan) subtotalDisplaySpan.innerText = 'Rs. ' + total;
}

function changeQuantity(index, change) {
    cart[index].quantity += change;
    if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
    }
    localStorage.setItem('foodCart', JSON.stringify(cart));
    renderCart();
    updateCartBadge();
}

function removeFromCart(index) {
    cart.splice(index, 1);
    localStorage.setItem('foodCart', JSON.stringify(cart));
    renderCart();
    updateCartBadge();
}

async function placeOrder() {
    if (cart.length === 0) {
        alert("Your cart is empty! Add food first.");
        return;
    }

    let isLoggedIn = sessionStorage.getItem('isLoggedIn');
    let userEmail = sessionStorage.getItem('userEmail');
    
    if (isLoggedIn !== 'true' || !userEmail) {
        alert("Please login first to place your order!");
        window.location.href = "login.html";
        return;
    }

    const addressBox = document.getElementById('delivery-address');
    let deliveryAddress = addressBox ? addressBox.value : "";
    
    if(deliveryAddress.trim() === "") {
        alert("Please enter your delivery address!");
        return;
    }

    let totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    const orderData = {
        user_email: userEmail,
        total_amount: totalAmount,
        delivery_address: deliveryAddress,
        items: cart
    };

    const btn = document.querySelector('button[onclick="placeOrder()"]');
    if(btn) { btn.innerText = "Processing..."; btn.disabled = true; }

    try {
        const response = await fetch('http://127.0.0.1:5000/api/place_order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert("Order Placed Successfully! Your Order ID is: #" + result.order_id);
            cart = []; 
            localStorage.setItem('foodCart', JSON.stringify(cart));
            renderCart();
            updateCartBadge();
            window.location.href = 'orders.html'; 
        } else {
            alert("Error: " + result.message);
        }
    } catch (error) {
        alert("Server connection failed. Is app.py running?");
    } finally {
        if(btn) { btn.innerHTML = 'Confirm Order <i class="fas fa-check-circle ms-2"></i>'; btn.disabled = false; }
    }
}

// ============================================
// 2. AUTHENTICATION & SEARCH LOGIC
// ============================================
function updateNavbar() {
    const loggedOutView = document.getElementById('logged-out-view');
    const loggedInView = document.getElementById('logged-in-view');
    const userNameDisplay = document.getElementById('user-name-display');
    
    let isLoggedIn = sessionStorage.getItem('isLoggedIn');
    let userName = sessionStorage.getItem('userName') || "User";

    if (isLoggedIn === 'true') {
        if(loggedOutView) loggedOutView.classList.add('d-none');
        if(loggedInView) {
            loggedInView.classList.remove('d-none');
            if(userNameDisplay) userNameDisplay.innerText = "Hi, " + userName;
        }
    } else {
        if(loggedOutView) loggedOutView.classList.remove('d-none');
        if(loggedInView) loggedInView.classList.add('d-none');
    }
}

function logout() {
    sessionStorage.removeItem('isLoggedIn');
    sessionStorage.removeItem('userName');
    sessionStorage.removeItem('userEmail');
    updateNavbar();
    showToast("Logged out successfully!");
    
    if(window.location.pathname.includes('profile.html') || window.location.pathname.includes('orders.html')) {
        setTimeout(() => { window.location.href = 'index.html'; }, 1000);
    }
}

function filterFood() {
    const input = document.getElementById('main-search');
    if(!input) return;
    
    const filterValue = input.value.toLowerCase();
    const cards = document.querySelectorAll('.food-item-card');
    
    cards.forEach(card => {
        const name = card.getAttribute('data-name').toLowerCase();
        const discountBadge = card.querySelector('.search-discount-badge');
        
        if (name.includes(filterValue) && filterValue !== "") {
            card.style.display = "block";
            if (discountBadge) discountBadge.classList.remove('d-none'); 
        } else if (filterValue === "") {
            card.style.display = "block";
            if (discountBadge) discountBadge.classList.add('d-none'); 
        } else {
            card.style.display = "none";
        }
    });
}

function slideRight(id) {
    const container = document.getElementById(id);
    if(container) container.scrollBy({ left: 350, behavior: 'smooth' });
}

function slideLeft(id) {
    const container = document.getElementById(id);
    if(container) container.scrollBy({ left: -350, behavior: 'smooth' });
}


// ============================================
// 3. LOAD MENU FROM DATABASE 
// ============================================
async function loadDynamicMenu() {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/get_foods');
        const data = await response.json();

        if (data.success && data.foods.length > 0) {
            renderDynamicFoods(data.foods);
        }
    } catch (error) {
        console.log("Backend offline hai, static menu load ho raha hai.");
    }
}

function renderDynamicFoods(foods) {
    const sections = {
        'Fast Food': { idx: 'fastfood-scroll', cat: 'sec-fastfood' },
        'BBQ': { idx: 'bbq-scroll', cat: 'sec-bbq' },
        'Chinese': { idx: 'chinese-scroll', cat: 'sec-chinese' },
        'Sweets': { idx: 'sweets-scroll', cat: 'sec-sweets' }
    };

    foods.reverse().forEach(food => {
        let sec = sections[food.category];
        if(!sec) return; 

        let badgeHtml = food.status === 'Limited' ? '<div class="position-absolute bg-warning text-dark px-2 py-1 rounded-pill small fw-bold shadow" style="top: 10px; right: 10px; z-index: 10;">Limited</div>' : '';

        let cardHtml = `
            <div class="card food-card shadow-sm border-0 h-100 position-relative">
                ${badgeHtml}
                <a href="product.html?name=${encodeURIComponent(food.name)}&price=${food.price}&cat=${encodeURIComponent(food.category)}" class="food-link">
                    <img src="${food.image_url}" class="card-img-top" onerror="this.src='https://placehold.co/400x300/f8f9fa/ff4757?text=Tasty+Bites&font=Montserrat'">
                </a>
                <div class="card-body d-flex flex-column">
                    <span class="restaurant-badge"><i class="fas fa-store text-danger me-1"></i> Tasty Bites</span>
                    <a href="product.html?name=${encodeURIComponent(food.name)}&price=${food.price}&cat=${encodeURIComponent(food.category)}" class="food-link">
                        <h6 class="fw-bold mb-1">${food.name}</h6>
                    </a>
                    <div class="mb-2">
                        <span class="rating-stars"><i class="fas fa-star"></i><i class="fas fa-star"></i><i class="fas fa-star"></i><i class="fas fa-star"></i><i class="fas fa-star-half-alt"></i></span>
                        <span class="fw-bold ms-1" style="font-size: 0.85rem;">4.8</span>
                    </div>
                    <div class="delivery-info mb-3">
                        <i class="far fa-clock text-danger me-1"></i> 25-35 mins 
                        <span class="mx-2">|</span> 
                        <i class="fas fa-motorcycle text-success me-1"></i> <span class="text-success fw-bold">Free</span>
                    </div>
                    <div class="d-flex justify-content-between align-items-center mt-auto">
                        <span class="text-danger fw-bold fs-5">Rs. ${food.price}</span>
                        <button class="btn btn-sm btn-primary rounded-circle shadow-sm" style="width: 35px; height: 35px;" onclick="addToCart('${food.name.replace(/'/g, "\\'")}', ${food.price})"><i class="fas fa-plus"></i></button>
                    </div>
                </div>
            </div>
        `;

        let idxContainer = document.getElementById(sec.idx);
        if(idxContainer && !idxContainer.innerHTML.includes(`data-name="${food.name}"`)) {
            idxContainer.insertAdjacentHTML('afterbegin', `<div class="scroll-item food-item-card" data-name="${food.name}">${cardHtml}</div>`);
        }

        let catContainer = document.getElementById(sec.cat);
        if(catContainer && !catContainer.innerHTML.includes(`data-name="${food.name}"`)) {
            catContainer.insertAdjacentHTML('afterbegin', `<div class="col-md-4 col-lg-3 food-item-card" data-name="${food.name}">${cardHtml}</div>`);
        }
    });
}
// ============================================
// 4. ON PAGE LOAD INITIALIZATION & VALIDATION
// ============================================
document.addEventListener("DOMContentLoaded", async () => {
    
    // Check karein ke tab close hone par session expire toh nahi hua
    let isLoggedIn = sessionStorage.getItem('isLoggedIn');
    
    if (isLoggedIn !== 'true') {
        sessionStorage.clear(); // Purana data mita dein
        localStorage.removeItem('userName'); 
        localStorage.removeItem('userEmail');
    }

    updateCartBadge();
    updateNavbar();
    renderCart(); 
    
    try {
        const response = await fetch('http://127.0.0.1:5000/api/get_foods');
        const data = await response.json();

        if (data.success && data.foods.length > 0) {
            renderDynamicFoods(data.foods);
        }
    } catch (error) {
        console.log("Backend offline hai, static menu load ho raha hai.");
    }
    
    const locSelector = document.getElementById('location-selector');
    if(locSelector) {
        locSelector.addEventListener('change', (e) => {
            showToast(`Location updated to ${e.target.value}`);
        });
    }

    const images = document.querySelectorAll('img');
    images.forEach(img => {
        img.addEventListener('error', function() {
            this.src = 'https://placehold.co/400x300/f8f9fa/ff4757?text=Tasty+Bites&font=Montserrat';
        });
    });
});