// Shipper Dashboard JavaScript

let currentTab = 'pending';

document.addEventListener('DOMContentLoaded', function() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const tab = this.getAttribute('data-tab');
            switchTab(tab);
        });
    });

    // Load initial data
    loadOrders();

    // Form handlers
    document.getElementById('rejectOrderForm').addEventListener('submit', handleRejectOrder);
    document.getElementById('completeDeliveryForm').addEventListener('submit', handleCompleteDelivery);
    document.getElementById('deliveryProof').addEventListener('change', previewProofImage);
});

function switchTab(tab) {
    currentTab = tab;
    
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-tab') === tab) {
            btn.classList.add('active');
        }
    });

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tab + '-orders').classList.add('active');

    // Reload data
    loadOrders();
}

function loadOrders() {
    let status = null;
    if (currentTab === 'pending') {
        status = 'Đã giao cho shipper';
    } else if (currentTab === 'delivering') {
        status = 'Đang giao';
    } else if (currentTab === 'completed') {
        status = 'Đã giao thành công';
    } else if (currentTab === 'rejected') {
        status = 'Shipper từ chối';
    }

    fetch('/Shipper/GetMyOrders?status=' + encodeURIComponent(status || ''))
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                renderOrders(data.orders, currentTab);
            } else {
                showError(data.message || 'Lỗi khi tải dữ liệu');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showError('Lỗi khi tải dữ liệu');
        });
}

function renderOrders(orders, tab) {
    const tbodyId = tab + '-orders-body';
    const tbody = document.getElementById(tbodyId);
    
    if (!tbody) return;

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">Không có đơn hàng nào</td></tr>';
        return;
    }

    tbody.innerHTML = orders.map(order => {
        const collectAmount = order.isPaid ? 'Đã thanh toán' : formatCurrency(order.collectAmount);
        const statusBadge = getStatusBadge(order.deliveryStatus);
        
        if (tab === 'completed') {
            return `
                <tr>
                    <td>${order.orderNumber}</td>
                    <td>${order.customerName || 'N/A'}</td>
                    <td>${order.customerAddress || 'N/A'}</td>
                    <td>${formatCurrency(order.totalAmount)}</td>
                    <td>${order.deliveredAt ? formatDate(order.deliveredAt) : 'N/A'}</td>
                    <td>${statusBadge}</td>
                </tr>
            `;
        } else if (tab === 'rejected') {
            return `
                <tr>
                    <td>${order.orderNumber}</td>
                    <td>${order.customerName || 'N/A'}</td>
                    <td>${order.customerAddress || 'N/A'}</td>
                    <td>${formatCurrency(order.totalAmount)}</td>
                    <td>${order.rejectionReason || 'N/A'}</td>
                    <td>${order.assignedAt ? formatDate(order.assignedAt) : 'N/A'}</td>
                </tr>
            `;
        } else {
            const actions = tab === 'pending' ? `
                <div class="btn-group">
                    <button class="btn btn-success btn-sm" onclick="acceptOrder(${order.id})">Nhận đơn</button>
                    <button class="btn btn-danger btn-sm" onclick="openRejectModal(${order.id})">Từ chối</button>
                </div>
            ` : `
                <div class="btn-group">
                    <button class="btn btn-primary btn-sm" onclick="openCompleteModal(${order.id})">Hoàn thành</button>
                </div>
            `;

            return `
                <tr>
                    <td>${order.orderNumber}</td>
                    <td>${order.customerName || 'N/A'}<br><small>${order.customerPhone || ''}</small></td>
                    <td>${order.customerAddress || 'N/A'}</td>
                    <td>${formatCurrency(order.totalAmount)}</td>
                    <td>${collectAmount}</td>
                    <td>${statusBadge}</td>
                    <td>${actions}</td>
                </tr>
            `;
        }
    }).join('');
}

function acceptOrder(orderId) {
    if (!confirm('Bạn có chắc chắn muốn nhận đơn hàng này?')) return;

    fetch('/Shipper/AcceptOrder', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `orderId=${orderId}`
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã nhận đơn hàng thành công!');
                loadOrders();
            } else {
                alert(data.message || 'Không thể nhận đơn hàng. Vui lòng thử lại.');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Lỗi khi nhận đơn hàng. Vui lòng thử lại.');
        });
}

function openRejectModal(orderId) {
    document.getElementById('rejectOrderId').value = orderId;
    document.getElementById('rejectReason').value = '';
    document.getElementById('rejectOrderModal').style.display = 'block';
}

