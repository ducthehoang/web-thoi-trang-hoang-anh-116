// About Us Page JavaScript
(function initAboutUs() {
    'use strict';

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            setupSearchFunctionality();
            setupScrollToTop();
            setupSmoothScrolling();
            setupAnimations();
        });
    } else {
        setupSearchFunctionality();
        setupScrollToTop();
        setupSmoothScrolling();
        setupAnimations();
    }

    // ========================= */
    // Search Functionality */
    // ========================= */
    function setupSearchFunctionality() {
        const searchIcon = document.getElementById('aboutSearchIcon');
        const searchContainer = document.getElementById('aboutSearchContainer');
        const searchInput = document.getElementById('aboutSearchInput');
        const searchClose = document.getElementById('aboutSearchClose');

        if (!searchIcon || !searchContainer || !searchInput || !searchClose) return;

        // Toggle search
        searchIcon.addEventListener('click', function(e) {
            e.stopPropagation();
            searchContainer.classList.add('active');
            searchIcon.classList.add('active');
            setTimeout(() => {
                searchInput.focus();
            }, 100);
        });

        // Close search
        function closeSearch() {
            searchContainer.classList.remove('active');
            searchIcon.classList.remove('active');
            searchInput.value = '';
        }

        searchClose.addEventListener('click', closeSearch);

        // Close when clicking outside
        document.addEventListener('click', function(e) {
            if (!searchContainer.contains(e.target) && !searchIcon.contains(e.target)) {
                closeSearch();
            }
        });

        // Handle search input
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const query = this.value.trim();
                if (query) {
                    // Redirect to SanPham page with search
                    window.location.href = '/Home/SanPham?search=' + encodeURIComponent(query);
                }
            }
        });

        // Close on Escape key
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && searchContainer.classList.contains('active')) {
                closeSearch();
            }
        });
    }

    // ========================= */
    // Scroll to Top Button */
    // ========================= */
    function setupScrollToTop() {
        const scrollBtn = document.getElementById('scrollToTop');
        if (!scrollBtn) return;

        // Show/hide button based on scroll position
        window.addEventListener('scroll', function() {
            if (window.scrollY > 300) {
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

    // ========================= */
    // Smooth Scrolling */
    // ========================= */
    function setupSmoothScrolling() {
        // Smooth scroll for anchor links
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function(e) {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });
    }

    // ========================= */
    // Animations */
    // ========================= */
    function setupAnimations() {
        // Intersection Observer for fade-in animations
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver(function(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }
            });
        }, observerOptions);

        // Observe content rows
        document.querySelectorAll('.content-row').forEach(row => {
            row.style.opacity = '0';
            row.style.transform = 'translateY(30px)';
            row.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            observer.observe(row);
        });

        // Hero banner animation
        const heroContent = document.querySelector('.hero-content');
        if (heroContent) {
            heroContent.style.opacity = '0';
            heroContent.style.transform = 'translateY(50px)';
            heroContent.style.transition = 'opacity 1s ease, transform 1s ease';
            
            setTimeout(() => {
                heroContent.style.opacity = '1';
                heroContent.style.transform = 'translateY(0)';
            }, 300);
        }
    }

    // ========================= */
    // Newsletter Subscription */
    // ========================= */
    function setupNewsletter() {
        const newsletterForm = document.querySelector('.newsletter-form');
        if (!newsletterForm) return;

        newsletterForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const email = this.querySelector('.newsletter-input').value;
            
            if (email) {
                // Simulate newsletter subscription
                showNotification('Cảm ơn bạn đã đăng ký nhận tin!', 'success');
                this.querySelector('.newsletter-input').value = '';
            }
        });
    }

    // ========================= */
    // Notification System */
    // ========================= */
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        // Styles
        notification.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: ${type === 'success' ? '#27ae60' : '#3498db'};
            color: white;
            padding: 15px 20px;
            border-radius: 5px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            z-index: 10000;
            transform: translateX(100%);
            transition: transform 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    // ========================= */
    // Image Lazy Loading */
    // ========================= */
    function setupLazyLoading() {
        const images = document.querySelectorAll('img[data-src]');
        
        const imageObserver = new IntersectionObserver(function(entries) {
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

    // ========================= */
    // Mobile Menu (if needed) */
    // ========================= */
    function setupMobileMenu() {
        // Add mobile menu functionality if needed
        const navMenu = document.querySelector('.nav-menu');
        if (!navMenu) return;

        // Create mobile menu button
        const mobileMenuBtn = document.createElement('button');
        mobileMenuBtn.className = 'mobile-menu-btn';
        mobileMenuBtn.innerHTML = '☰';
        mobileMenuBtn.style.cssText = `
            display: none;
            background: none;
            border: none;
            font-size: 24px;
            cursor: pointer;
            color: #000;
        `;

        const headerContainer = document.querySelector('.header-container');
        if (headerContainer) {
            headerContainer.appendChild(mobileMenuBtn);
        }

        // Mobile menu functionality
        mobileMenuBtn.addEventListener('click', function() {
            navMenu.classList.toggle('mobile-active');
        });

        // Responsive styles
        const style = document.createElement('style');
        style.textContent = `
            @media (max-width: 768px) {
                .mobile-menu-btn {
                    display: block !important;
                }
                .nav-menu {
                    position: absolute;
                    top: 100%;
                    left: 0;
                    right: 0;
                    background: #fff;
                    flex-direction: column;
                    padding: 20px;
                    box-shadow: 0 4px 15px rgba(0,0,0,0.1);
                    transform: translateY(-100%);
                    opacity: 0;
                    visibility: hidden;
                    transition: all 0.3s ease;
                }
                .nav-menu.mobile-active {
                    transform: translateY(0);
                    opacity: 1;
                    visibility: visible;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // Initialize all features
    setupNewsletter();
    setupLazyLoading();
    setupMobileMenu();

})();