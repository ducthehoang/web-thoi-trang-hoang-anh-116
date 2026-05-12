-- ============================================================
-- KIỂM TRA VÀ THÊM CÁC CỘT CÒN THIẾU TRONG BẢNG PRODUCTS
-- Chạy file này trong SSMS để đảm bảo schema đầy đủ
-- ============================================================
USE FOUREVER_DB;
GO

PRINT '=== KIỂM TRA SCHEMA BẢNG PRODUCTS ===';

-- Hiển thị tất cả cột hiện có
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Products'
ORDER BY ORDINAL_POSITION;
GO

-- Thêm cột SalePercent nếu chưa có
IF COL_LENGTH('dbo.Products', 'SalePercent') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SalePercent DECIMAL(5,2) NULL;
    PRINT '✅ Đã thêm cột SalePercent';
END
ELSE PRINT '✓ SalePercent đã tồn tại';

-- Thêm cột SalePrice nếu chưa có
IF COL_LENGTH('dbo.Products', 'SalePrice') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SalePrice DECIMAL(18,2) NULL;
    PRINT '✅ Đã thêm cột SalePrice';
END
ELSE PRINT '✓ SalePrice đã tồn tại';

-- Thêm cột SaleActive nếu chưa có
IF COL_LENGTH('dbo.Products', 'SaleActive') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SaleActive BIT NOT NULL DEFAULT 0;
    PRINT '✅ Đã thêm cột SaleActive';
END
ELSE PRINT '✓ SaleActive đã tồn tại';

-- Thêm cột SaleStart nếu chưa có
IF COL_LENGTH('dbo.Products', 'SaleStart') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SaleStart DATETIME NULL;
    PRINT '✅ Đã thêm cột SaleStart';
END
ELSE PRINT '✓ SaleStart đã tồn tại';

-- Thêm cột SaleEnd nếu chưa có
IF COL_LENGTH('dbo.Products', 'SaleEnd') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SaleEnd DATETIME NULL;
    PRINT '✅ Đã thêm cột SaleEnd';
END
ELSE PRINT '✓ SaleEnd đã tồn tại';

-- Thêm cột SaleDescription nếu chưa có
IF COL_LENGTH('dbo.Products', 'SaleDescription') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD SaleDescription NVARCHAR(500) NULL;
    PRINT '✅ Đã thêm cột SaleDescription';
END
ELSE PRINT '✓ SaleDescription đã tồn tại';

-- Thêm cột TotalStock nếu chưa có
IF COL_LENGTH('dbo.Products', 'TotalStock') IS NULL
BEGIN
    ALTER TABLE dbo.Products ADD TotalStock INT NOT NULL DEFAULT 0;
    PRINT '✅ Đã thêm cột TotalStock';
END
ELSE PRINT '✓ TotalStock đã tồn tại';
GO

PRINT '';
PRINT '=== KẾT QUẢ CUỐI - SCHEMA SAU KHI FIX ===';
SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Products'
ORDER BY ORDINAL_POSITION;
GO

-- Đảm bảo tất cả sản phẩm Active
UPDATE Products SET Active = 1 WHERE Active IS NULL OR Active = 0;
PRINT '✅ Set Active = 1 cho tất cả sản phẩm';

-- Xem danh sách sản phẩm
SELECT Id, Name, Active, Stock, Image FROM Products ORDER BY Id;
GO

PRINT '✅ HOÀN TẤT! Rebuild project và thử lại.';
