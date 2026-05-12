-- ============================================================
-- DATA MẪU CHO WEBSITE THỜI TRANG 4EVER
-- Database: FOUREVER_DB  |  Cập nhật: 2026-03-13
-- Chạy file này khi database đã có sẵn các bảng từ app
-- ============================================================

USE FOUREVER_DB;
GO

-- ============================================================
-- BƯỚC 1: XEM CẤU TRÚC BẢNG USERS THỰC TẾ
-- (Chạy query này trước để biết schema)
-- SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
-- WHERE TABLE_NAME = 'Users' ORDER BY ORDINAL_POSITION;
-- ============================================================

-- ============================================================
-- BƯỚC 2: THÊM CÁC CỘT CÒN THIẾU (nếu thiếu)
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='CanManageOrders')
    ALTER TABLE Users ADD CanManageOrders BIT DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='CanManageInventory')
    ALTER TABLE Users ADD CanManageInventory BIT DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='CanManageSaleOff')
    ALTER TABLE Users ADD CanManageSaleOff BIT DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='CanViewRevenue')
    ALTER TABLE Users ADD CanViewRevenue BIT DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Users' AND COLUMN_NAME='IsActive')
    ALTER TABLE Users ADD IsActive BIT DEFAULT 1;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Products' AND COLUMN_NAME='SaleActive')
    ALTER TABLE Products ADD SaleActive BIT DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Products' AND COLUMN_NAME='SalePercent')
    ALTER TABLE Products ADD SalePercent DECIMAL(5,2);

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Products' AND COLUMN_NAME='SalePrice')
    ALTER TABLE Products ADD SalePrice DECIMAL(18,0);

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Products' AND COLUMN_NAME='SaleStart')
    ALTER TABLE Products ADD SaleStart DATETIME;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Products' AND COLUMN_NAME='SaleEnd')
    ALTER TABLE Products ADD SaleEnd DATETIME;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Products' AND COLUMN_NAME='SaleDescription')
    ALTER TABLE Products ADD SaleDescription NVARCHAR(500);

-- Tạo bảng nếu chưa có
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ProductVariants' AND xtype='U')
CREATE TABLE ProductVariants (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    ProductId   INT NOT NULL,
    SizeId      INT NULL,
    SKU         NVARCHAR(100) NULL,
    Stock       INT DEFAULT 0,
    CreatedAt   DATETIME DEFAULT GETDATE(),
    UpdatedAt   DATETIME DEFAULT GETDATE()
);

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='DiscountCodes' AND xtype='U')
CREATE TABLE DiscountCodes (
    Id                  INT IDENTITY(1,1) PRIMARY KEY,
    Code                NVARCHAR(100) NOT NULL UNIQUE,
    DiscountType        NVARCHAR(20) DEFAULT 'Percentage',
    DiscountValue       DECIMAL(10,2),
    MinOrderAmount      DECIMAL(18,0),
    MaxDiscountAmount   DECIMAL(18,0),
    UsageLimit          INT,
    UsedCount           INT DEFAULT 0,
    StartAt             DATETIME,
    EndAt               DATETIME,
    Description         NVARCHAR(500),
    IsActive            BIT DEFAULT 1,
    CreatedAt           DATETIME DEFAULT GETDATE()
);

IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ShipperAreas' AND xtype='U')
CREATE TABLE ShipperAreas (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    ShipperId   INT NOT NULL,
    AreaName    NVARCHAR(200),
    Province    NVARCHAR(100),
    IsActive    BIT DEFAULT 1
);
GO

-- ============================================================
-- BƯỚC 3: INSERT USERS (PasswordHash/PasswordSalt = 0x00 varbinary rỗng)
-- ============================================================

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive, CanManageOrders, CanManageInventory, CanManageSaleOff, CanViewRevenue)
SELECT N'admin123', N'admin@4ever.vn', N'Quản Trị Viên 4EVER',
    0x00, 0x00, N'0901234567', N'123 Lê Lợi, Quận 1, TP.HCM',
    N'Admin', 1, 1, 1, 1, 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'admin123');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive, CanManageOrders, CanManageInventory, CanManageSaleOff, CanViewRevenue)
