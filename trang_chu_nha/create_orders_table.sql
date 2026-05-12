-- ============================================================
-- TẠO BẢNG ORDERS VÀ ORDER DETAILS CHO HỆ THỐNG
-- Chạy trong SSMS nếu chưa có bảng này
-- ============================================================
USE FOUREVER_DB;
GO

-- Tạo bảng Orders nếu chưa có
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'Orders')
BEGIN
    CREATE TABLE dbo.Orders (
        Id            INT IDENTITY(1,1) PRIMARY KEY,
        OrderNumber   NVARCHAR(50)  NOT NULL DEFAULT (N'ORD' + CONVERT(NVARCHAR, GETDATE(), 112) + RIGHT('0000' + CAST(NEXT VALUE FOR OrderSeq AS NVARCHAR), 4)),
        UserId        INT           NULL,
        CustomerName  NVARCHAR(200) NOT NULL,
        CustomerPhone NVARCHAR(20)  NULL,
        CustomerEmail NVARCHAR(200) NULL,
        CustomerAddress NVARCHAR(500) NULL,
        TotalAmount   DECIMAL(18,2) NOT NULL DEFAULT 0,
        DiscountAmount DECIMAL(18,2) NOT NULL DEFAULT 0,
        PaymentMethod NVARCHAR(50)  NOT NULL DEFAULT N'COD',
        PaymentStatus NVARCHAR(50)  NOT NULL DEFAULT N'Pending',
        Status        NVARCHAR(50)  NOT NULL DEFAULT N'Pending',
        Note          NVARCHAR(500) NULL,
        ApprovedAt    DATETIME      NULL,
        ApprovedBy    NVARCHAR(100) NULL,
        CreatedAt     DATETIME      NOT NULL DEFAULT GETDATE(),
        UpdatedAt     DATETIME      NOT NULL DEFAULT GETDATE()
    );
    PRINT '✅ Tạo bảng Orders thành công';
END
ELSE
    PRINT '✓ Bảng Orders đã tồn tại';
GO

-- Tạo Sequence cho OrderNumber nếu dùng
IF NOT EXISTS (SELECT 1 FROM sys.sequences WHERE name = 'OrderSeq')
BEGIN
    CREATE SEQUENCE dbo.OrderSeq START WITH 1 INCREMENT BY 1;
    PRINT '✅ Tạo Sequence OrderSeq thành công';
END
GO

-- Tạo bảng OrderDetails nếu chưa có
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'OrderDetails')
BEGIN
    CREATE TABLE dbo.OrderDetails (
        Id          INT IDENTITY(1,1) PRIMARY KEY,
        OrderId     INT           NOT NULL REFERENCES dbo.Orders(Id) ON DELETE CASCADE,
        ProductId   INT           NOT NULL,
        ProductName NVARCHAR(200) NOT NULL,
        Size        NVARCHAR(10)  NULL,
        Quantity    INT           NOT NULL DEFAULT 1,
        UnitPrice   DECIMAL(18,2) NOT NULL,
        TotalPrice  DECIMAL(18,2) NOT NULL
    );
    PRINT '✅ Tạo bảng OrderDetails thành công';
END
ELSE
    PRINT '✓ Bảng OrderDetails đã tồn tại';
GO

-- Xem cấu trúc bảng
PRINT '=== CẤU TRÚC BẢNG ORDERS ===';
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Orders'
ORDER BY ORDINAL_POSITION;
GO

-- Thêm đơn hàng mẫu để test
IF NOT EXISTS (SELECT 1 FROM Orders)
BEGIN
    INSERT INTO Orders (CustomerName, CustomerPhone, CustomerEmail, CustomerAddress, TotalAmount, PaymentMethod, PaymentStatus, Status)
    VALUES 
    (N'Nguyễn Văn A', '0901234567', 'vana@email.com', N'123 Lê Lợi, Q1, TP.HCM', 790000, 'COD', 'Pending', 'Pending'),
    (N'Trần Thị B',   '0912345678', 'thib@email.com', N'456 Nguyễn Huệ, Q1, TP.HCM', 1580000, 'COD', 'Pending', 'Pending'),
    (N'Lê Văn C',     '0923456789', 'vanc@email.com', N'789 Đinh Tiên Hoàng, Bình Thạnh', 950000, 'Banking', 'Paid', 'Approved');
    PRINT '✅ Thêm 3 đơn hàng mẫu thành công';
END
GO

PRINT '=== ĐƠN HÀNG HIỆN TẠI ===';
SELECT Id, CustomerName, TotalAmount, Status, PaymentStatus, CreatedAt FROM Orders ORDER BY Id;
GO
PRINT '✅ HOÀN TẤT! Rebuild và test lại trang Admin > Duyệt đơn hàng';
