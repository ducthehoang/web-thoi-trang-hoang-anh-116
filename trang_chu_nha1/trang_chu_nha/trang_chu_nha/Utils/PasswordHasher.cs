using System;
using System.Security.Cryptography;

namespace trang_chu_nha.Utils
{
    public static class PasswordHasher
    {
        private const int SaltSize = 16;       // 128-bit
        private const int KeySize = 32;        // 256-bit
        private const int Iterations = 100000; // PBKDF2 iterations

        public static (byte[] hash, byte[] salt) HashPassword(string password)
        {
            if (password == null) throw new ArgumentNullException(nameof(password));
            using (var rng = RandomNumberGenerator.Create())
            {
                var salt = new byte[SaltSize];
                rng.GetBytes(salt);
                // .NET Framework 4.x chưa có API Pbkdf2 static + HashAlgorithmName
                var derive = new Rfc2898DeriveBytes(password, salt, Iterations);
                var hash = derive.GetBytes(KeySize);
                return (hash, salt);
            }
        }

        public static bool Verify(string password, byte[] storedHash, byte[] storedSalt)
        {
            if (password == null || storedHash == null || storedSalt == null) return false;
            var derive = new Rfc2898DeriveBytes(password, storedSalt, Iterations);
            var computed = derive.GetBytes(storedHash.Length);
            return FixedTimeEquals(computed, storedHash);
        }

        private static bool FixedTimeEquals(byte[] a, byte[] b)
        {
            if (a == null || b == null || a.Length != b.Length) return false;
            int diff = 0;
            for (int i = 0; i < a.Length; i++)
            {
                diff |= a[i] ^ b[i];
            }
            return diff == 0;
        }
    }
}


