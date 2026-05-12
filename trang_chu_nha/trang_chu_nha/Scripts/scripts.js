// Streetwear Website JavaScript Functions



// DOM Content Loaded Event

document.addEventListener('DOMContentLoaded', function() {

    initializeWebsite();

});



// Initialize all website functionality

function initializeWebsite() {

    // Prevent multiple initialization

    if (window.websiteInitialized) {

        console.log('Website already initialized, skipping');

        return;

    }

    window.websiteInitialized = true;

    

    // Ensure page is visible and no leftover overlay exists

    resetPageOpacity();

    clearPageTransitionOverlay();

    setupSmoothScrolling();

    

    // Only setup product interactions if we're not on the SanPham page (which has its own links)

    if (!window.location.pathname.includes('/Home/SanPham')) {

        console.log('Setting up product interactions for non-SanPham page');

        setupProductInteractions();

    } else {

        console.log('Skipping product interactions setup for SanPham page - products will be loaded by sanpham.js');

    }

    

    setupCollectionInteractions();

    setupHeaderScrollEffect();

    setupSearchFunctionality();

    setupAccountDropdown();

    setupCartFunctionality();

    setupUserIconNavigation();

    wireHeaderLinksGlobal();

    setupMobileMenu();

    setupBannerCards();

    setupScrollToTop();

}

// Ensure header nav links route to correct pages on every view

function wireHeaderLinksGlobal() {

    const logo = document.querySelector('.logo');

    if (logo && logo.tagName === 'A') {

        logo.setAttribute('href', '/Home/Index');

    }

    const links = document.querySelectorAll('.nav-menu a');

    links.forEach(a => {

        const text = (a.textContent || '').trim().toUpperCase();

        if (text === 'HOME') a.setAttribute('href', '/Home/Index');

        if (text === 'NEW') a.setAttribute('href', '/Home/New');

        if (text === 'SHOP') a.setAttribute('href', '/Home/SanPham');

        if (text === 'ABOUT US') a.setAttribute('href', '/Home/AboutUs');

        if (text === 'FEEDBACK') a.setAttribute('href', '/Home/Feedback');

        if (text === 'SALE OFF') {
            a.setAttribute('href', '/Home/SaleOff');
        }

    });

}



// Reset body opacity in case previous fade-out persisted (e.g., back navigation)

function resetPageOpacity() {

    document.body.style.opacity = '1';

}



// Clear page transition overlay if exists

function clearPageTransitionOverlay() {

    const overlay = document.getElementById('page-transition-overlay');

    if (overlay && overlay.parentNode) {

        overlay.parentNode.removeChild(overlay);

    }

}



// Also handle BFCache restore (when using Back/Forward navigation)

window.addEventListener('pageshow', function (event) {

    if (event.persisted) {

        resetPageOpacity();

        clearPageTransitionOverlay();

    }

});



// Smooth scrolling for navigation links

function setupSmoothScrolling() {

    const navLinks = document.querySelectorAll('.nav-menu a[href^="#"]');

    

    navLinks.forEach(link => {

        link.addEventListener('click', function(e) {

            e.preventDefault();

            const targetId = this.getAttribute('href');

            const targetElement = document.querySelector(targetId);

            

            if (targetElement) {

                const headerHeight = document.querySelector('.header').offsetHeight;

                const targetPosition = targetElement.offsetTop - headerHeight;

                

                window.scrollTo({

                    top: targetPosition,

                    behavior: 'smooth'

                });

            }

        });

    });

}



// Product item interactions

