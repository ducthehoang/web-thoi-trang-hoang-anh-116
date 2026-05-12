# 🛍️ 4EVER Fashion - Website Thời Trang

Website thương mại điện tử thời trang được xây dựng trên nền tảng **ASP.NET MVC 5** với **SQL Server**.

---

## 📋 Mục Lục

- [Tổng Quan](#-tổng-quan)
- [Công Nghệ Sử Dụng](#-công-nghệ-sử-dụng)
- [Yêu Cầu Hệ Thống](#-yêu-cầu-hệ-thống)
- [Cài Đặt & Cấu Hình](#-cài-đặt--cấu-hình)
- [Cấu Trúc Dự Án](#-cấu-trúc-dự-án)
- [Chức Năng](#-chức-năng)
- [Cơ Sở Dữ Liệu](#-cơ-sở-dữ-liệu)
- [API Endpoints](#-api-endpoints)
- [Tích Hợp Bên Thứ Ba](#-tích-hợp-bên-thứ-ba)
- [Hướng Dẫn Sử Dụng](#-hướng-dẫn-sử-dụng)
- [Tác Giả](#-tác-giả)

---

## 🌟 Tổng Quan

**4EVER Fashion** là một website bán hàng thời trang trực tuyến với đầy đủ chức năng:
- Trang chủ hiển thị sản phẩm, bộ sưu tập, khuyến mãi
- Hệ thống giỏ hàng, thanh toán trực tuyến (Stripe)
- Quản trị viên (Admin Dashboard) quản lý sản phẩm, đơn hàng, người dùng
- Shipper Dashboard quản lý giao hàng
- Hệ thống đăng ký, đăng nhập, quên mật khẩu qua email
- Đánh giá sản phẩm (Feedback)
- Yêu thích sản phẩm (Favorites)

---

## 🛠️ Công Nghệ Sử Dụng

| Thành phần | Công nghệ |
|---|---|
| **Framework** | ASP.NET MVC 5 (.NET Framework 4.7.2) |
| **Ngôn ngữ** | C#, JavaScript, HTML5, CSS3 |
| **Database** | Microsoft SQL Server |
| **ORM** | ADO.NET (SqlConnection, SqlCommand) |
| **Frontend** | Bootstrap 5.2.3, jQuery 3.7.0 |
| **Thanh toán** | Stripe.net v49.0.0 |
| **Email** | SMTP (Gmail) |
| **Validation** | jQuery Validate, Unobtrusive Validation |
| **JSON** | Newtonsoft.Json 13.0.3 |
| **Bảo mật** | SHA-256 Password Hashing |

---

## 💻 Yêu Cầu Hệ Thống

- **OS**: Windows 10/11
- **IDE**: Visual Studio 2019/2022 (có ASP.NET workload)
- **Database**: SQL Server 2019+ hoặc SQL Server Express
- **SQL Management**: SQL Server Management Studio (SSMS)
- **.NET Framework**: 4.7.2
- **Trình duyệt**: Chrome, Firefox, Edge (phiên bản mới nhất)

---

## ⚙️ Cài Đặt & Cấu Hình

### Bước 1: Clone dự án

```bash
git clone https://github.com/ducthehoang/web-thoi-trang-hoang-anh-116.git
cd web-thoi-trang-hoang-anh-116
```

### Bước 2: Tạo cơ sở dữ liệu

1. Mở **SQL Server Management Studio (SSMS)**
2. Tạo database mới tên: `FOUREVER_DB`
3. Chạy các file SQL theo thứ tự:
   ```
   trang_chu_nha/database_4ever.sql          -- Tạo bảng chính
   trang_chu_nha/data_mau_4ever.sql           -- Dữ liệu mẫu
   trang_chu_nha/add_missing_columns.sql      -- Thêm cột thiếu
   trang_chu_nha/create_orders_table.sql      -- Bảng đơn hàng
   trang_chu_nha/trang_chu_nha/AddShipperAndOrderStatus.sql  -- Bảng shipper & trạng thái
   trang_chu_nha/trang_chu_nha/CreateShipperAreasTable.sql   -- Bảng khu vực shipper
   trang_chu_nha/trang_chu_nha/AddIsActiveColumn.sql         -- Cột trạng thái active
   trang_chu_nha/trang_chu_nha/add_password_reset_columns.sql -- Cột reset mật khẩu
   ```

### Bước 3: Cấu hình Web.config

Mở file `trang_chu_nha/trang_chu_nha/Web.config` và cập nhật:

#### 🔌 Connection String (Database)
```xml
<connectionStrings>
    <add name="AppDb" 
         connectionString="Data Source=.;Initial Catalog=FOUREVER_DB;Integrated Security=True;Encrypt=False;TrustServerCertificate=True;MultipleActiveResultSets=True" 
         providerName="System.Data.SqlClient" />
</connectionStrings>
```
> **Lưu ý**: Thay `Data Source=.` thành tên SQL Server instance của bạn nếu khác (ví dụ: `Data Source=.\SQLEXPRESS`)

#### 📧 Cấu hình Email (SMTP Gmail)
```xml
<add key="SmtpHost" value="smtp.gmail.com" />
<add key="SmtpPort" value="587" />
<add key="SmtpEnableSsl" value="true" />
<add key="SmtpUser" value="your-email@gmail.com" />
<add key="SmtpPass" value="your-app-password" />
<add key="MailFrom" value="4EVER Shop &lt;your-email@gmail.com&gt;" />
```
> **Hướng dẫn lấy App Password Gmail**:
> 1. Vào [Google Account](https://myaccount.google.com/) → Bảo mật → Xác minh 2 bước (bật lên)
> 2. Tìm "App passwords" → Tạo mật khẩu ứng dụng cho "Mail"
> 3. Dán mật khẩu 16 ký tự vào `SmtpPass`

#### 💳 Cấu hình Stripe (Thanh toán trực tuyến)
```xml
<add key="StripePublishableKey" value="pk_test_YOUR_PUBLISHABLE_KEY" />
<add key="StripeSecretKey" value="sk_test_YOUR_SECRET_KEY" />
<add key="StripeSuccessPath" value="/Home/StripeSuccess" />
<add key="StripeCancelPath" value="/Home/StripeCancel" />
```
> **Hướng dẫn lấy Stripe Key**:
> 1. Đăng ký tài khoản tại [stripe.com](https://stripe.com)
> 2. Vào Dashboard → Developers → API Keys
> 3. Copy Publishable key và Secret key (chế độ Test)

### Bước 4: Restore NuGet Packages

1. Mở file `trang_chu_nha/trang_chu_nha.sln` bằng Visual Studio
2. Click chuột phải vào Solution → **Restore NuGet Packages**
3. Hoặc chạy lệnh: `nuget restore trang_chu_nha.sln`

### Bước 5: Build & Chạy

1. Nhấn **Ctrl + F5** (Start Without Debugging) hoặc **F5** (Start Debugging)
2. Trình duyệt sẽ mở tại `http://localhost:xxxx/`

---

## 📁 Cấu Trúc Dự Án

```
trang_chu_nha/
├── trang_chu_nha.sln                    # Solution file
├── *.sql                                # Các file SQL tạo database
├── anh_sp/                              # Ảnh sản phẩm gốc
│
└── trang_chu_nha/                       # Project chính
    ├── Web.config                       # Cấu hình ứng dụng
    ├── Global.asax.cs                   # Application startup
    ├── packages.config                  # NuGet dependencies
    │
    ├── App_Start/                       # Cấu hình khởi động
    │   ├── RouteConfig.cs               # Định tuyến URL
    │   ├── BundleConfig.cs              # Bundle CSS/JS
    │   └── FilterConfig.cs              # Global filters
    │
    ├── Controllers/                     # Controllers (MVC)
    │   ├── HomeController.cs            # Trang người dùng (94KB)
    │   ├── AdminController.cs           # Trang quản trị (81KB)
    │   ├── ShipperController.cs         # Trang shipper (9KB)
    │   └── BaseController.cs            # Controller cơ sở
    │
    ├── Areas/
    │   └── UserRepository/
    │       └── Data/
    │           └── UserRepository.cs    # Data Access Layer (DAL)
    │
    ├── Utils/                           # Tiện ích
    │   ├── EmailService.cs              # Gửi email SMTP
    │   ├── PasswordHasher.cs            # Mã hóa mật khẩu SHA-256
    │   └── StripeService.cs             # Tích hợp thanh toán Stripe
    │
    ├── Views/                           # Views (Razor .cshtml)
    │   ├── Home/                        # Views người dùng
    │   │   ├── Index.cshtml             # Trang chủ
    │   │   ├── SanPham.cshtml           # Danh sách sản phẩm
    │   │   ├── ChiTietSanPham.cshtml    # Chi tiết sản phẩm
    │   │   ├── SanPhamTrungBay.cshtml   # Sản phẩm trưng bày
    │   │   ├── New.cshtml               # Sản phẩm mới
    │   │   ├── SaleOff.cshtml           # Khuyến mãi
    │   │   ├── DangKy.cshtml            # Đăng ký
    │   │   ├── DangNhap.cshtml          # Đăng nhập
    │   │   ├── ForgotPassword.cshtml    # Quên mật khẩu
    │   │   ├── ResetPassword.cshtml     # Đặt lại mật khẩu
    │   │   ├── Checkout.cshtml          # Thanh toán
    │   │   ├── BankPayment.cshtml       # Thanh toán ngân hàng
    │   │   ├── OrderSuccess.cshtml      # Đặt hàng thành công
    │   │   ├── User.cshtml              # Trang cá nhân
    │   │   ├── Feedback.cshtml          # Đánh giá
    │   │   ├── AboutUs.cshtml           # Giới thiệu
    │   │   └── Contact.cshtml           # Liên hệ
    │   ├── Admin/
    │   │   └── Admin.cshtml             # Dashboard quản trị
    │   ├── Shipper/
    │   │   └── Index.cshtml             # Dashboard shipper
    │   └── Shared/
    │       ├── _Layout.cshtml           # Layout chính
    │       ├── _HeaderNav.cshtml        # Header navigation
    │       └── Error.cshtml             # Trang lỗi
    │
    ├── Scripts/                         # JavaScript
    │   ├── scripts.js                   # JS trang chủ
    │   ├── admin.js                     # JS quản trị (137KB)
    │   ├── shipper.js                   # JS shipper
    │   ├── sanpham.js                   # JS sản phẩm
    │   ├── chitietsanpham.js            # JS chi tiết SP
    │   ├── dangky.js                    # JS đăng ký
    │   ├── dangnhap.js                  # JS đăng nhập
    │   ├── feedback.js                  # JS đánh giá
    │   ├── user.js                      # JS trang cá nhân
    │   ├── new.js                       # JS SP mới
    │   ├── saleoff.js                   # JS khuyến mãi
    │   ├── about_us.js                  # JS giới thiệu
    │   └── sanphamtrungbay.js           # JS SP trưng bày
    │
    └── Content/                         # CSS & Assets
        ├── style.css                    # CSS trang chủ
        ├── admin.css                    # CSS quản trị
        ├── sanpham.css                  # CSS sản phẩm
        ├── chitietsanpham.css           # CSS chi tiết SP
        ├── dangky.css                   # CSS đăng ký
        ├── dangnhap.css                 # CSS đăng nhập
        ├── feedback.css                 # CSS đánh giá
        ├── user.css                     # CSS trang cá nhân
        ├── new.css                      # CSS SP mới
        ├── saleoff.css                  # CSS khuyến mãi
        ├── about_us.css                 # CSS giới thiệu
        ├── sanphamtrungbay.css          # CSS SP trưng bày
        ├── Images/                      # Hình ảnh tĩnh
        ├── anh_sp/                      # Ảnh sản phẩm
        ├── uploads/                     # Ảnh upload
        └── videos/                      # Video
```

---

## 🎯 Chức Năng

### 👤 Người Dùng (Customer)
| Chức năng | Mô tả |
|---|---|
| Đăng ký / Đăng nhập | Tạo tài khoản, đăng nhập bằng email |
| Quên / Đặt lại mật khẩu | Gửi email OTP, đặt lại mật khẩu |
| Xem sản phẩm | Duyệt theo danh mục, tìm kiếm, lọc |
| Chi tiết sản phẩm | Xem ảnh, mô tả, chọn size/màu, đánh giá |
| Giỏ hàng | Thêm/sửa/xóa sản phẩm, tính tổng tiền |
| Thanh toán | COD, chuyển khoản ngân hàng, Stripe |
| Mã giảm giá | Nhập mã giảm giá khi checkout |
| Yêu thích | Thêm/xóa sản phẩm yêu thích |
| Đánh giá | Viết đánh giá, cho sao sản phẩm |
| Lịch sử đơn hàng | Xem trạng thái đơn hàng |
| Trang cá nhân | Cập nhật thông tin, đổi mật khẩu |

### 🔧 Quản Trị (Admin Dashboard)
| Chức năng | Mô tả |
|---|---|
| Quản lý sản phẩm | CRUD sản phẩm, biến thể (size/màu), upload ảnh |
| Quản lý đơn hàng | Xem, cập nhật trạng thái, gán shipper |
| Quản lý người dùng | Xem danh sách, khóa/mở tài khoản |
| Quản lý shipper | Thêm/sửa/xóa shipper, phân khu vực |
| Quản lý mã giảm giá | Tạo/sửa/xóa mã khuyến mãi |
| Quản lý đánh giá | Duyệt, ẩn đánh giá |
| Thống kê | Doanh thu, số đơn, sản phẩm bán chạy |

### 🚚 Shipper Dashboard
| Chức năng | Mô tả |
|---|---|
| Nhận đơn hàng | Xem đơn được gán, nhận đơn giao |
| Cập nhật trạng thái | Đang giao → Đã giao / Thất bại |
| Lịch sử giao hàng | Xem lịch sử đơn đã giao |

---

## 🗄️ Cơ Sở Dữ Liệu

**Database**: `FOUREVER_DB` (SQL Server)

### Các bảng chính:

| Bảng | Mô tả |
|---|---|
| `Users` | Thông tin người dùng (khách hàng, admin) |
| `Products` | Sản phẩm |
| `ProductVariants` | Biến thể sản phẩm (size, màu, giá, tồn kho) |
| `ProductImages` | Ảnh sản phẩm |
| `Categories` | Danh mục sản phẩm |
| `Orders` | Đơn hàng |
| `OrderDetails` | Chi tiết đơn hàng |
| `Shippers` | Thông tin shipper |
| `ShipperAreas` | Khu vực giao hàng |
| `DiscountCodes` | Mã giảm giá |
| `Favorites` | Sản phẩm yêu thích |
| `Feedbacks` | Đánh giá sản phẩm |

### Trạng thái đơn hàng:
```
Chờ xác nhận → Đã xác nhận → Đang giao → Đã giao → Hoàn thành
                                        → Giao thất bại
```

---

## 🔌 API Endpoints

### Tài khoản
| Method | URL | Mô tả |
|---|---|---|
| POST | `/Home/DangKy` | Đăng ký tài khoản |
| POST | `/Home/DangNhap` | Đăng nhập |
| GET | `/Home/DangXuat` | Đăng xuất |
| POST | `/Home/ForgotPassword` | Gửi email quên mật khẩu |
| POST | `/Home/ResetPassword` | Đặt lại mật khẩu |

### Sản phẩm
| Method | URL | Mô tả |
|---|---|---|
| GET | `/Home/Index` | Trang chủ |
| GET | `/Home/SanPham` | Danh sách sản phẩm |
| GET | `/Home/ChiTietSanPham/{id}` | Chi tiết sản phẩm |
| GET | `/Home/New` | Sản phẩm mới |
| GET | `/Home/SaleOff` | Sản phẩm khuyến mãi |
| POST | `/Home/ToggleFavorite` | Thêm/xóa yêu thích |
| GET | `/Home/GetUserFavoriteIds` | Lấy danh sách ID yêu thích |

### Đơn hàng & Thanh toán
| Method | URL | Mô tả |
|---|---|---|
| GET | `/Home/Checkout` | Trang thanh toán |
| POST | `/Home/PlaceOrder` | Đặt hàng |
| POST | `/Home/CreateStripeSession` | Tạo phiên Stripe |
| GET | `/Home/StripeSuccess` | Thanh toán Stripe thành công |

### Admin
| Method | URL | Mô tả |
|---|---|---|
| GET | `/Admin/Admin` | Dashboard quản trị |
| POST | `/Admin/AddProduct` | Thêm sản phẩm |
| POST | `/Admin/UpdateProduct` | Cập nhật sản phẩm |
| POST | `/Admin/DeleteProduct` | Xóa sản phẩm |
| POST | `/Admin/UpdateOrderStatus` | Cập nhật trạng thái đơn |
| POST | `/Admin/AssignShipper` | Gán shipper cho đơn |

### Shipper
| Method | URL | Mô tả |
|---|---|---|
| GET | `/Shipper/Index` | Dashboard shipper |
| POST | `/Shipper/AcceptOrder` | Nhận đơn giao |
| POST | `/Shipper/UpdateDeliveryStatus` | Cập nhật trạng thái giao |

---

## 🔗 Tích Hợp Bên Thứ Ba

### 1. Stripe (Thanh toán)
- Thanh toán thẻ quốc tế qua Stripe Checkout Session
- Hỗ trợ chế độ Test và Live
- Webhook callback: StripeSuccess / StripeCancel

### 2. Gmail SMTP (Email)
- Gửi email xác nhận đơn hàng
- Gửi OTP quên mật khẩu
- Sử dụng Gmail App Password

---

## 📖 Hướng Dẫn Sử Dụng

### Tài khoản mặc định

| Vai trò | Đăng nhập | Ghi chú |
|---|---|---|
| Admin | Đăng nhập tại `/Admin/Admin` | Tạo admin trong DB |
| Shipper | Đăng nhập tại `/Shipper/Index` | Tạo bởi Admin |
| Khách hàng | Đăng ký tại `/Home/DangKy` | Tự đăng ký |

### Tạo tài khoản Admin
Chạy SQL sau trong SSMS:
```sql
INSERT INTO Users (Username, Email, PasswordHash, Role, IsActive)
VALUES ('admin', 'admin@4ever.com', '<SHA256_HASH>', 'Admin', 1);
```

---

## 🔒 Bảo Mật

- Mật khẩu được mã hóa **SHA-256** trước khi lưu vào DB
- Các secret keys (Stripe, SMTP) **không được commit** lên GitHub
- Sử dụng `Integrated Security` cho kết nối SQL Server
- Validate input phía client (jQuery Validate) và server (C#)

---

## 👨‍💻 Tác Giả

- **Tên dự án**: 4EVER Fashion
- **GitHub**: [ducthehoang/web-thoi-trang-hoang-anh-116](https://github.com/ducthehoang/web-thoi-trang-hoang-anh-116)

---

## 📄 License

Dự án này được phát triển cho mục đích học tập và nghiên cứu.
