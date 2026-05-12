-- ============================================================
-- CẬP NHẬT ĐƯỜNG DẪN ẢNH SẢN PHẨM
-- Trỏ từ /Content/image/products/ sang /Content/anh_sp/
-- ============================================================

USE FOUREVER_DB;
GO

-- ÁO
UPDATE Products SET Image = '/Content/anh_sp/ao1.png'
WHERE Name = N'Áo Thun Unisex Basic 4EVER';

UPDATE Products SET Image = '/Content/anh_sp/ao2.jpg'
WHERE Name = N'Áo Sơ Mi Trắng Công Sở';

UPDATE Products SET Image = '/Content/anh_sp/ao3.png'
WHERE Name = N'Áo Crop Top Nữ Trẻ Trung';

UPDATE Products SET Image = '/Content/anh_sp/ao4.png'
WHERE Name = N'Áo Hoodie Form Rộng 4EVER';

UPDATE Products SET Image = '/Content/anh_sp/ao5.png'
WHERE Name = N'Áo Polo Nam Classic';

-- QUẦN
UPDATE Products SET Image = '/Content/anh_sp/quan1.png'
WHERE Name = N'Quần Jeans Skinny Nữ';

UPDATE Products SET Image = '/Content/anh_sp/quan2.png'
WHERE Name = N'Quần Short Nam Thể Thao';

UPDATE Products SET Image = '/Content/anh_sp/quan3.png'
WHERE Name = N'Quần Kaki Nam Công Sở';

UPDATE Products SET Image = '/Content/anh_sp/quan4.png'
WHERE Name = N'Quần Palazzo Nữ Sang Trọng';

-- VÁY
UPDATE Products SET Image = '/Content/anh_sp/vay1.png'
WHERE Name = N'Váy Hoa Nhí Nữ Tính';

UPDATE Products SET Image = '/Content/anh_sp/vay2.png'
WHERE Name = N'Váy Công Sở Bút Chì';

UPDATE Products SET Image = '/Content/anh_sp/vay3.png'
WHERE Name = N'Váy Maxi Đi Biển';

-- PHỤ KIỆN
UPDATE Products SET Image = '/Content/anh_sp/pk1.jpg'
WHERE Name = N'Túi Tote Canvas 4EVER';

UPDATE Products SET Image = '/Content/anh_sp/pk2.png'
WHERE Name = N'Mũ Bucket Thêu Logo';

UPDATE Products SET Image = '/Content/anh_sp/pk3.png'
WHERE Name = N'Thắt Lưng Da Bò Nam';

-- Kiểm tra kết quả
SELECT Id, Name, Image FROM Products ORDER BY Category, Name;

PRINT '✅ Cập nhật đường dẫn ảnh thành công!';
GO