function closeRejectModal() {
    document.getElementById('rejectOrderModal').style.display = 'none';
    document.getElementById('rejectOrderId').value = '';
    document.getElementById('rejectReason').value = '';
}

function handleRejectOrder(e) {
    e.preventDefault();
    const orderId = document.getElementById('rejectOrderId').value;
    const reason = document.getElementById('rejectReason').value.trim();

    if (!reason) {
        alert('Vui lòng nhập lý do từ chối');
        return;
    }

    fetch('/Shipper/RejectOrder', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `orderId=${orderId}&reason=${encodeURIComponent(reason)}`
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã từ chối đơn hàng thành công');
                closeRejectModal();
                loadOrders();
            } else {
                alert(data.message || 'Lỗi khi từ chối đơn hàng');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Lỗi khi từ chối đơn hàng');
        });
}

function openCompleteModal(orderId) {
    document.getElementById('completeOrderId').value = orderId;
    document.getElementById('deliveryProof').value = '';
    document.getElementById('proofPreview').innerHTML = '';
    document.getElementById('completeDeliveryModal').style.display = 'block';
}

function closeCompleteModal() {
    document.getElementById('completeDeliveryModal').style.display = 'none';
    document.getElementById('completeOrderId').value = '';
    document.getElementById('deliveryProof').value = '';
    document.getElementById('proofPreview').innerHTML = '';
}

function previewProofImage(e) {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('proofPreview').innerHTML = 
                `<img src="${e.target.result}" style="max-width: 300px; max-height: 300px; border-radius: 4px;" />`;
        };
        reader.readAsDataURL(file);
    }
}

function handleCompleteDelivery(e) {
    e.preventDefault();
    const orderId = document.getElementById('completeOrderId').value;
    const fileInput = document.getElementById('deliveryProof');
    
    if (!fileInput.files || fileInput.files.length === 0) {
        alert('Vui lòng chọn ảnh chứng từ');
        return;
    }

    const formData = new FormData();
    formData.append('orderId', orderId);
    formData.append('file', fileInput.files[0]);

    // Upload image first - need to check if UploadImage endpoint exists
    // For now, we'll use a simple approach: convert to base64 or use existing upload endpoint
    fetch('/Home/UploadImage', {
        method: 'POST',
        body: formData
    })
        .then(response => response.json())
        .then(data => {
            if (data.success && data.url) {
                // Then complete delivery
                return fetch('/Shipper/CompleteDelivery', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                    body: `orderId=${orderId}&deliveryProofUrl=${encodeURIComponent(data.url)}`
                });
            } else {
                throw new Error(data.message || 'Lỗi khi upload ảnh');
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                alert('Đã xác nhận giao hàng thành công');
                closeCompleteModal();
                loadOrders();
            } else {
                alert(data.message || 'Lỗi khi xác nhận giao hàng');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Lỗi khi xác nhận giao hàng');
        });
}

function getStatusBadge(status) {
    const badges = {
        'Chờ duyệt': '<span class="badge badge-warning">Chờ duyệt</span>',
        'Đã duyệt': '<span class="badge badge-info">Đã duyệt</span>',
        'Đã lên đơn': '<span class="badge badge-primary">Đã lên đơn</span>',
        'Đã giao cho shipper': '<span class="badge badge-info">Đã giao cho shipper</span>',
        'Đã giao thành công': '<span class="badge badge-success">Đã giao thành công</span>',
        'Shipper từ chối': '<span class="badge badge-danger">Shipper từ chối</span>',
        'Đã từ chối': '<span class="badge badge-danger">Đã từ chối</span>'
    };
    return badges[status] || `<span class="badge">${status || 'N/A'}</span>`;
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    let d;
    if (typeof dateString === 'string') {
        // Handle ASP.NET /Date(1234567890000)/ format
        const m = /\/Date\((\d+)\)\//.exec(dateString);
        if (m) {
            d = new Date(parseInt(m[1], 10));
        } else {
            d = new Date(dateString);
        }
    } else {
        d = new Date(dateString);
    }
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleString('vi-VN');
}

function showError(message) {
    alert(message);
}

// Close modals when clicking outside
window.onclick = function(event) {
    const rejectModal = document.getElementById('rejectOrderModal');
    const completeModal = document.getElementById('completeDeliveryModal');
    if (event.target === rejectModal) {
        closeRejectModal();
    }
    if (event.target === completeModal) {
        closeCompleteModal();
    }
}

