document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('saleGrid');
    const status = document.getElementById('saleStatus');
    const count = document.getElementById('saleCount');
    const bestDiscount = document.getElementById('bestDiscount');
    const limitedUnits = document.getElementById('limitedUnits');
    const filterButtons = document.querySelectorAll('.sale-filter__button');
    let saleProducts = [];
    let currentFilter = 'all';

    function formatCurrency(value) {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0);
    }

    function renderProducts(filter = 'all') {
        if (!grid) return;
        grid.innerHTML = '';
        grid.classList.add('products-grid');

        const filtered = filter === 'all'
            ? saleProducts
            : saleProducts.filter(p => (p.category || '').toLowerCase().includes(filter));

        if (filtered.length === 0) {
            grid.innerHTML = '<div class="sale-empty">Hiện chưa có sản phẩm nào trong danh mục này.</div>';
            return;
        }

        filtered.forEach(product => {
            const card = document.createElement('article');
            card.className = 'product-item sale-product';
            card.setAttribute('data-id', product.id || '');
            card.setAttribute('data-category', (product.category || '').toLowerCase());
            card.innerHTML = `
                <a class="product-link" href="${buildProductLink(product.id)}">
                    <div class="product-image">
                        <img src="${product.image || '/Content/image/barr2.png'}" alt="${product.name}" />
                        <span class="sale-product-badge">-${product.discountPercent || 0}%</span>
                    </div>
                    <div class="product-info">
                        <p class="product-category">${product.category || 'Sản phẩm 4EVER'}</p>
                        <h3 class="product-name">${product.name}</h3>
                        <div class="product-price">
                            <span class="price-current">${formatCurrency(product.finalPrice)}</span>
                            <span class="price-old">${formatCurrency(product.price)}</span>
                        </div>
                    </div>
                </a>
            `;
            grid.appendChild(card);
        });
    }

    function buildProductLink(productId) {
        return `/Home/ChiTietSanPham?id=${productId}`;
    }

    function updateHeroStats() {
        if (count) count.textContent = saleProducts.length;
        if (bestDiscount) {
            const maxDiscount = saleProducts.reduce((max, item) => Math.max(max, item.discountPercent || 0), 0);
            bestDiscount.textContent = `${maxDiscount}%`;
        }
        if (limitedUnits) {
            limitedUnits.textContent = saleProducts.length > 0 ? 'Còn hàng' : 'Hết hàng';
        }
    }

    function setActiveFilter(button) {
        filterButtons.forEach(btn => btn.classList.remove('active'));
        if (button) button.classList.add('active');
    }

    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            currentFilter = button.getAttribute('data-filter') || 'all';
            setActiveFilter(button);
            renderProducts(currentFilter);
        });
    });

    fetch('/Home/GetSaleOffProducts')
        .then(res => res.json())
        .then(data => {
            if (!data.success) {
                throw new Error(data.message || 'Không thể tải danh sách Sale Off');
            }
            saleProducts = data.products || [];
            if (status) status.textContent = saleProducts.length > 0 ? 'Đã cập nhật ưu đãi' : 'Chưa có ưu đãi nào';
            updateHeroStats();
            renderProducts(currentFilter);
        })
        .catch(err => {
            console.error(err);
            if (status) status.textContent = 'Không thể tải dữ liệu, vui lòng thử lại.';
            if (grid) {
                grid.innerHTML = '<div class="sale-empty">Hiện chưa thể tải thông tin ưu đãi. Bạn vui lòng quay lại sau.</div>';
            }
        });
});

