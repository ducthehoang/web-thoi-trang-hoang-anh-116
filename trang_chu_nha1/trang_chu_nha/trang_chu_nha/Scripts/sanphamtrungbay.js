// SanPhamTrungBay.js - Cart page with real database integration
(function initSanPhamTrungBay() {
  'use strict';

  // Show notification function
  function showNotification(message, type = 'info') {
    // Remove existing notification
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
      existingNotification.remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">&times;</button>
      </div>
    `;
    
    // Add styles
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 10000;
      background: ${type === 'success' ? '#d4edda' : type === 'error' ? '#f8d7da' : '#d1ecf1'};
      color: ${type === 'success' ? '#155724' : type === 'error' ? '#721c24' : '#0c5460'};
      border: 1px solid ${type === 'success' ? '#c3e6cb' : type === 'error' ? '#f5c6cb' : '#bee5eb'};
      border-radius: 8px;
      padding: 15px 20px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      max-width: 400px;
      animation: slideInRight 0.3s ease-out;
    `;
    
    // Add animation styles
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
      .notification-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .notification-message {
        flex: 1;
        font-weight: 500;
      }
      .notification-close {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        margin-left: 10px;
        color: inherit;
        opacity: 0.7;
      }
      .notification-close:hover {
        opacity: 1;
      }
    `;
    document.head.appendChild(style);
    
    // Add to page
    document.body.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 5000);
  }

  // Make showNotification available globally
  window.showNotification = showNotification;

  function formatCurrency(n) {
    try { 
      return (n || 0).toLocaleString('vi-VN') + '₫'; 
    } catch(e) { 
      return (n || 0) + '₫'; 
    }
  }

  function loadCartFromDB() {
    return fetch('/Home/GetCart')
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          return data.items || [];
        } else {
          console.error('Error loading cart:', data.message);
          return [];
        }
      })
      .catch(error => {
        console.error('Error loading cart:', error);
        return [];
      });
  }

  function renderCart(items) {
    const container = document.getElementById('spList');
    if (!container) return;

    container.innerHTML = '';

    let subtotal = 0;

    items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'list-row';
      row.innerHTML = `
        <div class="row-left">
          <input type="checkbox" class="item-select" data-id="${item.id}" checked />
          <img class="row-image" src="${item.image}" alt="${item.name}" />
          <div class="row-info">
            <div class="row-name">${item.name}</div>
            <div class="row-size">Size: ${item.size || 'M'}</div>
            <button class="row-remove" data-id="${item.id}">XÓA</button>
          </div>
        </div>
        <div class="row-qty">
          <button class="qty-btn" data-action="dec" data-id="${item.id}">-</button>
          <span class="qty" data-id="${item.id}">${item.quantity || 1}</span>
          <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
      </div>
        <div class="row-price">Giá: ${formatCurrency(item.price)}</div>
      `;
      container.appendChild(row);
      subtotal += (Number(item.lineTotal) || 0);
    });

    // Update totals (only selected items)
    updateTotalsForSelection(items);
    wireRowButtons(items);
  }

  function updateTotals(subtotal) {
    const sumSubtotal = document.getElementById('sumSubtotal');
    const sumShipping = document.getElementById('sumShipping');
    const sumTotal = document.getElementById('sumTotal');
    const shipping = subtotal > 0 ? 50000 : 0;
    
    if (sumSubtotal) sumSubtotal.textContent = formatCurrency(subtotal);
    if (sumShipping) sumShipping.textContent = formatCurrency(shipping);
    if (sumTotal) sumTotal.textContent = formatCurrency(subtotal + shipping);
  }

  // Tính tổng theo các sản phẩm đang được chọn trong giỏ
  function updateTotalsForSelection(items) {
    const container = document.getElementById('spList');
    if (!container) return;

    const selectedIds = Array.from(container.querySelectorAll('.item-select'))
      .filter(cb => cb.checked)
      .map(cb => cb.getAttribute('data-id'));

    let subtotal = 0;
    items.forEach(item => {
      if (selectedIds.includes(String(item.id))) {
        subtotal += (Number(item.lineTotal) || (Number(item.price) || 0) * (Number(item.quantity) || 1));
      }
    });

    updateTotals(subtotal);

    // Đồng bộ số lượng lên icon giỏ hàng (chỉ tính số dòng sản phẩm)
    const totalItems = Array.isArray(items) ? items.length : 0;
    const headerCount = document.getElementById('cartCount');
    if (headerCount) {
      headerCount.textContent = totalItems;
    }
  }

  function wireRowButtons(items) {
    const container = document.getElementById('spList');
    if (!container) return;

    // Remove buttons
    container.querySelectorAll('.row-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const cartItemId = btn.getAttribute('data-id');
        removeFromCart(cartItemId);
      });
    });

    // Quantity buttons
    container.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cartItemId = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-action');
        updateQuantity(cartItemId, action, items);
      });
    });

    // Checkbox chọn sản phẩm
    container.querySelectorAll('.item-select').forEach(cb => {
      cb.addEventListener('change', () => {
        updateTotalsForSelection(items);
      });
    });

    // Checkout button
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', () => {
        const selectedIds = Array.from(container.querySelectorAll('.item-select'))
          .filter(cb => cb.checked)
          .map(cb => cb.getAttribute('data-id'));
        if (selectedIds.length === 0) {
          showNotification('Vui lòng chọn sản phẩm để thanh toán', 'error');
          return;
        }
        const idsParam = encodeURIComponent(selectedIds.join(','));
        window.location.href = `/Home/Checkout?fromCart=true&selected=${idsParam}`;
      });
    }
  }

  function removeFromCart(cartItemId) {
    fetch('/Home/RemoveFromCart', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `cartItemId=${cartItemId}`
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showNotification(data.message || 'Đã xóa khỏi giỏ hàng', 'success');
        refreshCart();
      } else {
        showNotification(data.message || 'Có lỗi xảy ra', 'error');
      }
    })
    .catch(error => {
      console.error('Error removing from cart:', error);
      showNotification('Có lỗi xảy ra', 'error');
    });
  }

  function updateQuantity(cartItemId, action, items) {
    const item = items.find(i => i.id == cartItemId);
    if (!item) return;

    let newQuantity = item.quantity || 1;
    if (action === 'inc') newQuantity += 1;
    if (action === 'dec') newQuantity = Math.max(1, newQuantity - 1);

    fetch('/Home/UpdateCartItem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `cartItemId=${encodeURIComponent(cartItemId)}&quantity=${encodeURIComponent(newQuantity)}`
    })
    .then(r => r.json())
    .then(data => {
      if (data.success) refreshCart();
      else showNotification(data.message || 'Không cập nhật được số lượng', 'error');
    })
    .catch(() => showNotification('Có lỗi xảy ra', 'error'));
  }

  function refreshCart() {
    loadCartFromDB().then(items => {
      renderCart(items);
    });
  }

  // Scroll to top functionality
  function setupScrollToTop() {
    const scrollBtn = document.getElementById('scrollToTop');
    if (!scrollBtn) return;

    window.addEventListener('scroll', () => {
      if (window.scrollY > 300) {
        scrollBtn.style.display = 'block';
      } else {
        scrollBtn.style.display = 'none';
      }
    });

    scrollBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Initialize page
  function init() {
    refreshCart();
    setupScrollToTop();
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();

// Header/Search behaviors for pages reusing the toolbar
(function initHeaderToolbar() {
  'use strict';

  function setupSearch() {
    const searchIcon = document.getElementById('searchIcon');
    const searchContainer = document.getElementById('searchContainer');
    const searchInput = document.getElementById('searchInput');
    const searchClose = document.getElementById('searchClose');

    if (!searchIcon || !searchContainer) return;

    // Avoid duplicate bindings by checking a flag
    if (searchIcon.dataset.bound === 'true') return;
    searchIcon.dataset.bound = 'true';

    searchIcon.addEventListener('click', function (e) {
      e.stopPropagation();
      if (searchContainer.classList.contains('active')) {
        closeSearch();
      } else {
        openSearch();
      }
    });

    searchContainer.addEventListener('click', function (e) { e.stopPropagation(); });

    if (searchClose) {
      searchClose.addEventListener('click', function (e) {
        e.stopPropagation();
        closeSearch();
      });
    }

    document.addEventListener('click', function (e) {
      if (!searchContainer.contains(e.target) && !searchIcon.contains(e.target)) {
        closeSearch();
      }
    });

    function openSearch() {
      searchIcon.classList.add('active');
      searchContainer.classList.add('active');
      setTimeout(() => searchInput && searchInput.focus(), 300);
    }

    function closeSearch() {
      searchIcon.classList.remove('active');
      searchContainer.classList.remove('active');
      if (searchInput) searchInput.blur();
    }
  }

  function wireHeaderLinks() {
    const logo = document.querySelector('.logo');
    if (logo && logo.tagName === 'A') {
      logo.setAttribute('href', '/Home/Index');
    }
    const links = document.querySelectorAll('.nav-menu a');
    links.forEach(a => {
      const text = (a.textContent || '').trim().toUpperCase();
      if (text === 'HOME') a.setAttribute('href', '/Home/Index');
      if (text === 'SHOP') a.setAttribute('href', '/Home/SanPham');
      if (text === 'ABOUT US') a.setAttribute('href', '/Home/AboutUs');
      // Keep NEW, SALE OFF, FEEDBACK as hash or existing
    });
  }

  function init() {
    setupSearch();
    wireHeaderLinks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

// Product detail page functionality
(function initProductDetail() {
  'use strict';

  function loadProductData() {
    try {
      const productData = JSON.parse(localStorage.getItem('current_product') || '{}');
      if (productData.name) {
        document.getElementById('productName').textContent = productData.name;
        document.getElementById('productPrice').textContent = productData.priceText || '0₫';
        const img = document.getElementById('productImage');
        if (img && productData.image) {
          img.src = productData.image;
          img.alt = productData.name;
        }
      }
    } catch(e) {
      console.warn('Cannot load product data', e);
    }
  }

  function setupQuantityControls() {
    const decreaseBtn = document.getElementById('decreaseQty');
    const increaseBtn = document.getElementById('increaseQty');
    const quantitySpan = document.getElementById('quantity');

    if (decreaseBtn && increaseBtn && quantitySpan) {
      decreaseBtn.addEventListener('click', () => {
        const current = parseInt(quantitySpan.textContent) || 1;
        if (current > 1) {
          quantitySpan.textContent = current - 1;
        }
      });

      increaseBtn.addEventListener('click', () => {
        const current = parseInt(quantitySpan.textContent) || 1;
        quantitySpan.textContent = current + 1;
      });
    }
  }

  function setupAddToCart() {
    const addToCartBtn = document.getElementById('addToCartBtn');
    const buyNowBtn = document.getElementById('buyNowBtn');

    if (addToCartBtn) {
      addToCartBtn.addEventListener('click', () => {
        try {
          const productData = JSON.parse(localStorage.getItem('current_product') || '{}');
          const quantity = parseInt(document.getElementById('quantity').textContent) || 1;
          const size = document.getElementById('sizeSelect').value || 'M';

          const cartItem = {
            id: productData.id || productData.name,
            name: productData.name,
            priceText: productData.priceText,
            price: productData.price || 0,
            image: productData.image,
            quantity: quantity,
            size: size
          };

          const key = 'sanpham_trungbay_items';
          const current = JSON.parse(localStorage.getItem(key) || '[]');
          const existingIndex = current.findIndex(p => p.id === cartItem.id && p.size === cartItem.size);
          
          if (existingIndex >= 0) {
            current[existingIndex].quantity += quantity;
          } else {
            current.push(cartItem);
          }
          
          localStorage.setItem(key, JSON.stringify(current));
          showNotification('Đã thêm vào giỏ hàng!', 'success');
        } catch(e) {
          console.warn('Cannot add to cart', e);
          showNotification('Lỗi khi thêm vào giỏ hàng', 'error');
        }
      });
    }

    if (buyNowBtn) {
      buyNowBtn.addEventListener('click', () => {
        // Add to cart first, then redirect to cart
        if (addToCartBtn) addToCartBtn.click();
        setTimeout(() => {
          window.location.href = '/Home/SanPhamTrungBay';
        }, 100);
      });
    }
  }

  function init() {
    loadProductData();
    setupQuantityControls();
    setupAddToCart();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

(function sanPhamTrungBay() {
  'use strict';

  // Legacy client-side cart logic (disabled)
  return;

  const STORAGE_KEY = 'sanpham_trungbay_items';

  function formatCurrency(n) {
    try { return (n || 0).toLocaleString('vi-VN') + '₫'; } catch(e) { return n + '₫'; }
  }

  function loadItems() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch(e) { return []; }
  }
  function saveItems(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items || []));
  }

  function render() {
    const container = document.getElementById('spList');
    if (!container) return;
    const items = loadItems();
    container.innerHTML = '';

    let subtotal = 0;

    items.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'list-row';
      row.innerHTML = `
        <div class="row-left">
          <img class="row-image" src="${p.image}" alt="${p.name}" />
          <div class="row-info">
            <div class="row-name">${p.name}</div>
            <div class="row-size">Size: ${p.size || 'M'}</div>
            <button class="row-remove" data-id="${p.id}">XÓA</button>
          </div>
        </div>
        <div class="row-qty">
          <button class="qty-btn" data-action="dec" data-id="${p.id}">-</button>
          <span class="qty" data-id="${p.id}">${p.quantity || 1}</span>
          <button class="qty-btn" data-action="inc" data-id="${p.id}">+</button>
        </div>
        <div class="row-price">Giá: ${formatCurrency(p.price)}</div>
      `;
      container.appendChild(row);
      subtotal += (Number(p.price) || 0) * (p.quantity || 1);
    });

    // Totals
    const sumSubtotal = document.getElementById('sumSubtotal');
    const sumShipping = document.getElementById('sumShipping');
    const sumTotal = document.getElementById('sumTotal');
    const shipping = subtotal > 0 ? 50000 : 0;
    if (sumSubtotal) sumSubtotal.textContent = formatCurrency(subtotal);
    if (sumShipping) sumShipping.textContent = formatCurrency(shipping);
    if (sumTotal) sumTotal.textContent = formatCurrency(subtotal + shipping);

    wireRowButtons();
  }

  function wireRowButtons() {
    const container = document.getElementById('spList');
    if (!container) return;
    container.querySelectorAll('.row-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const items = loadItems().filter(p => String(p.id) !== String(id));
        saveItems(items);
        render();
      });
    });
    container.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-action');
        const items = loadItems();
        const idx = items.findIndex(p => String(p.id) === String(id));
        if (idx >= 0) {
          const current = items[idx];
          if (action === 'inc') current.quantity = (current.quantity || 1) + 1;
          if (action === 'dec') current.quantity = Math.max(1, (current.quantity || 1) - 1);
          items[idx] = current;
          saveItems(items);
          render();
        }
      });
    });
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', () => {
        showNotification('Đặt hàng thành công!', 'success');
        // Optionally clear cart
        // localStorage.removeItem(STORAGE_KEY);
      });
    }
  }

  function init() {
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
