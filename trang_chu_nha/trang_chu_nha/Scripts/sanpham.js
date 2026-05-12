// JS dành riêng cho trang Sản Phẩm

(function ensureInit() {
    // Nếu DOM đã sẵn sàng, chạy ngay; nếu chưa, chờ DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSanPhamPage);
    } else {
        initSanPhamPage();
    }
})();

async function initSanPhamPage() {
    console.log('initSanPhamPage called');
    // Đảm bảo badge giỏ hàng cập nhật nếu có hàm toàn cục
    if (typeof updateCartCount === 'function') {
        updateCartCount();
    }

    await loadFavoriteIds();

    // 1) Tải sản phẩm từ JSON (nếu có)
    await loadProductsFromJson();

    // Đồng bộ data-attributes hiện có (cho các item vốn đã tồn tại trong HTML)
    syncProductDataAttributes();

    // Thiết lập tương tác sản phẩm giống Index nếu chưa có (sau khi có thể đã nhân bản sản phẩm)
    // KHÔNG gọi setupProductInteractions vì sản phẩm đã có link, chỉ cần hover effects
    const items = document.querySelectorAll('.product-item');
    items.forEach(item => {
        // Skip if already processed
        if (item.dataset.sanphamHoverSetup === 'true') return;
        item.dataset.sanphamHoverSetup = 'true';
        
        item.addEventListener('mouseenter', () => item.style.transform = 'translateY(-6px)');
        item.addEventListener('mouseleave', () => item.style.transform = '');
    });

    // KHÔNG gọi lại setupSearchFunctionality để tránh gắn trùng handler
    // scripts.js đã tự khởi tạo qua initializeWebsite()
    
    // Khởi tạo bộ lọc sản phẩm (sau khi sản phẩm đã được load)
    // initProductFilter() sẽ được gọi lại sau khi loadProductsFromJson() hoàn thành

    refreshFavoriteButtons();
}

// ========================= */
// Product Filter Logic       */
// ========================= */

let allProducts = [];
let filteredProducts = [];
let currentPage = 1;
let itemsPerPage = 20;
let totalPages = 1;

function initProductFilter() {
    // Lấy tất cả sản phẩm từ DOM (chỉ lấy những sản phẩm đã được render từ API - đã được filter active)
    allProducts = Array.from(document.querySelectorAll('.product-item'));
    // Đảm bảo chỉ lấy sản phẩm có data-id (sản phẩm từ database)
    allProducts = allProducts.filter(item => item.getAttribute('data-id'));
    filteredProducts = [...allProducts];
    
    // Gắn event listeners cho các select như giao diện ban đầu
    const categoryFilter = document.getElementById('categoryFilter');
    const priceFilter = document.getElementById('priceFilter');
    const sortFilter = document.getElementById('sortFilter');
    const resetFilter = document.getElementById('resetFilter');

    if (categoryFilter) categoryFilter.addEventListener('change', applyFilters);
    if (priceFilter) priceFilter.addEventListener('change', applyFilters);
    if (sortFilter) sortFilter.addEventListener('change', applySorting);
    if (resetFilter) {
        resetFilter.addEventListener('click', resetAllFilters);
    }
    
    // Khởi tạo pagination
    initPagination();
    
    // Cập nhật hiển thị ban đầu
    updateDisplay();
}

// (Loại bỏ dropdown custom để tránh tự xổ & chặn click)

function applyFilters() {
    const categoryValue = document.getElementById('categoryFilter')?.value || '';
    const priceValue = document.getElementById('priceFilter')?.value || '';
    
    filteredProducts = allProducts.filter(product => {
        const productCategory = product.getAttribute('data-category') || '';
        const productPrice = getProductPrice(product);
        
        // Lọc theo danh mục
        if (categoryValue && productCategory !== categoryValue) {
            return false;
        }
        
        // Lọc theo giá
        if (priceValue) {
            const [minPrice, maxPrice] = priceValue.split('-').map(Number);
            if (productPrice < minPrice || productPrice > maxPrice) {
                return false;
            }
        }
        
        return true;
    });
    
    // Áp dụng sắp xếp hiện tại và reset về trang 1
    currentPage = 1;
    applySorting();
    updateDisplay();
}