function setupProductInteractions() {

    const productItems = document.querySelectorAll('.product-item');

    console.log('setupProductInteractions called, found', productItems.length, 'product items');

    

    productItems.forEach(item => {

        // Skip if already processed

        if (item.dataset.interactionsSetup === 'true') {

            console.log('Skipping already processed item');

            return;

        }

        item.dataset.interactionsSetup = 'true';

        // Add hover effects

        item.addEventListener('mouseenter', function() {

            this.style.transform = 'translateY(-8px)';

            this.style.boxShadow = '0 12px 30px rgba(0,0,0,0.2)';

        });

        

        item.addEventListener('mouseleave', function() {

            this.style.transform = 'translateY(0)';

            this.style.boxShadow = '0 4px 15px rgba(0,0,0,0.1)';

        });

        

        // Add click functionality: go to product detail page (use real DB id)

        // Only add click handler if the item doesn't already have a link inside

        const existingLink = item.querySelector('a.product-link');

        console.log('Item has existing link:', !!existingLink);

        if (!existingLink) {

            item.addEventListener('click', async function(e) {

                // Ensure other global click handlers (like closeSearch) don't interfere

                e.preventDefault();

                e.stopPropagation();

                const nameEl = this.querySelector('.product-name');

                const priceEl = this.querySelector('.product-price');

                const imgEl = this.querySelector('img');

                if (!nameEl || !priceEl || !imgEl) return;

                

                // Store product data for detail page

                const productData = {

                    id: (this.dataset.id || nameEl.textContent).trim(),

                    name: nameEl.textContent.trim(),

                    priceText: priceEl.textContent.trim(),

                    price: parsePriceToNumber(priceEl.textContent),

                    image: imgEl.getAttribute('src'),

                    size: (this.dataset.size || 'M')

                };

                

                try {

                    localStorage.setItem('current_product', JSON.stringify(productData));

                } catch(e) { console.warn('Cannot store product data', e); }



                // Navigate directly (no transition) to avoid being interrupted by other handlers

                let idValue = productData.id;

                if (!/^[0-9]+$/.test(idValue)) {

                    try {

                        const res = await fetch('/Content/data/products.json');

                        const data = await res.json();

                        const list = Array.isArray(data) ? data : (data.products || []);

                        const match = list.find(p => (p.name || '').trim().toLowerCase() === productData.name.toLowerCase());

                        if (match) idValue = String(match.id);

                    } catch {}

                }

                window.location.assign(`/Home/ChiTietSanPham?id=${encodeURIComponent(idValue)}`);

            });

        }

    });

}



function parsePriceToNumber(text) {

    if (!text) return 0;

    // Remove currency symbols and thousand separators

    const digits = String(text).replace(/[^0-9]/g, '');

    return Number(digits || 0);

}



// Collection item interactions

function setupCollectionInteractions() {

    const collectionItems = document.querySelectorAll('.collection-item');

    const collectionButtons = document.querySelectorAll('.collection-button');

    const collectionsContainer = document.querySelector('.collections-container');

    

    collectionItems.forEach(item => {

        item.addEventListener('mouseenter', function() {

            this.style.transform = 'translateY(-8px)';

            // Pause animation on hover

            if (collectionsContainer) {

                collectionsContainer.style.animationPlayState = 'paused';

            }

        });

        

        item.addEventListener('mouseleave', function() {

            this.style.transform = 'translateY(0)';

            // Resume animation on mouse leave

            if (collectionsContainer) {

                collectionsContainer.style.animationPlayState = 'running';

            }

        });

    });

    

    collectionButtons.forEach(button => {

        button.addEventListener('click', function(e) {

            e.stopPropagation();

            const titleEl = this.parentElement ? this.parentElement.querySelector('.collection-title') : null;

            const collectionTitle = titleEl ? titleEl.textContent : '';

            showCollectionModal(collectionTitle);

        });

    });

    

    // Add touch support for mobile

    if (collectionsContainer) {

        let isPaused = false;

        

        collectionsContainer.addEventListener('touchstart', function() {

            this.style.animationPlayState = 'paused';

            isPaused = true;

        });

        

        collectionsContainer.addEventListener('touchend', function() {

            if (isPaused) {

                setTimeout(() => {

                    this.style.animationPlayState = 'running';

                    isPaused = false;

                }, 1000);

            }

        });

    }

}



// Header scroll effect

function setupHeaderScrollEffect() {

    const header = document.querySelector('.header');

    if (!header) return;

    let lastScrollTop = 0;

    

    window.addEventListener('scroll', function() {

        if (!header) return;

        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

        

        if (scrollTop > lastScrollTop && scrollTop > 100) {

            // Scrolling down

            header.style.transform = 'translateY(-100%)';

        } else {

            // Scrolling up

            header.style.transform = 'translateY(0)';

        }

        

        lastScrollTop = scrollTop;

    });

}



// Search functionality

