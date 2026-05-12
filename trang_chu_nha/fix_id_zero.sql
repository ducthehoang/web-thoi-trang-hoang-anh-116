-- ============================================================
-- SỬA SẢN PHẨM CÓ Id = 0 (KHÔNG HỢP LỆ)
-- Chạy trong SSMS để kiểm tra và fix
-- ============================================================
USE FOUREVER_DB;
GO

-- Xem sản phẩm có Id <= 0
PRINT '=== SẢN PHẨM CÓ ID KHÔNG HỢP LỆ ===';
SELECT Id, Name, Active FROM Products WHERE Id <= 0;
GO

-- Kiểm tra auto-increment identity của bảng Products
PRINT '=== THÔNG TIN IDENTITY ===';
SELECT IDENT_CURRENT('Products') AS CurrentIdentity,
       IDENT_INCR('Products') AS IncrementBy,
       IDENT_SEED('Products') AS SeedValue;
GO

-- Nếu có sản phẩm Id=0, ta cần xóa và thêm lại hoặc fix
-- Đây là script để xem có bao nhiêu sản phẩm Id=0
IF EXISTS (SELECT 1 FROM Products WHERE Id = 0)
BEGIN
    PRINT 'Tìm thấy sản phẩm có Id=0! Đang xử lý...';
    
    -- Lưu thông tin sản phẩm Id=0
    SELECT * FROM Products WHERE Id = 0;
    
    -- Xóa sản phẩm Id=0 (sẽ thêm lại với Id tự động)
    -- UNCOMMENT dòng dưới nếu muốn xóa:
    -- DELETE FROM Products WHERE Id = 0;
    
    -- Hoặc có thể update Id thành giá trị mới (cần tắt IDENTITY_INSERT)
    PRINT 'Chạy lại fix_all_products.sql sau khi xử lý';
END
ELSE
BEGIN
    PRINT 'Không có sản phẩm Id=0. Kiểm tra tất cả ID:';
    SELECT Id, Name, Active FROM Products ORDER BY Id;
END
GO