SELECT N'nhanvien01', N'nv01@4ever.vn', N'Nguyễn Thị Lan',
    0x00, 0x00, N'0912345678', N'45 Hai Bà Trưng, Quận 3, TP.HCM',
    N'Staff', 1, 1, 0, 0, 0
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'nhanvien01');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive, CanManageOrders, CanManageInventory, CanManageSaleOff, CanViewRevenue)
SELECT N'nhanvien02', N'nv02@4ever.vn', N'Trần Văn Minh',
    0x00, 0x00, N'0923456789', N'67 Nguyễn Huệ, Quận 1, TP.HCM',
    N'Staff', 1, 0, 1, 1, 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'nhanvien02');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive)
SELECT N'shipper01', N'ship01@4ever.vn', N'Lê Văn Giao',
    0x00, 0x00, N'0934567890', N'89 Đinh Tiên Hoàng, Bình Thạnh, TP.HCM', N'Shipper', 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'shipper01');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive)
SELECT N'shipper02', N'ship02@4ever.vn', N'Phạm Thị Nhanh',
    0x00, 0x00, N'0945678901', N'12 Cách Mạng Tháng 8, Quận 10, TP.HCM', N'Shipper', 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'shipper02');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive)
SELECT N'khachhang01', N'kh01@gmail.com', N'Nguyễn Thị Hoa',
    0x00, 0x00, N'0956789012', N'23 Lý Tự Trọng, Quận 1, TP.HCM', N'Customer', 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'khachhang01');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive)
SELECT N'khachhang02', N'kh02@gmail.com', N'Trần Minh Tú',
    0x00, 0x00, N'0967890123', N'56 Phan Xích Long, Phú Nhuận, TP.HCM', N'Customer', 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'khachhang02');

INSERT INTO Users (UserName, Email, FullName, PasswordHash, PasswordSalt, Phone, Address, Role, IsActive)
SELECT N'khachhang03', N'kh03@gmail.com', N'Lê Thu Hương',
    0x00, 0x00, N'0978901234', N'78 Trường Sa, Quận 3, TP.HCM', N'Customer', 1
WHERE NOT EXISTS (SELECT 1 FROM Users WHERE UserName = N'khachhang03');

PRINT '✅ Insert Users xong!';
GO


-- ============================================================
-- BƯỚC 5: INSERT PRODUCTS
-- ============================================================

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Áo Thun Unisex Basic 4EVER', N'Áo', 249000, 0, N'/Content/image/products/ao-thun-basic.jpg',
    N'Áo thun unisex chất liệu cotton 100%, form rộng thoải mái, phù hợp mọi dịp.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Áo Thun Unisex Basic 4EVER');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Áo Sơ Mi Trắng Công Sở', N'Áo', 399000, 0, N'/Content/image/products/ao-so-mi-trang.jpg',
    N'Áo sơ mi trắng tay dài, chất liệu lụa cao cấp, kiểu dáng thanh lịch.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Áo Sơ Mi Trắng Công Sở');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive, SalePercent, SaleStart, SaleEnd, SaleDescription)
SELECT N'Áo Crop Top Nữ Trẻ Trung', N'Áo', 199000, 0, N'/Content/image/products/ao-crop-top.jpg',
    N'Áo crop top thời trang cho nữ, chất thun co giãn 4 chiều.', 1, 1,
    20, DATEADD(DAY,-5,GETDATE()), DATEADD(DAY,25,GETDATE()), N'Khuyến mãi mùa hè - Giảm 20%'
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Áo Crop Top Nữ Trẻ Trung');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Áo Hoodie Form Rộng 4EVER', N'Áo', 550000, 0, N'/Content/image/products/ao-hoodie.jpg',
    N'Áo hoodie oversize chất nỉ bông ấm áp, có túi kangaroo.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Áo Hoodie Form Rộng 4EVER');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Áo Polo Nam Classic', N'Áo', 320000, 0, N'/Content/image/products/ao-polo-nam.jpg',
    N'Áo polo nam vải cá sấu cao cấp, form slim-fit.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Áo Polo Nam Classic');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Quần Jeans Skinny Nữ', N'Quần', 490000, 0, N'/Content/image/products/quan-jeans-skinny.jpg',
    N'Quần jeans skinny nữ co giãn nhẹ, ôm dáng, tôn vóc dáng thanh mảnh.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Quần Jeans Skinny Nữ');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive, SalePercent, SaleStart, SaleEnd, SaleDescription)