function setupSearchFunctionality() {

    const searchIcon = document.getElementById('searchIcon');

    const searchContainer = document.getElementById('searchContainer');

    const searchInput = document.getElementById('searchInput');

    const searchClose = document.getElementById('searchClose');

    let suggestionBox;

    

    if (searchIcon && searchContainer) {

        // Toggle search animation

        searchIcon.addEventListener('click', function(e) {

            // Ngăn sự kiện nổi bọt lên document dẫn tới closeSearch ngay lập tức

            e.preventDefault();

            e.stopPropagation();

            console.log('searchIcon clicked');

            if (searchContainer.classList.contains('active')) {

                closeSearch();

            } else {

                openSearch();

            }

        });



        // Ngăn click vào vùng container bị coi là click ngoài

        searchContainer.addEventListener('click', function(e) {

            e.stopPropagation();

        });

        

        // Close search when clicking close button

        if (searchClose) {

            searchClose.addEventListener('click', function(e) {

                e.stopPropagation();

                closeSearch();

            });

        }

        

        // Close search when clicking outside

        document.addEventListener('click', function(e) {

            if (!searchContainer.contains(e.target) && !searchIcon.contains(e.target)) {

                // hide suggestions first

                const box = document.querySelector('.search-suggestions');

                if (box) { box.classList.remove('visible'); box.innerHTML = ''; }

                closeSearch();

            }

        });

        

        // Create suggestion box

        suggestionBox = document.createElement('div');

        suggestionBox.className = 'search-suggestions';

        searchContainer.appendChild(suggestionBox);



        // Handle search input with suggestions

        if (searchInput) {

            searchInput.addEventListener('input', debounce(handleSearchSuggest, 200));

            searchInput.addEventListener('keydown', function(e){

                if (e.key === 'Enter') {

                    e.preventDefault();

                    const term = (searchInput.value || '').trim();

                    if (!term) {

                        closeSearch();

                        return;

                    }

                    // If there's a suggestion, click the first one

                    const first = suggestionBox.querySelector('.search-suggestion-item');

                    if (first) {

                        first.click();

                    } else {

                        // No suggestions - redirect to search results page

                        window.location.href = `/Home/SanPham?search=${encodeURIComponent(term)}`;

                    }

                }

            });

        }

    }

}



// Account dropdown interactions
function setupAccountDropdown() {
    const account = document.querySelector('.header-account');
    if (!account) {
        return;
    }

    const trigger = account.querySelector('.account-trigger');
    const dropdown = account.querySelector('.account-dropdown');

    if (!trigger || !dropdown) {
        return;
    }

    let closeTimer;
    const openDropdown = () => {
        clearTimeout(closeTimer);
        if (!account.classList.contains('open')) {
            account.classList.add('open');
            trigger.setAttribute('aria-expanded', 'true');
        }
    };
    const closeDropdown = () => {
        clearTimeout(closeTimer);
        account.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
    };

    const supportsHover = window.matchMedia('(hover: hover)').matches;

    if (supportsHover) {
        account.addEventListener('mouseenter', openDropdown);
        account.addEventListener('mouseleave', () => {
            closeTimer = setTimeout(closeDropdown, 80);
        });

        account.addEventListener('focusin', openDropdown);
        account.addEventListener('focusout', (e) => {
            if (!account.contains(e.relatedTarget)) {
                closeDropdown();
            }
        });
    } else {
        trigger.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            const isOpen = account.classList.toggle('open');
            trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
    }

    dropdown.addEventListener('click', function (e) {
        e.stopPropagation();
    });

    document.addEventListener('click', function (e) {
        if (!account.contains(e.target)) {
            closeDropdown();
        }
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            closeDropdown();
        }
    });
}



function debounce(fn, delay){

    let t; return function(){ clearTimeout(t); t = setTimeout(() => fn.apply(this, arguments), delay); };

}



// Suggest products from SQL database

