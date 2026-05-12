// Registration Page JavaScript
(function initDangKy() {
    'use strict';

    function setupPhoneField(formEl) {
        const phoneInput = formEl ? formEl.querySelector('input[name="phone"]') : null;
        if (!phoneInput) {
            return;
        }

        const errorText = 'Số điện thoại phải gồm đúng 10 chữ số.';

        const normalizePhone = () => {
            const digits = phoneInput.value.replace(/\D/g, '').slice(0, 10);
            if (digits !== phoneInput.value) {
                phoneInput.value = digits;
            }
            phoneInput.setCustomValidity('');
        };

        phoneInput.addEventListener('input', normalizePhone);
        phoneInput.addEventListener('blur', normalizePhone);

        phoneInput.addEventListener('invalid', function () {
            if (phoneInput.value.length !== 10) {
                phoneInput.setCustomValidity(errorText);
            }
        });

        if (formEl) {
            formEl.addEventListener('submit', function (evt) {
                normalizePhone();
                if (phoneInput.value.length !== 10) {
                    phoneInput.setCustomValidity(errorText);
                    phoneInput.reportValidity();
                    evt.preventDefault();
                }
            });
        }
    }

    // Simple form submission - adds UX + validation helpers
    function setupRegistrationForm() {
        const registrationForm = document.querySelector('.registration-form');
        
        if (registrationForm) {
            console.log('Registration form found, setting up...');
            setupPhoneField(registrationForm);
            
            registrationForm.addEventListener('submit', function(e) {
                console.log('Form submit event triggered');
                
                // Show loading message
                const submitBtn = document.querySelector('.register-button');
                if (submitBtn) {
                    submitBtn.textContent = 'ĐANG XỬ LÝ...';
                    submitBtn.disabled = true;
                }
                
                console.log('Form submitting to server...');
                // Let form submit naturally - NO preventDefault
            });
        } else {
            console.log('Registration form NOT found!');
        }
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupRegistrationForm);
    } else {
        setupRegistrationForm();
    }

})();