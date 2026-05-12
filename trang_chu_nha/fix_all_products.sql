-- ============================================================
-- CẬP NHẬT MÔ TẢ VÀ KIỂM TRA TOÀN BỘ SẢN PHẨM
-- Chạy file này trong SSMS để thêm mô tả sản phẩm
-- ============================================================

USE FOUREVER_DB;
GO

-- ============================================================
-- BƯỚC 1: XEM THỰC TRẠNG HIỆN TẠI (chạy trước để kiểm tra)
-- ============================================================
PRINT '=== TRẠNG THÁI HIỆN TẠI ===';
SELECT Id, Name, Image, 
       CASE WHEN Description IS NULL THEN 'NULL' 
            WHEN LEN(Description) = 0 THEN 'RỖNG'
            ELSE LEFT(Description, 50) + '...' END AS DescriptionStatus,
       Active, Stock, TotalStock
FROM Products 
ORDER BY Category, Name;
GO

-- ============================================================
-- BƯỚC 2: CẬP NHẬT ẢNH CHO TẤT CẢ SẢN PHẨM
-- ============================================================
-- ÁO
UPDATE Products SET Image = '/Content/anh_sp/ao1.png' WHERE Name = N'Áo Thun Unisex Basic 4EVER';
UPDATE Products SET Image = '/Content/anh_sp/ao2.jpg' WHERE Name = N'Áo Sơ Mi Trắng Công Sở';
UPDATE Products SET Image = '/Content/anh_sp/ao3.png' WHERE Name = N'Áo Crop Top Nữ Trẻ Trung';
UPDATE Products SET Image = '/Content/anh_sp/ao4.png' WHERE Name = N'Áo Hoodie Form Rộng 4EVER';
UPDATE Products SET Image = '/Content/anh_sp/ao5.png' WHERE Name = N'Áo Polo Nam Classic';
-- QUẦN
UPDATE Products SET Image = '/Content/anh_sp/quan1.png' WHERE Name = N'Quần Jeans Skinny Nữ';
UPDATE Products SET Image = '/Content/anh_sp/quan2.png' WHERE Name = N'Quần Short Nam Thể Thao';
UPDATE Products SET Image = '/Content/anh_sp/quan3.png' WHERE Name = N'Quần Kaki Nam Công Sở';
UPDATE Products SET Image = '/Content/anh_sp/quan4.png' WHERE Name = N'Quần Palazzo Nữ Sang Trọng';
-- VÁY
UPDATE Products SET Image = '/Content/anh_sp/vay1.png' WHERE Name = N'Váy Hoa Nhí Nữ Tính';
UPDATE Products SET Image = '/Content/anh_sp/vay2.png' WHERE Name = N'Váy Công Sở Bút Chì';
UPDATE Products SET Image = '/Content/anh_sp/vay3.png' WHERE Name = N'Váy Maxi Đi Biển';
-- PHỤ KIỆN
UPDATE Products SET Image = '/Content/anh_sp/pk1.jpg' WHERE Name = N'Túi Tote Canvas 4EVER';
UPDATE Products SET Image = '/Content/anh_sp/pk2.png' WHERE Name = N'Mũ Bucket Thêu Logo';
UPDATE Products SET Image = '/Content/anh_sp/pk3.png' WHERE Name = N'Thắt Lưng Da Bò Nam';

PRINT '✅ Cập nhật ảnh hoàn tất!';
GO

-- ============================================================
-- BƯỚC 3: CẬP NHẬT MÔ TẢ CHO TẤT CẢ SẢN PHẨM
-- ============================================================

-- ÁO
UPDATE Products 
SET Description = N'Áo thun unisex form suông thoải mái, chất liệu cotton 100% thấm hút tốt. Phù hợp cho cả nam và nữ, dễ phối với mọi loại trang phục. Thiết kế tối giản mang phong cách đường phố hiện đại của 4EVER.'
WHERE Name = N'Áo Thun Unisex Basic 4EVER';

UPDATE Products 
SET Description = N'Áo sơ mi trắng công sở thanh lịch, chất liệu lụa mềm mại không nhăn. Form regular fit phù hợp vóc dáng người Việt, cổ bẻ tinh tế. Dễ phối với quần tây, quần jeans cho mọi buổi làm việc.'
WHERE Name = N'Áo Sơ Mi Trắng Công Sở';

UPDATE Products 
SET Description = N'Áo crop top nữ cá tính, kiểu dáng trẻ trung năng động. Chất liệu cotton co giãn thoáng mát, ôm nhẹ cơ thể. Hoàn hảo để phối cùng quần jeans, chân váy hay quần short cho phong cách street style.'
WHERE Name = N'Áo Crop Top Nữ Trẻ Trung';

UPDATE Products 
SET Description = N'Áo hoodie form rộng oversize phong cách, chất liệu nỉ dày dặn giữ ấm tốt. Túi kangaroo rộng tiện lợi, mũ điều chỉnh được. Thiết kế unisex phù hợp cả nam và nữ, lý tưởng cho mùa thu đông.'
WHERE Name = N'Áo Hoodie Form Rộng 4EVER';

UPDATE Products 
SET Description = N'Áo polo nam classic sang trọng, chất liệu pique cotton thoáng mát. Cổ bẻ với hàng khuy tinh tế, tay ngắn thoải mái. Phù hợp cho đi làm, đi chơi hoặc các dịp bán chính thức. Bảo toàn form dáng sau nhiều lần giặt.'
WHERE Name = N'Áo Polo Nam Classic';