function applySorting() {
    const sortValue = document.getElementById('sortFilter')?.value || 'default';
    
    if (sortValue === 'default') {
        // Giữ thứ tự ban đầu
        return;
    }
    
    filteredProducts.sort((a, b) => {
        const aPrice = getProductPrice(a);
        const bPrice = getProductPrice(b);
        const aName = getProductName(a).toLowerCase();
        const bName = getProductName(b).toLowerCase();
        
        switch (sortValue) {
            case 'price-low':
                return aPrice - bPrice;
            case 'price-high':
                return bPrice - aPrice;
            case 'name-asc':
                return aName.localeCompare(bName);
            case 'name-desc':
                return bName.localeCompare(aName);
            default:
                return 0;
        }
    });
    
    updateDisplay();
}

// ========================= */
// Pagination Logic           */
// ========================= */

function initPagination() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => goToPage(currentPage - 1));
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => goToPage(currentPage + 1));
    }
    
    calculateTotalPages();
    updatePaginationUI();
}

function calculateTotalPages() {
    totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    if (totalPages === 0) totalPages = 1;
}

function goToPage(page) {
    if (page < 1 || page > totalPages) return;
    
    // Hiệu ứng chuyển trang
    const productsGrid = document.querySelector('.products-grid');
    if (productsGrid) {
        productsGrid.classList.add('page-transition');
    }
    
    setTimeout(() => {
        currentPage = page;
        updateDisplay();
        
        // Scroll to top of products
        const productsSection = document.querySelector('.products-section');
        if (productsSection) {
            productsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, 200);
}

function updatePaginationUI() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const paginationNumbers = document.getElementById('paginationNumbers');
    
    // Update prev/next buttons
    if (prevBtn) {
        prevBtn.disabled = currentPage === 1;
    }
    if (nextBtn) {
        nextBtn.disabled = currentPage === totalPages;
    }
    
    // Generate page numbers
    if (paginationNumbers) {
        paginationNumbers.innerHTML = '';
        
        const maxVisiblePages = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
        
        if (endPage - startPage < maxVisiblePages - 1) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            const pageBtn = document.createElement('button');
            pageBtn.className = `page-number ${i === currentPage ? 'active' : ''}`;
            pageBtn.textContent = i;
            pageBtn.addEventListener('click', () => goToPage(i));
            paginationNumbers.appendChild(pageBtn);
        }
    }
}

function updateProductsDisplay() {
    const productsGrid = document.querySelector('.products-grid');
    if (!productsGrid) return;
    
    // Ẩn tất cả sản phẩm
    allProducts.forEach(product => {
        product.style.display = 'none';
        product.classList.remove('fade-in');
    });
    
    // Tính toán sản phẩm cho trang hiện tại
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentPageProducts = filteredProducts.slice(startIndex, endIndex);
    
    // Hiển thị sản phẩm của trang hiện tại với hiệu ứng
    currentPageProducts.forEach((product, index) => {
        product.style.display = 'block';
        setTimeout(() => {
            product.classList.add('fade-in');
        }, index * 50); // Stagger animation
    });
    
    // Remove transition class after animation
    setTimeout(() => {
        productsGrid.classList.remove('page-transition');
        productsGrid.classList.add('show');
    }, 300);
}

function updateProductsCount() {
    const productsCount = document.getElementById('productsCount');
    const paginationInfo = document.getElementById('paginationInfo');
    
    const totalCount = filteredProducts.length;
    const startIndex = (currentPage - 1) * itemsPerPage + 1;
    const endIndex = Math.min(currentPage * itemsPerPage, totalCount);
    
    if (productsCount) {
        productsCount.textContent = `Hiển thị ${totalCount} sản phẩm`;
    }
    
    if (paginationInfo) {
        paginationInfo.textContent = `Hiển thị ${startIndex}-${endIndex} của ${totalCount} sản phẩm`;
    }
}

function updateDisplay() {
    calculateTotalPages();
    updateProductsDisplay();
    updateProductsCount();
    updatePaginationUI();
}

// ========================= */
// Helpers                   */
// ========================= */

// Lấy giá sản phẩm: ưu tiên data-price, nếu thiếu sẽ đọc từ text .product-price (vd: "1,300,000₫")
function getProductPrice(product) {
    const dataPrice = product.getAttribute('data-price');
    if (dataPrice && !isNaN(parseInt(dataPrice))) {
        return parseInt(dataPrice);
    }
    const priceEl = product.querySelector('.product-price');
    if (!priceEl) return 0;
    const digits = priceEl.textContent.replace(/[^0-9]/g, '');
    return digits ? parseInt(digits, 10) : 0;
}

// Lấy tên sản phẩm: ưu tiên data-name, nếu thiếu sẽ đọc từ .product-name
function getProductName(product) {
    const dataName = product.getAttribute('data-name');
    if (dataName) return dataName;
    const nameEl = product.querySelector('.product-name');
    return nameEl ? nameEl.textContent.trim() : '';
}