SELECT N'Quần Short Nam Thể Thao', N'Quần', 280000, 0, N'/Content/image/products/quan-short-nam.jpg',
    N'Quần short nam chất liệu thể thao thoáng mát.', 1, 1,
    15, DATEADD(DAY,-3,GETDATE()), DATEADD(DAY,30,GETDATE()), N'Flash Sale - Giảm 15%'
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Quần Short Nam Thể Thao');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Quần Kaki Nam Công Sở', N'Quần', 420000, 0, N'/Content/image/products/quan-kaki-nam.jpg',
    N'Quần kaki nam dáng slim, chất liệu co giãn nhẹ.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Quần Kaki Nam Công Sở');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Quần Palazzo Nữ Sang Trọng', N'Quần', 380000, 0, N'/Content/image/products/quan-palazzo.jpg',
    N'Quần palazzo nữ ống rộng, chất liệu lụa nhẹ, thanh lịch và thoải mái.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Quần Palazzo Nữ Sang Trọng');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive, SalePercent, SaleStart, SaleEnd, SaleDescription)
SELECT N'Váy Hoa Nhí Nữ Tính', N'Váy', 350000, 0, N'/Content/image/products/vay-hoa-nhi.jpg',
    N'Váy hoa nhí midi dáng xòe, chất liệu voan nhẹ.', 1, 1,
    25, DATEADD(DAY,-1,GETDATE()), DATEADD(DAY,20,GETDATE()), N'Sale mùa xuân - Giảm 25%'
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Váy Hoa Nhí Nữ Tính');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Váy Công Sở Bút Chì', N'Váy', 450000, 0, N'/Content/image/products/vay-but-chi.jpg',
    N'Váy bút chì công sở, chất liệu gấm chống nhăn, tôn dáng chuyên nghiệp.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Váy Công Sở Bút Chì');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Váy Maxi Đi Biển', N'Váy', 320000, 0, N'/Content/image/products/vay-maxi.jpg',
    N'Váy maxi đi biển, chất liệu voan mỏng nhẹ.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Váy Maxi Đi Biển');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Túi Tote Canvas 4EVER', N'Phụ kiện', 180000, 0, N'/Content/image/products/tui-tote.jpg',
    N'Túi tote canvas đơn giản, in logo 4EVER, sức chứa lớn.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Túi Tote Canvas 4EVER');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive)
SELECT N'Mũ Bucket Thêu Logo', N'Phụ kiện', 150000, 0, N'/Content/image/products/mu-bucket.jpg',
    N'Mũ bucket vải cotton chống nắng, thêu logo 4EVER.', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Mũ Bucket Thêu Logo');

INSERT INTO Products (Name, Category, Price, Stock, Image, Description, Active, SaleActive, SalePercent, SaleStart, SaleEnd, SaleDescription)
SELECT N'Thắt Lưng Da Bò Nam', N'Phụ kiện', 290000, 0, N'/Content/image/products/that-lung-da.jpg',
    N'Thắt lưng da bò thật, khóa kim loại mạ vàng.', 1, 1,
    10, DATEADD(DAY,-2,GETDATE()), DATEADD(DAY,28,GETDATE()), N'Giảm 10% phụ kiện nam'
WHERE NOT EXISTS (SELECT 1 FROM Products WHERE Name = N'Thắt Lưng Da Bò Nam');