function handleSearchSuggest(){

    const searchInput = document.getElementById('searchInput');

    const term = (searchInput?.value || '').trim().toLowerCase();

    const box = document.querySelector('.search-suggestions');

    if (!box) return;

    if (!term){ box.classList.remove('visible'); box.innerHTML = ''; return; }



    // Try SQL database first

    fetch('/Home/GetAllProducts')

        .then(r => r.json())

        .then(data => {

            if (!data.success) throw new Error('SQL API failed');

            const list = Array.isArray(data.products) ? data.products : [];

            const results = list.filter(p => {

                const name = (p.name || '').toLowerCase();

                const category = (p.category || '').toLowerCase();

                const desc = (p.description || '').toLowerCase();

                return name.includes(term) || category.includes(term) || desc.includes(term);

            }).slice(0, 6);

            if (results.length === 0){ box.classList.remove('visible'); box.innerHTML=''; return; }

            box.innerHTML = results.map(p => `

                <div class="search-suggestion-item" data-id="${p.id}">

                    <img src="${p.image}" alt="${p.name}">

                    <div class="search-suggestion-info">

                        <div class="search-suggestion-name">${p.name}</div>

                        <div class="search-suggestion-price">${formatCurrencyInline(p.price)}</div>

                    </div>

                </div>`).join('');



            box.classList.add('visible');



            // Click -> go to detail

            box.querySelectorAll('.search-suggestion-item').forEach(item => {

                item.addEventListener('click', function(){

                    const id = this.getAttribute('data-id');

                    const product = list.find(p => String(p.id) === String(id));

                    if (product){

                        try { localStorage.setItem('current_product', JSON.stringify(product)); } catch {}

                        window.location.href = `/Home/ChiTietSanPham?id=${encodeURIComponent(product.id)}`;

                    }

                });

            });

        })

        .catch(() => {

            // Fallback to JSON if SQL fails

            fetch('/Content/data/products.json')

                .then(r => r.json())

                .then(data => {

                    const list = Array.isArray(data) ? data : (data.products || []);

                    const results = list.filter(p => {

                        const name = (p.name || '').toLowerCase();

                        const category = (p.category || '').toLowerCase();

                        const desc = (p.description || '').toLowerCase();

                        return name.includes(term) || category.includes(term) || desc.includes(term);

                    }).slice(0, 6);

                    if (results.length === 0){ box.classList.remove('visible'); box.innerHTML=''; return; }

                    box.innerHTML = results.map(p => `

                        <div class="search-suggestion-item" data-id="${p.id}">

                            <img src="${p.image}" alt="${p.name}">

                            <div class="search-suggestion-info">

                                <div class="search-suggestion-name">${p.name}</div>

                                <div class="search-suggestion-price">${formatCurrencyInline(p.price)}</div>

                            </div>

                        </div>`).join('');



                    box.classList.add('visible');



                    // Click -> go to detail

                    box.querySelectorAll('.search-suggestion-item').forEach(item => {

                        item.addEventListener('click', function(){

                            const id = this.getAttribute('data-id');

                            const product = list.find(p => String(p.id) === String(id));

                            if (product){

                                try { localStorage.setItem('current_product', JSON.stringify(product)); } catch {}

                                window.location.href = `/Home/ChiTietSanPham?id=${encodeURIComponent(product.id)}`;

                            }

                        });

                    });

                })

                .catch(() => {

                    // Final fallback từ DOM hiện tại

                    const items = Array.from(document.querySelectorAll('.product-item'));

                    const matched = items.map(el => {

                        const nameEl = el.querySelector('.product-name');

                        const priceEl = el.querySelector('.product-price');

                        const imgEl = el.querySelector('img');

                        return {

                            id: (el.dataset.id || (nameEl?.textContent || '')).trim(),

                            name: nameEl?.textContent || '',

                            price: priceEl?.textContent || '',

                            image: imgEl?.getAttribute('src') || ''

                        };

                    }).filter(p => (p.name || '').toLowerCase().includes(term)).slice(0,6);



                    if (matched.length === 0){ box.classList.remove('visible'); box.innerHTML=''; return; }

                    box.innerHTML = matched.map(p => `

                        <div class="search-suggestion-item" data-id="${p.id}">

                            <img src="${p.image}" alt="${p.name}">

                            <div class="search-suggestion-info">

                                <div class="search-suggestion-name">${p.name}</div>

                                <div class="search-suggestion-price">${formatCurrencyInline(p.price)}</div>

                            </div>

                        </div>`).join('');

                    box.classList.add('visible');



                    box.querySelectorAll('.search-suggestion-item').forEach(item => {

                        item.addEventListener('click', function(){

                            const id = this.getAttribute('data-id');

                            const product = matched.find(p => String(p.id) === String(id)) || matched[0];

                            try { localStorage.setItem('current_product', JSON.stringify(product)); } catch {}

                            window.location.href = `/Home/ChiTietSanPham?id=${encodeURIComponent(product.id)}`;

                        });

                    });

                });

        });

}



function formatCurrencyInline(value){

    const n = Number(String(value).replace(/[^0-9]/g, ''));

    if (isNaN(n)) return '0Đ';

    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'Đ';

}



// Open search animation

