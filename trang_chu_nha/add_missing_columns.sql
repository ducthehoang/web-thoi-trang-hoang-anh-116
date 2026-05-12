-- Script thêm các cột còn thiếu vào bảng dbo.Orders
-- Chạy script này trong SQL Server Management Studio

USE FOUREVER_DB;
GO

-- Thêm cột DeliveryStatus nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'DeliveryStatus')
BEGIN
    ALTER TABLE dbo.Orders ADD DeliveryStatus NVARCHAR(100) NULL;
    PRINT 'Added column: DeliveryStatus';
END
ELSE PRINT 'Column DeliveryStatus already exists';

-- Thêm cột ShipperId nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'ShipperId')
BEGIN
    ALTER TABLE dbo.Orders ADD ShipperId INT NULL;
    PRINT 'Added column: ShipperId';
END
ELSE PRINT 'Column ShipperId already exists';

-- Thêm cột PackedAt nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'PackedAt')
BEGIN
    ALTER TABLE dbo.Orders ADD PackedAt DATETIME NULL;
    PRINT 'Added column: PackedAt';
END
ELSE PRINT 'Column PackedAt already exists';

-- Thêm cột AssignedAt nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'AssignedAt')
BEGIN
    ALTER TABLE dbo.Orders ADD AssignedAt DATETIME NULL;
    PRINT 'Added column: AssignedAt';
END
ELSE PRINT 'Column AssignedAt already exists';

-- Thêm cột DeliveredAt nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'DeliveredAt')
BEGIN
    ALTER TABLE dbo.Orders ADD DeliveredAt DATETIME NULL;
    PRINT 'Added column: DeliveredAt';
END
ELSE PRINT 'Column DeliveredAt already exists';

-- Thêm cột RevenueAdded nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'RevenueAdded')
BEGIN
    ALTER TABLE dbo.Orders ADD RevenueAdded BIT NULL DEFAULT 0;
    PRINT 'Added column: RevenueAdded';
END
ELSE PRINT 'Column RevenueAdded already exists';

-- Thêm cột DeliveryProofUrl nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'DeliveryProofUrl')
BEGIN
    ALTER TABLE dbo.Orders ADD DeliveryProofUrl NVARCHAR(500) NULL;
    PRINT 'Added column: DeliveryProofUrl';
END
ELSE PRINT 'Column DeliveryProofUrl already exists';

-- Thêm cột RejectionReason nếu chưa có
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('dbo.Orders') AND name = 'RejectionReason')
BEGIN
    ALTER TABLE dbo.Orders ADD RejectionReason NVARCHAR(500) NULL;
    PRINT 'Added column: RejectionReason';
END
ELSE PRINT 'Column RejectionReason already exists';

PRINT 'Done! All missing columns added to dbo.Orders.';
GO