PRINT '✅ Insert Products xong!';
GO

-- ============================================================
-- BƯỚC 6: INSERT PRODUCT VARIANTS
-- (Dùng SizeId từ bảng Sizes theo Code S/M/L/XL/Free)
-- ============================================================

-- Đảm bảo bảng Sizes có đủ các size cần thiết
IF NOT EXISTS (SELECT 1 FROM Sizes WHERE Code = N'S')
    INSERT INTO Sizes (Code, DisplayName) VALUES (N'S', N'S');
IF NOT EXISTS (SELECT 1 FROM Sizes WHERE Code = N'M')
    INSERT INTO Sizes (Code, DisplayName) VALUES (N'M', N'M');
IF NOT EXISTS (SELECT 1 FROM Sizes WHERE Code = N'L')
    INSERT INTO Sizes (Code, DisplayName) VALUES (N'L', N'L');
IF NOT EXISTS (SELECT 1 FROM Sizes WHERE Code = N'XL')
    INSERT INTO Sizes (Code, DisplayName) VALUES (N'XL', N'XL');
IF NOT EXISTS (SELECT 1 FROM Sizes WHERE Code = N'Free')
    INSERT INTO Sizes (Code, DisplayName) VALUES (N'Free', N'Free Size');

-- Áo có size S/M/L/XL
INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',30),(N'M',50),(N'L',45),(N'XL',25)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Áo Thun Unisex Basic 4EVER'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',15),(N'M',30),(N'L',25),(N'XL',10)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Áo Sơ Mi Trắng Công Sở'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',40),(N'M',60),(N'L',35),(N'XL',20)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Áo Crop Top Nữ Trẻ Trung'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',20),(N'M',35),(N'L',30),(N'XL',15)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Áo Hoodie Form Rộng 4EVER'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',10),(N'M',25),(N'L',30),(N'XL',20)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Áo Polo Nam Classic'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

-- Quần có size S/M/L/XL
INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',25),(N'M',40),(N'L',30),(N'XL',15)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Quần Jeans Skinny Nữ'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',20),(N'M',45),(N'L',40),(N'XL',20)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Quần Short Nam Thể Thao'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',12),(N'M',28),(N'L',25),(N'XL',10)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Quần Kaki Nam Công Sở'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',18),(N'M',30),(N'L',22),(N'XL',8)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Quần Palazzo Nữ Sang Trọng'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

-- Váy có size S/M/L/XL
INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',35),(N'M',50),(N'L',30),(N'XL',15)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Váy Hoa Nhí Nữ Tính'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',20),(N'M',35),(N'L',25),(N'XL',10)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Váy Công Sở Bút Chì'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, v.Stock, GETDATE(), GETDATE()
FROM Products p
CROSS JOIN (VALUES (N'S',25),(N'M',40),(N'L',30),(N'XL',12)) v(SizeCode,Stock)
JOIN Sizes s ON s.Code = v.SizeCode
WHERE p.Name = N'Váy Maxi Đi Biển'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id AND pv.SizeId=s.Id);

-- Phụ kiện Free Size
INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, 100, GETDATE(), GETDATE()
FROM Products p
JOIN Sizes s ON s.Code = N'Free'
WHERE p.Name = N'Túi Tote Canvas 4EVER'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, 80, GETDATE(), GETDATE()
FROM Products p
JOIN Sizes s ON s.Code = N'Free'
WHERE p.Name = N'Mũ Bucket Thêu Logo'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id);

INSERT INTO ProductVariants (ProductId, SizeId, Stock, CreatedAt, UpdatedAt)
SELECT p.Id, s.Id, 60, GETDATE(), GETDATE()
FROM Products p
JOIN Sizes s ON s.Code = N'Free'
WHERE p.Name = N'Thắt Lưng Da Bò Nam'
  AND NOT EXISTS (SELECT 1 FROM ProductVariants pv WHERE pv.ProductId=p.Id);

