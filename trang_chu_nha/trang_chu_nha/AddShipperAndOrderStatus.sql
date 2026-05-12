-- ==========================================================
-- Script SQL: Thêm hỗ trợ Shipper và trạng thái đơn hàng mới
-- ==========================================================

USE FOUREVER_DB;
GO

-- 1. Thêm các cột mới vào bảng Orders
IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'ShipperId')
BEGIN
    ALTER TABLE dbo.Orders
    ADD ShipperId INT NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'DeliveryStatus')
BEGIN
    ALTER TABLE dbo.Orders
    ADD DeliveryStatus NVARCHAR(50) NULL DEFAULT N'Chưa lên đơn';
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'PackedAt')
BEGIN
    ALTER TABLE dbo.Orders
    ADD PackedAt DATETIME NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'AssignedAt')
BEGIN
    ALTER TABLE dbo.Orders
    ADD AssignedAt DATETIME NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'DeliveredAt')
BEGIN
    ALTER TABLE dbo.Orders
    ADD DeliveredAt DATETIME NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'DeliveryProofUrl')
BEGIN
    ALTER TABLE dbo.Orders
    ADD DeliveryProofUrl NVARCHAR(500) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'RejectionReason')
BEGIN
    ALTER TABLE dbo.Orders
    ADD RejectionReason NVARCHAR(500) NULL;
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Orders') AND name = 'RevenueAdded')
BEGIN
    ALTER TABLE dbo.Orders
    ADD RevenueAdded BIT NULL DEFAULT 0;
END
GO

-- 2. Tạo bảng ShipperAreas để quản lý khu vực shipper phụ trách
USE FOUREVER_DB;
GO

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'ShipperAreas' AND schema_id = SCHEMA_ID('dbo'))
BEGIN
    CREATE TABLE dbo.ShipperAreas (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        ShipperId INT NOT NULL,
        AreaName NVARCHAR(200) NOT NULL,
        AreaCode NVARCHAR(50) NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIME NOT NULL DEFAULT GETDATE(),
        UpdatedAt DATETIME NULL,
        FOREIGN KEY (ShipperId) REFERENCES dbo.Users(Id)
    );
    
    PRINT 'Đã tạo bảng ShipperAreas thành công!';
END
ELSE
BEGIN
    PRINT 'Bảng ShipperAreas đã tồn tại.';
END
GO

-- Tạo index nếu chưa có
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ShipperAreas_ShipperId' AND object_id = OBJECT_ID(N'dbo.ShipperAreas'))
BEGIN
    CREATE INDEX IX_ShipperAreas_ShipperId ON dbo.ShipperAreas(ShipperId);
    PRINT 'Đã tạo index IX_ShipperAreas_ShipperId';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ShipperAreas_AreaCode' AND object_id = OBJECT_ID(N'dbo.ShipperAreas'))
BEGIN
    CREATE INDEX IX_ShipperAreas_AreaCode ON dbo.ShipperAreas(AreaCode);
    PRINT 'Đã tạo index IX_ShipperAreas_AreaCode';
END
GO

-- 3. Cập nhật các đơn hàng hiện có: nếu đã Approved và PaymentMethod = 'bank' thì đánh dấu RevenueAdded = 1
UPDATE dbo.Orders
SET RevenueAdded = 1
WHERE Status = N'Approved' 
  AND (PaymentMethod = N'bank' OR PaymentMethod = N'BANK_TRANSFER')
  AND (RevenueAdded IS NULL OR RevenueAdded = 0);
GO

-- 4. Cập nhật DeliveryStatus cho các đơn hàng hiện có
UPDATE dbo.Orders
SET DeliveryStatus = CASE 
    WHEN Status = N'Pending' THEN N'Chờ duyệt'
    WHEN Status = N'Approved' THEN N'Đã duyệt'
    WHEN Status = N'Rejected' THEN N'Đã từ chối'
    ELSE N'Chưa lên đơn'
END
WHERE DeliveryStatus IS NULL;
GO

-- 5. Tạo index để tối ưu truy vấn
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Orders_ShipperId' AND object_id = OBJECT_ID(N'dbo.Orders'))
BEGIN
    CREATE INDEX IX_Orders_ShipperId ON dbo.Orders(ShipperId);
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Orders_DeliveryStatus' AND object_id = OBJECT_ID(N'dbo.Orders'))
BEGIN
    CREATE INDEX IX_Orders_DeliveryStatus ON dbo.Orders(DeliveryStatus);
END
GO

PRINT 'Script đã chạy thành công! Đã thêm hỗ trợ Shipper và trạng thái đơn hàng mới.';

