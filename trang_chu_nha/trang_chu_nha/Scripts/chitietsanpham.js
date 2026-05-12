// Product Detail Page JavaScript
(function initProductDetail() {
  'use strict';

  let currentProductId = null;
  let currentProductData = null; // Store current product data including sale price
  let productInventory = {
    category: '',
    normalizedCategory: '',
    totalStock: 0,
    variants: [],
  };

  function setActionButtonsDisabled(disabled) {
    ['addToCartBtn', 'buyNowBtn', 'stickyAdd', 'stickyBuy'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.disabled = !!disabled;
        if (disabled) {
          el.classList.add('btn-disabled');
        } else {
          el.classList.remove('btn-disabled');
        }
      }
    });
  }

  // Search & header interactions are provided globally in Scripts/scripts.js

  function loadProductData() {
    // Read product id from query string (?id=) or from localStorage as a fallback
    const url = new URL(window.location.href);
    const idParam = url.searchParams.get('id');
    let productId = idParam !== null && idParam !== '' ? parseInt(idParam, 10) : NaN;
    if (!Number.isFinite(productId) || productId < 0) {
      try {
        const productData = JSON.parse(localStorage.getItem('current_product') || '{}');
        productId = parseInt(productData.id, 10);
      } catch {}
    }
    if (!Number.isFinite(productId) || productId < 0) {
      window.location.href = '/Home/Index';
      return;
    }

    // Always load canonical product from server (real DB)
    fetch(`${window.location.origin}/Home/ProductJson/${productId}`)
      .then(r => r.json())
      .then(p => {
        if (!p || !p.success) { window.location.href = '/Home/Index'; return; }
        const basePrice = typeof p.price === 'number' ? p.price : parseInt(p.price || 0, 10) || 0;
        const finalPrice = typeof p.finalPrice === 'number' ? p.finalPrice : basePrice;
        const isOnSale = !!p.isOnSale && finalPrice < basePrice;
        
        // Debug logging
        console.log('Product data from API:', {
          id: p.id,
          basePrice: basePrice,
          finalPrice: finalPrice,
          isOnSale: p.isOnSale,
          discountPercent: p.discountPercent,
          salePercent: p.salePercent,
          salePrice: p.salePrice
        });
        
        const productData = {
          id: p.id, 
          name: p.name, 
          price: basePrice, 
          finalPrice: finalPrice,
          isOnSale: isOnSale,
          discountPercent: p.discountPercent,
          image: p.image, 
          category: p.category, 
          description: p.description 
        };
        displayProduct(productData);
        currentProductId = p.id;
        currentProductData = productData; // Store for use in payment modal
        productInventory = {
          category: p.category || '',
          normalizedCategory: '',
          totalStock: Number(p.stock) || 0,
          variants: [],
        };
        setActionButtonsDisabled(true);
        // Load inventory first, then related products
        loadProductInventory(p.id).then(() => {
        loadRelatedProducts({ id: p.id, name: p.name, price: finalPrice, image: p.image, category: p.category });
        });
        setupStickyBar({ id: p.id, name: p.name, price: finalPrice, image: p.image });
      })
      .catch(() => { window.location.href = '/Home/Index'; });
  }

  function formatCurrencyVND(value) {
    try {
      const numeric = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9]/g, ''));
      if (isNaN(numeric)) return '0Đ';
      return numeric.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'Đ';
    } catch (e) {
      return '0Đ';
    }
  }

  function displayProduct(product) {
    // Update product image & build thumbnails
    const productImage = document.getElementById('productImage');
    if (productImage && product.image) {
      productImage.src = product.image;
      productImage.alt = product.name;
    }

    // Thumbnails: prefer product.images array, fallback to image
    const thumbs = document.getElementById('productThumbs');
    if (thumbs) {
      const images = Array.isArray(product.images) && product.images.length > 0
        ? product.images : [product.image];
      thumbs.innerHTML = images.map((src, idx) => `<img src="${src}" alt="thumb" ${idx===0? 'class="active"':''} />`).join('');

      thumbs.querySelectorAll('img').forEach((img, index) => {
        img.addEventListener('click', () => {
          thumbs.querySelectorAll('img').forEach(i => i.classList.remove('active'));
          img.classList.add('active');
          if (productImage) productImage.src = images[index];
        });
      });

      // Lightbox on main image click
      const lightbox = document.getElementById('imageLightbox');
      const lightboxImg = document.getElementById('lightboxImage');
      const closeLightbox = document.getElementById('closeLightbox');
      if (productImage && lightbox && lightboxImg && closeLightbox) {
        productImage.addEventListener('click', () => {
          lightboxImg.src = productImage.src;
          lightbox.hidden = false;
        });
        closeLightbox.addEventListener('click', () => lightbox.hidden = true);
        lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.hidden = true; });
      }
    }

    // Update product name
    const productName = document.getElementById('productName');
    if (productName) {
      productName.textContent = product.name;
    }

    // Update product price with sale info
    const productPrice = document.getElementById('productPrice');
    const priceCurrent = document.getElementById('priceCurrent');
    const priceOld = document.getElementById('priceOld');
    if (productPrice && priceCurrent) {
      const basePrice = typeof product.price === 'number' ? product.price : parseInt(product.price || 0, 10) || 0;
      const finalPrice = typeof product.finalPrice === 'number' ? product.finalPrice : (typeof product.price === 'number' ? product.price : basePrice);
      // Use isOnSale from product object, or calculate if not provided
      const isOnSale = product.isOnSale === true || (product.finalPrice && product.finalPrice < basePrice);
      
      console.log('Displaying product price:', {
        basePrice: basePrice,
        finalPrice: finalPrice,
        isOnSale: isOnSale,
        productIsOnSale: product.isOnSale,
        productFinalPrice: product.finalPrice,
        productPrice: product.price
      });
      
      // Always update with finalPrice (which is sale price if on sale, or base price if not)
      priceCurrent.textContent = formatCurrencyVND(finalPrice);
      
      // Show old price only if there's a sale
      if (isOnSale && finalPrice < basePrice && priceOld) {
        priceOld.textContent = formatCurrencyVND(basePrice);
        priceOld.style.display = 'inline';
        priceCurrent.style.color = '#dc2626';
        console.log('Sale price displayed:', {
          current: formatCurrencyVND(finalPrice),
          old: formatCurrencyVND(basePrice)
        });
      } else {
        if (priceOld) priceOld.style.display = 'none';
        priceCurrent.style.color = '';
        console.log('No sale - showing regular price:', formatCurrencyVND(finalPrice));
      }
    } else {
      console.error('Price elements not found:', {
        productPrice: !!productPrice,
        priceCurrent: !!priceCurrent,
        priceOld: !!priceOld
      });
    }

    // Update product description
    const productDescription = document.getElementById('productDescription');
    if (productDescription) {
      // Hiển thị description từ database, nếu không có thì hiển thị mặc định
      const desc = product.description || '';
      if (desc.trim()) {
        // Escape HTML để tránh XSS, nhưng giữ nguyên line breaks
        const escaped = desc
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;')
          .replace(/\n/g, '<br>');
        productDescription.innerHTML = escaped;
      } else {
        productDescription.textContent = 'Sản phẩm chất lượng cao, thiết kế thời trang và phù hợp với nhiều phong cách khác nhau.';
      }
    }
  }

  function loadProductInventory(productId) {
    return fetch(`/Home/GetProductInventory/${productId}`)
      .then(response => response.json())
      .then(data => {
        if (data && data.success) {
          productInventory.category = data.category || productInventory.category;
          productInventory.normalizedCategory = data.normalizedCategory || normalizeCategory(productInventory.category);
          productInventory.totalStock = Number(data.totalStock) || productInventory.totalStock;
          productInventory.variants = Array.isArray(data.variants) ? data.variants.map(v => ({
            sizeCode: v.sizeCode || '',
            sizeName: v.sizeName || v.sizeCode || '',
            stock: Number(v.stock) || 0,
            variantId: v.variantId || 0
          })) : [];
        } else {
          console.warn('Không thể tải tồn kho sản phẩm:', data && data.message);
          productInventory.normalizedCategory = normalizeCategory(productInventory.category);
          productInventory.variants = [];
        }
        renderSizeOptions();
      })
      .catch(error => {
        console.error('Lỗi tải tồn kho:', error);
        productInventory.normalizedCategory = normalizeCategory(productInventory.category);
        renderSizeOptions(true);
        throw error;
      });
  }

  function renderSizeOptions(hasError) {
    const sizeSection = document.getElementById('sizeSelection');
    const optionsContainer = document.getElementById('sizeOptions');
    const indicator = document.getElementById('sizeStockIndicator');

    if (!sizeSection || !optionsContainer) return;

    optionsContainer.innerHTML = '';
    if (indicator) {
      indicator.textContent = '';
      indicator.classList.remove('out-of-stock');
    }

    if (hasError) {
      optionsContainer.innerHTML = '<div class="size-error">Không thể tải thông tin tồn kho. Vui lòng thử lại sau.</div>';
      updateQuantityLimits(productInventory.totalStock || 0);
      return;
    }

    const variants = Array.isArray(productInventory.variants) ? productInventory.variants : [];
    const sizeVariants = variants.filter(v => v.sizeCode && v.sizeCode.trim().length > 0);
    const hasSizeOptions = sizeVariants.length > 0;
    const header = sizeSection.querySelector('h3');

    if (!hasSizeOptions) {
      if (header) header.textContent = 'Số lượng còn lại:';
      const stock = variants.length > 0 ? variants[0].stock : (productInventory.totalStock || 0);

      const info = document.createElement('div');
      info.className = 'size-option no-size-option';
      info.textContent = 'Phụ kiện - không có size';
      optionsContainer.appendChild(info);

      const hiddenInput = document.createElement('input');
      hiddenInput.type = 'radio';
      hiddenInput.name = 'size';
      hiddenInput.value = '';
      hiddenInput.dataset.stock = stock;
      hiddenInput.checked = true;
      hiddenInput.style.display = 'none';
      optionsContainer.appendChild(hiddenInput);

      updateSizeIndicator(stock, null);
      updateQuantityLimits(stock);
      return;
    }

    if (header) header.textContent = 'Kích thước:';

    const fragment = document.createDocumentFragment();
    let firstSelectable = null;

    sizeVariants.forEach(variant => {
      const sizeCode = String(variant.sizeCode).toUpperCase();
      const stock = Number(variant.stock) || 0;

      const label = document.createElement('label');
      label.className = 'size-option';
      if (stock <= 0) {
        label.classList.add('out-of-stock');
      }

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'size';
      input.value = sizeCode;
      input.dataset.stock = stock;
      input.disabled = stock <= 0;

      const spanLabel = document.createElement('span');
      spanLabel.className = 'size-label';
      spanLabel.textContent = sizeCode;

      const qty = document.createElement('span');
      qty.className = 'size-qty';
      qty.textContent = stock > 0 ? `Còn ${stock}` : 'Hết hàng';

      label.appendChild(input);
      label.appendChild(spanLabel);
      label.appendChild(qty);
      fragment.appendChild(label);

      input.addEventListener('change', () => handleSizeChange(sizeCode, stock));

      if (stock > 0 && !firstSelectable) {
        firstSelectable = input;
      }
    });

    if (!fragment.childNodes.length) {
      optionsContainer.innerHTML = '<div class="size-error">Chưa cấu hình size cho sản phẩm này.</div>';
      updateSizeIndicator(productInventory.totalStock || 0, null);
      updateQuantityLimits(0);
      setActionButtonsDisabled(true);
      return;
    }

    optionsContainer.appendChild(fragment);

    const allZero = sizeVariants.every(v => (Number(v.stock) || 0) <= 0);
    if (allZero) {
      updateSizeIndicator(0, null);
      updateQuantityLimits(0);
      setActionButtonsDisabled(true);
    }

    if (firstSelectable) {
      firstSelectable.checked = true;
      handleSizeChange(firstSelectable.value, Number(firstSelectable.dataset.stock) || 0);
    } else {
      const firstRadio = optionsContainer.querySelector('input[name="size"]');
      if (firstRadio) {
        firstRadio.checked = true;
        handleSizeChange(firstRadio.value, Number(firstRadio.dataset.stock) || 0);
      } else {
        updateSizeIndicator(productInventory.totalStock || 0, null);
        updateQuantityLimits(productInventory.totalStock || 0);
      }
    }
  }

  function handleSizeChange(sizeCode, stock) {
    updateSizeIndicator(stock, sizeCode);
    updateQuantityLimits(stock);
  }

  function getSelectedSizeCode() {
    const selected = document.querySelector('input[name="size"]:checked');
    if (selected) {
      return selected.value || '';
    }
    return '';
  }

  function getSelectedSizeStock() {
    const selected = document.querySelector('input[name="size"]:checked');
    if (selected && selected.dataset && typeof selected.dataset.stock !== 'undefined') {
      const stock = Number(selected.dataset.stock);
      if (Number.isFinite(stock)) {
        return stock;
      }
    }

    if (Array.isArray(productInventory.variants) && productInventory.variants.length > 0) {
      return Number(productInventory.variants[0].stock) || 0;
    }
    return Number(productInventory.totalStock) || 0;
  }

  function updateSizeIndicator(stock, sizeCode) {
    const indicator = document.getElementById('sizeStockIndicator');
    if (!indicator) return;

    indicator.classList.remove('out-of-stock');
    if (!Number.isFinite(stock) || stock < 0) {
      indicator.textContent = '';
      return;
    }

    if (stock === 0) {
      indicator.textContent = sizeCode ? `Size ${sizeCode.toUpperCase()} đã hết hàng.` : 'Sản phẩm đã hết hàng.';
      indicator.classList.add('out-of-stock');
    } else {
      indicator.textContent = sizeCode ? `Còn ${stock} sản phẩm size ${sizeCode.toUpperCase()}.` : `Còn ${stock} sản phẩm trong kho.`;
    }
  }

  function updateQuantityLimits(stock) {
    const quantityInput = document.getElementById('quantity');
    const decreaseBtn = document.getElementById('decreaseQty');
    const increaseBtn = document.getElementById('increaseQty');
    const warning = document.getElementById('quantityWarning');
    const available = Number(stock);

    if (!quantityInput) return;

    if (!Number.isFinite(available) || available <= 0) {
      quantityInput.value = 0;
      quantityInput.disabled = true;
      if (decreaseBtn) decreaseBtn.disabled = true;
      if (increaseBtn) increaseBtn.disabled = true;
      if (warning) {
        warning.style.display = 'block';
        warning.textContent = 'Sản phẩm đã hết hàng.';
      }
      setActionButtonsDisabled(true);
      return;
    }

    quantityInput.disabled = false;
    if (decreaseBtn) decreaseBtn.disabled = false;
    if (increaseBtn) increaseBtn.disabled = false;

    quantityInput.max = available;
    let current = parseInt(quantityInput.value, 10);
    if (!Number.isFinite(current) || current <= 0) current = 1;
    if (current > available) {
      current = available;
      const message = `Chỉ còn ${available} sản phẩm trong kho. Số lượng đã được điều chỉnh về ${available}.`;
      if (warning) {
        warning.style.display = 'block';
        warning.textContent = message;
      }
      // Luôn hiển thị alert để user chắc chắn nhìn thấy
      alert(message);
    } else if (warning) {
      warning.style.display = 'none';
      warning.textContent = '';
    }
    quantityInput.value = current;

    setActionButtonsDisabled(false);
  }

  function normalizeCategory(input) {
    if (!input) return '';
    const text = String(input).trim().toLowerCase();
    if (text.includes('áo') || text.includes('ao')) return 'ao';
    if (text.includes('quần') || text.includes('quan')) return 'quan';
    if (text.includes('váy') || text.includes('vay')) return 'vay';
    if (text.includes('phụ') || text.includes('phu')) return 'phukien';
    return text;
  }

  function loadRelatedProducts(currentProduct) {
    // Load products from SQL database first
    fetch('/Home/GetAllProducts')
      .then(response => response.json())
      .then(data => {
        if (!data.success) throw new Error('SQL API failed');
        const list = Array.isArray(data.products) ? data.products : [];
        let related = list.filter(p => String(p.id) !== String(currentProduct.id));
        
        // Prioritize same category products
        let sameCategoryProducts = [];
        let otherProducts = [];
        
        if (currentProduct.category) {
          sameCategoryProducts = related.filter(p => (p.category || '').toLowerCase() === String(currentProduct.category).toLowerCase());
          otherProducts = related.filter(p => (p.category || '').toLowerCase() !== String(currentProduct.category).toLowerCase());
        } else {
          otherProducts = related;
        }
        
        // Combine: same category first, then others
        const allRelated = [...sameCategoryProducts, ...otherProducts];
        
        // If still empty, fall back to all products
        if (allRelated.length === 0) {
          allRelated.push(...list.slice(0, 8));
        }
        
        // Store all related products for carousel
        window.allRelatedProducts = allRelated;
        window.currentSlide = 0;
        
        displayRelatedProductsCarousel(allRelated);
      })
      .catch(error => {
        console.error('Error loading related products from SQL, fallback to JSON:', error);
        // Fallback to JSON
        fetch('/Content/data/products.json')
          .then(response => response.json())
          .then(data => {
            const list = Array.isArray(data) ? data : (data.products || []);
            let related = list.filter(p => String(p.id) !== String(currentProduct.id));
            
            // Prioritize same category products
            let sameCategoryProducts = [];
            let otherProducts = [];
            
            if (currentProduct.category) {
              sameCategoryProducts = related.filter(p => (p.category || '').toLowerCase() === String(currentProduct.category).toLowerCase());
              otherProducts = related.filter(p => (p.category || '').toLowerCase() !== String(currentProduct.category).toLowerCase());
            } else {
              otherProducts = related;
            }
            
            // Combine: same category first, then others
            const allRelated = [...sameCategoryProducts, ...otherProducts];
            
            // If still empty, fall back to all products
            if (allRelated.length === 0) {
              allRelated.push(...list.slice(0, 8));
            }
            
            // Store all related products for carousel
            window.allRelatedProducts = allRelated;
            window.currentSlide = 0;
            
            displayRelatedProductsCarousel(allRelated);
          })
          .catch(error => {
            console.error('Error loading related products:', error);
          });
      });
  }

  function displayRelatedProductsCarousel(allProducts) {
    const grid = document.getElementById('relatedProductsGrid');
    if (!grid) return;

    // Display all products
    grid.innerHTML = allProducts.map(product => {
      const basePrice = typeof product.price === 'number' ? product.price : parseInt(product.price || 0, 10) || 0;
      const finalPrice = typeof product.finalPrice === 'number' ? product.finalPrice : basePrice;
      const isOnSale = !!product.isOnSale && finalPrice < basePrice;
      const discountPercent = product.discountPercent || (isOnSale && basePrice > 0 ? Math.round((basePrice - finalPrice) / basePrice * 100) : null);
      
      return `
      <div class="related-card" data-product-id="${product.id}">
        <div class="image-wrapper">
          <img src="${product.image}" alt="${product.name}" />
          ${isOnSale && discountPercent ? `<span class="sale-badge">-${discountPercent}%</span>` : ''}
        </div>
        <div class="info">
          <div class="name">${product.name}</div>
          <div class="price">
            <span class="price-current">${formatCurrencyVND(finalPrice)}</span>
            ${isOnSale ? `<span class="price-old">${formatCurrencyVND(basePrice)}</span>` : ''}
          </div>
        </div>
      </div>
    `;
    }).join('');

    // Add click handlers for related products (navigate with real id)
    grid.querySelectorAll('.related-card').forEach(item => {
      item.addEventListener('click', function() {
        const productId = this.dataset.productId;
        if (productId) {
          window.location.href = `/Home/ChiTietSanPham?id=${encodeURIComponent(productId)}`;
        }
      });
    });

    // Setup carousel controls
    setupCarouselControls();
  }

  function setupCarouselControls() {
    const prevBtn = document.getElementById('prevRelatedBtn');
    const nextBtn = document.getElementById('nextRelatedBtn');
    const grid = document.getElementById('relatedProductsGrid');
    
    if (!prevBtn || !nextBtn || !grid) return;

    // Calculate items per view based on screen size
    function getItemsPerView() {
      const containerWidth = grid.parentElement.offsetWidth;
      const cardWidth = 190; // 170px + 20px gap
      return Math.floor(containerWidth / cardWidth);
    }

    function updateCarousel() {
      const itemsPerView = getItemsPerView();
      const maxSlide = Math.max(0, window.allRelatedProducts.length - itemsPerView);
      
      // Update button states
      prevBtn.disabled = window.currentSlide <= 0;
      nextBtn.disabled = window.currentSlide >= maxSlide;
      
      // Move carousel
      const translateX = -window.currentSlide * 190; // 170px + 20px gap
      grid.style.transform = `translateX(${translateX}px)`;
    }

    prevBtn.addEventListener('click', () => {
      if (window.currentSlide > 0) {
        window.currentSlide--;
        updateCarousel();
      }
    });

    nextBtn.addEventListener('click', () => {
      const itemsPerView = getItemsPerView();
      const maxSlide = Math.max(0, window.allRelatedProducts.length - itemsPerView);
      if (window.currentSlide < maxSlide) {
        window.currentSlide++;
        updateCarousel();
      }
    });

    // Initial setup
    updateCarousel();

    // Update on resize
    window.addEventListener('resize', updateCarousel);
  }

  function setupQuantityControls() {
    const decreaseBtn = document.getElementById('decreaseQty');
    const increaseBtn = document.getElementById('increaseQty');
    const quantityInput = document.getElementById('quantity');
    const warning = document.getElementById('quantityWarning');

    if (decreaseBtn) {
      decreaseBtn.addEventListener('click', function() {
        const max = getSelectedSizeStock();
        if (max <= 0) return;
        const currentQty = parseInt(quantityInput.value, 10) || 1;
        if (currentQty > 1) {
          quantityInput.value = currentQty - 1;
          if (warning) {
            warning.style.display = 'none';
            warning.textContent = '';
          }
        }
      });
    }

    if (increaseBtn) {
      increaseBtn.addEventListener('click', function() {
        const max = getSelectedSizeStock();
        if (max <= 0) return;
        const currentQty = parseInt(quantityInput.value, 10) || 1;
        if (currentQty < max) {
          quantityInput.value = currentQty + 1;
          if (warning) {
            warning.style.display = 'none';
            warning.textContent = '';
          }
        } else {
          const message = `Chỉ còn ${max} sản phẩm trong kho. Bạn không thể chọn nhiều hơn ${max}.`;
          if (warning) {
            warning.style.display = 'block';
            warning.textContent = message;
          }
          // Hiển thị popup để user thấy rõ
          alert(message);
        }
      });
    }

    if (quantityInput) {
      quantityInput.addEventListener('change', function() {
        const max = getSelectedSizeStock();
        if (max <= 0) {
          this.value = 0;
          if (warning) {
            warning.style.display = 'block';
            warning.textContent = 'Sản phẩm đã hết hàng.';
          }
          return;
        }
        let value = parseInt(this.value, 10);
        if (!Number.isFinite(value) || value < 1) value = 1;
        if (value > max) {
          value = max;
          const message = `Chỉ còn ${max} sản phẩm trong kho. Số lượng đã được điều chỉnh về ${max}.`;
          if (warning) {
            warning.style.display = 'block';
            warning.textContent = message;
          }
          alert(message);
        } else if (warning) {
          warning.style.display = 'none';
          warning.textContent = '';
        }
        this.value = value;
      });
    }

    updateQuantityLimits(getSelectedSizeStock());
  }

  // Zoom lens on hover
  function setupZoomLens() {
    const img = document.getElementById('productImage');
    const lens = document.getElementById('zoomLens');
    if (!img || !lens) return;

    img.addEventListener('mouseenter', () => { lens.hidden = false; });
    img.addEventListener('mouseleave', () => { lens.hidden = true; });
    img.addEventListener('mousemove', (e) => moveLens(e));
    function moveLens(e){
      const rect = img.getBoundingClientRect();
      const x = e.clientX - rect.left - lens.offsetWidth/2;
      const y = e.clientY - rect.top - lens.offsetHeight/2;
      const maxX = rect.width - lens.offsetWidth;
      const maxY = rect.height - lens.offsetHeight;
      lens.style.left = Math.max(0, Math.min(x, maxX)) + 'px';
      lens.style.top  = Math.max(0, Math.min(y, maxY)) + 'px';
    }
  }

  function setupActionButtons() {
    const addToCartBtn = document.getElementById('addToCartBtn');
    const buyNowBtn = document.getElementById('buyNowBtn');
    const quantityInput = document.getElementById('quantity');
    const warning = document.getElementById('quantityWarning');

    function ensureQuantityWithinStock(showAlert) {
      const max = getSelectedSizeStock();
      const qty = parseInt(quantityInput?.value, 10) || 1;
      if (max <= 0) {
        const msg = 'Sản phẩm đã hết hàng. Vui lòng chọn sản phẩm hoặc size khác.';
        if (warning) {
          warning.style.display = 'block';
          warning.textContent = msg;
        }
        if (showAlert) alert(msg);
        return false;
      }
      if (qty > max) {
        const msg = `Chỉ còn ${max} sản phẩm trong kho. Bạn không thể mua ${qty} sản phẩm.`;
        if (warning) {
          warning.style.display = 'block';
          warning.textContent = msg;
        }
        alert(msg);
        return false;
      }
      if (warning) {
        warning.style.display = 'none';
        warning.textContent = '';
      }
      return true;
    }

    if (addToCartBtn) {
      // ripple
      addToCartBtn.addEventListener('click', createRipple);
      addToCartBtn.addEventListener('click', function() {
        if (!ensureQuantityWithinStock(true)) return;
        addToCart();
      });
    }

    if (buyNowBtn) {
      buyNowBtn.addEventListener('click', createRipple);
      buyNowBtn.addEventListener('click', function() {
        if (!ensureQuantityWithinStock(true)) return;
        openPaymentModal();
      });
    }
  }

  function createRipple(e){
    // Disable ripple effect to prevent button stretching
    return;
  }

  // sticky action bar + fly-to-cart
  function setupStickyBar(product){
    const bar = document.createElement('div');
    bar.className = 'sticky-action-bar';
    bar.innerHTML = `
      <div class="sticky-action-inner">
        <img class="sticky-thumb" id="stickyThumb" src="${product.image}" alt="thumb" />
        <div class="sticky-title">${product.name}</div>
        <div class="sticky-price">${formatCurrencyVND(product.price)}</div>
        <div class="sticky-actions">
          <button class="sticky-btn" id="stickyAdd">Thêm giỏ</button>
          <button class="sticky-btn primary" id="stickyBuy">Mua ngay</button>
        </div>
      </div>`;
    document.body.appendChild(bar);

    const threshold = 420;
    window.addEventListener('scroll', () => {
      if (window.scrollY > threshold) {
        bar.classList.add('visible');
        bar.style.bottom = '0px'; // Hiện lên ở đáy màn hình
      } else {
        bar.classList.remove('visible');
        bar.style.bottom = '-80px'; // Ẩn xuống dưới
      }
    });

    document.getElementById('stickyAdd').addEventListener('click', () => { 
      const quantityInput = document.getElementById('quantity');
      const warning = document.getElementById('quantityWarning');
      const max = getSelectedSizeStock();
      const qty = parseInt(quantityInput?.value, 10) || 1;
      if (max <= 0 || qty > max) {
        const msg = max <= 0 
          ? 'Sản phẩm đã hết hàng. Vui lòng chọn sản phẩm hoặc size khác.'
          : `Chỉ còn ${max} sản phẩm trong kho. Bạn không thể mua ${qty} sản phẩm.`;
        if (warning) {
          warning.style.display = 'block';
          warning.textContent = msg;
        }
        alert(msg);
        return;
      }
      addToCart(); 
    });
    document.getElementById('stickyBuy').addEventListener('click', () => { 
      const quantityInput = document.getElementById('quantity');
      const warning = document.getElementById('quantityWarning');
      const max = getSelectedSizeStock();
      const qty = parseInt(quantityInput?.value, 10) || 1;
      if (max <= 0 || qty > max) {
        const msg = max <= 0 
          ? 'Sản phẩm đã hết hàng. Vui lòng chọn sản phẩm hoặc size khác.'
          : `Chỉ còn ${max} sản phẩm trong kho. Bạn không thể mua ${qty} sản phẩm.`;
        if (warning) {
          warning.style.display = 'block';
          warning.textContent = msg;
        }
        alert(msg);
        return;
      }
      openPaymentModal();
    });
  }

  function flyToCart(){
    const img = document.getElementById('productImage');
    const cartIcon = document.querySelector('.header-icon:last-child');
    if (!img || !cartIcon) return;
    const rect = img.getBoundingClientRect();
    const fly = document.createElement('img');
    fly.src = img.src; fly.className = 'flying-img';
    fly.style.left = rect.left + 'px';
    fly.style.top = rect.top + 'px';
    document.body.appendChild(fly);

    const cartRect = cartIcon.getBoundingClientRect();
    requestAnimationFrame(() => {
      fly.style.transform = `translate(${cartRect.left - rect.left}px, ${cartRect.top - rect.top}px) scale(.2)`;
      fly.style.opacity = '0';
    });
    setTimeout(() => fly.remove(), 650);
  }

  // Accordions & Size chart modal
  function setupInfoUI() {
    // Accordions
    document.querySelectorAll('.accordion-toggle').forEach(btn => {
      btn.addEventListener('click', function(){
        const target = document.querySelector(this.getAttribute('data-target'));
        if (target) target.classList.toggle('open');
      });
    });

    // Size chart modal
    const openBtn = document.getElementById('openSizeChart');
    const modal = document.getElementById('sizeChartModal');
    const closeBtn = document.getElementById('closeSizeChart');
    if (openBtn && modal && closeBtn) {
      openBtn.addEventListener('click', () => modal.hidden = false);
      closeBtn.addEventListener('click', () => modal.hidden = true);
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.hidden = true; });
    }
  }

  function addToCart() {
    try {
      const url = new URL(window.location.href);
      const productId = parseInt(url.searchParams.get('id'), 10);
      if (!Number.isFinite(productId) || productId <= 0) {
        console.error('Invalid product id from URL:', productId);
        showNotification('Sản phẩm không hợp lệ. Vui lòng chọn lại.', 'error');
        return;
      }

      const selectedSize = getSelectedSizeCode();
      const availableStock = getSelectedSizeStock();
      if (availableStock <= 0) {
        showNotification('Size bạn chọn đã hết hàng.', 'error');
        return;
      }

      const quantityInput = document.getElementById('quantity');
      const quantity = parseInt(quantityInput ? quantityInput.value : '1', 10) || 1;
      if (quantity > availableStock) {
        showNotification(`Hiện chỉ còn ${availableStock} sản phẩm cho lựa chọn này.`, 'error');
        return;
      }

      const addToCartBtn = document.getElementById('addToCartBtn');
      const buyNowBtn = document.getElementById('buyNowBtn');
      const stickyAddBtn = document.getElementById('stickyAdd');
      const stickyBuyBtn = document.getElementById('stickyBuy');
      
      if (addToCartBtn) addToCartBtn.disabled = true;
      if (buyNowBtn) buyNowBtn.disabled = true;
      if (stickyAddBtn) stickyAddBtn.disabled = true;
      if (stickyBuyBtn) stickyBuyBtn.disabled = true;

      fetch('/Home/AddToCart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `productId=${productId}&quantity=${quantity}&size=${encodeURIComponent(selectedSize || '')}`
      })
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        if (data.success) {
          showNotification(data.message || 'Đã thêm vào giỏ hàng!', 'success');
          if (typeof updateCartCount === 'function') {
            updateCartCount();
          }
          flyToCart();
        } else {
          // Nếu chưa đăng nhập, hiển thị thông báo và chuyển hướng
          if (data.message && (data.message.toLowerCase().includes('đăng nhập') || data.message.toLowerCase().includes('login'))) {
            showNotification('Vui lòng đăng nhập để thêm vào giỏ hàng', 'error');
            setTimeout(() => {
              window.location.href = '/Home/DangNhap';
            }, 1500);
          } else {
            showNotification(data.message || 'Có lỗi xảy ra!', 'error');
          }
        }
      })
      .catch(error => {
        console.error('Error adding to cart:', error);
        showNotification('Có lỗi xảy ra khi thêm vào giỏ hàng. Vui lòng thử lại!', 'error');
      })
      .finally(() => {
        if (addToCartBtn) addToCartBtn.disabled = false;
        if (buyNowBtn) buyNowBtn.disabled = false;
        if (stickyAddBtn) stickyAddBtn.disabled = false;
        if (stickyBuyBtn) stickyBuyBtn.disabled = false;
      });
    } catch (e) {
      console.error('Error adding to cart:', e);
      showNotification('Có lỗi xảy ra!', 'error');
    }
  }

  function showNotification(message, type) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 24px;
      background: ${type === 'success' ? '#4CAF50' : '#f44336'};
      color: white;
      border-radius: 4px;
      z-index: 1000;
      font-weight: 600;
    `;

    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }

  // Page load animation (removed per request)
  function setupPageLoadAnimation() {
    // Ensure body visible without extra animation
    document.body.style.opacity = '1';
  }

  // ========================= */
  // Product Comments          */
  // ========================= */
  
  let currentProductIdForComments = null;
  
  function setupComments() {
    const url = new URL(window.location.href);
    const idParam = url.searchParams.get('id');
    const productId = idParam ? parseInt(idParam, 10) : NaN;
    
    if (!Number.isFinite(productId) || productId <= 0) {
      return;
    }
    
    currentProductIdForComments = productId;
    
    // Setup rating stars
    setupRatingStars();
    
    // Setup comment form
    setupCommentForm();
    
    // Load comments
    loadComments(productId);
  }
  
  function setupRatingStars() {
    const stars = document.querySelectorAll('.star');
    const ratingInput = document.getElementById('commentRating');
    let selectedRating = 0;
    
    stars.forEach((star, index) => {
      star.addEventListener('mouseenter', () => {
        highlightStars(index + 1);
      });
      
      star.addEventListener('click', () => {
        selectedRating = index + 1;
        if (ratingInput) ratingInput.value = selectedRating;
        highlightStars(selectedRating);
      });
    });
    
    const ratingContainer = document.getElementById('ratingInput');
    if (ratingContainer) {
      ratingContainer.addEventListener('mouseleave', () => {
        highlightStars(selectedRating);
      });
    }
  }
  
  function highlightStars(count) {
    const stars = document.querySelectorAll('.star');
    stars.forEach((star, index) => {
      if (index < count) {
        star.classList.add('active');
      } else {
        star.classList.remove('active');
      }
    });
  }
  
  let selectedImages = [];
  let selectedVideo = null;
  
  function setupCommentForm() {
    const form = document.getElementById('commentForm');
    const imagesInput = document.getElementById('commentImages');
    const videoInput = document.getElementById('commentVideo');
    const previewContainer = document.getElementById('mediaPreviewContainer');
    
    if (!form) return;
    
    // Handle multiple images
    if (imagesInput) {
      imagesInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files || []);
        if (selectedImages.length + files.length > 5) {
          showNotification('Chỉ được upload tối đa 5 ảnh.', 'error');
          e.target.value = '';
          return;
        }
        
        files.forEach(file => {
          if (!file.type.startsWith('image/')) {
            showNotification('Chỉ chấp nhận file ảnh.', 'error');
            return;
          }
          if (selectedImages.length >= 5) return;
          
          const reader = new FileReader();
          reader.onload = (ev) => {
            selectedImages.push({ file, preview: ev.target.result });
            renderMediaPreview();
          };
          reader.readAsDataURL(file);
        });
      });
    }
    
    // Handle video
    if (videoInput) {
      videoInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        
        if (!file.type.startsWith('video/')) {
          showNotification('Chỉ chấp nhận file video.', 'error');
          e.target.value = '';
          return;
        }
        
        // Kiểm tra kích thước (50MB)
        if (file.size > 50 * 1024 * 1024) {
          showNotification('Video quá lớn. Vui lòng chọn video không quá 30 giây.', 'error');
          e.target.value = '';
          return;
        }
        
        // Kiểm tra thời lượng video bằng cách tạo video element
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => {
          window.URL.revokeObjectURL(video.src);
          const duration = video.duration;
          if (duration > 30) {
            showNotification('Video quá dài. Vui lòng chọn video không quá 30 giây.', 'error');
            videoInput.value = '';
            selectedVideo = null;
            return;
          }
          const reader = new FileReader();
          reader.onload = (ev) => {
            selectedVideo = { file, preview: ev.target.result, duration };
            renderMediaPreview();
          };
          reader.readAsDataURL(file);
        };
        video.onerror = () => {
          showNotification('Không thể đọc video. Vui lòng thử lại.', 'error');
          videoInput.value = '';
        };
        video.src = URL.createObjectURL(file);
      });
    }
    
    // Form submission
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      submitComment();
    });
  }
  
  function renderMediaPreview() {
    const container = document.getElementById('mediaPreviewContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    // Render images
    selectedImages.forEach((img, index) => {
      const previewItem = document.createElement('div');
      previewItem.className = 'media-preview-item';
      previewItem.innerHTML = `
        <img src="${escapeHtml(img.preview)}" alt="Preview ${index + 1}" />
        <button type="button" class="remove-media" data-type="image" data-index="${index}">×</button>
      `;
      container.appendChild(previewItem);
    });
    
    // Render video
    if (selectedVideo) {
      const previewItem = document.createElement('div');
      previewItem.className = 'media-preview-item video-preview';
      previewItem.innerHTML = `
        <video src="${escapeHtml(selectedVideo.preview)}" controls></video>
        <button type="button" class="remove-media" data-type="video">×</button>
      `;
      container.appendChild(previewItem);
    }
    
    // Attach remove listeners
    container.querySelectorAll('.remove-media').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const type = btn.getAttribute('data-type');
        if (type === 'image') {
          const index = parseInt(btn.getAttribute('data-index'), 10);
          selectedImages.splice(index, 1);
          renderMediaPreview();
          // Reset input
          const imagesInput = document.getElementById('commentImages');
          if (imagesInput) imagesInput.value = '';
        } else if (type === 'video') {
          selectedVideo = null;
          renderMediaPreview();
          const videoInput = document.getElementById('commentVideo');
          if (videoInput) videoInput.value = '';
        }
      });
    });
    
    if (selectedImages.length > 0 || selectedVideo) {
      container.style.display = 'flex';
    } else {
      container.style.display = 'none';
    }
  }
  
  function submitComment() {
    if (!currentProductIdForComments) return;
    
    const form = document.getElementById('commentForm');
    const ratingInput = document.getElementById('commentRating');
    const commentText = document.getElementById('commentText');
    
    const rating = parseInt(ratingInput ? ratingInput.value : '0', 10);
    const comment = commentText ? commentText.value.trim() : '';
    
    if (rating < 1 || rating > 5) {
      showNotification('Vui lòng chọn đánh giá từ 1 đến 5 sao.', 'error');
      return;
    }
    
    if (!comment) {
      showNotification('Vui lòng nhập nội dung bình luận.', 'error');
      if (commentText) commentText.focus();
      return;
    }
    
    // Validation: tối đa 5 ảnh và 1 video
    if (selectedImages.length > 5) {
      showNotification('Chỉ được upload tối đa 5 ảnh.', 'error');
      return;
    }
    
    if (selectedVideo && selectedVideo.file.size > 50 * 1024 * 1024) {
      showNotification('Video quá lớn. Vui lòng chọn video không quá 30 giây.', 'error');
      return;
    }
    
    const formData = new FormData();
    formData.append('productId', currentProductIdForComments.toString());
    formData.append('rating', rating.toString());
    formData.append('comment', comment);
    
    // Add user name if not logged in
    const userNameInput = document.getElementById('commentUserName');
    if (userNameInput && userNameInput.value) {
      formData.append('userName', userNameInput.value);
    }
    
    // Add images - append với cùng key "images" để server nhận được tất cả
    selectedImages.forEach((img, index) => {
      formData.append('images', img.file);
    });
    
    // Add video
    if (selectedVideo) {
      formData.append('video', selectedVideo.file);
    }
    
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang gửi...';
    }
    
    fetch('/Home/AddProductComment', {
      method: 'POST',
      body: formData
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showNotification('Đã thêm bình luận thành công!', 'success');
        form.reset();
        highlightStars(0);
        if (ratingInput) ratingInput.value = '0';
        selectedImages = [];
        selectedVideo = null;
        renderMediaPreview();
        loadComments(currentProductIdForComments);
      } else {
        showNotification(data.message || 'Có lỗi xảy ra!', 'error');
      }
    })
    .catch(error => {
      console.error('Error submitting comment:', error);
      showNotification('Có lỗi xảy ra khi gửi bình luận!', 'error');
    })
    .finally(() => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Gửi đánh giá';
      }
    });
  }
  
  function loadComments(productId) {
    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;
    
    commentsList.innerHTML = '<div class="loading-comments">Đang tải bình luận...</div>';
    
    fetch(`/Home/GetProductComments/${productId}`)
      .then(response => response.json())
      .then(data => {
        if (data.success && Array.isArray(data.comments)) {
          renderComments(data.comments);
          updateCommentsCount(data.comments.length);
        } else {
          commentsList.innerHTML = '<div class="no-comments">Chưa có bình luận nào. Hãy là người đầu tiên đánh giá sản phẩm này!</div>';
          updateCommentsCount(0);
        }
      })
      .catch(error => {
        console.error('Error loading comments:', error);
        commentsList.innerHTML = '<div class="error-comments">Không thể tải bình luận. Vui lòng thử lại sau.</div>';
      });
  }
  
  function renderComments(comments) {
    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;
    
    if (comments.length === 0) {
      commentsList.innerHTML = '<div class="no-comments">Chưa có bình luận nào. Hãy là người đầu tiên đánh giá sản phẩm này!</div>';
      return;
    }
    
    // Lấy userId hiện tại từ session (nếu có)
    const currentUserId = getCurrentUserId();
    
    commentsList.innerHTML = comments.map(comment => {
      const stars = Array(5).fill(0).map((_, i) => 
        i < comment.rating ? '<span class="star-filled">★</span>' : '<span class="star-empty">☆</span>'
      ).join('');
      
      // Parse mediaUrls (JSON) để hiển thị nhiều ảnh và video
      let mediaHtml = '';
      if (comment.mediaUrls) {
        try {
          const media = JSON.parse(comment.mediaUrls);
          const images = media.images || [];
          const videos = media.videos || [];
          
          if (images.length > 0 || videos.length > 0) {
            mediaHtml = '<div class="comment-media">';
            
            // Hiển thị ảnh
            if (images.length > 0) {
              images.forEach((imgUrl, idx) => {
                mediaHtml += `<div class="comment-media-item comment-image-item">
                  <img src="${escapeHtml(imgUrl)}" alt="Comment image ${idx + 1}" />
                </div>`;
              });
            }
            
            // Hiển thị video với controls và nút mute/unmute
            if (videos.length > 0) {
              videos.forEach((videoUrl, idx) => {
                mediaHtml += `<div class="comment-media-item comment-video-item">
                  <video id="comment-video-${comment.id}-${idx}" src="${escapeHtml(videoUrl)}" controls></video>
                  <button class="video-mute-toggle" data-video-id="comment-video-${comment.id}-${idx}" title="Tắt/Bật tiếng">
                    <span class="mute-icon">🔊</span>
                  </button>
                </div>`;
              });
            }
            
            mediaHtml += '</div>';
          }
        } catch (e) {
          console.error('Error parsing mediaUrls:', e);
          // Fallback: hiển thị imageUrl cũ nếu có
          if (comment.imageUrl) {
            mediaHtml = `<div class="comment-media"><div class="comment-media-item comment-image-item"><img src="${escapeHtml(comment.imageUrl)}" alt="Comment image" /></div></div>`;
          }
        }
      } else if (comment.imageUrl) {
        // Fallback: hiển thị imageUrl cũ nếu không có mediaUrls
        mediaHtml = `<div class="comment-media"><div class="comment-media-item comment-image-item"><img src="${escapeHtml(comment.imageUrl)}" alt="Comment image" /></div></div>`;
      }
      
      // Hiển thị menu 3 chấm chỉ cho comment của user hiện tại
      const isOwnComment = comment.userId !== null && currentUserId !== null && comment.userId === currentUserId;
      const actionMenu = isOwnComment 
        ? `<div class="comment-menu-wrapper">
            <button class="comment-menu-toggle" data-comment-id="${comment.id}" title="Tùy chọn">⋯</button>
            <div class="comment-menu-dropdown" id="menu-${comment.id}" style="display: none;">
              <button class="comment-menu-item" data-action="edit" data-comment-id="${comment.id}">Chỉnh sửa</button>
              <button class="comment-menu-item" data-action="delete" data-comment-id="${comment.id}">Xóa</button>
            </div>
           </div>`
        : '';
      
      return `
        <div class="comment-item" data-comment-id="${comment.id}">
          <div class="comment-header">
            <div class="comment-user">
              <img src="${escapeHtml(comment.userAvatar)}" alt="${escapeHtml(comment.userName)}" class="comment-avatar" />
              <div class="comment-user-info">
                <div class="comment-user-name">${escapeHtml(comment.userName)}</div>
                <div class="comment-date">${escapeHtml(comment.createdAt)}</div>
              </div>
            </div>
            <div class="comment-header-right">
              <div class="comment-rating">${stars}</div>
              ${actionMenu}
            </div>
          </div>
          <div class="comment-content">${escapeHtml(comment.comment).replace(/\n/g, '<br>')}</div>
          ${mediaHtml}
        </div>
      `;
    }).join('');
    
    // Attach event listeners for edit/delete buttons
    attachCommentActionListeners();
    
    // Attach mute/unmute listeners for videos
    attachVideoMuteListeners();
  }
  
  function attachVideoMuteListeners() {
    document.querySelectorAll('.video-mute-toggle').forEach(btn => {
      btn.addEventListener('click', function() {
        const videoId = this.getAttribute('data-video-id');
        const video = document.getElementById(videoId);
        if (!video) return;
        
        if (video.muted) {
          video.muted = false;
          this.querySelector('.mute-icon').textContent = '🔊';
          this.title = 'Tắt tiếng';
        } else {
          video.muted = true;
          this.querySelector('.mute-icon').textContent = '🔇';
          this.title = 'Bật tiếng';
        }
      });
    });
  }
  
  function getCurrentUserId() {
    // Try to get userId from a hidden input or data attribute
    const userIdInput = document.getElementById('currentUserId');
    if (userIdInput && userIdInput.value) {
      return parseInt(userIdInput.value, 10);
    }
    // Try from data attribute on body or a specific element
    const bodyData = document.body.getAttribute('data-user-id');
    if (bodyData) {
      return parseInt(bodyData, 10);
    }
    return null;
  }
  
  function attachCommentActionListeners() {
    // Menu toggle buttons (3 dots)
    document.querySelectorAll('.comment-menu-toggle').forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        const commentId = this.getAttribute('data-comment-id');
        const menu = document.getElementById(`menu-${commentId}`);
        
        // Close all other menus
        document.querySelectorAll('.comment-menu-dropdown').forEach(m => {
          if (m.id !== `menu-${commentId}`) {
            m.style.display = 'none';
          }
        });
        
        // Toggle current menu
        if (menu) {
          menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
        }
      });
    });
    
    // Menu items (Edit/Delete)
    document.querySelectorAll('.comment-menu-item').forEach(item => {
      item.addEventListener('click', function(e) {
        e.stopPropagation();
        const commentId = parseInt(this.getAttribute('data-comment-id'), 10);
        const action = this.getAttribute('data-action');
        
        // Close menu
        const menu = document.getElementById(`menu-${commentId}`);
        if (menu) menu.style.display = 'none';
        
        if (action === 'edit') {
          editComment(commentId);
        } else if (action === 'delete') {
          deleteComment(commentId);
        }
      });
    });
    
    // Close menu when clicking outside
    document.addEventListener('click', function(e) {
      if (!e.target.closest('.comment-menu-wrapper')) {
        document.querySelectorAll('.comment-menu-dropdown').forEach(menu => {
          menu.style.display = 'none';
        });
      }
    });
  }
  
  function editComment(commentId) {
    // Fetch comment data
    fetch(`/Home/GetProductComment/${commentId}`)
      .then(response => response.json())
      .then(data => {
        if (data.success && data.comment) {
          const comment = data.comment;
          // Populate edit form
          openEditCommentModal(comment);
        } else {
          showNotification(data.message || 'Không thể tải thông tin bình luận.', 'error');
        }
      })
      .catch(error => {
        console.error('Error loading comment:', error);
        showNotification('Có lỗi xảy ra khi tải bình luận!', 'error');
      });
  }
  
  function openEditCommentModal(comment) {
    // Create or show edit modal
    let editModal = document.getElementById('editCommentModal');
    if (!editModal) {
      editModal = createEditCommentModal();
      document.body.appendChild(editModal);
    }
    
    // Populate form with comment data
    const ratingInput = editModal.querySelector('#editCommentRating');
    const commentText = editModal.querySelector('#editCommentText');
    const imagePreview = editModal.querySelector('#editCommentImagePreview');
    const previewImg = editModal.querySelector('#editPreviewImg');
    const removeImageBtn = editModal.querySelector('#editRemoveImageBtn');
    const imageInput = editModal.querySelector('#editCommentImage');
    const commentIdInput = editModal.querySelector('#editCommentId');
    
    if (ratingInput) {
      ratingInput.value = comment.rating;
      highlightEditStars(comment.rating);
    }
    if (commentText) commentText.value = comment.comment || '';
    if (commentIdInput) commentIdInput.value = comment.id;
    
    // Handle image
    if (comment.imageUrl) {
      if (previewImg) previewImg.src = comment.imageUrl;
      if (imagePreview) imagePreview.style.display = 'inline-flex';
      if (imageInput) imageInput.setAttribute('data-current-image', comment.imageUrl);
    } else {
      if (imagePreview) imagePreview.style.display = 'none';
      if (imageInput) imageInput.removeAttribute('data-current-image');
    }
    
    // Show modal
    editModal.style.display = 'flex';
  }
  
  function createEditCommentModal() {
    const modal = document.createElement('div');
    modal.id = 'editCommentModal';
    modal.className = 'comment-edit-modal';
    modal.innerHTML = `
      <div class="comment-edit-modal-content">
        <div class="comment-edit-modal-header">
          <h3>Chỉnh sửa bình luận</h3>
          <button class="comment-edit-modal-close">&times;</button>
        </div>
        <form id="editCommentForm">
          <input type="hidden" id="editCommentId" name="commentId" />
          <div class="comment-form-group">
            <label>Đánh giá *</label>
            <div class="rating-input" id="editRatingInput">
              <span class="star" data-rating="1">☆</span>
              <span class="star" data-rating="2">☆</span>
              <span class="star" data-rating="3">☆</span>
              <span class="star" data-rating="4">☆</span>
              <span class="star" data-rating="5">☆</span>
            </div>
            <input type="hidden" id="editCommentRating" name="rating" value="0" required />
          </div>
          <div class="comment-form-group">
            <label for="editCommentText">Nội dung bình luận *</label>
            <textarea id="editCommentText" name="comment" rows="3" placeholder="Chia sẻ trải nghiệm của bạn về sản phẩm này..." required></textarea>
          </div>
          <div class="comment-form-group">
            <label>Ảnh (tùy chọn)</label>
            <div class="comment-image-upload">
              <input type="file" id="editCommentImage" name="image" accept="image/*" />
              <label for="editCommentImage" class="upload-label">
                <span class="upload-icon">📷</span>
                <span class="upload-text">Ảnh</span>
              </label>
              <div class="image-preview" id="editCommentImagePreview" style="display: none;">
                <img id="editPreviewImg" src="" alt="Preview" />
                <button type="button" class="remove-image" id="editRemoveImageBtn">×</button>
              </div>
            </div>
          </div>
          <div class="comment-edit-modal-actions">
            <button type="button" class="btn-cancel-edit">Hủy</button>
            <button type="submit" class="btn-submit-edit">Cập nhật</button>
          </div>
        </form>
      </div>
    `;
    
    // Setup event listeners
    setupEditCommentModal(modal);
    return modal;
  }
  
  function setupEditCommentModal(modal) {
    const closeBtn = modal.querySelector('.comment-edit-modal-close');
    const cancelBtn = modal.querySelector('.btn-cancel-edit');
    const form = modal.querySelector('#editCommentForm');
    const ratingInput = modal.querySelector('#editRatingInput');
    const stars = ratingInput.querySelectorAll('.star');
    const imageInput = modal.querySelector('#editCommentImage');
    const previewImg = modal.querySelector('#editPreviewImg');
    const imagePreview = modal.querySelector('#editCommentImagePreview');
    const removeImageBtn = modal.querySelector('#editRemoveImageBtn');
    
    // Close modal
    const closeModal = () => {
      modal.style.display = 'none';
      form.reset();
      imagePreview.style.display = 'none';
    };
    
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    
    // Rating stars
    stars.forEach((star, index) => {
      star.addEventListener('click', () => {
        const rating = index + 1;
        const ratingInputHidden = modal.querySelector('#editCommentRating');
        if (ratingInputHidden) ratingInputHidden.value = rating;
        highlightEditStars(rating);
      });
    });
    
    // Image preview
    if (imageInput) {
      imageInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = function(event) {
            if (previewImg) previewImg.src = event.target.result;
            if (imagePreview) imagePreview.style.display = 'inline-flex';
          };
          reader.readAsDataURL(file);
        }
      });
    }
    
    if (removeImageBtn) {
      removeImageBtn.addEventListener('click', () => {
        if (previewImg) previewImg.src = '';
        if (imagePreview) imagePreview.style.display = 'none';
        if (imageInput) {
          imageInput.value = '';
          imageInput.removeAttribute('data-current-image');
        }
      });
    }
    
    // Form submit
    if (form) {
      form.addEventListener('submit', function(e) {
        e.preventDefault();
        submitEditComment();
      });
    }
  }
  
  function highlightEditStars(count) {
    const modal = document.getElementById('editCommentModal');
    if (!modal) return;
    const stars = modal.querySelectorAll('#editRatingInput .star');
    stars.forEach((star, index) => {
      if (index < count) {
        star.textContent = '★';
        star.classList.add('active');
      } else {
        star.textContent = '☆';
        star.classList.remove('active');
      }
    });
  }
  
  function submitEditComment() {
    const modal = document.getElementById('editCommentModal');
    if (!modal) return;
    
    const form = modal.querySelector('#editCommentForm');
    const commentIdInput = modal.querySelector('#editCommentId');
    const ratingInput = modal.querySelector('#editCommentRating');
    const commentText = modal.querySelector('#editCommentText');
    const imageInput = modal.querySelector('#editCommentImage');
    const submitBtn = modal.querySelector('.btn-submit-edit');
    
    const commentId = commentIdInput ? commentIdInput.value : '';
    const rating = parseInt(ratingInput ? ratingInput.value : '0', 10);
    const comment = commentText ? commentText.value.trim() : '';
    
    if (rating < 1 || rating > 5) {
      showNotification('Vui lòng chọn đánh giá từ 1 đến 5 sao.', 'error');
      return;
    }
    
    if (!comment) {
      showNotification('Vui lòng nhập nội dung bình luận.', 'error');
      if (commentText) commentText.focus();
      return;
    }
    
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang cập nhật...';
    }
    
    const formData = new FormData();
    formData.append('commentId', commentId);
    formData.append('rating', rating);
    formData.append('comment', comment);
    
    // Get current image URL if not uploading new one
    const currentImage = imageInput ? imageInput.getAttribute('data-current-image') : null;
    if (currentImage && (!imageInput || !imageInput.files || imageInput.files.length === 0)) {
      formData.append('imageUrl', currentImage);
    }
    
    // Add new image if selected
    if (imageInput && imageInput.files && imageInput.files.length > 0) {
      formData.append('image', imageInput.files[0]);
    }
    
    fetch('/Home/UpdateProductComment', {
      method: 'POST',
      body: formData
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showNotification(data.message || 'Đã cập nhật bình luận thành công!', 'success');
        modal.style.display = 'none';
        form.reset();
        // Reload comments
        if (currentProductIdForComments) {
          loadComments(currentProductIdForComments);
        }
      } else {
        showNotification(data.message || 'Có lỗi xảy ra!', 'error');
      }
    })
    .catch(error => {
      console.error('Error updating comment:', error);
      showNotification('Có lỗi xảy ra khi cập nhật bình luận!', 'error');
    })
    .finally(() => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Cập nhật';
      }
    });
  }
  
  function deleteComment(commentId) {
    if (!confirm('Bạn có chắc chắn muốn xóa bình luận này?')) {
      return;
    }
    
    const formData = new FormData();
    formData.append('commentId', commentId);
    
    fetch('/Home/DeleteProductComment', {
      method: 'POST',
      body: formData
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showNotification(data.message || 'Đã xóa bình luận thành công!', 'success');
        // Reload comments
        if (currentProductIdForComments) {
          loadComments(currentProductIdForComments);
        }
      } else {
        showNotification(data.message || 'Có lỗi xảy ra!', 'error');
      }
    })
    .catch(error => {
      console.error('Error deleting comment:', error);
      showNotification('Có lỗi xảy ra khi xóa bình luận!', 'error');
    });
  }
  
  function updateCommentsCount(count) {
    const countEl = document.getElementById('commentsCount');
    if (countEl) {
      countEl.textContent = `Đánh giá (${count})`;
    }
  }
  
  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      setupPageLoadAnimation();
      // Use global search/user/cart handlers from Scripts/scripts.js
      loadProductData();
      setupQuantityControls();
      setupActionButtons();
      setupInfoUI();
      setupZoomLens();
      initPaymentModal();
      setupComments();
    });
  } else {
    setupPageLoadAnimation();
    // Use global search/user/cart handlers from Scripts/scripts.js
    loadProductData();
    setupQuantityControls();
    setupActionButtons();
    setupInfoUI();
    setupZoomLens();
    initPaymentModal();
    setupComments();
  }

  // Payment Modal Functions
  function initPaymentModal() {
    const paymentModal = document.getElementById('paymentModal');
    const paymentClose = document.getElementById('paymentClose');
    const confirmOrderBtn = document.getElementById('confirmOrder');
    
    // Close modal handlers
    if (paymentClose) {
      paymentClose.addEventListener('click', closePaymentModal);
    }
    
    if (paymentModal) {
      paymentModal.addEventListener('click', (e) => {
        if (e.target === paymentModal) {
          closePaymentModal();
        }
      });
    }
    
    // Confirm order handler - redirect to checkout page
    if (confirmOrderBtn) {
      confirmOrderBtn.addEventListener('click', redirectToCheckout);
    }
  }
  
  // Remove window.openPaymentModal - use the local openPaymentModal function instead
  
  function openPaymentModal() {
    if (!currentProductData) {
      console.error('No product data available');
      showNotification('Không thể mở form thanh toán. Vui lòng thử lại.', 'error');
      return;
    }
    
    const modal = document.getElementById('paymentModal');
    if (!modal) {
      console.error('Payment modal not found');
      return;
    }
    
    const quantityInput = document.getElementById('quantity');
    const warning = document.getElementById('quantityWarning');
    const max = getSelectedSizeStock();
    const qty = parseInt(quantityInput?.value, 10) || 1;
    if (max <= 0 || qty > max) {
      const msg = max <= 0 
        ? 'Sản phẩm đã hết hàng. Vui lòng chọn sản phẩm hoặc size khác.'
        : `Chỉ còn ${max} sản phẩm trong kho. Bạn không thể mua ${qty} sản phẩm.`;
      if (warning) {
        warning.style.display = 'block';
        warning.textContent = msg;
      }
      alert(msg);
      return;
    }
    
    populatePaymentModal(currentProductData);
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
  
  function populatePaymentModal(product) {
    const size = document.querySelector('input[name="size"]:checked')?.value || 
                 document.querySelector('.size-option.selected')?.textContent?.trim()?.split(' ')[0] || 'M';
    const quantityInput = document.getElementById('quantity');
    const warning = document.getElementById('quantityWarning');
    const stock = getSelectedSizeStock();
    let quantity = parseInt(quantityInput?.value, 10);
    if (!Number.isFinite(quantity) || quantity < 1) {
      quantity = 1;
    }
    if (stock > 0 && quantity > stock) {
      quantity = stock;
      if (quantityInput) quantityInput.value = stock;
      if (warning) {
        warning.style.display = 'block';
        warning.textContent = `Chỉ còn ${stock} sản phẩm trong kho. Số lượng đã được điều chỉnh về ${stock}.`;
      }
      alert(`Chỉ còn ${stock} sản phẩm trong kho. Số lượng đã được điều chỉnh về ${stock}.`);
    }
    if (stock <= 0) {
      alert('Sản phẩm đã hết hàng. Vui lòng chọn size khác.');
      return;
    }
    // Use finalPrice (sale price) if available, otherwise use base price
    const unitPrice = typeof product.finalPrice === 'number' ? product.finalPrice : 
                     (typeof product.price === 'number' ? product.price : 0);
    const total = unitPrice * quantity;
    
    // Update order summary
    const productNameEl = document.getElementById('paymentProductName');
    const sizeEl = document.getElementById('paymentSize');
    const quantityEl = document.getElementById('paymentQuantity');
    const totalEl = document.getElementById('paymentTotal');
    
    if (productNameEl) productNameEl.textContent = product.name || '-';
    if (sizeEl) sizeEl.textContent = size;
    if (quantityEl) quantityEl.textContent = quantity;
    if (totalEl) totalEl.textContent = formatCurrencyVND(total);
  }
  
  function redirectToCheckout() {
    if (!currentProductData) {
      showNotification('Không thể chuyển đến trang thanh toán. Vui lòng thử lại.', 'error');
      return;
    }
    
    const url = new URL(window.location.href);
    const productId = parseInt(url.searchParams.get('id'));
    const size = document.querySelector('input[name="size"]:checked')?.value || '';
    const quantityInput = document.getElementById('quantity');
    const warning = document.getElementById('quantityWarning');
    const stock = getSelectedSizeStock();
    let quantity = parseInt(quantityInput?.value, 10) || 1;
    if (stock <= 0) {
      const msg = 'Sản phẩm đã hết hàng. Vui lòng chọn size khác.';
      if (warning) {
        warning.style.display = 'block';
        warning.textContent = msg;
      }
      alert(msg);
      return;
    }
    if (quantity > stock) {
      const msg = `Chỉ còn ${stock} sản phẩm trong kho. Số lượng đã được điều chỉnh về ${stock}.`;
      quantity = stock;
      if (quantityInput) quantityInput.value = stock;
      if (warning) {
        warning.style.display = 'block';
        warning.textContent = msg;
      }
      alert(msg);
      return;
    }
    
    // Build checkout URL with order information
    const checkoutUrl = `/Home/Checkout?productId=${productId}&size=${encodeURIComponent(size)}&quantity=${quantity}`;
    window.location.href = checkoutUrl;
  }
  
  function closePaymentModal() {
    const paymentModal = document.getElementById('paymentModal');
    if (paymentModal) {
      paymentModal.style.display = 'none';
      document.body.style.overflow = '';
    }
  }
  

})();
