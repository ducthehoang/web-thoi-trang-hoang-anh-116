-- Script SQL để thêm cột IsActive vào bảng Users (nếu chưa có)
-- Chạy script này trong SQL Server Management Studio

USE FOUREVER_DB;
GO

-- Kiểm tra và thêm cột IsActive nếu chưa tồn tại
IF NOT EXISTS (
    SELECT 1 
    FROM sys.columns 
    WHERE object_id = OBJECT_ID(N'[dbo].[Users]') 
    AND name = 'IsActive'
)
BEGIN
    ALTER TABLE [dbo].[Users]
    ADD [IsActive] BIT NOT NULL DEFAULT 1;
    
    PRINT 'Đã thêm cột IsActive vào bảng Users';
END
ELSE
BEGIN
    PRINT 'Cột IsActive đã tồn tại trong bảng Users';
END
GO

-- Cập nhật tất cả người dùng hiện tại là Active (nếu cột mới được thêm)
UPDATE [dbo].[Users]
SET [IsActive] = 1
WHERE [IsActive] IS NULL OR [IsActive] = 0;
GO

-- Kiểm tra kết quả
SELECT 
    Id,
    UserName,
    Email,
    IsActive,
    CASE 
        WHEN IsActive = 1 THEN 'Hoạt động'
        ELSE 'Bị khóa'
    END AS Status
FROM [dbo].[Users]
ORDER BY Id;
GO

PRINT 'Script hoàn tất!';