-- QUẦN
UPDATE Products 
SET Description = N'Quần jeans skinny nữ ôm sát tôn dáng, chất liệu denim co giãn 4 chiều thoải mái khi hoạt động. Màu xanh rêu thời thượng dễ phối đồ. Thiết kế với đường chỉ nổi bật tạo cảm giác chân dài hơn.'
WHERE Name = N'Quần Jeans Skinny Nữ';

UPDATE Products 
SET Description = N'Quần short nam thể thao chất liệu thun lạnh nhẹ, khô nhanh và thấm hút mồ hôi tốt. Túi khóa tiện lợi, dây rút điều chỉnh vừa vặn. Phù hợp tập gym, chạy bộ hoặc mặc hàng ngày.'
WHERE Name = N'Quần Short Nam Thể Thao';

UPDATE Products 
SET Description = N'Quần kaki nam công sở chất liệu kaki cao cấp không nhăn, form slim fit lịch sự. Màu nâu đất trung tính dễ phối với áo sơ mi hoặc áo polo. Có túi hộp hai bên và túi sau tiện lợi.'
WHERE Name = N'Quần Kaki Nam Công Sở';

UPDATE Products 
SET Description = N'Quần palazzo nữ ống rộng sang trọng, chất liệu lụa nhẹ rủ đẹp tạo dáng thướt tha. Thiết kế cạp cao tôn vóc dáng, ống quần rộng thoải mái khi di chuyển. Lý tưởng cho dự tiệc, đi làm hay du lịch.'
WHERE Name = N'Quần Palazzo Nữ Sang Trọng';

-- VÁY
UPDATE Products 
SET Description = N'Váy hoa nhí nữ tính duyên dáng, chất liệu voan mỏng nhẹ bay. Họa tiết hoa nhỏ tinh tế, màu sắc pastel nhẹ nhàng phù hợp mùa xuân hè. Form chữ A tôn dáng, phù hợp đi chơi, picnic hay đi làm.'
WHERE Name = N'Váy Hoa Nhí Nữ Tính';

UPDATE Products 
SET Description = N'Váy công sở bút chì thanh lịch, chất liệu dày dặn không nhăn. Thiết kế ôm vừa vặn từ eo xuống gối tạo nét thanh thoát. Đường xẻ sau tiện di chuyển, phù hợp môi trường văn phòng chuyên nghiệp.'
WHERE Name = N'Váy Công Sở Bút Chì';

UPDATE Products 
SET Description = N'Váy maxi đi biển bồng bềnh lãng mạn, chất liệu vải đũi nhẹ thoáng mát. Họa tiết trơn thanh lịch dễ phối phụ kiện, dây vai điều chỉnh được. Hoàn hảo cho kỳ nghỉ biển, du lịch hay các bữa tiệc ngoài trời.'
WHERE Name = N'Váy Maxi Đi Biển';

-- PHỤ KIỆN
UPDATE Products 
SET Description = N'Túi tote canvas 4EVER bền đẹp, chất liệu canvas dày dặn chịu lực tốt. Dung tích lớn đựng được laptop 14 inch cùng nhiều đồ dùng. Quai đeo chắc chắn, có khóa kéo bảo mật. Logo 4EVER thêu nổi tinh tế.'
WHERE Name = N'Túi Tote Canvas 4EVER';

UPDATE Products 
SET Description = N'Mũ bucket thêu logo phong cách, chất liệu vải dù cao cấp chống nắng hiệu quả. Vành mũ rộng che cả mặt và cổ, dây điều chỉnh phù hợp nhiều size đầu. Thích hợp đi biển, leo núi hay dạo phố.'
WHERE Name = N'Mũ Bucket Thêu Logo';

UPDATE Products 
SET Description = N'Thắt lưng da bò nam thủ công cao cấp, da bò thật 100% bền đẹp theo thời gian. Bề rộng 3.5cm phù hợp với hầu hết quần tây và jeans. Khóa kim loại mạ đồng chắc chắn, đường may tỉ mỉ. Tặng hộp đựng cao cấp.'
WHERE Name = N'Thắt Lưng Da Bò Nam';

PRINT '✅ Cập nhật mô tả hoàn tất!';
GO

-- ============================================================
-- BƯỚC 4: ĐẢM BẢO TẤT CẢ SẢN PHẨM ACTIVE VÀ CÓ STOCK
-- ============================================================
-- Bật Active cho tất cả sản phẩm
UPDATE Products SET Active = 1 WHERE Active IS NULL OR Active = 0;

-- Cập nhật Stock từ ProductVariants
UPDATE p
SET p.Stock = ISNULL(v.TotalStock, 0),
    p.TotalStock = ISNULL(v.TotalStock, 0)
FROM Products p
OUTER APPLY (
    SELECT SUM(Stock) AS TotalStock
    FROM ProductVariants
    WHERE ProductId = p.Id
) v
WHERE ISNULL(v.TotalStock, 0) > 0;

PRINT '✅ Cập nhật Active và Stock hoàn tất!';
GO

-- ============================================================
-- BƯỚC 5: KẾT QUẢ CUỐI - xác nhận mọi thứ đã đúng
-- ============================================================
PRINT '=== KẾT QUẢ SAU KHI FIX ===';
SELECT 
    Id,
    Name,
    Category,
    Price,
    Image,
    Active,
    Stock,
    LEFT(ISNULL(Description, 'NULL'), 60) AS DescriptionPreview
FROM Products
ORDER BY Category, Name;
GO

PRINT '✅ HOÀN THÀNH! Tất cả sản phẩm đã được cập nhật.';
GO