// Đồng bộ data-* cho tất cả product-item dựa trên nội dung hiển thị
function syncProductDataAttributes() {
    const items = document.querySelectorAll('.product-item');
    items.forEach((item, index) => {
        // name
        if (!item.getAttribute('data-name')) {
            const nameText = getProductName(item);
            if (nameText) item.setAttribute('data-name', nameText);
        }

        // price
        if (!item.getAttribute('data-price')) {
            const price = getProductPrice(item);
            item.setAttribute('data-price', String(price));
        }

        // category
        if (!item.getAttribute('data-category')) {
            const name = getProductName(item).toLowerCase();
            let category = '';
            if (/jeans|pants|cargo|short/.test(name)) category = 'quần';
            else if (/skirt|dress/.test(name)) category = 'váy';
            else if (/hoodie|shirt|tee|jacket|sweater/.test(name)) category = 'áo';
            else if (/sneakers|boots/.test(name)) category = 'giày';
            else if (/cap|bag|beanie/.test(name)) category = 'phụ kiện';
            if (category) item.setAttribute('data-category', category);
        }
    });
}

// Đảm bảo đủ số lượng sản phẩm (nhân bản hợp lệ nếu thiếu)
function ensureMinimumProducts(targetCount) {
    let items = Array.from(document.querySelectorAll('.product-item'));
    if (items.length >= targetCount) return;

    const productsGrid = document.querySelector('.products-grid');
    if (!productsGrid) return;

    let counter = items.length;
    let i = 0;
    while (counter < targetCount) {
        const srcItem = items[i % items.length];
        const clone = srcItem.cloneNode(true);

        // Cập nhật tên/giá/thuộc tính để phân biệt
        const baseName = getProductName(srcItem);
        const newIndex = counter + 1; // 1-based
        const nameEl = clone.querySelector('.product-name');
        const priceEl = clone.querySelector('.product-price');

        const basePrice = getProductPrice(srcItem);
        // Biến thiên nhẹ giá ±0..9% để đa dạng
        const variance = (newIndex % 10) / 100;
        const newPrice = Math.max(100000, Math.round(basePrice * (1 + (newIndex % 2 === 0 ? variance : -variance))));

        if (nameEl) nameEl.textContent = `${baseName} (${newIndex})`;
        if (priceEl) priceEl.textContent = formatCurrencyVND(newPrice);

        // set data-*
        clone.setAttribute('data-name', `${baseName} (${newIndex})`);
        clone.setAttribute('data-price', String(newPrice));
        const cat = srcItem.getAttribute('data-category') || inferCategoryFromName(baseName);
        if (cat) clone.setAttribute('data-category', cat);

        productsGrid.appendChild(clone);
        counter++;
        i++;
    }
}

function inferCategoryFromName(name) {
    const n = (name || '').toLowerCase();
    if (/jeans|pants|cargo|short/.test(n)) return 'quần';
    if (/skirt|dress/.test(n)) return 'váy';
    if (/hoodie|shirt|tee|jacket|sweater/.test(n)) return 'áo';
    if (/sneakers|boots/.test(n)) return 'giày';
    if (/cap|bag|beanie/.test(n)) return 'phụ kiện';
    return '';
}

function formatCurrencyVND(value) {
    try {
        return new Intl.NumberFormat('vi-VN').format(value) + '₫';
    } catch (e) {
        return String(value) + '₫';
    }
}

// ========================= */
// Load from JSON            */
// ========================= */

function normalizeCategoryLabel(category) {
    if (!category) return '';
    const value = category.toString().trim().toLowerCase();
    if (value.includes('áo') || value.includes('ao')) return 'áo';
    if (value.includes('quần') || value.includes('quan')) return 'quần';
    if (value.includes('váy') || value.includes('vay')) return 'váy';
    if (value.includes('phụ kiện') || value.includes('phu kien') || value.includes('phukien')) return 'phụ kiện';
    if (value.includes('giày') || value.includes('giay')) return 'giày';
    return value;
}

