-- ==========================================================
-- Script SQL: Tạo bảng ShipperAreas
-- ==========================================================

USE FOUREVER_DB;
GO

-- Kiểm tra và tạo bảng ShipperAreas nếu chưa tồn tại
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
ELSE
BEGIN
    PRINT 'Index IX_ShipperAreas_ShipperId đã tồn tại.';
END
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_ShipperAreas_AreaCode' AND object_id = OBJECT_ID(N'dbo.ShipperAreas'))
BEGIN
    CREATE INDEX IX_ShipperAreas_AreaCode ON dbo.ShipperAreas(AreaCode);
    PRINT 'Đã tạo index IX_ShipperAreas_AreaCode';
END
ELSE
BEGIN
    PRINT 'Index IX_ShipperAreas_AreaCode đã tồn tại.';
END
GO

-- Kiểm tra kết quả
SELECT 
    t.name AS TableName,
    c.name AS ColumnName,
    ty.name AS DataType,
    c.max_length AS MaxLength,
    c.is_nullable AS IsNullable
FROM sys.tables t
INNER JOIN sys.columns c ON t.object_id = c.object_id
INNER JOIN sys.types ty ON c.user_type_id = ty.user_type_id
WHERE t.name = 'ShipperAreas' AND t.schema_id = SCHEMA_ID('dbo')
ORDER BY c.column_id;
GO

PRINT 'Script hoàn tất!';

