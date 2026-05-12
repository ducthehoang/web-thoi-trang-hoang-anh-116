// User page functionality
(function () {
  const DEFAULT_AVATAR = '/Content/image/user.jpg';
  // Load user profile data when page loads
  document.addEventListener('DOMContentLoaded', function() {
    loadUserProfile();
    loadUserOrders();
    loadUserFavorites();

    const changeBtn = document.getElementById('changeAvatarBtn');
    const fileInput = document.getElementById('avatarInput');
    const avatarImg = document.getElementById('userAvatar');
    const avatarForm = document.getElementById('avatarForm');

    if (changeBtn && fileInput) {
      changeBtn.addEventListener('click', function() { fileInput.click(); });
      fileInput.addEventListener('change', function() {
        if (!fileInput.files || fileInput.files.length === 0) return;
        const formData = new FormData(avatarForm);
        fetch('/Home/UpdateAvatar', { method: 'POST', body: formData })
          .then(r => r.json())
          .then(d => {
            if (d.success && d.url && avatarImg) {
              avatarImg.src = d.url + '?t=' + Date.now();
            } else {
              alert(d.message || 'Cập nhật ảnh thất bại');
            }
          })
          .catch(() => alert('Có lỗi khi tải ảnh lên'));
      });
    }
  });

  function selectPanel(targetId) {
    document.querySelectorAll('.user-panel').forEach(function (p) {
      p.classList.remove('active');
    });
    var el = document.querySelector(targetId);
    if (el) el.classList.add('active');
  }

  document.querySelectorAll('.user-nav-item').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.user-nav-item').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var target = btn.getAttribute('data-target');
      if (target) selectPanel(target);
      if (target === '#favorites') loadUserFavorites();
      if (target === '#feedbackReplies') loadFeedbackReplies();
    });
  });

  // Load user profile from API
  function loadUserProfile() {
    console.log('Loading user profile...'); // Debug log
    
    fetch('/Home/GetUserProfile')
      .then(response => {
        console.log('Response status:', response.status); // Debug log
        return response.json();
      })
      .then(data => {
        console.log('API Response:', data); // Debug log
        
        if (data.success && data.profile) {
          displayUserProfile(data.profile);
        } else {
          console.error('Error loading user profile:', data.message);
          showError('Không thể tải thông tin người dùng: ' + (data.message || 'Unknown error'));
        }
      })
      .catch(error => {
        console.error('Error:', error);
        showError('Có lỗi xảy ra khi tải thông tin');
      });
  }

  // Load user favorites
  function loadUserFavorites() {
    const grid = document.getElementById('favoritesGrid');
    if (!grid) return;
    grid.innerHTML = '<div class="loading">Đang tải...</div>';
    fetch('/Home/GetUserFavoriteProducts')
      .then(r => r.json())
      .then(d => {
        if (!d.success) { grid.innerHTML = '<p class="empty">Chưa có sản phẩm yêu thích.</p>'; return; }
        const items = Array.isArray(d.products) ? d.products : [];
        if (items.length === 0) { grid.innerHTML = '<p class="empty">Chưa có sản phẩm yêu thích.</p>'; return; }
        grid.innerHTML = items.map(p => `
          <div class="favorite-card">
            <a class="favorite-link" href="/Home/ChiTietSanPham?id=${encodeURIComponent(p.id)}">
              <div class="favorite-image"><img src="${p.image || ''}" alt="${p.name || ''}"/></div>
              <div class="favorite-info">
                <span class="favorite-name">${p.name || ''}</span>
                <span class="favorite-price">${formatCurrency(p.price || 0)}</span>
              </div>
            </a>
          </div>
        `).join('');
      })
      .catch(() => { grid.innerHTML = '<p class="empty">Không thể tải sản phẩm yêu thích.</p>'; });
  }

  // Display user profile data
  function displayUserProfile(profile) {
    console.log('Profile data received:', profile); // Debug log
    
    const displayFullName = document.getElementById('displayFullName');
    const displayEmail = document.getElementById('displayEmail');
    const displayPhone = document.getElementById('displayPhone');
    const displayAddress = document.getElementById('displayAddress');
    const displayCreatedAt = document.getElementById('displayCreatedAt');
    const sidebarEmail = document.getElementById('sidebarEmail');
    const avatarImg = document.getElementById('userAvatar');

    if (displayFullName) {
      displayFullName.textContent = profile.FullName || 'Chưa cập nhật';
    }
    
    if (displayEmail) {
      displayEmail.textContent = profile.Email || 'Chưa cập nhật';
    }
    
    if (displayPhone) {
      displayPhone.textContent = profile.Phone || 'Chưa cập nhật';
    }

    if (displayAddress) {
      displayAddress.textContent = profile.Address || 'Chưa cập nhật';
    }

    if (sidebarEmail) {
      sidebarEmail.textContent = profile.Email || 'Chưa cập nhật';
    }
    
    if (displayCreatedAt) {
      const formatted = formatDate(profile.CreatedAt);
      displayCreatedAt.textContent = formatted === 'N/A' ? 'Chưa cập nhật' : formatted;
    }

    if (avatarImg) {
      avatarImg.src = profile.Avatar || DEFAULT_AVATAR;
    }
  }

  // Show error message
  function showError(message) {
    const displayFullName = document.getElementById('displayFullName');
    const displayEmail = document.getElementById('displayEmail');
    const displayPhone = document.getElementById('displayPhone');
    const displayAddress = document.getElementById('displayAddress');
    const displayCreatedAt = document.getElementById('displayCreatedAt');

    if (displayFullName) displayFullName.textContent = 'Lỗi tải dữ liệu';
    if (displayEmail) displayEmail.textContent = 'Lỗi tải dữ liệu';
    if (displayPhone) displayPhone.textContent = 'Lỗi tải dữ liệu';
    if (displayAddress) displayAddress.textContent = 'Lỗi tải dữ liệu';
    if (displayCreatedAt) displayCreatedAt.textContent = 'Lỗi tải dữ liệu';
  }

  // Load user orders
  function loadUserOrders() {
    console.log('Loading user orders...');
    
    fetch('/Home/GetUserOrders')
      .then(response => response.json())
      .then(data => {
        console.log('Orders data:', data);
        
        if (data.success) {
          displayUserOrders(data.orders);
        } else {
          console.error('Error loading orders:', data.message);
          showOrdersError('Không thể tải đơn hàng: ' + (data.message || 'Unknown error'));
        }
      })
      .catch(error => {
        console.error('Error loading orders:', error);
        showOrdersError('Có lỗi xảy ra khi tải đơn hàng');
      });
  }

  // Display user orders
  function displayUserOrders(orders) {
    const ordersList = document.getElementById('ordersList');
    
    if (!ordersList) return;
    
    if (orders.length === 0) {
      ordersList.innerHTML = '<p>Chưa có đơn hàng nào.</p>';
      ordersList.classList.add('empty');
      return;
    }
    
    ordersList.classList.remove('empty');
    ordersList.innerHTML = '';
    
    orders.forEach(order => {
      const shortCode = String(order.orderNumber || order.id || '').slice(-6);
      const itemsTotal = resolveNumber(order.itemsTotal, Math.max(0, (order.totalAmount || 0) - (order.shippingFee || 0) + (order.discountAmount || 0)));
      const shippingFee = resolveNumber(order.shippingFee, 0);
      const discountAmount = resolveNumber(order.discountAmount, 0);
      const finalTotal = resolveNumber(order.totalAmount, 0);

      const orderElement = document.createElement('div');
      orderElement.className = 'order-item';
      orderElement.innerHTML = `
        <div class="order-header">
          <div>
            <h4>Đơn hàng #${shortCode}</h4>
            <div class="order-meta">
              <span>Ngày đặt: ${formatDate(order.createdAt)}</span>
              <span>Phương thức: ${(order.paymentMethod || 'COD').toUpperCase()}</span>
            </div>
          </div>
          <span class="order-status status-${(order.status || 'Pending').toLowerCase()}">${getStatusText(order.status)}</span>
        </div>
        <div class="order-items" id="order-items-${order.id}">
          <div class="order-items-loading">Đang tải sản phẩm...</div>
        </div>
        <div class="order-summary" id="order-summary-${order.id}">
          <div class="order-summary-row">
            <span>Tạm tính</span>
            <strong>${formatCurrency(itemsTotal)}</strong>
          </div>
          ${discountAmount > 0 ? `
            <div class="order-summary-row discount">
              <span>Mã giảm giá</span>
              <strong>- ${formatCurrency(discountAmount)}</strong>
            </div>` : ''}
          <div class="order-summary-row">
            <span>Phí giao hàng</span>
            <strong>${shippingFee <= 0 ? 'Miễn phí' : formatCurrency(shippingFee)}</strong>
          </div>
          <div class="order-summary-row total">
            <span>Tổng cộng</span>
            <strong>${formatCurrency(finalTotal)}</strong>
          </div>
        </div>
      `;
      ordersList.appendChild(orderElement);

      // Load items for each order and render inline
      fetch(`/Home/GetOrderItems/${order.id}`)
        .then(r => r.json())
        .then(data => {
          const container = document.getElementById(`order-items-${order.id}`);
          if (!container) return;
          if (!data.success || !data.orderItems || data.orderItems.length === 0) {
            container.innerHTML = '<div class="order-items-empty">Không có sản phẩm</div>';
            return;
          }
          container.innerHTML = data.orderItems.map(item => `
            <div class="order-product">
              <div class="op-thumb"><img src="${item.image || ''}" alt="${item.productName || ''}"></div>
              <div class="op-info">
                <div class="op-name">${item.productName || ''}</div>
                <div class="op-meta">Size: <strong>${item.size || '-'}</strong> · SL: <strong>${item.quantity}</strong></div>
              </div>
              <div class="op-price">Tổng: ${formatCurrency(item.totalPrice || 0)}</div>
            </div>
          `).join('');
        })
        .catch(() => {
          const container = document.getElementById(`order-items-${order.id}`);
          if (container) container.innerHTML = '<div class="order-items-empty">Không thể tải sản phẩm</div>';
        });
    });
  }

  function resolveNumber(value, fallback) {
    if (typeof value === 'number' && !isNaN(value)) {
      return value;
    }
    if (typeof value === 'string') {
      const parsed = Number(value.replace(/[^0-9.-]/g, ''));
      if (!isNaN(parsed)) {
        return parsed;
      }
    }
    return typeof fallback === 'number' && !isNaN(fallback) ? fallback : 0;
  }

  // Show orders error
  function showOrdersError(message) {
    const ordersList = document.getElementById('ordersList');
    if (ordersList) {
      ordersList.innerHTML = `<p class="error">${message}</p>`;
      ordersList.classList.add('empty');
    }
  }

  // Get status text in Vietnamese
  function getStatusText(status) {
    const statusMap = {
      'Pending': 'Chờ duyệt',
      'Approved': 'Đã duyệt',
      'Rejected': 'Từ chối',
      'Shipped': 'Đang giao',
      'Delivered': 'Đã giao'
    };
    return statusMap[status] || status;
  }

  // Format currency
  function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  }

  // Format date
  function formatDate(dateInput) {
    if (!dateInput) return 'N/A';
    let d;
    if (typeof dateInput === 'string') {
      const m = /Date\((\d+)\)/.exec(dateInput);
      if (m) {
        d = new Date(parseInt(m[1], 10));
      } else {
        d = new Date(dateInput);
      }
    } else {
      d = new Date(dateInput);
    }
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('vi-VN');
  }

  // View order details
  window.viewOrderDetails = function(orderId) {
    fetch(`/Home/GetOrderItems/${orderId}`)
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          showOrderDetailsModal(data.orderItems);
        } else {
          alert('Không thể tải chi tiết đơn hàng: ' + data.message);
        }
      })
      .catch(error => {
        console.error('Error loading order details:', error);
        alert('Có lỗi xảy ra khi tải chi tiết đơn hàng');
      });
  };

  // Show order details modal
  function showOrderDetailsModal(orderItems) {
    let modalHtml = `
      <div id="orderDetailsModal" class="modal" style="display: block;">
        <div class="modal-content">
          <div class="modal-header">
            <h3>Chi tiết đơn hàng</h3>
            <span class="close" onclick="closeOrderDetailsModal()">&times;</span>
          </div>
          <div class="modal-body">
            <table class="order-items-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Size</th>
                  <th>Số lượng</th>
                  <th>Đơn giá</th>
                  <th>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
    `;
    
    orderItems.forEach(item => {
      modalHtml += `
        <tr>
          <td>${item.productName}</td>
          <td>${item.size}</td>
          <td>${item.quantity}</td>
          <td>${formatCurrency(item.unitPrice)}</td>
          <td>${formatCurrency(item.totalPrice)}</td>
        </tr>
      `;
    });
    
    modalHtml += `
              </tbody>
            </table>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" onclick="closeOrderDetailsModal()">Đóng</button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  // Close order details modal
  window.closeOrderDetailsModal = function() {
    const modal = document.getElementById('orderDetailsModal');
    if (modal) {
      modal.remove();
    }
  };

  // Feedback replies
  let feedbackRepliesLoaded = false;
  function loadFeedbackReplies(force = false) {
    if (feedbackRepliesLoaded && !force) return;
    const listEl = document.getElementById('feedbackRepliesList');
    if (!listEl) return;
    listEl.innerHTML = '<p class="loading">Đang tải phản hồi...</p>';
    fetch('/Home/GetUserFeedbackReplies')
      .then(r => r.json())
      .then(data => {
        if (!data.success) {
          listEl.innerHTML = `<p class="error">${data.message || 'Không thể tải phản hồi.'}</p>`;
          return;
        }
        const items = Array.isArray(data.feedbacks) ? data.feedbacks : [];
        // Chỉ hiển thị các feedback đã có phản hồi từ admin
        const repliedItems = items.filter(item => item.adminReply && item.adminReply.trim().length > 0);
        if (repliedItems.length === 0) {
          listEl.innerHTML = '<p class="empty">Chưa có phản hồi nào từ admin.</p>';
          return;
        }
        feedbackRepliesLoaded = true;
        listEl.innerHTML = repliedItems.map(item => {
          const createdAt = formatDate(item.createdAt);
          const replyAt = item.replyAt ? formatDate(item.replyAt) : null;
          const adminLabel = replyAt ? `Admin (${replyAt})` : 'Admin';
          return `
            <div class="feedback-card">
              <div class="feedback-row user">
                <div class="feedback-label">Bạn (${createdAt})</div>
                <p>${escapeHtml(item.message || '')}</p>
              </div>
              <div class="feedback-row admin has-reply">
                <div class="feedback-label">${adminLabel}</div>
                <p>${escapeHtml(item.adminReply)}</p>
              </div>
            </div>
          `;
        }).join('');
      })
      .catch(() => {
        listEl.innerHTML = '<p class="error">Có lỗi xảy ra khi tải phản hồi.</p>';
      });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, function (match) {
      const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return map[match];
    });
  }

  // Logout function
  window.logout = function() {
    if (confirm('Bạn có chắc chắn muốn đăng xuất?')) {
      // Clear session and redirect to login
      fetch('/Home/Logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      })
      .then(() => {
        window.location.href = '/Home/DangNhap';
      })
      .catch(error => {
        console.error('Logout error:', error);
        // Still redirect even if API call fails
        window.location.href = '/Home/DangNhap';
      });
    }
  };

  // Edit info button
  const editInfoBtn = document.getElementById('editInfoBtn');
  if (editInfoBtn) {
    editInfoBtn.addEventListener('click', function() {
      alert('Tính năng chỉnh sửa thông tin sẽ được phát triển trong tương lai');
    });
  }

  // Password form submit demo
  var pwdForm = document.getElementById('passwordForm');
  if (pwdForm) {
    pwdForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var newPwd = document.getElementById('newPassword').value;
      var confirmPwd = document.getElementById('confirmPassword').value;
      if (newPwd !== confirmPwd) {
        alert('Mật khẩu xác nhận không khớp');
        return;
      }
      alert('Đổi mật khẩu thành công (demo)');
    });
  }
})();