async function loadProductsFromJson() {
    const grid = document.querySelector('.products-grid');
    if (!grid) return;

    try {
        // Load products from SQL database via API (thêm timestamp để tránh cache)
        const timestamp = new Date().getTime();
        const res = await fetch(`/Home/GetAllProducts?t=${timestamp}`, { 
            cache: 'no-store',
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
            }
        });
        if (!res.ok) {
            console.warn('Không thể tải sản phẩm từ database, fallback về JSON');
            await loadProductsFromJsonFallback();
            return;
        }
        const data = await res.json();
        const items = Array.isArray(data.products) ? data.products : [];

        // Filter chỉ lấy sản phẩm active (đảm bảo an toàn)
        const activeItems = items.filter(p => p.active !== false);

        // Nếu có dữ liệu từ SQL, render lại grid
        if (activeItems.length > 0) {
            console.log('Rendering', activeItems.length, 'active products from SQL');
            grid.innerHTML = '';
            activeItems.forEach(p => {
                const item = document.createElement('div');
                item.className = 'product-item';
                if (p.id != null) item.setAttribute('data-id', String(p.id));
                const normalizedCategory = normalizeCategoryLabel(p.category);
                if (normalizedCategory) {
                    item.setAttribute('data-category', normalizedCategory);
                    if (p.category) item.setAttribute('data-category-raw', p.category);
                } else if (p.category) {
                    item.setAttribute('data-category', p.category.toString().trim().toLowerCase());
                }
                const basePrice = typeof p.price === 'number' ? p.price : parseInt(p.price || 0, 10) || 0;
                const finalPrice = typeof p.finalPrice === 'number' ? p.finalPrice : basePrice;
                const isOnSale = !!p.isOnSale && finalPrice < basePrice;
                const discountPercent = isOnSale
                    ? (typeof p.discountPercent === 'number'
                        ? Math.max(1, Math.round(p.discountPercent))
                        : (basePrice > 0 ? Math.max(1, Math.round((1 - (finalPrice / basePrice)) * 100)) : 0))
                    : null;

                if (finalPrice != null) {
                    item.setAttribute('data-price', String(finalPrice));
                }
                if (p.name) item.setAttribute('data-name', p.name);
                if (isOnSale) {
                    item.classList.add('on-sale');
                }

                const href = `/Home/ChiTietSanPham?id=${encodeURIComponent(p.id)}`;
                item.innerHTML = `
                    <a class="product-link" href="${href}">
                        <div class="product-image">
                            <img src="${p.image || ''}" alt="${p.name || ''}" />
                            ${isOnSale ? `<span class="sale-product-badge">-${discountPercent}%</span>` : ''}
                        </div>
                        <div class="product-info">
                            <h3 class="product-name">${p.name || ''}</h3>
                            <div class="product-price">
                                <span class="price-current">${formatCurrencyVND(finalPrice)}</span>
                                ${isOnSale ? `<span class="price-old">${formatCurrencyVND(basePrice)}</span>` : ''}
                            </div>
                        </div>
                    </a>
                `;
                // add favorite btn overlay
                attachFavoriteButton(item, p.id);
                grid.appendChild(item);
            });
            
            // Sau khi render xong, cập nhật lại filter và khởi tạo filter
            setTimeout(() => {
                allProducts = Array.from(document.querySelectorAll('.product-item'));
                filteredProducts = [...allProducts];
                // Khởi tạo filter nếu chưa được khởi tạo
                if (!window.productFilterInitialized) {
                    initProductFilter();
                    window.productFilterInitialized = true;
                } else {
                    updateDisplay();
                }
            }, 100);
        } else {
            // Nếu không có sản phẩm active, xóa hết grid
            grid.innerHTML = '<div style="text-align: center; padding: 40px; color: #666;">Không có sản phẩm nào.</div>';
        }
    } catch (err) {
        console.warn('Không thể tải sản phẩm từ database:', err);
        await loadProductsFromJsonFallback();
    }
}