function openSearch() {

    const searchIcon = document.getElementById('searchIcon');

    const searchContainer = document.getElementById('searchContainer');

    const searchInput = document.getElementById('searchInput');

    

    if (searchIcon && searchContainer) {

        console.log('openSearch');

        searchIcon.classList.add('active');

        searchContainer.classList.add('active');

        

        // Focus on input after animation

        setTimeout(() => {

            if (searchInput) {

                searchInput.focus();

            }

        }, 300);

    }

}



// Close search animation

function closeSearch() {

    const searchIcon = document.getElementById('searchIcon');

    const searchContainer = document.getElementById('searchContainer');

    const searchInput = document.getElementById('searchInput');

    

    if (searchIcon && searchContainer) {

        console.log('closeSearch');

        searchIcon.classList.remove('active');

        searchContainer.classList.remove('active');

        

        // Clear input

        if (searchInput) {

            searchInput.value = '';

        }

    }

}



// Perform search

function performSearch() {

    const searchInput = document.getElementById('searchInput');

    if (searchInput) {

        const searchTerm = searchInput.value.toLowerCase();

        console.log('Searching for:', searchTerm);

        

        // You can add your search logic here

        // For now, just show a notification

        showNotification('Tìm kiếm: ' + searchTerm);

    }

}



// Cart functionality

function setupCartFunctionality() {

    // Cart is already wrapped in <a class="header-cart"> with href="/Home/SanPhamTrungBay"
    // No need to bind SVG click handlers - the <a> tag already handles navigation
    // This prevents conflicts with search icon which is also an SVG

    const cartLinks = document.querySelectorAll('.header-cart');

    cartLinks.forEach(function(cartLink){

        // Ensure cart link has proper href if missing

        if (!cartLink.getAttribute('href') || cartLink.getAttribute('href') === '#') {

            cartLink.setAttribute('href', '/Home/SanPhamTrungBay');

        }

        // No need to add click handler - let the <a> tag handle it naturally

    });



    // Update cart count (server cart)
    updateCartCount();

}



// Navigate to User page when clicking the user icon SVG (without changing markup)

function setupUserIconNavigation() {

    const headers = document.querySelectorAll('.header .header-icons');

    headers.forEach(function (container) {

        // Prefer anchor if markup already wraps the icon

        const userLink = container.querySelector('.header-icon-link[href*="/Home/User"]');

        const triggerElement = userLink || (function () {

            const directSvgs = Array.from(container.children).filter(function (el) {

                return el.tagName && el.tagName.toLowerCase() === 'svg';

            });

            return directSvgs[1];

        })();



        if (!triggerElement || triggerElement.dataset.boundUserNav === 'true') {

            return;

        }



        triggerElement.dataset.boundUserNav = 'true';

        triggerElement.style.cursor = 'pointer';



        const handlerTarget = userLink || triggerElement;

        handlerTarget.addEventListener('click', function (e) {

            e.preventDefault();

            e.stopPropagation();



            const userNameElement = document.querySelector('.user-name');

            const isLoggedIn = !!userNameElement;



            if (!isLoggedIn) {

                if (typeof showNotification === 'function') {

                    showNotification('Vui lòng đăng ký hoặc đăng nhập để tiếp tục.');

                } else {

                    alert('Vui lòng đăng ký hoặc đăng nhập để tiếp tục.');

                }

                return;

            }



            const userText = (userNameElement.textContent || '').toLowerCase();

            const isAdmin = userText.includes('admin123') || userText.includes('(admin)');



            if (isAdmin) {

                window.location.href = '/Admin';

            } else {

                window.location.href = '/Home/User';

            }

        });

    });

}



// Mobile menu functionality

function setupMobileMenu() {

    // Create mobile menu button

    const headerContainer = document.querySelector('.header-container');

    const mobileMenuButton = document.createElement('button');

    mobileMenuButton.className = 'mobile-menu-button';

    mobileMenuButton.innerHTML = '☰';

    mobileMenuButton.style.display = 'none';

    

    if (!headerContainer) return; // Guard: trang không có .header-container (Shipper, Admin...)

    headerContainer.appendChild(mobileMenuButton);

    

    // Toggle mobile menu

    mobileMenuButton.addEventListener('click', function() {

        const navMenu = document.querySelector('.nav-menu');

        navMenu.classList.toggle('mobile-active');

    });

    

    // Show/hide mobile menu button based on screen size

    function checkScreenSize() {

        if (window.innerWidth <= 768) {

            mobileMenuButton.style.display = 'block';

        } else {

            mobileMenuButton.style.display = 'none';

            document.querySelector('.nav-menu').classList.remove('mobile-active');

        }

    }

    

    window.addEventListener('resize', checkScreenSize);

    checkScreenSize();

}



