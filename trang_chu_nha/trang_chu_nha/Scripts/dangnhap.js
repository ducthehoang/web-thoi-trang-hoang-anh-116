// Login Page JavaScript
(function initDangNhap() {
    'use strict';

    // Form validation and submission
    function setupLoginForm() {
        const loginForm = document.querySelector('.registration-form');
        const emailInput = document.querySelector('input[name="email"]');
        const passwordInput = document.querySelector('input[name="password"]');

        // Chỉ xử lý cho trang đăng nhập (có email và password)
        if (loginForm && emailInput && passwordInput) {
            loginForm.addEventListener('submit', function(e) {
                e.preventDefault();
                
                // Basic validation
                if (!emailInput.value || !passwordInput.value) {
                    alert('Vui lòng nhập đầy đủ thông tin!');
                    return;
                }

                // Email validation
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(emailInput.value)) {
                    alert('Vui lòng nhập email hợp lệ!');
                    return;
                }

                // Password validation (minimum 6 characters)
                if (passwordInput.value.length < 6) {
                    alert('Mật khẩu phải có ít nhất 6 ký tự!');
                    return;
                }

                // Simulate login process
                console.log('Đăng nhập với:', {
                    email: emailInput.value,
                    password: passwordInput.value
                });

                // Show success message
                alert('Đăng nhập thành công!');
                
                // Redirect to home page
                window.location.href = '/Home/Index';
            });
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupLoginForm);
    } else {
        setupLoginForm();
    }

})();