async function loadProductsFromJsonFallback() {
    const grid = document.querySelector('.products-grid');
    if (!grid) return;

    try {
        const res = await fetch('/Content/data/products.json', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const items = Array.isArray(data.products) ? data.products : [];

        // Nếu JSON có dữ liệu, render lại grid từ JSON
        if (items.length > 0) {
            grid.innerHTML = '';
            items.forEach(p => {
                const item = document.createElement('div');
                item.className = 'product-item';
                if (p.id != null) item.setAttribute('data-id', String(p.id));
                const normalizedCategory = normalizeCategoryLabel(p.category);
                if (normalizedCategory) {
                    item.setAttribute('data-category', normalizedCategory);
                    if (p.category) item.setAttribute('data-category-raw', p.category);
                } else if (p.category) {
                    item.setAttribute('data-category', p.category.toString().trim().toLowerCase());
                }
                const basePrice = typeof p.price === 'number' ? p.price : parseInt(p.price || 0, 10) || 0;
                const finalPrice = typeof p.finalPrice === 'number' ? p.finalPrice : basePrice;
                const isOnSale = !!p.isOnSale && finalPrice < basePrice;
                const discountPercent = isOnSale
                    ? (typeof p.discountPercent === 'number'
                        ? Math.max(1, Math.round(p.discountPercent))
                        : (basePrice > 0 ? Math.max(1, Math.round((1 - (finalPrice / basePrice)) * 100)) : 0))
                    : null;

                if (finalPrice != null) {
                    item.setAttribute('data-price', String(finalPrice));
                }
                if (p.name) item.setAttribute('data-name', p.name);
                if (isOnSale) {
                    item.classList.add('on-sale');
                }

                const href = `/Home/ChiTietSanPham?id=${encodeURIComponent(p.id)}`;
                item.innerHTML = `
                    <a class="product-link" href="${href}">
                        <div class="product-image">
                            <img src="${p.image || ''}" alt="${p.name || ''}" />
                            ${isOnSale ? `<span class="sale-product-badge">-${discountPercent}%</span>` : ''}
                        </div>
                        <div class="product-info">
                            <h3 class="product-name">${p.name || ''}</h3>
                            <div class="product-price">
                                <span class="price-current">${formatCurrencyVND(finalPrice)}</span>
                                ${isOnSale ? `<span class="price-old">${formatCurrencyVND(basePrice)}</span>` : ''}
                            </div>
                        </div>
                    </a>
                `;
                attachFavoriteButton(item, p.id);
                grid.appendChild(item);
            });
        }
    } catch (err) {
        console.warn('Không thể tải products.json:', err);
    }
}

function resetAllFilters() {
    // Reset tất cả dropdown về giá trị mặc định
    const categoryFilter = document.getElementById('categoryFilter');
    const priceFilter = document.getElementById('priceFilter');
    const sortFilter = document.getElementById('sortFilter');
    
    if (categoryFilter) categoryFilter.value = '';
    if (priceFilter) priceFilter.value = '';
    if (sortFilter) sortFilter.value = 'default';
    
    // Reset danh sách sản phẩm và về trang 1
    filteredProducts = [...allProducts];
    currentPage = 1;
    
    // Cập nhật hiển thị
    updateDisplay();
    
    // Hiệu ứng reset
    const resetBtn = document.getElementById('resetFilter');
    if (resetBtn) {
        resetBtn.style.transform = 'scale(0.95)';
        setTimeout(() => {
            resetBtn.style.transform = 'scale(1)';
        }, 150);
    }
}

// ========================= */
// Favorites                 */
// ========================= */

let favoriteIds = new Set();

async function loadFavoriteIds() {
    try {
        const r = await fetch('/Home/GetUserFavoriteIds', { cache: 'no-store', credentials: 'same-origin' });
        const d = await r.json();
        if (d && d.success && Array.isArray(d.ids)) {
            favoriteIds = new Set(d.ids.map(Number));
        } else if (d && d.message) {
            favoriteIds = new Set();
        }
    } catch(e) { /* ignore */ }
}

function attachFavoriteButton(cardEl, productId) {
    if (!cardEl || cardEl.querySelector('.favorite-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'favorite-btn';
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"></path></svg>';
    btn.style.zIndex = '2';
    if (favoriteIds.has(Number(productId))) btn.classList.add('active');
    btn.addEventListener('click', async (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        // Validate productId trước khi gửi request
        const pid = parseInt(productId, 10);
        if (!pid || pid <= 0) {
            console.warn('[Favorite] productId không hợp lệ:', productId);
            return;
        }
        try {
            const res = await fetch('/Home/ToggleFavorite', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: `productId=${encodeURIComponent(pid)}`
            });
            const data = await res.json();
            if (data && data.success) {
                if (data.favorited) {
                    favoriteIds.add(pid);
                    btn.classList.add('active');
                } else {
                    favoriteIds.delete(pid);
                    btn.classList.remove('active');
                }
            } else {
                // Nếu chưa đăng nhập -> redirect
                if (data && data.message && data.message.indexOf('đăng nhập') >= 0) {
                    window.location.href = '/Home/DangNhap';
                }
                // Lỗi khác -> im lặng (không alert)
            }
        } catch(e) { console.error('ToggleFavorite error', e); }
    });
    cardEl.appendChild(btn);
}

function refreshFavoriteButtons() {
    document.querySelectorAll('.product-item').forEach(el => {
        const id = el.getAttribute('data-id');
        if (!id) return;
        attachFavoriteButton(el, id);
        const btn = el.querySelector('.favorite-btn');
        if (!btn) return;
        if (favoriteIds.has(Number(id))) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

