// Feedback page JS (header/search/cart handled globally in scripts.js)
(function initFeedback() {
    'use strict';

    function setupRatingStars() {
        const stars = document.querySelectorAll('.star');
        const ratingText = document.getElementById('ratingText');
        let currentRating = 0;

        stars.forEach((star, index) => {
            star.addEventListener('click', function () {
                currentRating = index + 1;
                updateStars();
                updateRatingText();
                const hidden = document.getElementById('rating');
                if (hidden) hidden.value = String(currentRating);
            });

            star.addEventListener('mouseenter', function () {
                highlightStars(index + 1);
            });
        });

        const starsContainer = document.getElementById('ratingStars');
        if (starsContainer) {
            starsContainer.addEventListener('mouseleave', function () {
                updateStars();
            });
        }

        function updateStars() {
            stars.forEach((star, index) => {
                if (index < currentRating) {
                    star.classList.add('active');
                } else {
                    star.classList.remove('active');
                }
            });
        }

        function highlightStars(rating) {
            stars.forEach((star, index) => {
                if (index < rating) {
                    star.style.color = '#f39c12';
                } else {
                    star.style.color = '#ddd';
                }
            });
        }

        function updateRatingText() {
            const texts = ['Chưa đánh giá', 'Rất tệ', 'Tệ', 'Bình thường', 'Tốt', 'Rất tốt'];
            if (ratingText) {
                ratingText.textContent = texts[currentRating] || 'Chưa đánh giá';
            }
        }
    }

    function setupFormHandling() {
        const form = document.getElementById('feedbackForm');
        const resetBtn = document.getElementById('resetBtn');
        const submitBtn = document.getElementById('submitBtn');

        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                handleFormSubmit();
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', function () {
                resetForm();
            });
        }

        function handleFormSubmit() {
            const formData = new FormData(form);
            const name = (formData.get('customerName') || '').toString().trim();
            const email = (formData.get('customerEmail') || '').toString().trim();
            const type = (formData.get('feedbackType') || 'General').toString().trim();
            const msg = (formData.get('feedbackMessage') || '').toString().trim();
            const activeStars = document.querySelectorAll('#ratingStars .star.active').length;
            const rating = activeStars || 0;

            let isValid = true;
            [['customerName', name], ['customerEmail', email], ['feedbackType', type], ['feedbackMessage', msg]].forEach(([id, val]) => {
                const input = document.getElementById(id);
                if (!val) {
                    showFieldError(input, 'Trường này là bắt buộc');
                    isValid = false;
                } else {
                    clearFieldError(input);
                }
            });

            const emailInput = document.getElementById('customerEmail');
            if (email && !isValidEmail(email)) {
                showFieldError(emailInput, 'Email không hợp lệ');
                isValid = false;
            }

            if (!isValid) return;

            submitBtn.textContent = 'Đang gửi...';
            submitBtn.disabled = true;

            const body = `customerName=${encodeURIComponent(name)}&email=${encodeURIComponent(email)}&type=${encodeURIComponent(type)}&rating=${encodeURIComponent(rating)}&message=${encodeURIComponent(msg)}`;
            fetch('/Home/SubmitFeedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body
            })
                .then(r => r.json())
                .then(data => {
                    if (data.success) {
                        showNotification('Cảm ơn bạn đã gửi phản hồi!', 'success');
                        resetForm();
                    } else {
                        showNotification(data.message || 'Gửi phản hồi thất bại', 'error');
                    }
                })
                .catch(() => showNotification('Có lỗi khi gửi phản hồi', 'error'))
                .finally(() => {
                    submitBtn.textContent = 'Gửi phản hồi';
                    submitBtn.disabled = false;
                });
        }

        function resetForm() {
            form.reset();
            clearAllFieldErrors();
            const stars = document.querySelectorAll('.star');
            stars.forEach(star => star.classList.remove('active'));
            const ratingText = document.getElementById('ratingText');
            if (ratingText) ratingText.textContent = 'Chưa đánh giá';
        }

        function isValidEmail(email) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return emailRegex.test(email);
        }

        function showFieldError(input, message) {
            clearFieldError(input);
            const errorDiv = document.createElement('div');
            errorDiv.className = 'field-error';
            errorDiv.textContent = message;
            input.parentNode.appendChild(errorDiv);
            input.style.borderColor = '#e74c3c';
        }

        function clearFieldError(input) {
            const errorDiv = input.parentNode.querySelector('.field-error');
            if (errorDiv) {
                errorDiv.remove();
            }
            input.style.borderColor = '#e1e8ed';
        }

        function clearAllFieldErrors() {
            const errorDivs = document.querySelectorAll('.field-error');
            errorDivs.forEach(div => div.remove());
            const inputs = form.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                input.style.borderColor = '#e1e8ed';
            });
        }
    }

    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);

        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 5000);
    }

    function setupScrollToTop() {
        const scrollBtn = document.createElement('button');
        scrollBtn.className = 'scroll-to-top';
        scrollBtn.innerHTML = '↑';
        scrollBtn.setAttribute('aria-label', 'Lên đầu trang');
        document.body.appendChild(scrollBtn);

        window.addEventListener('scroll', function () {
            if (window.pageYOffset > 300) {
                scrollBtn.classList.add('visible');
            } else {
                scrollBtn.classList.remove('visible');
            }
        });

        scrollBtn.addEventListener('click', function () {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }

    function setupNewsletterSubscription() {
        const newsletterForm = document.querySelector('.newsletter-form');
        if (newsletterForm) {
            newsletterForm.addEventListener('submit', function (e) {
                e.preventDefault();
                const email = this.querySelector('.newsletter-input').value;
                if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    showNotification('Cảm ơn bạn đã đăng ký nhận tin!', 'success');
                    this.reset();
                } else {
                    showNotification('Vui lòng nhập email hợp lệ', 'error');
                }
            });
        }
    }

    function init() {
        setupRatingStars();
        setupFormHandling();
        setupScrollToTop();
        setupNewsletterSubscription();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
// Feedback Page JavaScript
(function initFeedback() {
    'use strict';

    // Header search/cart behavior dùng chung từ scripts.js nên không lặp lại ở đây

    function debounce(fn, delay){
        let t; return function(){ clearTimeout(t); t = setTimeout(() => fn.apply(this, arguments), delay); };
    }

    // Suggest products from products.json
    function handleSearchSuggest(){
        const searchInput = document.getElementById('searchInput');
        const term = (searchInput?.value || '').trim().toLowerCase();
        const box = document.querySelector('.search-suggestions');
        if (!box) return;
        if (!term){ box.classList.remove('visible'); box.innerHTML = ''; return; }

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
                            window.location.href = '/Home/ChiTietSanPham';
                        }
                    });
                });
            })
            .catch(() => {
                // Fallback từ DOM hiện tại nếu fetch JSON lỗi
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
                        window.location.href = '/Home/ChiTietSanPham';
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
            searchIcon.classList.remove('active');
            searchContainer.classList.remove('active');
            
            // Clear input
            if (searchInput) {
                searchInput.value = '';
            }
        }
    }

    function setupSearchFunctionalityFallback() {
        const searchIcon = document.getElementById('searchIcon');
        const searchContainer = document.getElementById('searchContainer');
        const searchInput = document.getElementById('searchInput');
        const searchClose = document.getElementById('searchClose');

        if (!searchIcon || !searchContainer) {
            return;
        }

        if (searchIcon.dataset.feedbackBound === 'true') {
            return;
        }
        searchIcon.dataset.feedbackBound = 'true';

        let suggestionBox = searchContainer.querySelector('.search-suggestions');
        if (!suggestionBox) {
            suggestionBox = document.createElement('div');
            suggestionBox.className = 'search-suggestions';
            searchContainer.appendChild(suggestionBox);
        }

        searchIcon.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();

            if (searchContainer.classList.contains('active')) {
                closeSearch();
            } else {
                openSearch();
            }
        });

        searchContainer.addEventListener('click', function (e) {
            e.stopPropagation();
        });

        if (searchClose) {
            searchClose.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                closeSearch();
            });
        }

        document.addEventListener('click', function (e) {
            if (!searchContainer.contains(e.target) && !searchIcon.contains(e.target)) {
                closeSearch();
                suggestionBox.classList.remove('visible');
                suggestionBox.innerHTML = '';
            }
        });

        if (searchInput) {
            searchInput.addEventListener('input', debounce(handleSearchSuggest, 250));

            searchInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const term = (searchInput.value || '').trim();
                    if (!term) {
                        closeSearch();
                        return;
                    }

                    const firstItem = suggestionBox.querySelector('.search-suggestion-item');
                    if (firstItem) {
                        firstItem.click();
                    } else {
                        window.location.href = `/Home/SanPham?search=${encodeURIComponent(term)}`;
                    }
                }
            });
        }
    }

    function setupSearchFunctionalitySafe() {
        if (typeof window.setupSearchFunctionality === 'function') {
            window.setupSearchFunctionality();
        } else {
            setupSearchFunctionalityFallback();
        }
    }

    // Rating stars functionality
    function setupRatingStars() {
        const stars = document.querySelectorAll('.star');
        const ratingText = document.getElementById('ratingText');
        let currentRating = 0;

        stars.forEach((star, index) => {
            star.addEventListener('click', function() {
                currentRating = index + 1;
                updateStars();
                updateRatingText();
                const hidden = document.getElementById('rating');
                if (hidden) hidden.value = String(currentRating);
            });

            star.addEventListener('mouseenter', function() {
                highlightStars(index + 1);
            });
        });

        document.getElementById('ratingStars').addEventListener('mouseleave', function() {
            updateStars();
        });

        function updateStars() {
            stars.forEach((star, index) => {
                if (index < currentRating) {
                    star.classList.add('active');
                } else {
                    star.classList.remove('active');
                }
            });
        }

        function highlightStars(rating) {
            stars.forEach((star, index) => {
                if (index < rating) {
                    star.style.color = '#f39c12';
                } else {
                    star.style.color = '#ddd';
                }
            });
        }

        function updateRatingText() {
            const texts = ['Chưa đánh giá', 'Rất tệ', 'Tệ', 'Bình thường', 'Tốt', 'Rất tốt'];
            if (ratingText) {
                ratingText.textContent = texts[currentRating] || 'Chưa đánh giá';
            }
        }
    }

    // Form handling
    function setupFormHandling() {
        const form = document.getElementById('feedbackForm');
        const resetBtn = document.getElementById('resetBtn');
        const submitBtn = document.getElementById('submitBtn');

        if (form) {
            form.addEventListener('submit', function(e) {
                e.preventDefault();
                handleFormSubmit();
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', function() {
                resetForm();
            });
        }

        function handleFormSubmit() {
            const formData = new FormData(form);
            const name = (formData.get('customerName') || '').toString().trim();
            const email = (formData.get('customerEmail') || '').toString().trim();
            const type = (formData.get('feedbackType') || 'General').toString().trim();
            const msg = (formData.get('feedbackMessage') || '').toString().trim();

            // rating lấy từ sao (nếu có), fallback 0
            const activeStars = document.querySelectorAll('#ratingStars .star.active').length;
            const rating = activeStars || 0;
            
            // Validate required fields
            let isValid = true;
            [['customerName', name], ['customerEmail', email], ['feedbackType', type], ['feedbackMessage', msg]].forEach(([id, val]) => {
                const input = document.getElementById(id);
                if (!val) {
                    showFieldError(input, 'Trường này là bắt buộc');
                    isValid = false;
                } else {
                    clearFieldError(input);
                }
            });

            const emailInput = document.getElementById('customerEmail');
            if (email && !isValidEmail(email)) {
                showFieldError(emailInput, 'Email không hợp lệ');
                isValid = false;
            }

            if (!isValid) return;

            // Show loading state
            submitBtn.textContent = 'Đang gửi...';
            submitBtn.disabled = true;

            // Submit thực tới server
            const body = `customerName=${encodeURIComponent(name)}&email=${encodeURIComponent(email)}&type=${encodeURIComponent(type)}&rating=${encodeURIComponent(rating)}&message=${encodeURIComponent(msg)}`;
            fetch('/Home/SubmitFeedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body
            })
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    showNotification('Cảm ơn bạn đã gửi phản hồi!', 'success');
                    resetForm();
                } else {
                    showNotification(data.message || 'Gửi phản hồi thất bại', 'error');
                }
            })
            .catch(() => showNotification('Có lỗi khi gửi phản hồi', 'error'))
            .finally(() => {
                submitBtn.textContent = 'Gửi phản hồi';
                submitBtn.disabled = false;
            });
        }

        function resetForm() {
            form.reset();
            clearAllFieldErrors();
            
            // Reset rating
            const stars = document.querySelectorAll('.star');
            stars.forEach(star => star.classList.remove('active'));
            const ratingText = document.getElementById('ratingText');
            if (ratingText) {
                ratingText.textContent = 'Chưa đánh giá';
            }
        }

        function isValidEmail(email) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            return emailRegex.test(email);
        }

        function showFieldError(input, message) {
            clearFieldError(input);
            const errorDiv = document.createElement('div');
            errorDiv.className = 'field-error';
            errorDiv.textContent = message;
            input.parentNode.appendChild(errorDiv);
            input.style.borderColor = '#e74c3c';
        }

        function clearFieldError(input) {
            const errorDiv = input.parentNode.querySelector('.field-error');
            if (errorDiv) {
                errorDiv.remove();
            }
            input.style.borderColor = '#e1e8ed';
        }

        function clearAllFieldErrors() {
            const errorDivs = document.querySelectorAll('.field-error');
            errorDivs.forEach(div => div.remove());
            
            const inputs = form.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                input.style.borderColor = '#e1e8ed';
            });
        }
    }

    // Notification system
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Show notification
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        // Hide notification after 5 seconds
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 5000);
    }

    // Scroll to top functionality
    function setupScrollToTop() {
        // Create scroll to top button
        const scrollBtn = document.createElement('button');
        scrollBtn.className = 'scroll-to-top';
        scrollBtn.innerHTML = '↑';
        scrollBtn.setAttribute('aria-label', 'Lên đầu trang');
        document.body.appendChild(scrollBtn);

        // Show/hide button based on scroll position
        window.addEventListener('scroll', function() {
            if (window.pageYOffset > 300) {
                scrollBtn.classList.add('visible');
            } else {
                scrollBtn.classList.remove('visible');
            }
        });

        // Scroll to top when clicked
        scrollBtn.addEventListener('click', function() {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }

    // Newsletter subscription
    function setupNewsletterSubscription() {
        const newsletterForm = document.querySelector('.newsletter-form');
        if (newsletterForm) {
            newsletterForm.addEventListener('submit', function(e) {
                e.preventDefault();
                const email = this.querySelector('.newsletter-input').value;
                if (email && isValidEmail(email)) {
                    showNotification('Cảm ơn bạn đã đăng ký nhận tin!', 'success');
                    this.reset();
                } else {
                    showNotification('Vui lòng nhập email hợp lệ', 'error');
                }
            });
        }
    }

    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Initialize all functionality
    function init() {
        setupSearchFunctionalitySafe();
        setupRatingStars();
        setupFormHandling();
        setupScrollToTop();
        setupNewsletterSubscription();
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();