// Product modal

function showProductModal(productName, productPrice) {

    // Redirect to product detail page

    window.location.href = '/Home/ChiTietSanPham';

}



// Collection modal

function showCollectionModal(collectionTitle) {

    const modal = createModal(`

        <div class="modal-content">

            <h2>${collectionTitle}</h2>

            <p>Khám phá bộ sưu tập mới nhất với những thiết kế độc đáo và phong cách streetwear hiện đại.</p>

            <div class="collection-actions">

                <button class="btn-primary" onclick="scrollToProducts()">

                    Xem sản phẩm

                </button>

                <button class="btn-secondary" onclick="closeModal()">

                    Đóng

                </button>

            </div>

        </div>

    `);

    

    document.body.appendChild(modal);

}



// Search modal

function showSearchModal() {

    const modal = createModal(`

        <div class="modal-content search-modal">

            <h2>Tìm kiếm sản phẩm</h2>

            <div class="search-input-container">

                <input type="text" id="searchInput" placeholder="Nhập tên sản phẩm..." autofocus>

                <button class="search-btn" onclick="performSearch()">Tìm kiếm</button>

            </div>

            <div id="searchResults" class="search-results"></div>

            <button class="btn-secondary" onclick="closeModal()">Đóng</button>

        </div>

    `);

    

    document.body.appendChild(modal);

    

    // Focus on search input

    setTimeout(() => {

        document.getElementById('searchInput').focus();

    }, 100);

    

    // Search on Enter key

    document.getElementById('searchInput').addEventListener('keypress', function(e) {

        if (e.key === 'Enter') {

            performSearch();

        }

    });

}



// Cart modal

function showCartModal() {

    const cartItems = JSON.parse(localStorage.getItem('cartItems')) || [];

    

    let cartContent = '';

    if (cartItems.length === 0) {

        cartContent = '<p>Giỏ hàng trống</p>';

    } else {

        cartContent = cartItems.map(item => `

            <div class="cart-item">

                <h4>${item.name}</h4>

                <p>${item.price}</p>

                <button onclick="removeFromCart('${item.name}')">Xóa</button>

            </div>

        `).join('');

    }

    

    const modal = createModal(`

        <div class="modal-content">

            <h2>Giỏ hàng</h2>

            <div class="cart-items">

                ${cartContent}

            </div>

            <div class="cart-actions">

                <button class="btn-primary" onclick="checkout()">Thanh toán</button>

                <button class="btn-secondary" onclick="closeModal()">Đóng</button>

            </div>

        </div>

    `);

    

    document.body.appendChild(modal);

}



// Create modal helper function

function createModal(content) {

    const modal = document.createElement('div');

    modal.className = 'modal';

    modal.innerHTML = `

        <div class="modal-backdrop" onclick="closeModal()"></div>

        <div class="modal-container">

            ${content}

        </div>

    `;

    

    // Add modal styles

    const style = document.createElement('style');

    style.textContent = `

        .modal {

            position: fixed;

            top: 0;

            left: 0;

            width: 100%;

            height: 100%;

            z-index: 10000;

            display: flex;

            align-items: center;

            justify-content: center;

        }

        .modal-backdrop {

            position: absolute;

            top: 0;

            left: 0;

            width: 100%;

            height: 100%;

            background-color: rgba(0,0,0,0.5);

        }

        .modal-container {

            position: relative;

            background: white;

            padding: 30px;

            border-radius: 8px;

            max-width: 500px;

            width: 90%;

            max-height: 80vh;

            overflow-y: auto;

        }

        .modal-content h2 {

            margin-bottom: 20px;

            color: #333;

        }

        .product-actions, .collection-actions, .cart-actions {

            margin-top: 20px;

            display: flex;

            gap: 10px;

        }

        .btn-primary, .btn-secondary {

            padding: 10px 20px;

            border: none;

            border-radius: 4px;

            cursor: pointer;

            font-weight: 600;

        }

        .btn-primary {

            background-color: #000;

            color: white;

        }

        .btn-secondary {

            background-color: #f0f0f0;

            color: #333;

        }

        .search-input-container {

            display: flex;

            gap: 10px;

            margin-bottom: 20px;

        }

        .search-input-container input {

            flex: 1;

            padding: 10px;

            border: 1px solid #ddd;

            border-radius: 4px;

        }

        .search-btn {

            padding: 10px 20px;

            background-color: #000;

            color: white;

            border: none;

            border-radius: 4px;

            cursor: pointer;

        }

        .cart-item {

            display: flex;

            justify-content: space-between;

            align-items: center;

            padding: 10px 0;

            border-bottom: 1px solid #eee;

        }

        .cart-item button {

            background-color: #ff4444;

            color: white;

            border: none;

            padding: 5px 10px;

            border-radius: 4px;

            cursor: pointer;

        }

    `;

    

    if (!document.querySelector('#modal-styles')) {

        style.id = 'modal-styles';

        document.head.appendChild(style);

    }

    

    return modal;

}



