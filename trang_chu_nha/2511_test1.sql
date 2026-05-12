-- Add password reset columns to Users table
-- Run this script to enable password reset functionality

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = 'PasswordResetToken')
BEGIN
    ALTER TABLE dbo.Users
    ADD PasswordResetToken NVARCHAR(255) NULL;
    PRINT 'Added PasswordResetToken column';
END
ELSE
BEGIN
    PRINT 'PasswordResetToken column already exists';
END
GO

IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = 'PasswordResetExpiry')
BEGIN
    ALTER TABLE dbo.Users
    ADD PasswordResetExpiry DATETIME NULL;
    PRINT 'Added PasswordResetExpiry column';
END
ELSE
BEGIN
    PRINT 'PasswordResetExpiry column already exists';
END
GO

-- Create index for faster token lookups
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Users_PasswordResetToken' AND object_id = OBJECT_ID(N'dbo.Users'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Users_PasswordResetToken
    ON dbo.Users(PasswordResetToken)
    WHERE PasswordResetToken IS NOT NULL;
    PRINT 'Created index on PasswordResetToken';
END
ELSE
BEGIN
    PRINT 'Index on PasswordResetToken already exists';
END
GO

PRINT 'Password reset columns setup completed!';