-- Cập nhật TotalStock và Stock tổng
UPDATE p SET p.Stock = sub.TotalStock, p.TotalStock = sub.TotalStock
FROM Products p
INNER JOIN (SELECT ProductId, SUM(Stock) AS TotalStock FROM ProductVariants GROUP BY ProductId) sub
ON p.Id = sub.ProductId;

PRINT '✅ Insert ProductVariants xong!';
GO

-- ============================================================
-- BƯỚC 7: INSERT DISCOUNT CODES
-- ============================================================

INSERT INTO DiscountCodes (Code, DiscountType, DiscountValue, MinOrderAmount, MaxDiscountAmount, UsageLimit, StartAt, EndAt, Description, IsActive)
SELECT N'WELCOME10', N'Percentage', 10, 200000, 50000, 100,
    DATEADD(DAY,-30,GETDATE()), DATEADD(DAY,60,GETDATE()), N'Giảm 10% đơn hàng đầu tiên (tối đa 50.000đ)', 1
WHERE NOT EXISTS (SELECT 1 FROM DiscountCodes WHERE Code = N'WELCOME10');

INSERT INTO DiscountCodes (Code, DiscountType, DiscountValue, MinOrderAmount, MaxDiscountAmount, UsageLimit, StartAt, EndAt, Description, IsActive)
SELECT N'SALE20', N'Percentage', 20, 500000, 100000, 50,
    DATEADD(DAY,-5,GETDATE()), DATEADD(DAY,25,GETDATE()), N'Giảm 20% đơn từ 500k (tối đa 100.000đ)', 1
WHERE NOT EXISTS (SELECT 1 FROM DiscountCodes WHERE Code = N'SALE20');

INSERT INTO DiscountCodes (Code, DiscountType, DiscountValue, MinOrderAmount, MaxDiscountAmount, UsageLimit, StartAt, EndAt, Description, IsActive)
SELECT N'FREESHIP', N'Fixed', 30000, 300000, NULL, 200,
    DATEADD(DAY,-10,GETDATE()), DATEADD(DAY,50,GETDATE()), N'Giảm 30.000đ phí ship cho đơn từ 300k', 1
WHERE NOT EXISTS (SELECT 1 FROM DiscountCodes WHERE Code = N'FREESHIP');

INSERT INTO DiscountCodes (Code, DiscountType, DiscountValue, MinOrderAmount, MaxDiscountAmount, UsageLimit, StartAt, EndAt, Description, IsActive)
SELECT N'VIP30', N'Percentage', 30, 1000000, 200000, 20,
    DATEADD(DAY,-2,GETDATE()), DATEADD(DAY,28,GETDATE()), N'VIP - Giảm 30% đơn từ 1 triệu (tối đa 200.000đ)', 1
WHERE NOT EXISTS (SELECT 1 FROM DiscountCodes WHERE Code = N'VIP30');

INSERT INTO DiscountCodes (Code, DiscountType, DiscountValue, MinOrderAmount, MaxDiscountAmount, UsageLimit, StartAt, EndAt, Description, IsActive)
SELECT N'SUMMER15', N'Percentage', 15, 400000, 80000, 150,
    GETDATE(), DATEADD(DAY,45,GETDATE()), N'Khuyến mãi hè - Giảm 15% đơn từ 400k', 1
WHERE NOT EXISTS (SELECT 1 FROM DiscountCodes WHERE Code = N'SUMMER15');



PRINT '✅ Insert DiscountCodes xong!';
GO

-- ============================================================
-- BƯỚC 8: INSERT SHIPPER AREAS
-- ============================================================

INSERT INTO ShipperAreas (ShipperId, AreaName, Province, IsActive)
SELECT u.Id, N'Quận 1, Quận 3, Quận 5', N'TP.HCM', 1
FROM Users u WHERE u.UserName = N'shipper01'
  AND NOT EXISTS (SELECT 1 FROM ShipperAreas sa WHERE sa.ShipperId = u.Id);