// Close modal

function closeModal() {

    const modal = document.querySelector('.modal');

    if (modal) {

        modal.remove();

    }

}



// Add to cart functionality

function addToCart(productName, productPrice) {

    let cartItems = JSON.parse(localStorage.getItem('cartItems')) || [];

    

    const existingItem = cartItems.find(item => item.name === productName);

    if (existingItem) {

        existingItem.quantity = (existingItem.quantity || 1) + 1;

    } else {

        cartItems.push({

            name: productName,

            price: productPrice,

            quantity: 1

        });

    }

    

    localStorage.setItem('cartItems', JSON.stringify(cartItems));

    updateCartCount();

    closeModal();

    

    // Show success message

    showNotification('Đã thêm sản phẩm vào giỏ hàng!');

}



// Remove from cart

function removeFromCart(productName) {

    let cartItems = JSON.parse(localStorage.getItem('cartItems')) || [];

    cartItems = cartItems.filter(item => item.name !== productName);

    localStorage.setItem('cartItems', JSON.stringify(cartItems));

    updateCartCount();

    showCartModal(); // Refresh cart modal

}



// Update cart count from real server cart
function updateCartCount() {
    try {
        fetch('/Home/GetCart')
            .then(r => r.json())
            .then(data => {
                let uniqueItems = 0;
                if (data && data.success && Array.isArray(data.items)) {
                    uniqueItems = data.items.length; // đếm số dòng sản phẩm thay vì tổng số lượng
                }

                // Update header text count
                const countEl = document.getElementById('cartCount');
                if (countEl) {
                    countEl.textContent = uniqueItems;
                }
            })
            .catch(err => {
                console.error('Error updating cart count:', err);
            });
    } catch (e) {
        console.error('Error updating cart count:', e);
    }
}



// Perform search

function performSearch() {

    const searchTerm = document.getElementById('searchInput').value.toLowerCase();

    const productItems = document.querySelectorAll('.product-item');

    const searchResults = document.getElementById('searchResults');

    

    let results = [];

    productItems.forEach(item => {

        const productName = item.querySelector('.product-name').textContent.toLowerCase();

        if (productName.includes(searchTerm)) {

            results.push({

                name: item.querySelector('.product-name').textContent,

                price: item.querySelector('.product-price').textContent

            });

        }

    });

    

    if (results.length === 0) {

        searchResults.innerHTML = '<p>Không tìm thấy sản phẩm nào</p>';

    } else {

        searchResults.innerHTML = results.map(item => `

            <div class="search-result-item">

                <h4>${item.name}</h4>

                <p>${item.price}</p>

            </div>

        `).join('');

    }

}



// Scroll to products section

function scrollToProducts() {

    const productsSection = document.querySelector('.products-section');

    if (productsSection) {

        const headerHeight = document.querySelector('.header').offsetHeight;

        const targetPosition = productsSection.offsetTop - headerHeight;

        

        window.scrollTo({

            top: targetPosition,

            behavior: 'smooth'

        });

    }

    closeModal();

}



// Checkout functionality

function checkout() {

    const cartItems = JSON.parse(localStorage.getItem('cartItems')) || [];

    

    if (cartItems.length === 0) {

        showNotification('Giỏ hàng trống!');

        return;

    }

    

    // Simulate checkout process

    showNotification('Chức năng thanh toán đang được phát triển!');

    closeModal();

}



// Show notification

