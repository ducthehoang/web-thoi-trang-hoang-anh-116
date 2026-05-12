// Admin Dashboard Functionality
(function() {
    let currentOrderId = null;
    let currentProductId = null;
    let currentFeedbackId = null;
    const feedbackCache = {};
    const permissions = getPermissions();

    // Initialize admin dashboard
    document.addEventListener('DOMContentLoaded', function() {
        console.log('Admin dashboard initializing...');
        initializeAdminDashboard();
    });

    function initializeAdminDashboard() {
        setupNavigation();
        loadDashboardStats();

        if (permissions.isSuperAdmin) {
            loadUsers();
            loadStaffAccounts();
            setupStaffForm();
        }

        if (permissions.canManageOrders) {
            loadOrders();
            loadCartItems();
            loadFeedbacks();
        }

        if (permissions.isSuperAdmin) {
            loadShippers();
        }

        if (permissions.isSuperAdmin) {
            loadShippers();
        }

        if (permissions.canViewRevenue) {
            loadRevenue();
        }

        if (permissions.canManageInventory) {
            loadInventory();
            setupProductCreateForm();
        }

        if (permissions.canManageSaleOff) {
            loadSalePrograms();
            setupSaleProgramForm();
            loadDiscountCodes();
            setupDiscountCodeForm();
        }
    }

    function getPermissions() {
        const root = document.querySelector('.main-content');
        const data = root ? root.dataset : {};
        const parse = value => value === 'true';
        return {
            canManageOrders: parse(data.canOrders),
            canManageInventory: parse(data.canInventory),
            canManageSaleOff: parse(data.canSale),
            canViewRevenue: parse(data.canRevenue),
            isSuperAdmin: parse(data.isSuper)
        };
    }

    // Navigation functionality
    function setupNavigation() {
        const navItems = document.querySelectorAll('.admin-nav-item');
        navItems.forEach(item => {
            item.addEventListener('click', function() {
                // Remove active class from all items
                navItems.forEach(nav => nav.classList.remove('active'));
                // Add active class to clicked item
                this.classList.add('active');
                
                // Hide all panels
                document.querySelectorAll('.admin-panel').forEach(panel => {
                    panel.classList.remove('active');
                });
                
                // Show target panel
                const targetId = this.getAttribute('data-target');
                const targetPanel = document.querySelector(targetId);
                if (targetPanel) {
                    targetPanel.classList.add('active');
                    // Load data when navigating to specific panels
                    if (targetId === '#revenue') {
                        loadRevenue();
                    } else if (targetId === '#discount-codes') {
                        loadDiscountCodes();
                    } else if (targetId === '#packing') {
                        loadPackingOrders();
                    } else if (targetId === '#shipper-assignment') {
                        loadAssignmentOrders();
                    } else if (targetId === '#shippers') {
                        loadShippers();
                    } else if (targetId === '#packing') {
                        loadPackingOrders();
                    } else if (targetId === '#shipper-assignment') {
                        loadAssignmentOrders();
                    } else if (targetId === '#shippers') {
                        loadShippers();
                    }
                }
            });
        });
    }

    // Load dashboard statistics
    function loadDashboardStats() {
        const usersEl = document.getElementById('totalUsers');
        const ordersEl = document.getElementById('totalOrders');
        const pendingEl = document.getElementById('pendingOrders');
        const productsEl = document.getElementById('totalProducts');
        const totalRevenueEl = document.getElementById('totalRevenue');

        fetch('/Admin/GetDashboardStats')
            .then(r => r.json())
            .then(data => {
                if (data && data.success) {
                    if (usersEl) usersEl.textContent = data.totalUsers;
                    if (ordersEl) ordersEl.textContent = data.totalOrders;
                    if (pendingEl) pendingEl.textContent = data.pendingOrders;
                    if (productsEl) productsEl.textContent = data.totalProducts;
                }
            })
            .catch(error => console.error('Error loading dashboard stats:', error));

        if (permissions.canViewRevenue) {
            fetch('/Admin/GetRevenueSummary')
                .then(r => r.json())
                .then(data => {
                    if (data && data.success && totalRevenueEl) {
                        totalRevenueEl.textContent = formatCurrency(data.total || 0);
                        const card = document.getElementById('revenueCard');
                        if (card && !card.dataset.bound) {
                            card.dataset.bound = '1';
                            card.addEventListener('click', function() {
                                openRevenueModal(data);
                            });
                        }
                    }
                })
                .catch(error => console.error('Error loading revenue summary:', error));
        } else if (totalRevenueEl) {
            totalRevenueEl.textContent = '—';
        }
    }

    function openRevenueModal(data){
        if (!permissions.canViewRevenue) return;
        // Load fresh data from API when opening modal
        fetch('/Admin/GetRevenueDetailedStats')
            .then(r => r.json())
            .then(apiData => {
                if (apiData && apiData.success) {
                    const modal = document.getElementById('revenueModal');
                    if (!modal) return;
                    const todayEl = document.getElementById('revToday');
                    const monthEl = document.getElementById('revMonth');
                    const totalEl = document.getElementById('revTotal');
                    if (todayEl) todayEl.textContent = formatCurrency(apiData.today || 0);
                    if (monthEl) monthEl.textContent = formatCurrency(apiData.month || 0);
                    if (totalEl) totalEl.textContent = formatCurrency(apiData.total || 0);
                    modal.style.display = 'block';
                }
            })
            .catch(error => {
                console.error('Error loading revenue for modal:', error);
                // Fallback to passed data if API fails
                if (data) {
                    const modal = document.getElementById('revenueModal');
                    if (!modal) return;
                    const todayEl = document.getElementById('revToday');
                    const monthEl = document.getElementById('revMonth');
                    const totalEl = document.getElementById('revTotal');
                    if (todayEl) todayEl.textContent = formatCurrency((data.today) || 0);
                    if (monthEl) monthEl.textContent = formatCurrency((data.month) || 0);
                    if (totalEl) totalEl.textContent = formatCurrency((data.total) || 0);
                    modal.style.display = 'block';
                }
            });
    }

    window.closeRevenueModal = function(){
        const modal = document.getElementById('revenueModal');
        if (modal) modal.style.display = 'none';
    };

    // Helper functions
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        try {
            const date = new Date(dateStr);
            return date.toLocaleDateString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit' });
        } catch {
            return dateStr;
        }
    }

    function formatCurrency(amount) {
        if (amount === null || amount === undefined) return '0₫';
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
    }

    function getInitials(name) {
        if (!name) return '?';
        const parts = name.trim().split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
        }
        return name.substring(0, 2).toUpperCase();
    }

    // Load users - Table
    function loadUsers() {
        if (!permissions.isSuperAdmin) return;
        const tbody = document.querySelector('#usersTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="6" class="loading">Đang tải dữ liệu...</td></tr>';
        fetch('/Admin/GetAllUsers')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.users && data.users.length > 0) {
                    tbody.innerHTML = '';
                    data.users.forEach(user => {
                        const row = document.createElement('tr');
                        const isActive = user.isActive !== false;
                        const statusText = isActive ? 'Hoạt động' : 'Bị khóa';
                        const statusClass = isActive ? 'status-approved' : 'status-rejected';
                        const toggleBtn = isActive
                            ? `<button class="btn btn-warning btn-sm" onclick="toggleUserActive(${user.id}, false)">Khóa</button>`
                            : `<button class="btn btn-success btn-sm" onclick="toggleUserActive(${user.id}, true)">Mở khóa</button>`;
                        row.innerHTML = `
                            <td>${user.id}</td>
                            <td>${escapeHtml(user.userName || 'N/A')}</td>
                            <td>${escapeHtml(user.email || 'N/A')}</td>
                            <td>${escapeHtml(user.fullName || 'N/A')}</td>
                            <td>${formatDate(user.createdAt)}</td>
                            <td>
                                <span class="status-badge ${statusClass}">${statusText}</span>
                                ${toggleBtn}
                            </td>
                        `;
                        tbody.appendChild(row);
                    });
                } else {
                    tbody.innerHTML = '<tr><td colspan="6" class="loading">Chưa có người dùng nào</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error loading users:', error);
                tbody.innerHTML = '<tr><td colspan="6" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
            });
    }

    // Load staff accounts - Table (includes both Staff and Shipper)
    function loadStaffAccounts() {
        if (!permissions.isSuperAdmin) return;
        const tbody = document.querySelector('#staffTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="8" class="loading">Đang tải dữ liệu...</td></tr>';
        
        Promise.all([
            fetch('/Admin/GetStaffAccounts').then(r => r.json()),
            fetch('/Admin/GetAllShippers').then(r => r.json())
        ])
        .then(([staffData, shipperData]) => {
            const allAccounts = [];
            
            // Add staff accounts
            if (staffData.success && staffData.staff) {
                staffData.staff.forEach(staff => {
                    allAccounts.push({
                        ...staff,
                        accountType: 'Staff'
                    });
                });
            }
            
            // Add shipper accounts
            if (shipperData.success && shipperData.shippers) {
                shipperData.shippers.forEach(shipper => {
                    allAccounts.push({
                        id: shipper.id,
                        userName: shipper.userName,
                        email: shipper.email,
                        fullName: shipper.fullName,
                        role: 'Shipper',
                        canManageOrders: false,
                        canManageInventory: false,
                        canManageSaleOff: false,
                        canViewRevenue: false,
                        isActive: shipper.isActive !== false,
                        accountType: 'Shipper'
                    });
                });
            }
            
            if (allAccounts.length > 0) {
                tbody.innerHTML = '';
                allAccounts.forEach(account => {
                    const row = document.createElement('tr');
                    const isActive = account.isActive !== false;
                    const statusText = isActive ? 'Hoạt động' : 'Bị khóa';
                    const statusClass = isActive ? 'status-approved' : 'status-rejected';
                    const accountTypeText = account.accountType === 'Shipper' ? 'Shipper' : 'Nhân viên';
                    const accountTypeClass = account.accountType === 'Shipper' ? 'status-info' : 'status-approved';
                    
                    let permissionsText = '';
                    if (account.accountType === 'Staff') {
                        const permissions = [];
                        if (account.canManageOrders) permissions.push('Đơn hàng');
                        if (account.canManageInventory) permissions.push('Kho');
                        if (account.canManageSaleOff) permissions.push('Sale');
                        if (account.canViewRevenue) permissions.push('Doanh thu');
                        permissionsText = permissions.length > 0 ? permissions.join(', ') : 'Không có';
                    } else {
                        permissionsText = 'Giao hàng';
                    }
                    
                    const actionButton = account.accountType === 'Staff'
                        ? `<button class="btn btn-primary btn-sm" onclick="editStaffPermissions(${account.id})">Sửa quyền</button>`
                        : '';
                    
                    row.innerHTML = `
                        <td>${account.id}</td>
                        <td>${escapeHtml(account.userName || 'N/A')}</td>
                        <td>${escapeHtml(account.email || 'N/A')}</td>
                        <td>${escapeHtml(account.fullName || 'N/A')}</td>
                        <td><span class="status-badge ${accountTypeClass}">${accountTypeText}</span></td>
                        <td>${permissionsText}</td>
                        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                        <td>${actionButton}</td>
                    `;
                    tbody.appendChild(row);
                });
            } else {
                tbody.innerHTML = '<tr><td colspan="8" class="loading">Chưa có nhân viên hoặc shipper nào</td></tr>';
            }
        })
        .catch(error => {
            console.error('Error loading staff accounts:', error);
            tbody.innerHTML = '<tr><td colspan="8" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
        });
    }

    function formatPaymentStatus(status) {
        if (!status) return 'Chưa thanh toán';
        const s = status.toLowerCase();
        if (s.includes('paid') || s.includes('đã')) return 'Đã thanh toán';
        if (s.includes('pending') || s.includes('chờ')) return 'Chờ thanh toán';
        return status;
    }

    function getStatusText(status) {
        if (!status) return 'Chờ duyệt';
        const s = status.toLowerCase();
        if (s.includes('approved') || s.includes('đã')) return 'Đã duyệt';
        if (s.includes('rejected') || s.includes('từ chối')) return 'Từ chối';
        return 'Chờ duyệt';
    }

    // Load orders - Table
    function loadOrders() {
        if (!permissions.canManageOrders) return;
        const tbody = document.querySelector('#ordersTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="10" class="loading">Đang tải dữ liệu...</td></tr>';
        fetch('/Admin/GetAllOrders')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.orders && data.orders.length > 0) {
                    tbody.innerHTML = '';
                    data.orders.forEach(order => {
                        const row = document.createElement('tr');
                        const shortId = String(order.orderNumber || '').slice(-6) || (String(order.id || '').slice(-6));
                        const statusClass = ((order.status || 'Pending').toLowerCase());
                        const statusText = getStatusText(order.status);
                        const paymentStatusText = formatPaymentStatus(order.paymentStatus);
                        const actionButtons = (order.status || '').toLowerCase() === 'pending' 
                            ? `<button class="btn btn-success btn-sm" onclick="approveOrder(${order.id})">Duyệt</button>
                               <button class="btn btn-danger btn-sm" onclick="rejectOrder(${order.id})">Từ chối</button>
                               <button class="btn btn-primary btn-sm" onclick="viewOrderDetail(${order.id})">Xem</button>`
                            : `<button class="btn btn-primary btn-sm" onclick="viewOrderDetail(${order.id})">Xem</button>`;
                        row.innerHTML = `
                            <td>${shortId}</td>
                            <td>${escapeHtml(order.customerName || 'N/A')}</td>
                            <td>${escapeHtml(order.customerPhone || 'N/A')}</td>
                            <td>${escapeHtml(order.customerAddress || 'N/A')}</td>
                            <td>${formatCurrency(order.totalAmount || 0)}</td>
                            <td>${escapeHtml(order.paymentMethod || 'COD')}</td>
                            <td>${paymentStatusText}</td>
                            <td><span class="status-badge status-${statusClass}">${statusText}</span></td>
                            <td>${formatDate(order.createdAt)}</td>
                            <td>${actionButtons}</td>
                        `;
                        tbody.appendChild(row);
                    });
                } else {
                    tbody.innerHTML = '<tr><td colspan="10" class="loading">Chưa có đơn hàng nào</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error loading orders:', error);
                tbody.innerHTML = '<tr><td colspan="10" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
            });
    }

    // Load cart items - Table
    function loadCartItems() {
        if (!permissions.canManageOrders) return;
        const tbody = document.querySelector('#cartItemsTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" class="loading">Đang tải dữ liệu...</td></tr>';
        fetch('/Admin/GetAllCartItems')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.cartItems && data.cartItems.length > 0) {
                    tbody.innerHTML = '';
                    data.cartItems.forEach(item => {
                        const row = document.createElement('tr');
                        row.innerHTML = `
                            <td>${item.id}</td>
                            <td>${escapeHtml(item.userName || 'N/A')}</td>
                            <td>${escapeHtml(item.productName || 'N/A')}</td>
                            <td>${item.quantity || 0}</td>
                            <td>${escapeHtml(item.size || '-')}</td>
                            <td>${formatCurrency(item.price || 0)}</td>
                            <td>${formatDate(item.addedAt)}</td>
                        `;
                        tbody.appendChild(row);
                    });
                } else {
                    tbody.innerHTML = '<tr><td colspan="7" class="loading">Chưa có sản phẩm nào trong giỏ hàng</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error loading cart items:', error);
                tbody.innerHTML = '<tr><td colspan="7" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
            });
    }

    // Load inventory - Table
    let filterInitialized = false;
    function loadInventory() {
        if (!permissions.canManageInventory) return;
        const tbody = document.querySelector('#inventoryTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7" class="loading">Đang tải dữ liệu...</td></tr>';
        fetch('/Admin/GetAllProducts')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.products && data.products.length > 0) {
                    tbody.innerHTML = '';
                    data.products.forEach(product => {
                        const row = document.createElement('tr');
                        row.setAttribute('data-category', (product.category || '').toLowerCase());
                        const productNameAttr = escapeHtml(product.name || 'N/A').replace(/'/g, "\\'");
                        const stock = product.stock || 0;
                        const stockClass = stock < 10 ? 'danger' : stock < 50 ? 'warning' : '';
                        const activeStatus = product.active === true || product.active === undefined || product.active === null;
                        const activeBtn = activeStatus
                            ? `<button class="btn btn-danger btn-sm" onclick="deactivateProduct(${product.id})">Gỡ</button>`
                            : `<button class="btn btn-success btn-sm" onclick="activateProduct(${product.id})">Kích hoạt</button>`;
                        const deleteBtn = `<button class="btn btn-danger btn-sm" onclick="deleteProductPermanently(${product.id}, '${productNameAttr}')" style="background: #dc3545; margin-left: 4px;">Xóa</button>`;
                        const imgSrc = product.image ? product.image : null;
                        const imgHtml = imgSrc
                            ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(product.name || '')}" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb;" onerror="this.style.display='none'" />`
                            : `<span style="color:#9ca3af;font-size:12px;">Chưa có ảnh</span>`;
                        row.innerHTML = `
                            <td>${product.id}</td>
                            <td style="text-align:center;">${imgHtml}</td>
                            <td>${escapeHtml(product.name || 'N/A')}</td>
                            <td>${formatCurrency(product.price || 0)}</td>
                            <td>${escapeHtml(product.category || 'Chưa phân loại')}</td>
                            <td class="${stockClass}">${stock} cái</td>
                            <td>
                                <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                                    <button class="btn btn-primary btn-sm" onclick="openVariantModal(${product.id}, '${productNameAttr}')">Chi tiết tồn kho</button>
                                    ${permissions.canManageSaleOff ? `<button class="btn btn-warning btn-sm" onclick="prefillSaleProgram(${product.id}, '${productNameAttr}')">Sale Off</button>` : ''}
                                    ${activeBtn}
                                    ${deleteBtn}
                                </div>
                            </td>
                        `;
                        tbody.appendChild(row);
                    });
                    if (!filterInitialized) {
                        initProductFilter();
                        filterInitialized = true;
                    }
                } else {
                    tbody.innerHTML = '<tr><td colspan="7" class="loading">Không có sản phẩm nào</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error loading inventory:', error);
                tbody.innerHTML = '<tr><td colspan="7" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
            });
    }

    window.prefillSaleProgram = function(productId, productName) {
        if (!permissions.canManageSaleOff) {
            alert('Bạn không có quyền cấu hình Sale Off.');
            return;
        }

        const saleNavBtn = document.querySelector('.admin-nav-item[data-target="#sale-programs"]');
        if (saleNavBtn) {
            saleNavBtn.click();
        }

        const salePanel = document.getElementById('sale-programs');
        if (salePanel) {
            document.querySelectorAll('.admin-panel').forEach(panel => panel.classList.remove('active'));
            salePanel.classList.add('active');
        }

        const productInput = document.getElementById('saleProductId');
        if (productInput) {
            productInput.value = productId;
            productInput.focus();
        }

        const descriptionInput = document.getElementById('saleDescription');
        if (descriptionInput && (!descriptionInput.value || descriptionInput.value.trim() === '')) {
            descriptionInput.value = `Ưu đãi cho ${productName || 'sản phẩm'}`;
        }

        const percentInput = document.getElementById('saleDiscountPercent');
        if (percentInput && !percentInput.value) {
            percentInput.value = 10;
        }

        const messageEl = document.getElementById('saleProgramMessage');
        if (messageEl) {
            messageEl.textContent = '';
        }

        const form = document.getElementById('saleProgramForm');
        if (form) {
            form.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    function initProductFilter() {
        const filterButtons = document.querySelectorAll('.inventory-filter-btn');
        filterButtons.forEach(btn => {
            // Check if already has listener by checking for data attribute
            if (btn.dataset.filterListener === 'true') {
                return; // Already initialized
            }
            btn.dataset.filterListener = 'true';
            
            btn.addEventListener('click', function() {
                // Remove active class from all buttons
                filterButtons.forEach(b => b.classList.remove('active'));
                // Add active class to clicked button
                this.classList.add('active');
                
                const filter = this.getAttribute('data-filter');
                const rows = document.querySelectorAll('#inventoryTable tbody tr');
                
                rows.forEach(row => {
                    if (filter === 'all') {
                        row.style.display = '';
                    } else {
                        const category = row.getAttribute('data-category') || '';
                        const normalizedCategory = category.toLowerCase();
                        let shouldShow = false;
                        
                        if (filter === 'ao' && (normalizedCategory === 'áo' || normalizedCategory === 'ao')) {
                            shouldShow = true;
                        } else if (filter === 'quan' && (normalizedCategory === 'quần' || normalizedCategory === 'quan')) {
                            shouldShow = true;
                        } else if (filter === 'vay' && (normalizedCategory === 'váy' || normalizedCategory === 'vay')) {
                            shouldShow = true;
                        } else if (filter === 'phukien' && (normalizedCategory.includes('phụ kiện') || normalizedCategory.includes('phukien'))) {
                            shouldShow = true;
                        }
                        
                        row.style.display = shouldShow ? '' : 'none';
                    }
                });
            });
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function escapeHtmlAttr(text) {
        if (!text) return '';
        return escapeHtml(text).replace(/"/g, '&quot;');
    }

    function resolveField(obj, key) {
        if (!obj || !key) return undefined;
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            return obj[key];
        }
        const pascal = key.charAt(0).toUpperCase() + key.slice(1);
        if (Object.prototype.hasOwnProperty.call(obj, pascal)) {
            return obj[pascal];
        }
        return undefined;
    }

    function normalizeFeedbackRecord(raw) {
        return {
            id: resolveField(raw, 'id'),
            customerName: resolveField(raw, 'customerName') || 'Khách',
            email: resolveField(raw, 'email') || '',
            type: resolveField(raw, 'type') || 'other',
            rating: resolveField(raw, 'rating') || 0,
            message: resolveField(raw, 'message') || '',
            createdAt: resolveField(raw, 'createdAt'),
            adminReply: resolveField(raw, 'adminReply'),
            replyBy: resolveField(raw, 'replyBy'),
            replyAt: resolveField(raw, 'replyAt')
        };
    }

    function fetchFeedbackPayload() {
        const primary = '/Admin/GetFeedbacks';
        const fallback = '/Admin/GetAllFeedbacks';
        return fetch(primary, { cache: 'no-store' })
            .then(res => {
                if (!res.ok) throw new Error(`Primary feedback endpoint failed: ${res.status}`);
                return res.json();
            })
            .catch(err => {
                console.warn('Primary feedback endpoint error, falling back:', err);
                return fetch(fallback, { cache: 'no-store' }).then(res => {
                    if (!res.ok) throw new Error(`Fallback feedback endpoint failed: ${res.status}`);
                    return res.json();
                });
            });
    }

    // Load feedbacks - Table
    function loadFeedbacks() {
        if (!permissions.canManageOrders) return;
        const tbody = document.querySelector('#feedbacksTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="8" class="loading">Đang tải dữ liệu...</td></tr>';

        fetchFeedbackPayload()
            .then(data => {
                console.debug('Feedback response payload', data);
                Object.keys(feedbackCache).forEach(key => delete feedbackCache[key]);
                if (!data.success) {
                    tbody.innerHTML = `<tr><td colspan="8" class="loading">${escapeHtml(data.message || 'Không thể tải feedback.')}</td></tr>`;
                    return;
                }

                if (!data.feedbacks || data.feedbacks.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="8" class="loading">Chưa có feedback nào.</td></tr>';
                    return;
                }

                tbody.innerHTML = '';
                data.feedbacks.forEach(raw => {
                    const fb = normalizeFeedbackRecord(raw);
                    if (!fb.id && fb.id !== 0) return;
                    feedbackCache[fb.id] = fb;
                    const replyStatus = fb.adminReply ? 'Đã phản hồi' : 'Chưa phản hồi';
                    const replyBadge = fb.adminReply 
                        ? '<span class="status-badge status-approved">Đã phản hồi</span>'
                        : '<span class="status-badge status-pending">Chưa phản hồi</span>';
                    const stars = '⭐'.repeat(Math.min(fb.rating || 0, 5));
                    const row = document.createElement('tr');
                    row.setAttribute('data-id', fb.id);
                    const messagePreview = (fb.message || '').length > 50 
                        ? escapeHtml(fb.message.substring(0, 50)) + '...' 
                        : escapeHtml(fb.message || 'N/A');
                    row.innerHTML = `
                        <td>${fb.id}</td>
                        <td>${escapeHtml(fb.customerName || 'Khách')}</td>
                        <td>${escapeHtml(fb.email || 'N/A')}</td>
                        <td>${escapeHtml(fb.type || 'N/A')}</td>
                        <td>${stars} (${fb.rating || 0}/5)</td>
                        <td title="${escapeHtml(fb.message || '')}">${messagePreview}</td>
                        <td>${formatDate(fb.createdAt)}</td>
                        <td>
                            ${replyBadge}
                            <button class="btn btn-primary btn-sm" onclick="openFeedbackReplyModal(${fb.id})">Trả lời</button>
                            <button class="btn btn-danger btn-sm" onclick="deleteFeedback(${fb.id})">Xóa</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                });
            })
            .catch(error => {
                console.error('Error loading feedbacks:', error);
                tbody.innerHTML = '<tr><td colspan="8" class="loading">Có lỗi xảy ra khi tải feedback.</td></tr>';
            });
    }

    // Load revenue data
    function loadRevenue() {
        if (!permissions.canViewRevenue) return;
        Promise.all([
            fetch('/Admin/GetRevenueDetailedStats').then(r => r.json()),
            fetch('/Admin/GetApprovedOrdersForRevenue').then(r => r.json())
        ]).then(([statsData, ordersData]) => {
            if (statsData && statsData.success) {
                // Update revenue cards
                const todayEl = document.getElementById('revTodayAmount');
                const todayOrdersEl = document.getElementById('revTodayOrders');
                const monthEl = document.getElementById('revMonthAmount');
                const monthOrdersEl = document.getElementById('revMonthOrders');
                const totalEl = document.getElementById('revTotalAmount');
                const totalOrdersEl = document.getElementById('revTotalOrders');
                const averageEl = document.getElementById('revAverageAmount');

                if (todayEl) todayEl.textContent = formatCurrency(statsData.today || 0);
                if (todayOrdersEl) todayOrdersEl.textContent = statsData.todayOrders || 0;
                if (monthEl) monthEl.textContent = formatCurrency(statsData.month || 0);
                if (monthOrdersEl) monthOrdersEl.textContent = statsData.monthOrders || 0;
                if (totalEl) totalEl.textContent = formatCurrency(statsData.total || 0);
                if (totalOrdersEl) totalOrdersEl.textContent = statsData.totalOrders || 0;
                if (averageEl) averageEl.textContent = formatCurrency(statsData.average || 0);
            }

            if (ordersData && ordersData.success) {
                const tbody = document.querySelector('#revenueOrdersTable tbody');
                if (!tbody) return;
                tbody.innerHTML = '';
                
                if (ordersData.orders.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="7" class="loading">Chưa có đơn hàng đã duyệt</td></tr>';
                    return;
                }

                ordersData.orders.forEach(order => {
                    const row = document.createElement('tr');
                    const shortCode = String(order.orderNumber || '').slice(-6) || String(order.id || '').slice(-6);
                    row.innerHTML = `
                        <td>${shortCode}</td>
                        <td>${order.customerName || '-'}</td>
                        <td>${formatDate(order.createdAt)}</td>
                        <td>${order.productCount || 0}</td>
                        <td>${formatCurrency(order.orderTotal || 0)}</td>
                        <td>${order.paymentMethod || 'COD'}</td>
                        <td>
                            <button class="btn btn-sm btn-primary" onclick="viewOrderDetail(${order.id}, '${order.orderNumber || ''}')">Xem</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                });
            }
        }).catch(error => {
            console.error('Error loading revenue:', error);
        });

        // Wire pickers (idempotent)
        const datePicker = document.getElementById('revDatePicker');
        if (datePicker && !datePicker.dataset.bound) {
            datePicker.dataset.bound = '1';
            // default to today in YYYY-MM-DD format
            const today = new Date();
            const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
            datePicker.value = todayStr;
            
            datePicker.addEventListener('change', function(){
                const val = this.value || '';
                if (!val) return;
                fetch(`/Admin/GetRevenueByDate?date=${encodeURIComponent(val)}`)
                    .then(r => r.json())
                    .then(d => {
                        if (d && d.success) {
                            const amountEl = document.getElementById('revByDate');
                            const ordersEl = document.getElementById('revByDateOrders');
                            if (amountEl) amountEl.textContent = formatCurrency(d.amount || 0);
                            if (ordersEl) ordersEl.textContent = d.orders || 0;
                        }
                    })
                    .catch(err => console.error('Error GetRevenueByDate:', err));
            });
            // trigger once to load today's data
            setTimeout(() => datePicker.dispatchEvent(new Event('change')), 100);
        }

        const monthPicker = document.getElementById('revMonthPicker');
        if (monthPicker && !monthPicker.dataset.bound) {
            monthPicker.dataset.bound = '1';
            // default to current month
            const now = new Date();
            const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
            monthPicker.value = ym;
            
            monthPicker.addEventListener('change', function(){
                const val = this.value || '';
                if (!val) return;
                const [yy, mm] = val.split('-');
                fetch(`/Admin/GetRevenueByMonth?year=${encodeURIComponent(yy)}&month=${encodeURIComponent(mm)}`)
                    .then(r => r.json())
                    .then(d => {
                        if (d && d.success) {
                            const amountEl = document.getElementById('revMonthPicked');
                            const ordersEl = document.getElementById('revMonthPickedOrders');
                            const avgEl = document.getElementById('revMonthAvg');
                            if (amountEl) amountEl.textContent = formatCurrency(d.amount || 0);
                            if (ordersEl) ordersEl.textContent = d.orders || 0;
                            if (avgEl) avgEl.textContent = formatCurrency(d.avgPerDay || 0);
                        }
                    })
                    .catch(err => console.error('Error GetRevenueByMonth:', err));
            });
            // trigger once to load current month's data
            setTimeout(() => monthPicker.dispatchEvent(new Event('change')), 150);
        }

    }

    // View order detail
    window.viewOrderDetail = function(orderId) {
        if (!permissions.canManageOrders) {
            alert('Bạn không có quyền xem đơn hàng.');
            return;
        }
        currentOrderId = orderId;

        fetch(`/Admin/GetOrderItems/${orderId}`)
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    const modal = document.getElementById('orderDetailModal');
                    const tbody = document.getElementById('orderDetailTable');
                    if (tbody) {
                        tbody.innerHTML = '';
                    }

                    if (data.order) {
                        const shortCode = String(data.order.orderNumber || data.order.id || '').slice(-6) || '-';
                        const odOrderNumber = document.getElementById('odOrderNumber');
                        if (odOrderNumber) odOrderNumber.textContent = shortCode;
                        const odCustomerName = document.getElementById('odCustomerName');
                        if (odCustomerName) odCustomerName.textContent = data.order.customerName || '-';
                        const odCustomerEmail = document.getElementById('odCustomerEmail');
                        if (odCustomerEmail) odCustomerEmail.textContent = data.order.customerEmail || '-';
                        const odCustomerPhone = document.getElementById('odCustomerPhone');
                        if (odCustomerPhone) odCustomerPhone.textContent = data.order.customerPhone || '-';
                        const odCustomerAddress = document.getElementById('odCustomerAddress');
                        if (odCustomerAddress) odCustomerAddress.textContent = data.order.customerAddress || '-';
                        const createdAtEl = document.getElementById('odCreatedAt');
                        if (createdAtEl) {
                            createdAtEl.textContent = formatDate(data.order.createdAt);
                        }
                        const odPaymentMethod = document.getElementById('odPaymentMethod');
                        if (odPaymentMethod) odPaymentMethod.textContent = data.order.paymentMethod || '-';
                        const paymentStatusEl = document.getElementById('odPaymentStatus');
                        if (paymentStatusEl) {
                            paymentStatusEl.textContent = data.order.paymentStatus || 'Chưa xác định';
                        }
                        const proofSection = document.getElementById('paymentProofSection');
                        if (proofSection) {
                            if (data.order.paymentProofUrl) {
                                proofSection.style.display = 'block';
                                const proofImg = document.getElementById('odPaymentProofImage');
                                const proofLink = document.getElementById('odPaymentProofLink');
                                if (proofImg) proofImg.src = data.order.paymentProofUrl;
                                if (proofLink) proofLink.href = data.order.paymentProofUrl;
                            } else {
                                proofSection.style.display = 'none';
                            }
                        }
                        // Calculate subtotal from order items
                        let subtotal = 0;
                        if (Array.isArray(data.orderItems) && data.orderItems.length > 0) {
                            data.orderItems.forEach(item => {
                                subtotal += (item.totalPrice || 0);
                            });
                        }
                        
                        const shippingFee = data.order.shippingFee || 0;
                        const discountAmount = data.order.discountAmount || 0;
                        const voucherCode = data.order.voucherCode || '';
                        const totalAmount = data.order.totalAmount || 0;
                        
                        // Update subtotal
                        const odSubtotal = document.getElementById('odSubtotal');
                        if (odSubtotal) odSubtotal.textContent = formatCurrency(subtotal);
                        
                        // Update shipping fee
                        const odShippingFee = document.getElementById('odShippingFee');
                        const odShippingRow = document.getElementById('odShippingRow');
                        if (odShippingFee) odShippingFee.textContent = formatCurrency(shippingFee);
                        if (odShippingRow && shippingFee > 0) odShippingRow.style.display = 'flex';
                        
                        // Update discount
                        const odDiscountRow = document.getElementById('odDiscountRow');
                        const odVoucherCode = document.getElementById('odVoucherCode');
                        const odDiscountAmount = document.getElementById('odDiscountAmount');
                        if (odDiscountRow && odVoucherCode && odDiscountAmount) {
                            if (voucherCode && discountAmount > 0) {
                                odVoucherCode.textContent = voucherCode;
                                odDiscountAmount.textContent = '-' + formatCurrency(discountAmount);
                                odDiscountRow.style.display = 'flex';
                            } else {
                                odDiscountRow.style.display = 'none';
                            }
                        }
                        
                        // Update total
                        const odTotalAmount = document.getElementById('odTotalAmount');
                        if (odTotalAmount) odTotalAmount.textContent = formatCurrency(totalAmount);
                        
                        const footer = document.querySelector('#orderDetailModal .modal-footer');
                        if (footer) {
                            if (data.order.status && data.order.status !== 'Pending') {
                                footer.style.display = 'none';
                            } else {
                                footer.style.display = 'flex';
                            }
                        }
                    }

                    if (tbody && Array.isArray(data.orderItems) && data.orderItems.length > 0) {
                        data.orderItems.forEach(item => {
                            const row = document.createElement('tr');
                            row.innerHTML = `
                                <td>${escapeHtml(item.productName || 'N/A')}</td>
                                <td>${escapeHtml(item.size || '-')}</td>
                                <td>${item.quantity || 0}</td>
                                <td>${formatCurrency(item.unitPrice || 0)}</td>
                                <td>${formatCurrency(item.totalPrice || 0)}</td>
                            `;
                            tbody.appendChild(row);
                        });
                    } else if (tbody) {
                        tbody.innerHTML = '<tr><td colspan="5" class="loading">Không có sản phẩm nào trong đơn hàng này</td></tr>';
                    }
                    if (modal) {
                    modal.style.display = 'block';
                    }
                }
            })
            .catch(error => console.error('Error loading order details:', error));
    };

    // Close order detail modal
    window.closeOrderDetailModal = function() {
        document.getElementById('orderDetailModal').style.display = 'none';
    };

    window.openFeedbackReplyModal = function(feedbackId) {
        if (!permissions.canManageOrders) return;
        const feedback = feedbackCache[feedbackId];
        if (!feedback) return;
        currentFeedbackId = feedbackId;
        const modal = document.getElementById('feedbackReplyModal');
        if (!modal) return;
        const senderEl = document.getElementById('feedbackReplySender');
        const emailEl = document.getElementById('feedbackReplyEmail');
        const messageEl = document.getElementById('feedbackOriginalMessage');
        const inputEl = document.getElementById('feedbackReplyInput');
        const statusEl = document.getElementById('feedbackReplyStatus');
        if (senderEl) senderEl.textContent = feedback.customerName || 'Khách';
        if (emailEl) emailEl.textContent = feedback.email || '-';
        if (messageEl) messageEl.textContent = feedback.message || '';
        if (inputEl) inputEl.value = feedback.adminReply || '';
        if (statusEl) {
            statusEl.textContent = feedback.adminReply
                ? `Đã phản hồi bởi ${feedback.replyBy || 'Admin'} vào ${formatDate(feedback.replyAt)}`
                : 'Chưa có phản hồi. Nhập nội dung bên dưới để phản hồi.';
        }
        modal.style.display = 'block';
    };

    window.closeFeedbackReplyModal = function() {
        const modal = document.getElementById('feedbackReplyModal');
        if (modal) modal.style.display = 'none';
        currentFeedbackId = null;
        const statusEl = document.getElementById('feedbackReplyStatus');
        if (statusEl) statusEl.textContent = '';
    };

    window.submitFeedbackReply = function() {
        if (!permissions.canManageOrders || !currentFeedbackId) return;
        const inputEl = document.getElementById('feedbackReplyInput');
        const statusEl = document.getElementById('feedbackReplyStatus');
        const message = (inputEl?.value || '').trim();
        if (message.length < 3) {
            if (statusEl) statusEl.textContent = 'Vui lòng nhập ít nhất 3 ký tự.';
            return;
        }
        if (statusEl) statusEl.textContent = 'Đang gửi phản hồi...';
        fetch('/Admin/ReplyFeedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ feedbackId: currentFeedbackId, replyMessage: message })
        })
        .then(response => response.json())
        .then(data => {
            if (!data.success) {
                if (statusEl) statusEl.textContent = data.message || 'Không thể gửi phản hồi.';
                return;
            }
            if (statusEl) statusEl.textContent = 'Đã gửi phản hồi thành công.';
            if (feedbackCache[currentFeedbackId]) {
                feedbackCache[currentFeedbackId].adminReply = message;
                feedbackCache[currentFeedbackId].replyBy = data.replyBy || 'Admin';
                feedbackCache[currentFeedbackId].replyAt = data.replyAt;
            }
            loadFeedbacks();
            setTimeout(() => {
                closeFeedbackReplyModal();
            }, 800);
        })
        .catch(error => {
            console.error('Error sending reply:', error);
            if (statusEl) statusEl.textContent = 'Có lỗi xảy ra. Vui lòng thử lại.';
        });
    };

    // Approve order
    window.approveOrder = function(orderId) {
        if (!permissions.canManageOrders) {
            alert('Bạn không có quyền cập nhật đơn hàng.');
            return;
        }
        updateOrderStatus(orderId, 'Approved');
    };

    // Reject order
    window.rejectOrder = function(orderId) {
        if (!permissions.canManageOrders) {
            alert('Bạn không có quyền cập nhật đơn hàng.');
            return;
        }
        updateOrderStatus(orderId, 'Rejected');
    };

    // Update order status
    function updateOrderStatus(orderId, status) {
        const params = new URLSearchParams();
        params.append('orderId', orderId);
        params.append('status', status);

        fetch('/Admin/UpdateOrderStatus', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString()
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Cập nhật trạng thái đơn hàng thành công!');
                loadOrders();
                loadDashboardStats();
                loadRevenue(); // Refresh revenue when order status changes
                // Refresh inventory so stock changes are visible immediately
                if (typeof loadInventory === 'function') {
                    loadInventory();
                }
            } else {
                alert('Lỗi: ' + data.message);
            }
        })
        .catch(error => {
            console.error('Error updating order status:', error);
            alert('Lỗi khi cập nhật trạng thái đơn hàng!');
        });
    }

    // Open stock update modal
    window.openStockUpdateModal = function(productId, currentStock) {
        currentProductId = productId;
        document.getElementById('currentStock').value = currentStock;
        document.getElementById('newStock').value = currentStock;
        document.getElementById('stockUpdateModal').style.display = 'block';
    };

    // Close stock update modal
    window.closeStockUpdateModal = function() {
        document.getElementById('stockUpdateModal').style.display = 'none';
    };

    // Update stock
    window.updateStock = function() {
        const newStock = parseInt(document.getElementById('newStock').value);
        if (isNaN(newStock) || newStock < 0) {
            alert('Vui lòng nhập số lượng hợp lệ!');
            return;
        }

        fetch('/Admin/UpdateProductStock', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                productId: currentProductId,
                newStock: newStock
            })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Cập nhật kho thành công!');
                closeStockUpdateModal();
                loadInventory();
            } else {
                alert('Lỗi: ' + data.message);
            }
        })
        .catch(error => {
            console.error('Error updating stock:', error);
            alert('Lỗi khi cập nhật kho!');
        });
    };

    // Logout
    window.logout = function() {
        if (confirm('Bạn có chắc chắn muốn đăng xuất?')) {
            window.location.href = '/Admin/Logout';
        }
    };

    // Variant modal functions
    window.openVariantModal = function(productId, productName) {
        if (!permissions.canManageInventory) {
            alert('Bạn không có quyền quản lý kho.');
            return;
        }
        currentProductId = productId;
        const modal = document.getElementById('variantModal');
        const productNameEl = document.getElementById('variantProductName');
        const productIdEl = document.getElementById('variantProductId');
        const msgEl = document.getElementById('productNameMessage');

        if (productNameEl) productNameEl.value = productName || '';
        if (productIdEl) productIdEl.textContent = productId || '-';
        if (msgEl) { msgEl.textContent = ''; msgEl.style.color = ''; }
        
        // Load variants
        fetch(`/Admin/GetProductVariants?productId=${productId}`)
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    const tbody = document.querySelector('#variantTable tbody');
                    if (tbody) {
                        tbody.innerHTML = '';
                        if (data.variants && data.variants.length > 0) {
                            data.variants.forEach(variant => {
                                const row = document.createElement('tr');
                                row.innerHTML = `
                                    <td>${variant.sizeCode || 'N/A'}</td>
                                    <td>${variant.stock || 0}</td>
                                    <td><input type="number" class="variant-stock-input" data-variant-id="${variant.id}" value="${variant.stock || 0}" min="0" /></td>
                                    <td>
                                        <button class="btn btn-sm btn-primary" onclick="updateVariantStock(${variant.id}, this)">Cập nhật</button>
                                    </td>
                                `;
                                tbody.appendChild(row);
                            });
                        } else {
                            tbody.innerHTML = '<tr><td colspan="4" class="text-center">Chưa có variant nào</td></tr>';
                        }
                    }
                    if (modal) modal.style.display = 'block';
                } else {
                    alert('Lỗi: ' + (data.message || 'Không thể tải chi tiết tồn kho'));
                }
            })
            .catch(error => {
                console.error('Error loading variants:', error);
                alert('Lỗi khi tải chi tiết tồn kho!');
            });
    };

    window.closeVariantModal = function() {
        const modal = document.getElementById('variantModal');
        if (modal) modal.style.display = 'none';
    };

    window.saveProductName = function() {
        if (!permissions.canManageInventory) {
            alert('Bạn không có quyền quản lý kho.');
            return;
        }
        const inputEl = document.getElementById('variantProductName');
        const msgEl = document.getElementById('productNameMessage');
        const newName = (inputEl ? inputEl.value : '').trim();

        if (!newName || newName.length < 1) {
            if (msgEl) { msgEl.textContent = 'Tên sản phẩm không được để trống.'; msgEl.style.color = '#dc3545'; }
            return;
        }
        if (newName.length > 255) {
            if (msgEl) { msgEl.textContent = 'Tên sản phẩm không được vượt quá 255 ký tự.'; msgEl.style.color = '#dc3545'; }
            return;
        }
        if (!currentProductId) {
            if (msgEl) { msgEl.textContent = 'Không xác định được sản phẩm.'; msgEl.style.color = '#dc3545'; }
            return;
        }

        if (msgEl) { msgEl.textContent = 'Đang lưu...'; msgEl.style.color = '#6b7280'; }

        const params = new URLSearchParams();
        params.append('productId', currentProductId);
        params.append('newName', newName);

        fetch('/Admin/UpdateProductName', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString()
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                if (msgEl) { msgEl.textContent = 'Đã lưu tên sản phẩm thành công!'; msgEl.style.color = '#16a34a'; }
                loadInventory();
            } else {
                if (msgEl) { msgEl.textContent = data.message || 'Không thể lưu tên.'; msgEl.style.color = '#dc3545'; }
            }
        })
        .catch(err => {
            console.error('Error saving product name:', err);
            if (msgEl) { msgEl.textContent = 'Có lỗi xảy ra. Vui lòng thử lại.'; msgEl.style.color = '#dc3545'; }
        });
    };

    window.updateVariantStock = function(variantId, button) {
        if (!permissions.canManageInventory) {
            alert('Bạn không có quyền cập nhật kho.');
            return;
        }
        const row = button.closest('tr');
        const input = row.querySelector('.variant-stock-input');
        const newStock = parseInt(input.value);
        
        if (isNaN(newStock) || newStock < 0) {
            alert('Vui lòng nhập số lượng hợp lệ!');
            return;
        }

        fetch('/Admin/UpdateVariantStock', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: `variantId=${variantId}&newStock=${newStock}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Cập nhật tồn kho thành công!');
                loadInventory();
                if (currentProductId) {
                    const productNameEl = document.getElementById('variantProductName');
                    const productName = productNameEl ? productNameEl.value : '';
                    openVariantModal(currentProductId, productName);
                }
            } else {
                alert('Lỗi: ' + (data.message || 'Không thể cập nhật tồn kho'));
            }
        })
        .catch(error => {
            console.error('Error updating variant stock:', error);
            alert('Lỗi khi cập nhật tồn kho!');
        });
    };

    window.deactivateProduct = function(productId) {
        if (!permissions.canManageInventory) {
            alert('Bạn không có quyền quản lý kho.');
            return;
        }
        if (!confirm('Bạn có chắc chắn muốn gỡ sản phẩm này khỏi cửa hàng?')) {
            return;
        }
        const formData = new URLSearchParams();
        formData.append('productId', productId);
        
        fetch('/Admin/DeactivateProduct', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString()
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.success) {
                alert('Đã gỡ sản phẩm khỏi cửa hàng thành công!');
                loadInventory();
            } else {
                alert('Lỗi: ' + (data.message || 'Không thể gỡ sản phẩm'));
            }
        })
        .catch(error => {
            console.error('Error deactivating product:', error);
            alert('Lỗi khi gỡ sản phẩm! Vui lòng thử lại.');
        });
    };

    window.activateProduct = function(productId) {
        if (!permissions.canManageInventory) {
            alert('Bạn không có quyền quản lý kho.');
            return;
        }
        if (!confirm('Bạn có chắc chắn muốn kích hoạt lại sản phẩm này?')) {
            return;
        }
        const formData = new URLSearchParams();
        formData.append('productId', productId);
        
        fetch('/Admin/ActivateProduct', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData.toString()
        })
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            if (data.success) {
                alert('Đã kích hoạt sản phẩm thành công! Sản phẩm sẽ hiển thị lại trên cửa hàng.');
                loadInventory();
            } else {
                alert('Lỗi: ' + (data.message || 'Không thể kích hoạt sản phẩm'));
            }
        })
        .catch(error => {
            console.error('Error activating product:', error);
            alert('Lỗi khi kích hoạt sản phẩm! Vui lòng thử lại.');
        });
    };

    // ===== Sale Programs =====
    function loadSalePrograms() {
        if (!permissions.canManageSaleOff) return;
        const tbody = document.querySelector('#saleProgramsTable tbody');
        if (!tbody) return;

        const showAll = document.getElementById('saleProgramShowAll')?.checked || false;

        fetch(`/Admin/GetSalePrograms?includeInactive=${showAll}`)
            .then(r => r.json())
            .then(data => {
                if (!data.success) {
                    tbody.innerHTML = `<tr><td colspan="8">${data.message || 'Không thể tải dữ liệu'}</td></tr>`;
                    return;
                }
                if (!data.salePrograms || data.salePrograms.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="8">Chưa có chương trình sale nào.</td></tr>';
                    return;
                }
                tbody.innerHTML = '';
                data.salePrograms.forEach(sp => {
                    const row = document.createElement('tr');
                    const statusBadge = sp.saleActive 
                        ? '<span class="status-badge status-approved">Đang hoạt động</span>'
                        : '<span class="status-badge status-rejected">Đã tắt</span>';
                    const timeDisplay = formatDateRange(sp.saleStart, sp.saleEnd);
                    const actionBtn = sp.saleActive
                        ? `<button class="btn btn-sm btn-danger" onclick="disableSaleProgram(${sp.productId})">Tắt</button>`
                        : `<button class="btn btn-sm btn-success" onclick="prefillSaleProgram(${sp.productId}, '${escapeHtml(sp.name)}')">Bật lại</button>`;
                    row.innerHTML = `
                        <td>${escapeHtml(sp.name)}</td>
                        <td>${escapeHtml(sp.category || '-')}</td>
                        <td>${formatCurrency(sp.price)}</td>
                        <td>${sp.salePercent}%</td>
                        <td>${formatCurrency(sp.salePrice)}</td>
                        <td>${statusBadge}</td>
                        <td>${timeDisplay}</td>
                        <td>${actionBtn}</td>
                    `;
                    tbody.appendChild(row);
                });
            })
            .catch(err => {
                console.error('Error loading sale programs:', err);
                tbody.innerHTML = '<tr><td colspan="8">Không thể tải chương trình sale.</td></tr>';
            });
    }

    window.disableSaleProgram = function(productId) {
        if (!confirm('Bạn có chắc muốn tắt chương trình sale này?')) return;
        fetch('/Admin/DisableSaleProgram', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `productId=${productId}`
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                loadSalePrograms();
            } else {
                alert(data.message || 'Không thể tắt chương trình sale.');
            }
        })
        .catch(err => {
            console.error('Error disabling sale program:', err);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
        });
    };

    function setupSaleProgramForm() {
        if (!permissions.canManageSaleOff) return;
        const form = document.getElementById('saleProgramForm');
        const messageEl = document.getElementById('saleProgramMessage');
        const refreshBtn = document.getElementById('saleProgramRefresh');
        const showAllCheck = document.getElementById('saleProgramShowAll');

        if (refreshBtn) {
            refreshBtn.addEventListener('click', loadSalePrograms);
        }
        if (showAllCheck) {
            showAllCheck.addEventListener('change', loadSalePrograms);
        }

        if (!form) return;
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            if (messageEl) {
                messageEl.textContent = 'Đang lưu...';
                messageEl.className = 'form-message info';
            }
            const formData = new URLSearchParams();
            formData.append('productId', document.getElementById('saleProductId')?.value || '');
            formData.append('discountPercent', document.getElementById('saleDiscountPercent')?.value || '');
            formData.append('startDate', document.getElementById('saleStartDate')?.value || '');
            formData.append('endDate', document.getElementById('saleEndDate')?.value || '');
            formData.append('description', document.getElementById('saleDescription')?.value || '');

            fetch('/Admin/SetSaleProgram', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData.toString()
            })
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    if (messageEl) {
                        messageEl.textContent = data.message || 'Đã cập nhật.';
                        messageEl.className = 'form-message success';
                    }
                    form.reset();
                    loadSalePrograms();
                    setTimeout(() => { if (messageEl) messageEl.textContent = ''; }, 3000);
                } else {
                    if (messageEl) {
                        messageEl.textContent = data.message || 'Không thể lưu.';
                        messageEl.className = 'form-message error';
                    }
                }
            })
            .catch(err => {
                console.error('Error saving sale program:', err);
                if (messageEl) {
                    messageEl.textContent = 'Lỗi hệ thống.';
                    messageEl.className = 'form-message error';
                }
            });
        });
    }

    // Product Create Form Setup
    function setupProductCreateForm() {
        if (!permissions.canManageInventory) return;
        const form = document.getElementById('productCreateForm');
        const categorySelect = document.getElementById('productCreateCategory');
        const sizeStockGroup = document.getElementById('sizeStockGroup');
        const stockGroup = document.getElementById('productCreateStockGroup');
        
        if (!form || !categorySelect) return;

        // Handle category change to show/hide size stock inputs
        categorySelect.addEventListener('change', function() {
            const category = this.value.toLowerCase();
            const isSizeCategory = category === 'áo' || category === 'quần' || category === 'váy' || 
                                   category === 'ao' || category === 'quan' || category === 'vay';
            
            if (isSizeCategory) {
                if (sizeStockGroup) sizeStockGroup.style.display = 'block';
                if (stockGroup) stockGroup.style.display = 'none';
            } else {
                if (sizeStockGroup) sizeStockGroup.style.display = 'none';
                if (stockGroup) stockGroup.style.display = 'block';
            }
            updateSizeDisplays();
        });

        // Handle size input changes
        const sizeInputs = ['stock_S', 'stock_M', 'stock_L', 'stock_XL'];
        sizeInputs.forEach(sizeId => {
            const input = document.getElementById(sizeId);
            if (input) {
                input.addEventListener('input', updateSizeDisplays);
            }
        });

        // Handle image preview
        const imageInput = document.getElementById('productCreateImage');
        const imagePreview = document.getElementById('productImagePreview');
        const imagePlaceholder = document.getElementById('productImagePlaceholder');
        if (imageInput && imagePreview && imagePlaceholder) {
            imageInput.addEventListener('change', function(e) {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        imagePreview.src = e.target.result;
                        imagePreview.hidden = false;
                        imagePlaceholder.style.display = 'none';
                    };
                    reader.readAsDataURL(file);
                } else {
                    imagePreview.hidden = true;
                    imagePlaceholder.style.display = 'block';
                }
            });
        }

        // Handle form submission
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            submitProductForm();
        });

        // Handle form reset
        const resetBtn = document.getElementById('productCreateReset');
        if (resetBtn) {
            resetBtn.addEventListener('click', function() {
                setTimeout(() => {
                    if (sizeStockGroup) sizeStockGroup.style.display = 'none';
                    if (stockGroup) stockGroup.style.display = 'block';
                    updateSizeDisplays();
                    if (imagePreview) {
                        imagePreview.hidden = true;
                        imagePreview.src = '';
                    }
                    if (imagePlaceholder) {
                        imagePlaceholder.style.display = 'block';
                    }
                }, 0);
            });
        }
    }

    // ===== Staff management =====
    function setupStaffForm() {
        if (!permissions.isSuperAdmin) return;
        const form = document.getElementById('staffCreateForm');
        const messageEl = document.getElementById('staffFormMessage');
        if (form) {
            form.addEventListener('submit', function(e) {
                e.preventDefault();
                const formData = new FormData(form);
                if (messageEl) {
                    messageEl.textContent = 'Đang tạo tài khoản...';
                    messageEl.className = 'form-message info';
                }
                fetch('/Admin/CreateStaffAccount', {
                    method: 'POST',
                    body: formData
                })
                    .then(r => r.json())
                    .then(data => {
                        if (data.success) {
                            if (messageEl) {
                                messageEl.textContent = data.message || 'Đã tạo tài khoản nhân viên.';
                                messageEl.className = 'form-message success';
                            }
                            form.reset();
                            loadStaffAccounts();
                        } else if (messageEl) {
                            messageEl.textContent = data.message || 'Không thể tạo tài khoản.';
                            messageEl.className = 'form-message error';
                        }
                    })
                    .catch(error => {
                        console.error('Create staff error', error);
                        if (messageEl) {
                            messageEl.textContent = 'Lỗi hệ thống, vui lòng thử lại.';
                            messageEl.className = 'form-message error';
                        }
                    });
            });
        }

        const grid = document.getElementById('staffGrid');
        if (grid && !grid.dataset.bound) {
            grid.dataset.bound = '1';
            grid.addEventListener('click', function(evt) {
                const target = evt.target.closest('.staff-save');
                if (!target) return;
                const card = target.closest('.admin-card');
                if (!card) return;
                updateStaffPermissionsFromRow(card);
            });
        }
    }

    function loadStaffAccounts() {
        if (!permissions.isSuperAdmin) return;
        const grid = document.getElementById('staffGrid');
        if (!grid) return;
        grid.innerHTML = '<div class="admin-grid-loading">Đang tải dữ liệu...</div>';
        fetch('/Admin/GetStaffAccounts')
            .then(r => r.json())
            .then(data => {
                if (!data.success) {
                    grid.innerHTML = `<div class="admin-grid-empty">${data.message || 'Không thể tải dữ liệu'}</div>`;
                    return;
                }
                if (!data.staff || data.staff.length === 0) {
                    grid.innerHTML = '<div class="admin-grid-empty">Chưa có nhân viên nào.</div>';
                    return;
                }
                grid.innerHTML = '';
                data.staff.forEach(staff => {
                    const card = document.createElement('div');
                    card.className = 'admin-card';
                    card.dataset.staffId = staff.id;
                    const initials = getInitials(staff.userName || staff.fullName || 'S');
                    const statusBadge = staff.isActive 
                        ? '<span class="admin-card-badge status-badge status-approved">Hoạt động</span>'
                        : '<span class="admin-card-badge status-badge status-rejected">Khóa</span>';
                    card.innerHTML = `
                        <div class="admin-card-header">
                            <div class="admin-card-avatar">${initials}</div>
                            <div class="admin-card-title">${escapeHtml(staff.userName || 'N/A')}</div>
                        </div>
                        <div class="admin-card-body">
                            <div class="admin-card-field">
                                <span class="admin-card-label">Email</span>
                                <span class="admin-card-value">${escapeHtml(staff.email || 'N/A')}</span>
                            </div>
                            <div class="admin-card-field">
                                <span class="admin-card-label">Họ tên</span>
                                <span class="admin-card-value">${escapeHtml(staff.fullName || 'N/A')}</span>
                            </div>
                            <div class="admin-card-field">
                                <span class="admin-card-label">Quyền</span>
                                <div class="staff-perms" style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 4px;">
                                    <label style="display: flex; align-items: center; gap: 4px; font-size: 13px;">
                                        <input type="checkbox" class="staff-perm" data-perm="canManageOrders" ${staff.canManageOrders ? 'checked' : ''}/>
                                        Đơn hàng
                                    </label>
                                    <label style="display: flex; align-items: center; gap: 4px; font-size: 13px;">
                                        <input type="checkbox" class="staff-perm" data-perm="canManageInventory" ${staff.canManageInventory ? 'checked' : ''}/>
                                        Kho hàng
                                    </label>
                                    <label style="display: flex; align-items: center; gap: 4px; font-size: 13px;">
                                        <input type="checkbox" class="staff-perm" data-perm="canManageSaleOff" ${staff.canManageSaleOff ? 'checked' : ''}/>
                                        Sale Off
                                    </label>
                                    <label style="display: flex; align-items: center; gap: 4px; font-size: 13px;">
                                        <input type="checkbox" class="staff-perm" data-perm="canViewRevenue" ${staff.canViewRevenue ? 'checked' : ''}/>
                                        Doanh thu
                                    </label>
                                </div>
                            </div>
                            <div class="admin-card-field">
                                <span class="admin-card-label">Trạng thái</span>
                                ${statusBadge}
                            </div>
                        </div>
                        <div class="admin-card-footer">
                            <label style="display: flex; align-items: center; gap: 8px; font-size: 14px; margin-right: auto;">
                                <input type="checkbox" class="staff-active" ${staff.isActive ? 'checked' : ''}/>
                                Hoạt động
                            </label>
                            <button type="button" class="btn btn-primary staff-save" data-staff-id="${staff.id}">Lưu</button>
                        </div>
                    `;
                    grid.appendChild(card);
                });
            })
            .catch(error => {
                console.error('Error loading staff', error);
                grid.innerHTML = '<div class="admin-grid-empty">Không thể tải dữ liệu nhân viên.</div>';
            });
    }

    function updateStaffPermissionsFromRow(card) {
        const staffId = card.dataset.staffId;
        if (!staffId) return;
        const perms = {
            canManageOrders: false,
            canManageInventory: false,
            canManageSaleOff: false,
            canViewRevenue: false
        };
        card.querySelectorAll('.staff-perm').forEach(input => {
            const key = input.dataset.perm;
            if (key) {
                perms[key] = input.checked;
            }
        });
        const isActive = card.querySelector('.staff-active') ? card.querySelector('.staff-active').checked : true;
        const payload = new URLSearchParams();
        payload.append('staffId', staffId);
        payload.append('canManageOrders', perms.canManageOrders);
        payload.append('canManageInventory', perms.canManageInventory);
        payload.append('canManageSaleOff', perms.canManageSaleOff);
        payload.append('canViewRevenue', perms.canViewRevenue);
        payload.append('isActive', isActive);

        fetch('/Admin/UpdateStaffPermissions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: payload.toString()
        })
            .then(r => r.json())
            .then(data => {
                alert(data.message || (data.success ? 'Đã cập nhật quyền.' : 'Không thể cập nhật quyền.'));
                if (data.success) {
                    loadStaffAccounts();
                }
            })
            .catch(error => {
                console.error('Update staff permissions error', error);
                alert('Không thể cập nhật quyền nhân viên.');
            });
    }

    // ===== Sale programs =====
    function setupSaleProgramForm() {
        if (!permissions.canManageSaleOff) return;
        const form = document.getElementById('saleProgramForm');
        const messageEl = document.getElementById('saleProgramMessage');
        const refreshBtn = document.getElementById('saleProgramRefresh');
        const showAllCheckbox = document.getElementById('saleProgramShowAll');
        if (form) {
            form.addEventListener('submit', function(e) {
                e.preventDefault();
                const formData = new FormData(form);
                if (messageEl) {
                    messageEl.textContent = 'Đang áp dụng ưu đãi...';
                    messageEl.className = 'form-message info';
                }
                fetch('/Admin/SetSaleProgram', {
                    method: 'POST',
                    body: formData
                })
                    .then(r => r.json())
                    .then(data => {
                        if (messageEl) {
                            messageEl.textContent = data.message || (data.success ? 'Đã cập nhật chương trình sale.' : 'Không thể cập nhật.');
                            messageEl.className = data.success ? 'form-message success' : 'form-message error';
                        }
                        if (data.success) {
                            loadSalePrograms(showAllCheckbox ? showAllCheckbox.checked : false);
                        }
                    })
                    .catch(error => {
                        console.error('Sale program error', error);
                        if (messageEl) {
                            messageEl.textContent = 'Lỗi hệ thống, vui lòng thử lại.';
                            messageEl.className = 'form-message error';
                        }
                    });
            });
        }

        if (refreshBtn) {
            refreshBtn.addEventListener('click', function() {
                loadSalePrograms(showAllCheckbox ? showAllCheckbox.checked : false);
            });
        }

        if (showAllCheckbox) {
            showAllCheckbox.addEventListener('change', function() {
                loadSalePrograms(this.checked);
            });
        }
    }

    // Remove duplicate function - keep only the table version

    function formatSaleTime(program) {
        if (!program) return '—';
        const start = program.saleStart ? formatDate(program.saleStart) : 'Ngay';
        const end = program.saleEnd ? formatDate(program.saleEnd) : 'Không giới hạn';
        return `${start} → ${end}`;
    }

    window.disableSaleProgram = function(productId) {
        if (!permissions.canManageSaleOff) {
            alert('Bạn không có quyền thao tác.');
            return;
        }
        if (!confirm('Tắt ưu đãi cho sản phẩm này?')) return;
        const payload = new URLSearchParams();
        payload.append('productId', productId);
        fetch('/Admin/DisableSaleProgram', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: payload.toString()
        })
            .then(r => r.json())
            .then(data => {
                alert(data.message || (data.success ? 'Đã tắt chương trình sale.' : 'Không thể tắt ưu đãi.'));
                if (data.success) {
                    loadSalePrograms();
                }
            })
            .catch(error => {
                console.error('Disable sale error', error);
                alert('Không thể tắt chương trình sale, vui lòng thử lại.');
            });
    };

    function updateSizeDisplays() {
        const sizes = ['S', 'M', 'L', 'XL'];
        let total = 0;
        
        sizes.forEach(size => {
            const input = document.getElementById(`stock_${size}`);
            const display = document.getElementById(`display_${size}`);
            if (input && display) {
                const value = parseInt(input.value) || 0;
                display.textContent = `${value} cái`;
                total += value;
            }
        });

        const totalDisplay = document.getElementById('sizeStockTotal');
        if (totalDisplay) {
            totalDisplay.textContent = total;
        }

        const stockDisplay = document.getElementById('stockDisplay');
        if (stockDisplay) {
            stockDisplay.textContent = `Tổng: ${total} cái`;
        }
    }

    function submitProductForm() {
        const form = document.getElementById('productCreateForm');
        const formData = new FormData(form);
        const messageEl = document.getElementById('productCreateMessage');
        const submitBtn = form.querySelector('button[type="submit"]');
        const categorySelect = document.getElementById('productCreateCategory');
        const sizeStockGroup = document.getElementById('sizeStockGroup');
        const stockGroup = document.getElementById('productCreateStockGroup');
        
        // Validate size inputs for apparel
        if (categorySelect && sizeStockGroup && sizeStockGroup.style.display !== 'none') {
            const category = categorySelect.value.toLowerCase();
            const isSizeCategory = category === 'áo' || category === 'quần' || category === 'váy' || 
                                   category === 'ao' || category === 'quan' || category === 'vay';
            if (isSizeCategory) {
                const sizes = ['S', 'M', 'L', 'XL'];
                let hasStock = false;
                sizes.forEach(size => {
                    const input = document.getElementById(`stock_${size}`);
                    if (input && parseInt(input.value) > 0) {
                        hasStock = true;
                    }
                });
                if (!hasStock) {
                    if (messageEl) {
                        messageEl.textContent = 'Vui lòng nhập ít nhất một size có số lượng > 0';
                        messageEl.className = 'form-message error';
                    }
                    return;
                }
            }
        }
        
        if (submitBtn) submitBtn.disabled = true;
        if (messageEl) {
            messageEl.textContent = 'Đang xử lý...';
            messageEl.className = 'form-message info';
        }

        fetch('/Admin/CreateProduct', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                if (messageEl) {
                    messageEl.textContent = 'Đã thêm sản phẩm thành công!';
                    messageEl.className = 'form-message success';
                }
                form.reset();
                if (sizeStockGroup) sizeStockGroup.style.display = 'none';
                if (stockGroup) stockGroup.style.display = 'block';
                updateSizeDisplays();
                // Reset image preview
                const imagePreview = document.getElementById('productImagePreview');
                const imagePlaceholder = document.getElementById('productImagePlaceholder');
                if (imagePreview) {
                    imagePreview.hidden = true;
                    imagePreview.src = '';
                }
                if (imagePlaceholder) {
                    imagePlaceholder.style.display = 'block';
                }
                loadInventory();
                setTimeout(() => {
                    if (messageEl) messageEl.textContent = '';
                }, 3000);
            } else {
                if (messageEl) {
                    messageEl.textContent = 'Lỗi: ' + (data.message || 'Không thể thêm sản phẩm');
                    messageEl.className = 'form-message error';
                }
            }
        })
        .catch(error => {
            console.error('Error creating product:', error);
            if (messageEl) {
                messageEl.textContent = 'Lỗi khi thêm sản phẩm! Vui lòng thử lại.';
                messageEl.className = 'form-message error';
            }
        })
        .finally(() => {
            if (submitBtn) submitBtn.disabled = false;
        });
    }

    function formatPaymentStatus(status) {
        if (!status) {
            return '<span class="status-badge status-info">Chưa xác định</span>';
        }
        const normalized = status.toLowerCase();
        let css = 'status-info';
        if (normalized.includes('t\u1eeb ch\u1ed1i') || normalized.includes('fail') || normalized.includes('h\u1ee7y')) {
            css = 'status-rejected';
        } else if (normalized.includes('ch\u1edd') || normalized.includes('await') || normalized.includes('pending')) {
            css = 'status-pending';
        } else if (normalized.includes('đ\u00e3') && (normalized.includes('g\u1eedi') || normalized.includes('thanh to\u00e1n') || normalized.includes('paid') || normalized.includes('success'))) {
            css = 'status-approved';
        }
        return `<span class="status-badge ${css}">${status}</span>`;
    }

    // Utility functions
    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatCurrency(amount) {
        return new Intl.NumberFormat('vi-VN', {
            style: 'currency',
            currency: 'VND'
        }).format(amount);
    }

    function formatDate(dateInput) {
        if (!dateInput) return 'N/A';
        // Handle ASP.NET \/Date(… )\/ format and ISO strings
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

    function getStatusText(status) {
        const statusMap = {
            'Pending': 'Chờ duyệt',
            'Approved': 'Đã duyệt',
            'Rejected': 'Từ chối',
            'Shipped': 'Đã giao',
            'Delivered': 'Đã nhận',
            'Completed': 'Hoàn tất'
        };
        if (!status) {
            return 'Chưa cập nhật';
        }
        return statusMap[status] || status;
    }

    // Delete product permanently
    window.deleteProductPermanently = function(productId, productName) {
        if (!permissions.canManageInventory) {
            alert('Bạn không có quyền xóa sản phẩm.');
            return;
        }
        if (!confirm(`Bạn có chắc chắn muốn XÓA VĨNH VIỄN sản phẩm "${productName}" (ID: ${productId})?\n\nHành động này sẽ:\n- Xóa tất cả đơn hàng, giỏ hàng, biến thể liên quan\n- KHÔNG THỂ hoàn tác!`)) {
            return;
        }

        fetch('/Admin/DeleteProduct', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `productId=${productId}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã xóa sản phẩm vĩnh viễn thành công.');
                loadInventory();
                loadDashboardStats();
            } else {
                alert(data.message || 'Không thể xóa sản phẩm.');
            }
        })
        .catch(error => {
            console.error('Error deleting product:', error);
            alert('Có lỗi xảy ra khi xóa sản phẩm.');
        });
    };

    // Delete user function
    window.deleteUser = function(userId, userName) {
        if (!confirm(`Bạn có chắc chắn muốn xóa tài khoản "${userName}" (ID: ${userId})? Hành động này không thể hoàn tác.`)) {
            return;
        }

        fetch('/Admin/DeleteUser', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `userId=${userId}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã xóa tài khoản thành công.');
                loadUsers();
                loadDashboardStats(); // Refresh stats
            } else {
                alert(data.message || 'Không thể xóa tài khoản.');
            }
        })
        .catch(error => {
            console.error('Error deleting user:', error);
            alert('Có lỗi xảy ra khi xóa tài khoản.');
        });
    };

    // Delete feedback function
    window.deleteFeedback = function(feedbackId) {
        if (!confirm('Bạn có chắc chắn muốn xóa feedback này? Hành động này không thể hoàn tác.')) {
            return;
        }

        fetch('/Admin/DeleteFeedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `feedbackId=${feedbackId}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã xóa feedback thành công.');
                loadFeedbacks();
            } else {
                alert(data.message || 'Không thể xóa feedback.');
            }
        })
        .catch(error => {
            console.error('Error deleting feedback:', error);
            alert('Có lỗi xảy ra khi xóa feedback.');
        });
    };

    // Delete product comment function (for admin)
    window.deleteProductComment = function(commentId) {
        if (!confirm('Bạn có chắc chắn muốn xóa bình luận này? Hành động này không thể hoàn tác.')) {
            return;
        }

        fetch('/Admin/DeleteProductComment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `commentId=${commentId}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã xóa bình luận thành công.');
                // Reload if there's a comments list visible
                if (typeof loadComments === 'function') {
                    loadComments();
                }
            } else {
                alert(data.message || 'Không thể xóa bình luận.');
            }
        })
        .catch(error => {
            console.error('Error deleting product comment:', error);
            alert('Có lỗi xảy ra khi xóa bình luận.');
        });
    };

    // ===== Discount Codes Management =====
    function setupDiscountCodeForm() {
        if (!permissions.canManageSaleOff) return;
        const form = document.getElementById('discountCodeForm');
        const messageEl = document.getElementById('discountCodeMessage');
        const codeInput = document.getElementById('discountCode');
        if (codeInput && !codeInput.dataset.uppercase) {
            codeInput.dataset.uppercase = 'true';
            codeInput.addEventListener('input', function() {
                this.value = this.value.toUpperCase();
            });
        }
        if (!form) return;

        form.addEventListener('submit', function(e) {
            e.preventDefault();
            if (messageEl) {
                messageEl.textContent = 'Đang lưu...';
                messageEl.className = 'form-message info';
            }

            const payload = {
                Code: document.getElementById('discountCode')?.value || '',
                DiscountType: document.getElementById('discountType')?.value || 'Percentage',
                DiscountValue: parseFloat(document.getElementById('discountValue')?.value) || 0,
                MinOrderAmount: parseFloat(document.getElementById('minOrderAmount')?.value) || null,
                MaxDiscountAmount: parseFloat(document.getElementById('maxDiscountAmount')?.value) || null,
                UsageLimit: parseInt(document.getElementById('usageLimit')?.value) || null,
                StartDate: document.getElementById('discountStartDate')?.value || null,
                EndDate: document.getElementById('discountEndDate')?.value || null,
                Description: document.getElementById('discountDescription')?.value || ''
            };

            fetch('/Admin/UpsertDiscountCode', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    if (messageEl) {
                        messageEl.textContent = data.message || 'Đã lưu mã giảm giá.';
                        messageEl.className = 'form-message success';
                    }
                    form.reset();
                    loadDiscountCodes();
                    setTimeout(() => { if (messageEl) messageEl.textContent = ''; }, 3000);
                } else {
                    if (messageEl) {
                        messageEl.textContent = data.message || 'Không thể lưu mã giảm giá.';
                        messageEl.className = 'form-message error';
                    }
                }
            })
            .catch(err => {
                console.error('Error saving discount code:', err);
                if (messageEl) {
                    messageEl.textContent = 'Lỗi hệ thống. Vui lòng thử lại.';
                    messageEl.className = 'form-message error';
                }
            });
        });
    }

    function loadDiscountCodes() {
        if (!permissions.canManageSaleOff) return;
        const tbody = document.querySelector('#discountCodesTable tbody');
        if (!tbody) return;

        tbody.innerHTML = '<tr><td colspan="10" class="loading">Đang tải mã giảm giá...</td></tr>';

        fetch('/Admin/GetAllDiscountCodes')
            .then(r => r.json())
            .then(data => {
                if (!data.success) {
                    tbody.innerHTML = `<tr><td colspan="10">${data.message || 'Không thể tải dữ liệu'}</td></tr>`;
                    return;
                }
                if (!data.discountCodes || data.discountCodes.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="10">Chưa có mã giảm giá nào.</td></tr>';
                    return;
                }
                tbody.innerHTML = '';
                data.discountCodes.forEach(dc => {
                    const row = document.createElement('tr');
                    const codeText = escapeHtml(dc.code || '');
                    const codeForPrompt = (dc.code || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    const typeLabel = dc.discountType === 'Fixed' ? 'Số tiền' : 'Phần trăm';
                    const valueDisplay = dc.discountType === 'Fixed' 
                        ? formatCurrency(dc.discountValue) 
                        : `${dc.discountValue}%`;
                    const minDisplay = dc.minOrderAmount ? formatCurrency(dc.minOrderAmount) : '-';
                    const maxDisplay = dc.maxDiscountAmount ? formatCurrency(dc.maxDiscountAmount) : '-';
                    const usageLimitDisplay = dc.usageLimit ? dc.usageLimit : 'Không giới hạn';
                    const timeDisplay = formatDateRange(dc.startDate, dc.endDate);
                    const statusBadge = dc.isActive 
                        ? '<span class="status-badge status-approved">Đang hoạt động</span>'
                        : '<span class="status-badge status-rejected">Đã gỡ</span>';
                    const toggleBtn = dc.isActive
                        ? `<button class="btn btn-sm btn-danger" onclick="toggleDiscountCode(${dc.id}, false)">Gỡ mã</button>`
                        : `<button class="btn btn-sm btn-success" onclick="toggleDiscountCode(${dc.id}, true)">Kích hoạt</button>`;
                    const deleteBtn = `<button class="btn btn-sm btn-secondary" onclick="deleteDiscountCode(${dc.id}, '${codeForPrompt}')">Xóa</button>`;
                    
                    row.innerHTML = `
                        <td>${codeText}</td>
                        <td>${typeLabel}</td>
                        <td>${valueDisplay}</td>
                        <td>${minDisplay}</td>
                        <td>${maxDisplay}</td>
                        <td>${dc.usedCount || 0}</td>
                        <td>${usageLimitDisplay}</td>
                        <td>${timeDisplay}</td>
                        <td>${statusBadge}</td>
                        <td>
                            <div style="display: flex; gap: 4px; flex-wrap: nowrap;">
                                ${toggleBtn}
                                ${deleteBtn}
                            </div>
                        </td>
                    `;
                    tbody.appendChild(row);
                });
            })
            .catch(err => {
                console.error('Error loading discount codes:', err);
                tbody.innerHTML = '<tr><td colspan="10">Không thể tải mã giảm giá.</td></tr>';
            });
    }

    function formatDateRange(start, end) {
        const s = start ? formatDate(start) : 'Bất kỳ';
        const e = end ? formatDate(end) : 'Bất kỳ';
        if (!start && !end) return 'Không giới hạn';
        return `${s} - ${e}`;
    }

    window.closeRevenueModal = function() {
        const modal = document.getElementById('revenueModal');
        if (modal) modal.style.display = 'none';
    };

    // prefillSaleProgram function is defined later in the file

    window.toggleDiscountCode = function(id, isActive) {
        const msg = isActive ? 'kích hoạt lại' : 'gỡ';
        if (!confirm(`Bạn có chắc muốn ${msg} mã giảm giá này?`)) return;

        fetch('/Admin/SetDiscountCodeActive', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `id=${id}&isActive=${isActive}`
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                loadDiscountCodes();
            } else {
                alert(data.message || 'Không thể cập nhật trạng thái mã.');
            }
        })
        .catch(err => {
            console.error('Error toggling discount code:', err);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
        });
    };

    window.deleteDiscountCode = function(id, code) {
        if (!confirm(`Xóa vĩnh viễn mã ${code || ''}? Hành động không thể hoàn tác.`)) {
            return;
        }
        fetch('/Admin/DeleteDiscountCode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `discountCodeId=${encodeURIComponent(id)}`
        })
        .then(r => r.json())
        .then(data => {
            alert(data.message || (data.success ? 'Đã xóa mã giảm giá.' : 'Không thể xóa mã giảm giá.'));
            if (data.success) {
                loadDiscountCodes();
            }
        })
        .catch(err => {
            console.error('Error deleting discount code:', err);
            alert('Không thể xóa mã giảm giá. Vui lòng thử lại.');
        });
    };

    // ===== Feedback Reply Modal =====
    window.openFeedbackReplyModal = function(feedbackId) {
        currentFeedbackId = feedbackId;
        const fb = feedbackCache[feedbackId];
        if (!fb) {
            alert('Không tìm thấy thông tin feedback.');
            return;
        }

        const modal = document.getElementById('feedbackReplyModal');
        if (!modal) {
            alert('Modal không tồn tại.');
            return;
        }

        document.getElementById('feedbackReplyCustomerName').textContent = fb.customerName || 'Khách';
        document.getElementById('feedbackReplyEmail').textContent = fb.email || 'N/A';
        document.getElementById('feedbackReplyMessage').textContent = fb.message || 'N/A';
        
        const existingDiv = document.getElementById('feedbackReplyExisting');
        const currentDiv = document.getElementById('feedbackReplyCurrent');
        if (fb.adminReply) {
            existingDiv.style.display = 'block';
            currentDiv.textContent = fb.adminReply;
        } else {
            existingDiv.style.display = 'none';
        }

        document.getElementById('feedbackReplyText').value = '';
        const messageEl = document.getElementById('feedbackReplyMessageEl');
        if (messageEl) {
            messageEl.textContent = '';
            messageEl.className = 'form-message';
        }

        modal.style.display = 'block';
    };

    window.closeFeedbackReplyModal = function() {
        const modal = document.getElementById('feedbackReplyModal');
        if (modal) {
            modal.style.display = 'none';
        }
        currentFeedbackId = null;
    };

    window.submitFeedbackReply = function() {
        if (!currentFeedbackId) {
            alert('Không có feedback được chọn.');
            return;
        }

        const replyText = document.getElementById('feedbackReplyText').value.trim();
        if (replyText.length < 3) {
            alert('Nội dung phản hồi phải có ít nhất 3 ký tự.');
            return;
        }

        const messageEl = document.getElementById('feedbackReplyMessageEl');
        if (messageEl) {
            messageEl.textContent = 'Đang gửi phản hồi...';
            messageEl.className = 'form-message info';
        }

        fetch('/Admin/ReplyFeedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `feedbackId=${currentFeedbackId}&replyMessage=${encodeURIComponent(replyText)}`
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                if (messageEl) {
                    messageEl.textContent = 'Đã gửi phản hồi thành công!';
                    messageEl.className = 'form-message success';
                }
                setTimeout(() => {
                    closeFeedbackReplyModal();
                    loadFeedbacks();
                }, 1000);
            } else {
                if (messageEl) {
                    messageEl.textContent = data.message || 'Không thể gửi phản hồi.';
                    messageEl.className = 'form-message error';
                }
            }
        })
        .catch(err => {
            console.error('Error replying feedback:', err);
            if (messageEl) {
                messageEl.textContent = 'Lỗi hệ thống. Vui lòng thử lại.';
                messageEl.className = 'form-message error';
            }
        });
    };

    // ===== Variant Modal =====
    window.openVariantModal = function(productId, productName) {
        currentProductId = productId;
        const modal = document.getElementById('variantModal');
        if (!modal) {
            alert('Modal không tồn tại.');
            return;
        }

        document.getElementById('variantProductName').textContent = productName || 'N/A';
        document.getElementById('variantProductId').textContent = productId || '-';
        const tbody = document.querySelector('#variantTable tbody');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="4" class="loading">Đang tải...</td></tr>';
        }

        modal.style.display = 'block';

        fetch(`/Admin/GetProductVariants?productId=${productId}`)
            .then(r => r.json())
            .then(data => {
                if (!data.success || !data.variants || data.variants.length === 0) {
                    if (tbody) {
                        tbody.innerHTML = '<tr><td colspan="4" class="loading">Không có biến thể nào.</td></tr>';
                    }
                    return;
                }

                if (tbody) {
                    let html = '';
                    data.variants.forEach(v => {
                        const sizeCode = v.sizeCode || '';
                        const sizeName = v.sizeName || sizeCode || 'N/A';
                        const currentStock = v.stock || 0;
                        html += `
                            <tr>
                                <td><strong>${escapeHtml(sizeName)}</strong></td>
                                <td>${currentStock}</td>
                                <td>
                                    <input type="number" id="variantStock_${v.id}" value="${currentStock}" min="0" style="width: 100px; padding: 6px; border: 1px solid #ddd; border-radius: 4px;" />
                                </td>
                                <td>
                                    <button class="btn btn-primary btn-sm" onclick="updateVariantStock(${productId}, '${sizeCode}', ${v.id})">Cập nhật</button>
                                </td>
                            </tr>
                        `;
                    });
                    tbody.innerHTML = html;
                }
            })
            .catch(err => {
                console.error('Error loading variants:', err);
                if (tbody) {
                    tbody.innerHTML = '<tr><td colspan="4" class="loading">Lỗi khi tải dữ liệu.</td></tr>';
                }
            });
    };

    window.closeVariantModal = function() {
        const modal = document.getElementById('variantModal');
        if (modal) {
            modal.style.display = 'none';
        }
        currentProductId = null;
    };

    window.updateVariantStock = function(productId, sizeCode, variantId) {
        const input = document.getElementById(`variantStock_${variantId}`);
        if (!input) {
            alert('Không tìm thấy ô nhập liệu.');
            return;
        }

        const newStock = parseInt(input.value, 10);
        if (isNaN(newStock) || newStock < 0) {
            alert('Số lượng không hợp lệ.');
            return;
        }

        const btn = input.nextElementSibling?.querySelector('button') || input.parentElement.nextElementSibling?.querySelector('button');
        if (btn) {
            btn.disabled = true;
            btn.textContent = 'Đang cập nhật...';
        }

        fetch('/Admin/UpdateProductVariantStock', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `productId=${productId}&sizeCode=${encodeURIComponent(sizeCode || '')}&stock=${newStock}`
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                alert('Cập nhật tồn kho thành công!');
                openVariantModal(productId, document.getElementById('variantProductName').textContent);
                loadInventory();
            } else {
                alert(data.message || 'Không thể cập nhật tồn kho.');
                if (btn) {
                    btn.disabled = false;
                    btn.textContent = 'Cập nhật';
                }
            }
        })
        .catch(err => {
            console.error('Error updating variant stock:', err);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Cập nhật';
            }
        });
    };

    // ===== Sale Program Modal =====
    window.prefillSaleProgram = function(productId, productName) {
        if (!permissions.canManageSaleOff) {
            alert('Bạn không có quyền quản lý sale.');
            return;
        }
        currentProductId = productId;
        const modal = document.getElementById('saleProgramModal');
        if (!modal) {
            alert('Modal không tồn tại.');
            return;
        }

        document.getElementById('saleProgramProductName').textContent = productName || 'N/A';
        document.getElementById('saleProgramProductId').textContent = productId || '-';
        document.getElementById('saleProgramProductIdInput').value = productId || '';

        // Load current product price
        fetch('/Admin/GetAllProducts')
            .then(r => r.json())
            .then(data => {
                if (data.success && data.products) {
                    const product = data.products.find(p => p.id === productId);
                    if (product) {
                        document.getElementById('saleProgramCurrentPrice').textContent = formatCurrency(product.price || 0);
                    }
                }
            })
            .catch(err => console.error('Error loading product:', err));

        // Reset form
        document.getElementById('saleProgramDiscountPercent').value = '';
        document.getElementById('saleProgramStartDate').value = '';
        document.getElementById('saleProgramEndDate').value = '';
        document.getElementById('saleProgramDescription').value = '';
        const messageEl = document.getElementById('saleProgramMessageEl');
        if (messageEl) {
            messageEl.textContent = '';
            messageEl.className = 'form-message';
        }

        modal.style.display = 'block';
    };

    window.closeSaleProgramModal = function() {
        const modal = document.getElementById('saleProgramModal');
        if (modal) {
            modal.style.display = 'none';
        }
        currentProductId = null;
    };

    window.submitSaleProgram = function() {
        const productId = document.getElementById('saleProgramProductIdInput').value;
        const discountPercent = document.getElementById('saleProgramDiscountPercent').value;
        const startDate = document.getElementById('saleProgramStartDate').value;
        const endDate = document.getElementById('saleProgramEndDate').value;
        const description = document.getElementById('saleProgramDescription').value;

        if (!productId || !discountPercent) {
            alert('Vui lòng nhập đầy đủ thông tin.');
            return;
        }

        const messageEl = document.getElementById('saleProgramMessageEl');
        if (messageEl) {
            messageEl.textContent = 'Đang tạo chương trình...';
            messageEl.className = 'form-message info';
        }

        const formData = new FormData();
        formData.append('productId', productId);
        formData.append('discountPercent', discountPercent);
        formData.append('startDate', startDate || '');
        formData.append('endDate', endDate || '');
        formData.append('description', description || '');

        fetch('/Admin/SetSaleProgram', {
            method: 'POST',
            body: formData
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                if (messageEl) {
                    messageEl.textContent = 'Đã tạo chương trình giảm giá thành công!';
                    messageEl.className = 'form-message success';
                }
                setTimeout(() => {
                    closeSaleProgramModal();
                    loadSalePrograms();
                }, 1000);
            } else {
                if (messageEl) {
                    messageEl.textContent = data.message || 'Không thể tạo chương trình.';
                    messageEl.className = 'form-message error';
                }
            }
        })
        .catch(err => {
            console.error('Error creating sale program:', err);
            if (messageEl) {
                messageEl.textContent = 'Lỗi hệ thống. Vui lòng thử lại.';
                messageEl.className = 'form-message error';
            }
        });
    };

    // Close modals when clicking outside
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });

    // ===== User Management - Toggle Active Status =====
    window.toggleUserActive = function(userId, isActive) {
        const action = isActive ? 'mở khóa' : 'khóa';
        const confirmMsg = isActive 
            ? 'Bạn có chắc muốn mở khóa tài khoản này?'
            : 'Bạn có chắc muốn khóa tài khoản này? Người dùng sẽ không thể đăng nhập cho đến khi được mở khóa.';
        
        if (!confirm(confirmMsg)) {
            return;
        }

        fetch('/Admin/ToggleUserActive', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `userId=${userId}&isActive=${isActive}`
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                alert(data.message || `Đã ${action} tài khoản thành công.`);
                loadUsers();
            } else {
                alert(data.message || `Không thể ${action} tài khoản.`);
            }
        })
        .catch(err => {
            console.error('Error toggling user active status:', err);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
        });
    };

    // ===== Packing Orders =====
    function loadPackingOrders() {
        if (!permissions.canManageOrders) return;
        const tbody = document.querySelector('#packingOrdersTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="8" class="loading">Đang tải dữ liệu...</td></tr>';
        fetch('/Admin/GetOrdersReadyForPacking')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.orders && data.orders.length > 0) {
                    tbody.innerHTML = '';
                    data.orders.forEach(order => {
                        const row = document.createElement('tr');
                        const shortId = String(order.orderNumber || '').slice(-6) || (String(order.id || '').slice(-6));
                        row.innerHTML = `
                            <td>${shortId}</td>
                            <td>${escapeHtml(order.customerName || 'N/A')}</td>
                            <td>${escapeHtml(order.customerPhone || 'N/A')}</td>
                            <td>${escapeHtml(order.customerAddress || 'N/A')}</td>
                            <td>${formatCurrency(order.totalAmount || 0)}</td>
                            <td>${escapeHtml(order.paymentMethod || 'COD')}</td>
                            <td>${formatDate(order.approvedAt)}</td>
                            <td>
                                <button class="btn btn-primary btn-sm" onclick="packOrder(${order.id})">Lên đơn</button>
                            </td>
                        `;
                        tbody.appendChild(row);
                    });
                } else {
                    tbody.innerHTML = '<tr><td colspan="8" class="loading">Không có đơn hàng nào chờ lên đơn</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error loading packing orders:', error);
                tbody.innerHTML = '<tr><td colspan="8" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
            });
    }

    window.packOrder = function(orderId) {
        if (!confirm('Bạn có chắc muốn lên đơn hàng này?')) {
            return;
        }

        fetch('/Admin/PackOrder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `orderId=${orderId}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert(data.message || 'Đã lên đơn thành công');
                loadPackingOrders();
                loadOrders();
            } else {
                alert(data.message || 'Không thể lên đơn. Vui lòng thử lại.');
            }
        })
        .catch(error => {
            console.error('Error packing order:', error);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
        });
    };

    // ===== Shipper Assignment =====
    function loadAssignmentOrders() {
        if (!permissions.canManageOrders) return;
        const tbody = document.querySelector('#assignmentOrdersTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="9" class="loading">Đang tải dữ liệu...</td></tr>';
        
        Promise.all([
            fetch('/Admin/GetAllShippers').then(r => r.json()),
            fetch('/Admin/GetOrdersReadyForAssignment').then(r => r.json())
        ])
        .then(([shipperData, orderData]) => {
            const shippers = shipperData.success && shipperData.shippers ? shipperData.shippers : [];
            
            if (orderData.success && orderData.orders && orderData.orders.length > 0) {
                tbody.innerHTML = '';
                orderData.orders.forEach(order => {
                    const row = document.createElement('tr');
                    const shortId = String(order.orderNumber || '').slice(-6) || (String(order.id || '').slice(-6));
                    
                    let shipperOptions = '<option value="">-- Chọn shipper --</option>';
                    shippers.forEach(shipper => {
                        if (shipper.isActive !== false) {
                            shipperOptions += `<option value="${shipper.id}">${escapeHtml(shipper.fullName || shipper.userName || 'N/A')}</option>`;
                        }
                    });
                    
                    row.innerHTML = `
                        <td>${shortId}</td>
                        <td>${escapeHtml(order.customerName || 'N/A')}</td>
                        <td>${escapeHtml(order.customerPhone || 'N/A')}</td>
                        <td>${escapeHtml(order.customerAddress || 'N/A')}</td>
                        <td>${formatCurrency(order.totalAmount || 0)}</td>
                        <td>${escapeHtml(order.paymentMethod || 'COD')}</td>
                        <td>${formatDate(order.packedAt)}</td>
                        <td>
                            <select id="shipperSelect_${order.id}" class="form-control" style="min-width: 150px;">
                                ${shipperOptions}
                            </select>
                        </td>
                        <td>
                            <button class="btn btn-success btn-sm" onclick="assignOrderToShipper(${order.id})">Giao đơn</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                });
            } else {
                tbody.innerHTML = '<tr><td colspan="9" class="loading">Không có đơn hàng nào chờ giao cho shipper</td></tr>';
            }
        })
        .catch(error => {
            console.error('Error loading assignment orders:', error);
            tbody.innerHTML = '<tr><td colspan="9" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
        });
    }

    window.assignOrderToShipper = function(orderId) {
        const shipperSelect = document.getElementById(`shipperSelect_${orderId}`);
        if (!shipperSelect || !shipperSelect.value) {
            alert('Vui lòng chọn shipper');
            return;
        }

        const shipperId = parseInt(shipperSelect.value);
        if (!shipperId || shipperId <= 0) {
            alert('Shipper không hợp lệ');
            return;
        }

        if (!confirm('Bạn có chắc muốn giao đơn hàng này cho shipper đã chọn?')) {
            return;
        }

        fetch('/Admin/AssignOrderToShipper', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `orderId=${orderId}&shipperId=${shipperId}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert(data.message || 'Đã giao đơn hàng cho shipper thành công');
                loadAssignmentOrders();
                loadOrders();
            } else {
                alert(data.message || 'Không thể giao đơn hàng. Vui lòng thử lại.');
            }
        })
        .catch(error => {
            console.error('Error assigning order:', error);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
        });
    };

    // ===== Shipper Management =====
    function loadShippers() {
        if (!permissions.isSuperAdmin) return;
        const tbody = document.querySelector('#shippersTable tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="9" class="loading">Đang tải dữ liệu...</td></tr>';
        fetch('/Admin/GetAllShippers')
            .then(response => response.json())
            .then(data => {
                if (data.success && data.shippers && data.shippers.length > 0) {
                    tbody.innerHTML = '';
                    data.shippers.forEach(shipper => {
                        const row = document.createElement('tr');
                        const isActive = shipper.isActive !== false;
                        const statusText = isActive ? 'Hoạt động' : 'Bị khóa';
                        const statusClass = isActive ? 'status-approved' : 'status-rejected';
                        row.innerHTML = `
                            <td>${shipper.id}</td>
                            <td>${escapeHtml(shipper.userName || 'N/A')}</td>
                            <td>${escapeHtml(shipper.email || 'N/A')}</td>
                            <td>${escapeHtml(shipper.fullName || 'N/A')}</td>
                            <td>${escapeHtml(shipper.phone || 'N/A')}</td>
                            <td>${escapeHtml(shipper.address || 'N/A')}</td>
                            <td>${formatDate(shipper.createdAt)}</td>
                            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                            <td>
                                <button class="btn btn-warning btn-sm" onclick="toggleShipperActive(${shipper.id}, ${!isActive})">
                                    ${isActive ? 'Khóa' : 'Mở khóa'}
                                </button>
                            </td>
                        `;
                        tbody.appendChild(row);
                    });
                } else {
                    tbody.innerHTML = '<tr><td colspan="9" class="loading">Chưa có shipper nào</td></tr>';
                }
            })
            .catch(error => {
                console.error('Error loading shippers:', error);
                tbody.innerHTML = '<tr><td colspan="9" class="loading">Có lỗi xảy ra khi tải dữ liệu</td></tr>';
            });
    }

    window.openCreateShipperModal = function() {
        const userName = prompt('Nhập tên đăng nhập:');
        if (!userName) return;
        
        const email = prompt('Nhập email:');
        if (!email) return;
        
        const fullName = prompt('Nhập họ tên:');
        if (!fullName) return;
        
        const password = prompt('Nhập mật khẩu:');
        if (!password || password.length < 6) {
            alert('Mật khẩu phải có ít nhất 6 ký tự');
            return;
        }
        
        const phone = prompt('Nhập số điện thoại (tùy chọn):') || '';
        const address = prompt('Nhập địa chỉ (tùy chọn):') || '';

        fetch('/Admin/CreateShipper', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `userName=${encodeURIComponent(userName)}&email=${encodeURIComponent(email)}&fullName=${encodeURIComponent(fullName)}&password=${encodeURIComponent(password)}&phone=${encodeURIComponent(phone)}&address=${encodeURIComponent(address)}`
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert(data.message || 'Đã tạo tài khoản shipper thành công');
                loadShippers();
            } else {
                alert(data.message || 'Không thể tạo tài khoản shipper');
            }
        })
        .catch(error => {
            console.error('Error creating shipper:', error);
            alert('Lỗi hệ thống. Vui lòng thử lại.');
        });
    };

    // ===== Staff Form Setup =====
    function setupStaffForm() {
        const form = document.getElementById('staffCreateForm');
        if (!form) return;
        
        // Initialize permissions visibility
        toggleStaffPermissions();
        
        // Add event listener for account type change
        const accountTypeSelect = document.getElementById('staffAccountType');
        if (accountTypeSelect) {
            accountTypeSelect.addEventListener('change', toggleStaffPermissions);
        }
        
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const accountType = document.getElementById('staffAccountType').value;
            const userName = document.getElementById('staffUserName').value.trim();
            const email = document.getElementById('staffEmail').value.trim();
            const fullName = document.getElementById('staffFullName').value.trim();
            const password = document.getElementById('staffPassword').value;
            
            if (!userName || !email || !password) {
                alert('Vui lòng nhập đầy đủ thông tin bắt buộc.');
                return;
            }
            
            if (password.length < 6) {
                alert('Mật khẩu phải có ít nhất 6 ký tự.');
                return;
            }
            
            const messageEl = document.getElementById('staffCreateMessage');
            if (messageEl) {
                messageEl.textContent = 'Đang tạo tài khoản...';
                messageEl.className = 'form-message info';
            }
            
            if (accountType === 'Shipper') {
                // Create shipper
                fetch('/Admin/CreateShipper', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: `userName=${encodeURIComponent(userName)}&email=${encodeURIComponent(email)}&fullName=${encodeURIComponent(fullName || userName)}&password=${encodeURIComponent(password)}`
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        if (messageEl) {
                            messageEl.textContent = data.message || 'Đã tạo tài khoản shipper thành công!';
                            messageEl.className = 'form-message success';
                        }
                        form.reset();
                        toggleStaffPermissions(); // Reset permissions visibility
                        setTimeout(() => loadStaffAccounts(), 1000);
                    } else {
                        if (messageEl) {
                            messageEl.textContent = data.message || 'Không thể tạo tài khoản shipper.';
                            messageEl.className = 'form-message error';
                        }
                    }
                })
                .catch(error => {
                    console.error('Error creating shipper:', error);
                    if (messageEl) {
                        messageEl.textContent = 'Lỗi hệ thống. Vui lòng thử lại.';
                        messageEl.className = 'form-message error';
                    }
                });
            } else {
                // Create staff
                const canManageOrders = form.querySelector('input[name="canManageOrders"]').checked;
                const canManageInventory = form.querySelector('input[name="canManageInventory"]').checked;
                const canManageSaleOff = form.querySelector('input[name="canManageSaleOff"]').checked;
                const canViewRevenue = form.querySelector('input[name="canViewRevenue"]').checked;
                
                fetch('/Admin/CreateStaffAccount', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: `userName=${encodeURIComponent(userName)}&email=${encodeURIComponent(email)}&fullName=${encodeURIComponent(fullName || userName)}&password=${encodeURIComponent(password)}&canManageOrders=${canManageOrders}&canManageInventory=${canManageInventory}&canManageSaleOff=${canManageSaleOff}&canViewRevenue=${canViewRevenue}`
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        if (messageEl) {
                            messageEl.textContent = data.message || 'Đã tạo tài khoản nhân viên thành công!';
                            messageEl.className = 'form-message success';
                        }
                        form.reset();
                        toggleStaffPermissions(); // Reset permissions visibility
                        setTimeout(() => loadStaffAccounts(), 1000);
                    } else {
                        if (messageEl) {
                            messageEl.textContent = data.message || 'Không thể tạo tài khoản nhân viên.';
                            messageEl.className = 'form-message error';
                        }
                    }
                })
                .catch(error => {
                    console.error('Error creating staff:', error);
                    if (messageEl) {
                        messageEl.textContent = 'Lỗi hệ thống. Vui lòng thử lại.';
                        messageEl.className = 'form-message error';
                    }
                });
            }
        });
    }
    
    window.toggleStaffPermissions = function() {
        const accountType = document.getElementById('staffAccountType').value;
        const permissionsGroup = document.getElementById('staffPermissionsGroup');
        if (permissionsGroup) {
            if (accountType === 'Shipper') {
                permissionsGroup.style.display = 'none';
            } else {
                permissionsGroup.style.display = 'block';
            }
        }
    };
})();