INSERT INTO ShipperAreas (ShipperId, AreaName, Province, IsActive)
SELECT u.Id, N'Bình Thạnh, Gò Vấp, Thủ Đức', N'TP.HCM', 1
FROM Users u WHERE u.UserName = N'shipper02'
  AND NOT EXISTS (SELECT 1 FROM ShipperAreas sa WHERE sa.ShipperId = u.Id);

PRINT '✅ Insert ShipperAreas xong!';
GO

-- ============================================================
-- BƯỚC 9: INSERT ORDERS MẪU
-- ============================================================

DECLARE @uid1 INT = (SELECT Id FROM Users WHERE UserName = N'khachhang01');
DECLARE @uid2 INT = (SELECT Id FROM Users WHERE UserName = N'khachhang02');
DECLARE @uid3 INT = (SELECT Id FROM Users WHERE UserName = N'khachhang03');
DECLARE @pid1 INT = (SELECT Id FROM Products WHERE Name = N'Áo Thun Unisex Basic 4EVER');
DECLARE @pid2 INT = (SELECT Id FROM Products WHERE Name = N'Quần Jeans Skinny Nữ');
DECLARE @pid3 INT = (SELECT Id FROM Products WHERE Name = N'Váy Hoa Nhí Nữ Tính');
DECLARE @pid4 INT = (SELECT Id FROM Products WHERE Name = N'Áo Crop Top Nữ Trẻ Trung');
DECLARE @pid5 INT = (SELECT Id FROM Products WHERE Name = N'Quần Short Nam Thể Thao');

IF NOT EXISTS (SELECT 1 FROM Orders WHERE OrderNumber = N'4EVER-20260301-001')
BEGIN
    INSERT INTO Orders (OrderNumber, UserId, CustomerName, CustomerPhone, CustomerAddress,
        PaymentMethod, Total, ShippingFee, Status, PaymentStatus, CreatedAt, ApprovedAt)
    VALUES (N'4EVER-20260301-001', @uid1, N'Nguyễn Thị Hoa', N'0956789012',
        N'23 Lý Tự Trọng, Quận 1, TP.HCM', N'COD', 738000, 30000,
        N'Approved', N'Pending', DATEADD(DAY,-12,GETDATE()), DATEADD(DAY,-11,GETDATE()));
    DECLARE @oid1 BIGINT = SCOPE_IDENTITY();
    INSERT INTO OrderItems (OrderId, ProductId, Name, Price, ProductName, Size, Quantity, UnitPrice, TotalPrice) VALUES
        (@oid1, @pid1, N'Áo Thun Unisex Basic 4EVER', 249000, N'Áo Thun Unisex Basic 4EVER', N'M', 2, 249000, 498000),
        (@oid1, @pid2, N'Quần Jeans Skinny Nữ', 490000, N'Quần Jeans Skinny Nữ', N'M', 1, 490000, 490000);
END

IF NOT EXISTS (SELECT 1 FROM Orders WHERE OrderNumber = N'4EVER-20260305-002')
BEGIN
    INSERT INTO Orders (OrderNumber, UserId, CustomerName, CustomerPhone, CustomerAddress,
        PaymentMethod, Total, ShippingFee, VoucherCode, DiscountAmount, Status, PaymentStatus, CreatedAt)
    VALUES (N'4EVER-20260305-002', @uid2, N'Trần Minh Tú', N'0967890123',
        N'56 Phan Xích Long, Phú Nhuận, TP.HCM', N'Banking', 468000, 30000,
        N'WELCOME10', 28000, N'Pending', N'Pending', DATEADD(DAY,-8,GETDATE()));
    DECLARE @oid2 BIGINT = SCOPE_IDENTITY();
    INSERT INTO OrderItems (OrderId, ProductId, Name, Price, ProductName, Size, Quantity, UnitPrice, TotalPrice) VALUES
        (@oid2, @pid5, N'Quần Short Nam Thể Thao', 280000, N'Quần Short Nam Thể Thao', N'L', 2, 280000, 560000);
END