function showNotification(message) {

    const notification = document.createElement('div');

    notification.className = 'notification';

    notification.textContent = message;

    notification.style.cssText = `

        position: fixed;

        top: 20px;

        right: 20px;

        background-color: #4CAF50;

        color: white;

        padding: 15px 20px;

        border-radius: 4px;

        z-index: 10001;

        animation: slideIn 0.3s ease;

    `;

    

    // Add animation

    const style = document.createElement('style');

    style.textContent = `

        @keyframes slideIn {

            from { transform: translateX(100%); }

            to { transform: translateX(0); }

        }

    `;

    document.head.appendChild(style);

    

    document.body.appendChild(notification);

    

    setTimeout(() => {

        notification.remove();

    }, 3000);

}



// Lazy loading for images (if added later)

function setupLazyLoading() {

    const images = document.querySelectorAll('img[data-src]');

    

    const imageObserver = new IntersectionObserver((entries, observer) => {

        entries.forEach(entry => {

            if (entry.isIntersecting) {

                const img = entry.target;

                img.src = img.dataset.src;

                img.classList.remove('lazy');

                imageObserver.unobserve(img);

            }

        });

    });

    

    images.forEach(img => imageObserver.observe(img));

}



// Initialize lazy loading if images exist

if (document.querySelectorAll('img[data-src]').length > 0) {

    setupLazyLoading();

}



// Banner Cards functionality

function setupBannerCards() {

    const bannerCards = document.querySelectorAll('.banner-card');

    const bannerImage = document.getElementById('bannerImage');

    

    console.log('Banner cards found:', bannerCards.length);

    console.log('Banner image found:', bannerImage);

    

    bannerCards.forEach((card, index) => {

        card.addEventListener('click', function(e) {

            e.preventDefault();

            e.stopPropagation();

            

            console.log('Card clicked:', index);

            

            const imageName = this.getAttribute('data-image');

            console.log('Image name:', imageName);

            

            // Remove active class from all cards

            bannerCards.forEach(c => c.classList.remove('active'));

            

            // Add active class to clicked card

            this.classList.add('active');

            

            // Change banner image with fade effect

            if (bannerImage && imageName) {

                console.log('Changing banner image to:', imageName);

                

                // Create new image to preload

                const newImage = new Image();

                newImage.onload = function() {

                    console.log('Image loaded successfully:', imageName);

                    bannerImage.style.opacity = '0';

                    

                    setTimeout(() => {

                        bannerImage.src = `/Content/image/${imageName}`;

                        bannerImage.style.opacity = '1';

                    }, 300);

                };

                

                newImage.onerror = function() {

                    console.error('Image failed to load:', imageName);

                    alert('Ảnh không tồn tại: ' + imageName);

                };

                

                newImage.src = `/Content/image/${imageName}`;

            }

        });

    });

}





// Scroll to Top functionality

function setupScrollToTop() {

    const scrollToTopBtn = document.getElementById('scrollToTop');

    if (!scrollToTopBtn) return;



    // Show/hide button based on scroll position

    window.addEventListener('scroll', function() {

        if (window.pageYOffset > 300) {

            scrollToTopBtn.classList.add('visible');

        } else {

            scrollToTopBtn.classList.remove('visible');

        }

    });



    // Scroll to top when clicked

    scrollToTopBtn.addEventListener('click', function() {

        window.scrollTo({

            top: 0,

            behavior: 'smooth'

        });

    });

}



// Newsletter subscription

function setupNewsletter() {

    const newsletterForms = document.querySelectorAll('.newsletter-form');

    

    newsletterForms.forEach(form => {

        form.addEventListener('submit', function(e) {

            e.preventDefault();

            const email = form.querySelector('.newsletter-input').value;

            

            if (email) {

                // Show success message

                alert('Cảm ơn bạn đã đăng ký nhận tin!');

                form.querySelector('.newsletter-input').value = '';

            }

        });

    });

}



// Initialize newsletter functionality

setupNewsletter();

// Page transition effect (simple fade-out, no loading overlay)

function addPageTransition(callback) {

    const body = document.body;

    const previousTransition = body.style.transition;

    body.style.transition = 'opacity 0.35s ease';

    body.style.opacity = '1';

    // Start fade-out in next frame

    requestAnimationFrame(() => {

        body.style.opacity = '0';

        setTimeout(() => {

            // Restore previous transition and navigate

            body.style.transition = previousTransition;

            callback();

        }, 350);

    });

}



