-- Cập nhật 10 sản phẩm đầu tiên từ products.json
-- Chạy script này trong SQL Server Management Studio

USE FOUREVER_DB;

-- Cập nhật sản phẩm 1
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 4EVER 1', 
    Price = 790000, 
    Category = 'áo', 
    Image = '/Content/anh_sp/bo_suu_tap1.png'
WHERE Id = 1;

-- Cập nhật sản phẩm 2
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 4EVER 2', 
    Price = 890000, 
    Category = 'quần', 
    Image = '/Content/anh_sp/bo_suu_tap2.png'
WHERE Id = 2;

-- Cập nhật sản phẩm 3
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 4EVER 3', 
    Price = 1200000, 
    Category = 'áo', 
    Image = '/Content/anh_sp/bo_suu_tap3.png'
WHERE Id = 3;

-- Cập nhật sản phẩm 4
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 4EVER 4', 
    Price = 950000, 
    Category = 'váy', 
    Image = '/Content/anh_sp/bo_suu_tap4.png'
WHERE Id = 4;

-- Cập nhật sản phẩm 5
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 4EVER 5', 
    Price = 1850000, 
    Category = 'áo', 
    Image = '/Content/anh_sp/ao10.png'
WHERE Id = 5;

-- Cập nhật sản phẩm 6
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 6', 
    Price = 1100000, 
    Category = 'áo', 
    Image = '/Content/anh_sp/bo_suu_tap5.png'
WHERE Id = 6;

-- Cập nhật sản phẩm 7
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 7', 
    Price = 900000, 
    Category = 'phụ kiện', 
    Image = '/Content/anh_sp/bo_suu_tap6.png'
WHERE Id = 7;

-- Cập nhật sản phẩm 8
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 8', 
    Price = 750000, 
    Category = 'váy', 
    Image = '/Content/anh_sp/bo_suu_tap7.png'
WHERE Id = 8;

-- Cập nhật sản phẩm 9
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 9', 
    Price = 650000, 
    Category = 'quần', 
    Image = '/Content/anh_sp/bo_suu_tap8.png'
WHERE Id = 9;

-- Cập nhật sản phẩm 10
UPDATE dbo.Products 
SET Name = 'NEW ARRIVAL 10', 
    Price = 800000, 
    Category = 'áo', 
    Image = '/Content/anh_sp/bo_suu_tap9.png'
WHERE Id = 10;

-- Kiểm tra kết quả
SELECT Id, Name, Price, Category, Image 
FROM dbo.Products 
WHERE Id BETWEEN 1 AND 10
ORDER BY Id;