IF NOT EXISTS (SELECT 1 FROM Orders WHERE OrderNumber = N'4EVER-20260308-003')
BEGIN
    INSERT INTO Orders (OrderNumber, UserId, CustomerName, CustomerPhone, CustomerAddress,
        PaymentMethod, Total, ShippingFee, Status, PaymentStatus, CreatedAt, ApprovedAt)
    VALUES (N'4EVER-20260308-003', @uid3, N'Lê Thu Hương', N'0978901234',
        N'78 Trường Sa, Quận 3, TP.HCM', N'COD', 292500, 30000,
        N'Shipping', N'Pending', DATEADD(DAY,-5,GETDATE()), DATEADD(DAY,-4,GETDATE()));
    DECLARE @oid3 BIGINT = SCOPE_IDENTITY();
    INSERT INTO OrderItems (OrderId, ProductId, Name, Price, ProductName, Size, Quantity, UnitPrice, TotalPrice) VALUES
        (@oid3, @pid3, N'Váy Hoa Nhí Nữ Tính', 350000, N'Váy Hoa Nhí Nữ Tính', N'S', 1, 262500, 262500);
END

IF NOT EXISTS (SELECT 1 FROM Orders WHERE OrderNumber = N'4EVER-20260210-004')
BEGIN
    INSERT INTO Orders (OrderNumber, UserId, CustomerName, CustomerPhone, CustomerAddress,
        PaymentMethod, Total, ShippingFee, Status, PaymentStatus, Notes, CreatedAt, ApprovedAt)
    VALUES (N'4EVER-20260210-004', @uid1, N'Nguyễn Thị Hoa', N'0956789012',
        N'23 Lý Tự Trọng, Quận 1, TP.HCM', N'COD', 599000, 30000,
        N'Delivered', N'Paid', N'Khách hàng đã nhận hàng thành công.',
        DATEADD(DAY,-30,GETDATE()), DATEADD(DAY,-29,GETDATE()));
    DECLARE @oid4 BIGINT = SCOPE_IDENTITY();
    INSERT INTO OrderItems (OrderId, ProductId, Name, Price, ProductName, Size, Quantity, UnitPrice, TotalPrice) VALUES
        (@oid4, @pid4, N'Áo Crop Top Nữ Trẻ Trung', 199000, N'Áo Crop Top Nữ Trẻ Trung', N'M', 1, 159200, 159200),
        (@oid4, @pid1, N'Áo Thun Unisex Basic 4EVER', 249000, N'Áo Thun Unisex Basic 4EVER', N'L', 1, 249000, 249000);
END

PRINT '✅ Insert Orders xong!';
GO

-- ============================================================
-- BƯỚC 10: KIỂM TRA KẾT QUẢ
-- ============================================================

SELECT 'Users' AS [Bảng], COUNT(*) AS [Số dòng] FROM Users
UNION ALL SELECT 'Products', COUNT(*) FROM Products
UNION ALL SELECT 'ProductVariants', COUNT(*) FROM ProductVariants
UNION ALL SELECT 'Orders', COUNT(*) FROM Orders
UNION ALL SELECT 'OrderItems', COUNT(*) FROM OrderItems
UNION ALL SELECT 'DiscountCodes', COUNT(*) FROM DiscountCodes
UNION ALL SELECT 'ShipperAreas', CASE WHEN OBJECT_ID('ShipperAreas','U') IS NOT NULL THEN (SELECT COUNT(*) FROM ShipperAreas) ELSE 0 END;

-- Xem sản phẩm đang sale
SELECT Name, Price, SalePercent,
    CAST(Price * (100 - SalePercent) / 100 AS INT) AS GiaSale,
    SaleStart, SaleEnd
FROM Products WHERE SaleActive = 1 AND Active = 1;

PRINT '';
PRINT '✅ HOÀN THÀNH! Dữ liệu mẫu đã được insert thành công.';
PRINT '⚠️  Nhớ tạo lại mật khẩu cho các tài khoản qua tính năng Đăng Ký trên app.';
GO
