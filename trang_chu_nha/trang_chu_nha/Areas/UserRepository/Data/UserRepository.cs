using System;
using System.Configuration;
using System.Data;
using System.Data.SqlClient;
using System.Collections.Generic;
using System.Web.Helpers;
using trang_chu_nha.Utils;

namespace trang_chu_nha.Data
{
        public class UserRecord
        {
            public int Id;
            public string UserName;
            public string Email;
            public string FullName;
            public string Phone;
            public string Address;
            public string Avatar;
            public byte[] PasswordHash;
            public byte[] PasswordSalt;
            public bool IsActive;
            public string Role;
            public bool CanManageOrders;
            public bool CanManageInventory;
            public bool CanManageSaleOff;
            public bool CanViewRevenue;
        }

    public class UserRepository
    {
        private readonly string _conn = ConfigurationManager.ConnectionStrings["AppDb"].ConnectionString;
        private const string DefaultAvatarPath = "/Content/image/user.jpg";

        public bool ExistsByUserNameOrEmail(string userName, string email)
        {
            const string sql = "SELECT 1 FROM dbo.Users WHERE UserName=@u OR Email=@e";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@u", userName);
                cmd.Parameters.AddWithValue("@e", email);
                cn.Open();
                var o = cmd.ExecuteScalar();
                return o != null;
            }
        }

        public int CreateUser(
            string userName,
            string email,
            string fullName,
            byte[] hash,
            byte[] salt,
            string phone = null,
            string address = null,
            string role = "Customer",
            bool canManageOrders = false,
            bool canManageInventory = false,
            bool canManageSaleOff = false,
            bool canViewRevenue = false)
        {
            const string sql = @"INSERT INTO dbo.Users
                                 (UserName,Email,FullName,PasswordHash,PasswordSalt,Phone,Address,IsActive,Role,Avatar,CanManageOrders,CanManageInventory,CanManageSaleOff,CanViewRevenue)
                                 VALUES(@u,@e,@f,@h,@s,@phone,@address,1,@role,@avatar,@cOrders,@cInventory,@cSaleOff,@cRevenue);
                                 SELECT SCOPE_IDENTITY();";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@u", userName);
                cmd.Parameters.AddWithValue("@e", email);
                cmd.Parameters.AddWithValue("@f", (object)fullName ?? DBNull.Value);
                cmd.Parameters.Add("@h", SqlDbType.VarBinary, hash.Length).Value = hash;
                cmd.Parameters.Add("@s", SqlDbType.VarBinary, salt.Length).Value = salt;
                cmd.Parameters.AddWithValue("@phone", (object)phone ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@address", (object)address ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@role", string.IsNullOrWhiteSpace(role) ? "Customer" : role);
                cmd.Parameters.AddWithValue("@avatar", DefaultAvatarPath);
                cmd.Parameters.AddWithValue("@cOrders", canManageOrders);
                cmd.Parameters.AddWithValue("@cInventory", canManageInventory);
                cmd.Parameters.AddWithValue("@cSaleOff", canManageSaleOff);
                cmd.Parameters.AddWithValue("@cRevenue", canViewRevenue);
                cn.Open();
                return Convert.ToInt32(cmd.ExecuteScalar());
            }
        }

        private sealed class VoucherInfo
        {
            public string Code { get; set; }
            public string DiscountType { get; set; }   // "Percentage" ho?c "Fixed"
            public decimal DiscountValue { get; set; } // % ho?c s? ti?n VND
            public decimal? MinOrderAmount { get; set; }
            public decimal? MaxDiscountAmount { get; set; }
        }

        /// <summary>
        /// L?y thông tin mã gi?m giá dang ho?t d?ng t? b?ng DiscountCodes.
        /// </summary>
        private VoucherInfo ResolveVoucher(string voucherCode)
        {
            if (string.IsNullOrWhiteSpace(voucherCode))
            {
                return null;
            }

            var row = GetActiveDiscountCodeByCode(voucherCode.Trim().ToUpperInvariant());
            if (row == null)
            {
                return null;
            }

            var type = row["DiscountType"]?.ToString() ?? "Percentage";
            var value = row["DiscountValue"] == DBNull.Value ? 0m : Convert.ToDecimal(row["DiscountValue"]);
            if (value <= 0m)
            {
                return null;
            }

            return new VoucherInfo
            {
                Code = row["Code"]?.ToString(),
                DiscountType = type,
                DiscountValue = value,
                MinOrderAmount = row["MinOrderAmount"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["MinOrderAmount"]),
                MaxDiscountAmount = row["MaxDiscountAmount"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["MaxDiscountAmount"])
            };
        }

        /// <summary>
        /// Tính s? ti?n gi?m giá d?a trên thông tin voucher và t?ng ti?n hàng + phí ship.
        /// Logic gi?ng phía client ? Checkout.cshtml.
        /// </summary>
        private decimal CalculateVoucherDiscount(VoucherInfo info, decimal itemsTotal, decimal shippingFee)
        {
            if (info == null || info.DiscountValue <= 0m)
            {
                return 0m;
            }

            var baseAmount = itemsTotal + shippingFee;
            if (baseAmount <= 0m)
            {
                return 0m;
            }

            // Ki?m tra don t?i thi?u
            if (info.MinOrderAmount.HasValue && baseAmount < info.MinOrderAmount.Value)
            {
                return 0m;
            }

            decimal discountAmount;
            if (string.Equals(info.DiscountType, "Fixed", StringComparison.OrdinalIgnoreCase))
            {
                // Gi?m th?ng s? ti?n (không vu?t quá t?ng don)
                discountAmount = Math.Min(baseAmount, info.DiscountValue);
            }
            else
            {
                // Ph?n tram
                discountAmount = Math.Round(baseAmount * (info.DiscountValue / 100m), 0, MidpointRounding.AwayFromZero);
            }

            // Gi?i h?n gi?m t?i da (n?u có)
            if (info.MaxDiscountAmount.HasValue && discountAmount > info.MaxDiscountAmount.Value)
            {
                discountAmount = info.MaxDiscountAmount.Value;
            }

            if (discountAmount < 0m)
            {
                discountAmount = 0m;
            }

            return discountAmount;
        }

        private decimal GetOrderItemsTotal(SqlConnection cn, SqlTransaction tx, long orderId)
        {
            using (var cmd = new SqlCommand(@"SELECT ISNULL(SUM(COALESCE(TotalPrice, COALESCE(LineTotal, Price * Quantity))), 0)
FROM dbo.OrderItems WHERE OrderId = @OrderId", cn, tx))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                var result = cmd.ExecuteScalar();
                return result == null || result == DBNull.Value ? 0m : Convert.ToDecimal(result);
            }
        }

        public UserRecord FindByUserNameOrEmail(string userOrEmail)
        {
            const string sql = @"SELECT TOP 1 Id,
                                        UserName,
                                        Email,
                                        FullName,
                                        Phone,
                                        Address,
                                        Avatar,
                                        PasswordHash,
                                        PasswordSalt,
                                        IsActive,
                                        Role,
                                        ISNULL(CanManageOrders,0) AS CanManageOrders,
                                        ISNULL(CanManageInventory,0) AS CanManageInventory,
                                        ISNULL(CanManageSaleOff,0) AS CanManageSaleOff,
                                        ISNULL(CanViewRevenue,0) AS CanViewRevenue
                                 FROM dbo.Users WHERE UserName=@x OR Email=@x";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@x", userOrEmail);
                cn.Open();
                using (var r = cmd.ExecuteReader())
                {
                    if (!r.Read()) return null;
                    return new UserRecord
                    {
                        Id = r.GetInt32(0),
                        UserName = r.GetString(1),
                        Email = r.GetString(2),
                        FullName = r.IsDBNull(3) ? null : r.GetString(3),
                        Phone = r.IsDBNull(4) ? null : r.GetString(4),
                        Address = r.IsDBNull(5) ? null : r.GetString(5),
                        Avatar = r.IsDBNull(6) ? DefaultAvatarPath : r.GetString(6),
                        PasswordHash = (byte[])r[7],
                        PasswordSalt = (byte[])r[8],
                        IsActive = r.GetBoolean(9),
                        Role = r.IsDBNull(10) ? "Customer" : r.GetString(10),
                        CanManageOrders = !r.IsDBNull(11) && r.GetBoolean(11),
                        CanManageInventory = !r.IsDBNull(12) && r.GetBoolean(12),
                        CanManageSaleOff = !r.IsDBNull(13) && r.GetBoolean(13),
                        CanViewRevenue = !r.IsDBNull(14) && r.GetBoolean(14)
                    };
                }
            }

        }

        // =============================
        // Cart (Gi? hàng)
        // =============================
        public bool ProductExists(int productId)
        {
            const string sql = "SELECT 1 FROM dbo.Products WHERE Id=@Id";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Id", productId);
                cn.Open();
                var o = cmd.ExecuteScalar();
                return o != null;
            }
        }


        public DataTable GetCart(int userId)
        {
            const string sql = @"
SELECT ci.Id, ci.ProductId, p.Name, p.Image, p.Price, ci.Quantity, ci.Size,
       (p.Price * ci.Quantity) AS LineTotal
FROM dbo.CartItems ci
JOIN dbo.Products p ON p.Id = ci.ProductId
WHERE ci.UserId = @UserId
ORDER BY ci.Id DESC;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                var table = new DataTable();
                da.Fill(table);
                return table;
            }
        }

        public void RemoveCartItem(int userId, long cartItemId)
        {
            const string sql = "DELETE FROM dbo.CartItems WHERE Id=@Id AND UserId=@UserId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Id", cartItemId);
                cmd.Parameters.AddWithValue("@UserId", userId);
                cn.Open();
                cmd.ExecuteNonQuery();
            }
        }

        public void UpdateCartItemQuantity(int userId, long cartItemId, int quantity)
        {
            const string sql = "UPDATE dbo.CartItems SET Quantity=@Quantity WHERE Id=@Id AND UserId=@UserId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Quantity", quantity);
                cmd.Parameters.AddWithValue("@Id", cartItemId);
                cmd.Parameters.AddWithValue("@UserId", userId);
                cn.Open();
                cmd.ExecuteNonQuery();
            }
        }

        // =============================
        // Orders (T?o don t? gi?)
        // =============================
        public (long orderId, string orderNumber) CreateOrderFromCart(int userId, string paymentMethod, string customerPhone = "", string customerName = "", string customerAddress = "", string voucherCode = "")
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    var voucherInfo = ResolveVoucher(voucherCode);
                    // Phí ship c? d?nh 50k; gi?m giá s? tr? trên (t?m tính + phí ship)
                    var shippingFee = 50000m;

                    // 1) T?o order
                    var orderNumber = DateTime.UtcNow.ToString("yyyyMMddHHmmss") + userId.ToString("D5");
                    var insertOrder = new SqlCommand(@"INSERT dbo.Orders(UserId,OrderNumber,Total,Status,PaymentMethod,CustomerName,CustomerPhone,CustomerAddress,VoucherCode,DiscountAmount,ShippingFee)
VALUES(@UserId,@OrderNumber,0,N'Pending',@PaymentMethod,@CustomerName,@CustomerPhone,@CustomerAddress,@VoucherCode,0,@ShippingFee);
SELECT CAST(SCOPE_IDENTITY() AS BIGINT);", cn, tx);
                    insertOrder.Parameters.AddWithValue("@UserId", userId);
                    insertOrder.Parameters.AddWithValue("@OrderNumber", orderNumber);
                    insertOrder.Parameters.AddWithValue("@PaymentMethod", (object)paymentMethod ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerName", (object)customerName ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerPhone", (object)customerPhone ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerAddress", (object)customerAddress ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@VoucherCode", (object)voucherCode ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@ShippingFee", shippingFee);
                    var orderId = (long)insertOrder.ExecuteScalar();

                    // 2) Copy cart -> order items
                    // Try new schema first (ProductName/UnitPrice/TotalPrice). If it fails (legacy DB), fall back to old columns (Name/Price/LineTotal)
                    try
                    {
                        // Chèn d?ng th?i c? c?t m?i (ProductName/UnitPrice/TotalPrice) và c?t cu (Name/Price)
                        var copyItems = new SqlCommand(@"INSERT dbo.OrderItems(OrderId, ProductId, Name, Price, ProductName, UnitPrice, Quantity, Size, TotalPrice)
SELECT @OrderId, p.Id, p.Name, p.Price, p.Name, p.Price, ci.Quantity, ci.Size, (p.Price * ci.Quantity)
FROM dbo.CartItems ci
JOIN dbo.Products p ON p.Id = ci.ProductId
WHERE ci.UserId = @UserId;", cn, tx);
                        copyItems.Parameters.AddWithValue("@OrderId", orderId);
                        copyItems.Parameters.AddWithValue("@UserId", userId);
                        copyItems.ExecuteNonQuery();
                    }
                    catch (SqlException)
                    {
                        // Legacy schema
                        var copyItemsLegacy = new SqlCommand(@"INSERT dbo.OrderItems(OrderId, ProductId, Name, Price, Quantity, Size)
SELECT @OrderId, p.Id, p.Name, p.Price, ci.Quantity, ci.Size
FROM dbo.CartItems ci
JOIN dbo.Products p ON p.Id = ci.ProductId
WHERE ci.UserId = @UserId;", cn, tx);
                        copyItemsLegacy.Parameters.AddWithValue("@OrderId", orderId);
                        copyItemsLegacy.Parameters.AddWithValue("@UserId", userId);
                        copyItemsLegacy.ExecuteNonQuery();
                    }

                    var itemsTotal = GetOrderItemsTotal(cn, tx, orderId);
                    var discountAmount = CalculateVoucherDiscount(voucherInfo, itemsTotal, shippingFee);
                    var updateDiscount = new SqlCommand("UPDATE dbo.Orders SET DiscountAmount=@DiscountAmount WHERE Id=@OrderId;", cn, tx);
                    updateDiscount.Parameters.AddWithValue("@OrderId", orderId);
                    updateDiscount.Parameters.AddWithValue("@DiscountAmount", discountAmount);
                    updateDiscount.ExecuteNonQuery();

                    // Tăng UsedCount nếu mã giảm giá được áp dụng thành công
                    if (voucherInfo != null && discountAmount > 0 && !string.IsNullOrWhiteSpace(voucherCode))
                    {
                        var incrementUsage = new SqlCommand(@"UPDATE dbo.DiscountCodes 
SET UsedCount = ISNULL(UsedCount, 0) + 1 
WHERE Code = @Code;", cn, tx);
                        incrementUsage.Parameters.AddWithValue("@Code", voucherCode.Trim().ToUpperInvariant());
                        incrementUsage.ExecuteNonQuery();
                    }

                    // 3) C?p nh?t total = ItemsTotal + ShippingFee - DiscountAmount (uu tiên TotalPrice; fallback LineTotal/Price*Qty)
                    var updateTotal = new SqlCommand(@";WITH X AS (
SELECT OrderId, SUM(COALESCE(TotalPrice, COALESCE(LineTotal, Price*Quantity))) AS ItemsTotal
FROM dbo.OrderItems WHERE OrderId=@OrderId GROUP BY OrderId)
UPDATE o
SET o.Total = ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0)
FROM dbo.Orders o LEFT JOIN X x ON x.OrderId = o.Id
WHERE o.Id=@OrderId;", cn, tx);
                    updateTotal.Parameters.AddWithValue("@OrderId", orderId);
                    updateTotal.ExecuteNonQuery();

                    // 4) Xóa gi?
                    var deleteCart = new SqlCommand("DELETE FROM dbo.CartItems WHERE UserId=@UserId;", cn, tx);
                    deleteCart.Parameters.AddWithValue("@UserId", userId);
                    deleteCart.ExecuteNonQuery();

                    tx.Commit();
                    return (orderId, orderNumber);
                }
            }
        }

        public void UpdateOrderPaymentMeta(long orderId, string paymentMethod)
        {
            string provider = "COD";
            string status = "Pending COD";

            if (!string.IsNullOrWhiteSpace(paymentMethod) &&
                paymentMethod.Equals("bank", StringComparison.OrdinalIgnoreCase))
            {
                provider = "BANK_TRANSFER";
                status = "Awaiting Transfer Proof";
            }

            const string sql = @"UPDATE dbo.Orders 
SET PaymentProvider = @Provider, PaymentStatus = @Status
WHERE Id = @OrderId";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Provider", provider);
                cmd.Parameters.AddWithValue("@Status", status);
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cn.Open();
                cmd.ExecuteNonQuery();
            }
        }

        public void SavePaymentProof(long orderId, string proofUrl)
        {
            if (string.IsNullOrWhiteSpace(proofUrl)) return;

            const string sql = @"UPDATE dbo.Orders
SET PaymentIntentId = @ProofUrl,
    PaymentStatus = N'Ðã g?i ch?ng t?'
WHERE Id = @OrderId";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProofUrl", proofUrl);
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cn.Open();
                cmd.ExecuteNonQuery();
            }
        }

        public (long orderId, string orderNumber) CreateOrderFromCartSelection(int userId, string cartItemIdsCsv, string paymentMethod, string customerPhone = "", string customerName = "", string customerAddress = "", string voucherCode = "")
        {
            if (string.IsNullOrWhiteSpace(cartItemIdsCsv))
            {
                return CreateOrderFromCart(userId, paymentMethod, customerPhone, customerName, customerAddress, voucherCode);
            }

            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    var voucherInfo = ResolveVoucher(voucherCode);
                    var shippingFee = 50000m;

                    var orderNumber = DateTime.UtcNow.ToString("yyyyMMddHHmmss") + userId.ToString("D5");
                    var insertOrder = new SqlCommand(@"INSERT dbo.Orders(UserId,OrderNumber,Total,Status,PaymentMethod,CustomerName,CustomerPhone,CustomerAddress,VoucherCode,DiscountAmount,ShippingFee)
VALUES(@UserId,@OrderNumber,0,N'Pending',@PaymentMethod,@CustomerName,@CustomerPhone,@CustomerAddress,@VoucherCode,0,@ShippingFee);
SELECT CAST(SCOPE_IDENTITY() AS BIGINT);", cn, tx);
                    insertOrder.Parameters.AddWithValue("@UserId", userId);
                    insertOrder.Parameters.AddWithValue("@OrderNumber", orderNumber);
                    insertOrder.Parameters.AddWithValue("@PaymentMethod", (object)paymentMethod ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerName", (object)customerName ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerPhone", (object)customerPhone ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerAddress", (object)customerAddress ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@VoucherCode", (object)voucherCode ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@ShippingFee", shippingFee);
                    var orderId = (long)insertOrder.ExecuteScalar();

                    var filterClause = @" AND ci.Id IN (SELECT TRY_CAST(value AS BIGINT) FROM STRING_SPLIT(@CartIds, ',') WHERE TRY_CAST(value AS BIGINT) IS NOT NULL)";

                    try
                    {
                        var copyItems = new SqlCommand(@"INSERT dbo.OrderItems(OrderId, ProductId, Name, Price, ProductName, UnitPrice, Quantity, Size, TotalPrice)
SELECT @OrderId, p.Id, p.Name, p.Price, p.Name, p.Price, ci.Quantity, ci.Size, (p.Price * ci.Quantity)
FROM dbo.CartItems ci
JOIN dbo.Products p ON p.Id = ci.ProductId
WHERE ci.UserId = @UserId" + filterClause + ";", cn, tx);
                        copyItems.Parameters.AddWithValue("@OrderId", orderId);
                        copyItems.Parameters.AddWithValue("@UserId", userId);
                        copyItems.Parameters.AddWithValue("@CartIds", cartItemIdsCsv);
                        copyItems.ExecuteNonQuery();
                    }
                    catch (SqlException)
                    {
                        var copyItemsLegacy = new SqlCommand(@"INSERT dbo.OrderItems(OrderId, ProductId, Name, Price, Quantity, Size)
SELECT @OrderId, p.Id, p.Name, p.Price, ci.Quantity, ci.Size
FROM dbo.CartItems ci
JOIN dbo.Products p ON p.Id = ci.ProductId
WHERE ci.UserId = @UserId" + filterClause + ";", cn, tx);
                        copyItemsLegacy.Parameters.AddWithValue("@OrderId", orderId);
                        copyItemsLegacy.Parameters.AddWithValue("@UserId", userId);
                        copyItemsLegacy.Parameters.AddWithValue("@CartIds", cartItemIdsCsv);
                        copyItemsLegacy.ExecuteNonQuery();
                    }

                    var itemsTotal = GetOrderItemsTotal(cn, tx, orderId);
                    var discountAmount = CalculateVoucherDiscount(voucherInfo, itemsTotal, shippingFee);
                    var updateDiscount = new SqlCommand("UPDATE dbo.Orders SET DiscountAmount=@DiscountAmount WHERE Id=@OrderId;", cn, tx);
                    updateDiscount.Parameters.AddWithValue("@OrderId", orderId);
                    updateDiscount.Parameters.AddWithValue("@DiscountAmount", discountAmount);
                    updateDiscount.ExecuteNonQuery();

                    // Tăng UsedCount nếu mã giảm giá được áp dụng thành công
                    if (voucherInfo != null && discountAmount > 0 && !string.IsNullOrWhiteSpace(voucherCode))
                    {
                        var incrementUsage = new SqlCommand(@"UPDATE dbo.DiscountCodes 
SET UsedCount = ISNULL(UsedCount, 0) + 1 
WHERE Code = @Code;", cn, tx);
                        incrementUsage.Parameters.AddWithValue("@Code", voucherCode.Trim().ToUpperInvariant());
                        incrementUsage.ExecuteNonQuery();
                    }

                    var updateTotal = new SqlCommand(@";WITH X AS (
SELECT OrderId, SUM(COALESCE(TotalPrice, COALESCE(LineTotal, Price*Quantity))) AS ItemsTotal
FROM dbo.OrderItems WHERE OrderId=@OrderId GROUP BY OrderId)
UPDATE o
SET o.Total = ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0)
FROM dbo.Orders o LEFT JOIN X x ON x.OrderId = o.Id
WHERE o.Id=@OrderId;", cn, tx);
                    updateTotal.Parameters.AddWithValue("@OrderId", orderId);
                    updateTotal.ExecuteNonQuery();

                    var deleteCart = new SqlCommand("DELETE FROM dbo.CartItems WHERE UserId=@UserId AND Id IN (SELECT TRY_CAST(value AS BIGINT) FROM STRING_SPLIT(@CartIds, ',') WHERE TRY_CAST(value AS BIGINT) IS NOT NULL);", cn, tx);
                    deleteCart.Parameters.AddWithValue("@UserId", userId);
                    deleteCart.Parameters.AddWithValue("@CartIds", cartItemIdsCsv);
                    deleteCart.ExecuteNonQuery();

                    tx.Commit();
                    return (orderId, orderNumber);
                }
            }
        }

        public (long orderId, string orderNumber) CreateOrderForProduct(int userId, int productId, int quantity, string size, string paymentMethod, string customerPhone = "", string customerName = "", string customerAddress = "", string voucherCode = "")
        {
            if (quantity < 1) quantity = 1;

            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    var productCmd = new SqlCommand(@"
SELECT TOP 1 Id, Name, Price, SalePercent, SalePrice, SaleActive, SaleStart, SaleEnd
FROM dbo.Products
WHERE Id = @ProductId AND Active = 1", cn, tx);
                    productCmd.Parameters.AddWithValue("@ProductId", productId);

                    string productName = null;
                    decimal basePrice = 0m;
                    decimal finalPrice = 0m;
                    bool hasProduct = false;
                    decimal? salePercent = null;
                    decimal? salePrice = null;
                    bool saleActive = false;
                    DateTime? saleStart = null;
                    DateTime? saleEnd = null;

                    using (var reader = productCmd.ExecuteReader())
                    {
                        if (reader.Read())
                        {
                            hasProduct = true;
                            productName = reader["Name"] as string ?? "";
                            basePrice = reader["Price"] == DBNull.Value ? 0m : Convert.ToDecimal(reader["Price"]);
                            salePercent = reader["SalePercent"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(reader["SalePercent"]);
                            salePrice = reader["SalePrice"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(reader["SalePrice"]);
                            saleActive = reader["SaleActive"] != DBNull.Value && Convert.ToBoolean(reader["SaleActive"]);
                            saleStart = reader["SaleStart"] == DBNull.Value ? (DateTime?)null : Convert.ToDateTime(reader["SaleStart"]);
                            saleEnd = reader["SaleEnd"] == DBNull.Value ? (DateTime?)null : Convert.ToDateTime(reader["SaleEnd"]);
                        }
                    }

                    if (!hasProduct || basePrice <= 0)
                    {
                        throw new InvalidOperationException("Không tìm th?y s?n ph?m c?n mua.");
                    }

                    finalPrice = basePrice;
                    if (saleActive)
                    {
                        var now = DateTime.UtcNow;
                        bool withinWindow = (!saleStart.HasValue || saleStart.Value <= now) && (!saleEnd.HasValue || saleEnd.Value >= now);
                        if (withinWindow)
                        {
                            if (salePrice.HasValue && salePrice.Value > 0)
                            {
                                finalPrice = salePrice.Value;
                            }
                            else if (salePercent.HasValue && salePercent.Value > 0 && salePercent.Value < 100)
                            {
                                finalPrice = Math.Max(0, Math.Round(basePrice * (100m - salePercent.Value) / 100m, 0, MidpointRounding.AwayFromZero));
                            }
                        }
                    }

                    var voucherInfo = ResolveVoucher(voucherCode);
                    var shippingFee = 50000m;

                    var orderNumber = DateTime.UtcNow.ToString("yyyyMMddHHmmss") + userId.ToString("D5");

                    var insertOrder = new SqlCommand(@"INSERT dbo.Orders(UserId,OrderNumber,Total,Status,PaymentMethod,CustomerName,CustomerPhone,CustomerAddress,VoucherCode,DiscountAmount,ShippingFee)
VALUES(@UserId,@OrderNumber,0,N'Pending',@PaymentMethod,@CustomerName,@CustomerPhone,@CustomerAddress,@VoucherCode,0,@ShippingFee);
SELECT CAST(SCOPE_IDENTITY() AS BIGINT);", cn, tx);
                    insertOrder.Parameters.AddWithValue("@UserId", userId);
                    insertOrder.Parameters.AddWithValue("@OrderNumber", orderNumber);
                    insertOrder.Parameters.AddWithValue("@PaymentMethod", (object)paymentMethod ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerName", (object)customerName ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerPhone", (object)customerPhone ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@CustomerAddress", (object)customerAddress ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@VoucherCode", (object)voucherCode ?? DBNull.Value);
                    insertOrder.Parameters.AddWithValue("@ShippingFee", shippingFee);
                    var orderId = (long)insertOrder.ExecuteScalar();

                    var insertItem = new SqlCommand(@"INSERT dbo.OrderItems(OrderId, ProductId, Name, Price, ProductName, UnitPrice, Quantity, Size, TotalPrice)
VALUES(@OrderId, @ProductId, @Name, @Price, @ProductName, @UnitPrice, @Quantity, @Size, @TotalPrice);", cn, tx);
                    insertItem.Parameters.AddWithValue("@OrderId", orderId);
                    insertItem.Parameters.AddWithValue("@ProductId", productId);
                    insertItem.Parameters.AddWithValue("@Name", productName);
                    insertItem.Parameters.AddWithValue("@Price", finalPrice);
                    insertItem.Parameters.AddWithValue("@ProductName", productName);
                    insertItem.Parameters.AddWithValue("@UnitPrice", finalPrice);
                    insertItem.Parameters.AddWithValue("@Quantity", quantity);
                    insertItem.Parameters.AddWithValue("@Size", (object)size ?? DBNull.Value);
                    insertItem.Parameters.AddWithValue("@TotalPrice", finalPrice * quantity);
                    insertItem.ExecuteNonQuery();

                    var itemsTotal = GetOrderItemsTotal(cn, tx, orderId);
                    var discountAmount = CalculateVoucherDiscount(voucherInfo, itemsTotal, shippingFee);
                    var updateDiscount = new SqlCommand("UPDATE dbo.Orders SET DiscountAmount=@DiscountAmount WHERE Id=@OrderId;", cn, tx);
                    updateDiscount.Parameters.AddWithValue("@OrderId", orderId);
                    updateDiscount.Parameters.AddWithValue("@DiscountAmount", discountAmount);
                    updateDiscount.ExecuteNonQuery();

                    var updateTotal = new SqlCommand(@";WITH X AS (
SELECT OrderId, SUM(COALESCE(TotalPrice, COALESCE(LineTotal, Price*Quantity))) AS ItemsTotal
FROM dbo.OrderItems WHERE OrderId=@OrderId GROUP BY OrderId)
UPDATE o
SET o.Total = ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0)
FROM dbo.Orders o LEFT JOIN X x ON x.OrderId = o.Id
WHERE o.Id=@OrderId;", cn, tx);
                    updateTotal.Parameters.AddWithValue("@OrderId", orderId);
                    updateTotal.ExecuteNonQuery();

                    tx.Commit();
                    return (orderId, orderNumber);
                }
            }
        }


        public bool HasUserPurchasedProduct(int userId, int productId)
        {
            const string sql = @"
SELECT COUNT(1)
FROM dbo.OrderItems oi
INNER JOIN dbo.Orders o ON oi.OrderId = o.Id
WHERE o.UserId = @UserId 
  AND oi.ProductId = @ProductId 
  AND o.Status = N'Approved'";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cn.Open();
                var count = (int)cmd.ExecuteScalar();
                return count > 0;
            }
        }


        // =============================
        // User profile
        // =============================
        public DataRow GetUserProfile(int userId)
        {
            const string sql = @"
SELECT TOP 1
       u.UserName,
       u.Email,
       u.FullName,
       u.Phone,
       u.Address,
       u.CreatedAt,
       u.Avatar,
       addr.FullName AS AddrFullName,
       addr.Phone    AS AddrPhone,
       addr.Line1    AS AddrLine1,
       addr.Ward     AS AddrWard,
       addr.District AS AddrDistrict,
       addr.City     AS AddrCity
FROM dbo.Users u
OUTER APPLY (
    SELECT TOP 1 FullName, Phone, Line1, Ward, District, City
    FROM dbo.UserAddresses
    WHERE UserId = u.Id
    ORDER BY IsDefault DESC, Id DESC
) addr
WHERE u.Id = @UserId;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                var t = new DataTable();
                da.Fill(t);
                return t.Rows.Count > 0 ? t.Rows[0] : null;
            }
        }

        public void UpdateUserAvatar(int userId, string avatarUrl)
        {
            const string sql = "UPDATE dbo.Users SET Avatar=@Avatar WHERE Id=@UserId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Avatar", (object)avatarUrl ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@UserId", userId);
                cn.Open();
                cmd.ExecuteNonQuery();
            }
        }

        // =============================
        // Orders Management
        // =============================
        public DataRow GetLatestOrderContact(int userId)
        {
            const string sql = @"
SELECT TOP 1 CustomerName, CustomerPhone, CustomerAddress
FROM dbo.Orders
WHERE UserId = @UserId
ORDER BY Id DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                var t = new DataTable();
                da.Fill(t);
                return t.Rows.Count > 0 ? t.Rows[0] : null;
            }
        }

        public DataRow GetOrderInfo(int orderId)
        {
            const string sql = @"
                WITH X AS (
                  SELECT oi.OrderId,
                         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
                  FROM dbo.OrderItems oi
                  WHERE oi.OrderId = @OrderId
                  GROUP BY oi.OrderId
                )
                SELECT o.Id, o.OrderNumber, 
                       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) as CustomerName, 
                       o.CustomerPhone as CustomerPhone, 
                       ISNULL(o.CustomerAddress, 'Chua c?p nh?t') as CustomerAddress,
                       o.PaymentMethod,
                       CASE WHEN o.Total IS NULL OR o.Total = 0 
                            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                            ELSE o.Total END AS TotalAmount,
                       o.Status, 
                       ISNULL(o.VoucherCode, '') as VoucherCode, 
                       ISNULL(o.DiscountAmount, 0) as DiscountAmount, 
                       ISNULL(o.ShippingFee, 0) as ShippingFee, 
                       o.CreatedAt, o.ApprovedAt, ISNULL(o.Notes, '') as Notes,
                       u.UserName, u.Email as CustomerEmail,
                       o.PaymentStatus, o.PaymentIntentId, o.PaymentProvider
                FROM dbo.Orders o
                LEFT JOIN X x ON x.OrderId = o.Id
                LEFT JOIN dbo.Users u ON o.UserId = u.Id
                WHERE o.Id = @OrderId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                var t = new DataTable();
                da.Fill(t);
                return t.Rows.Count > 0 ? t.Rows[0] : null;
            }
        }


        public DataTable GetAllCartItems()
        {
            const string sql = @"
SELECT ci.Id, 
       ci.UserId,
       u.UserName,
       ci.ProductId,
       p.Name AS ProductName,
       ci.Quantity,
       ci.Size,
       p.Price,
       (p.Price * ci.Quantity) AS TotalPrice,
       ci.AddedAt
FROM dbo.CartItems ci
LEFT JOIN dbo.Users u ON ci.UserId = u.Id
LEFT JOIN dbo.Products p ON ci.ProductId = p.Id
ORDER BY ci.AddedAt DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                da.Fill(t);
                return t;
            }
        }

        public DataTable GetOrderItems(long orderId)
        {
            const string sql = @"
                SELECT oi.Id,
                       oi.ProductId,
                       COALESCE(oi.ProductName, oi.Name) AS ProductName,
                       oi.Size,
                       oi.Quantity,
                       COALESCE(oi.UnitPrice, oi.Price, 0) AS UnitPrice,
                       COALESCE(oi.TotalPrice, oi.LineTotal, oi.Price * oi.Quantity, 0) AS TotalPrice,
                       p.Image
                FROM dbo.OrderItems oi
                LEFT JOIN dbo.Products p ON oi.ProductId = p.Id
                WHERE oi.OrderId = @OrderId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                var t = new DataTable();
                da.Fill(t);
                return t;
            }
        }


        public bool UpdateProductStock(int productId, int newStock)
        {
            const string sql = "UPDATE dbo.Products SET Stock = @Stock WHERE Id = @ProductId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cmd.Parameters.AddWithValue("@Stock", newStock);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public class StockCheckResult
        {
            public bool IsAvailable { get; set; }
            public string Message { get; set; }
            public int AvailableStock { get; set; }
        }

        public StockCheckResult CheckProductStock(int productId, string size, int requestedQuantity)
        {
            const string sql = @"
SELECT p.Name, 
       ISNULL(pv.Stock, 0) AS AvailableStock,
       s.DisplayName AS SizeName
FROM dbo.Products p
LEFT JOIN dbo.ProductVariants pv ON pv.ProductId = p.Id
LEFT JOIN dbo.Sizes s ON s.Id = pv.SizeId AND s.Code = @Size
WHERE p.Id = @ProductId";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cmd.Parameters.AddWithValue("@Size", (object)size ?? DBNull.Value);
                cn.Open();
                using (var reader = cmd.ExecuteReader())
                {
                    if (reader.Read())
                    {
                        var productName = reader["Name"]?.ToString() ?? string.Empty;
                        var availableStock = reader["AvailableStock"] == DBNull.Value
                            ? 0
                            : Convert.ToInt32(reader["AvailableStock"]);
                        var sizeNameValue = reader["SizeName"];
                        var sizeName = sizeNameValue == DBNull.Value ? size : sizeNameValue?.ToString();

                        if (availableStock == 0)
                        {
                            return new StockCheckResult
                            {
                                IsAvailable = false,
                                Message = $"Sản phẩm '{productName}' size {sizeName} đã hết hàng.",
                                AvailableStock = 0
                            };
                        }
                        else if (requestedQuantity > availableStock)
                        {
                            return new StockCheckResult
                            {
                                IsAvailable = false,
                                Message = $"Sản phẩm '{productName}' size {sizeName} chỉ còn {availableStock} sản phẩm trong kho.",
                                AvailableStock = availableStock
                            };
                        }
                        else
                        {
                            return new StockCheckResult
                            {
                                IsAvailable = true,
                                Message = "Đủ hàng",
                                AvailableStock = availableStock
                            };
                        }
                    }
                    else
                    {
                        return new StockCheckResult
                        {
                            IsAvailable = false,
                            Message = "Sản phẩm không tồn tại.",
                            AvailableStock = 0
                        };
                    }
                }
            }
        }

        public DataTable GetAllUsers()
        {
            const string sql = @"
SELECT Id, 
       UserName, 
       Email, 
       FullName, 
       CreatedAt,
       ISNULL(IsActive, 1) AS IsActive
FROM dbo.Users 
ORDER BY CreatedAt DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                da.Fill(t);
                return t;
            }
        }

        public bool DeleteUser(int userId)
        {
            // Không cho phép xóa admin ho?c staff
            const string checkRoleSql = "SELECT Role FROM dbo.Users WHERE Id = @UserId";
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var checkCmd = new SqlCommand(checkRoleSql, cn))
                {
                    checkCmd.Parameters.AddWithValue("@UserId", userId);
                    var role = checkCmd.ExecuteScalar() as string;
                    if (!string.IsNullOrWhiteSpace(role) && (role.Equals("Admin", StringComparison.OrdinalIgnoreCase) || role.Equals("Staff", StringComparison.OrdinalIgnoreCase)))
                    {
                        return false; // Không cho phép xóa admin ho?c staff
                    }
                }

                // Xóa user và các d? li?u liên quan
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        // Xóa cart items
                        var deleteCart = new SqlCommand("DELETE FROM dbo.CartItems WHERE UserId = @UserId", cn, tx);
                        deleteCart.Parameters.AddWithValue("@UserId", userId);
                        deleteCart.ExecuteNonQuery();

                        // Xóa favorites
                        var deleteFavorites = new SqlCommand("DELETE FROM dbo.UserFavorites WHERE UserId = @UserId", cn, tx);
                        deleteFavorites.Parameters.AddWithValue("@UserId", userId);
                        deleteFavorites.ExecuteNonQuery();

                        // Xóa user
                        var deleteUser = new SqlCommand("DELETE FROM dbo.Users WHERE Id = @UserId", cn, tx);
                        deleteUser.Parameters.AddWithValue("@UserId", userId);
                        var affected = deleteUser.ExecuteNonQuery();

                        tx.Commit();
                        return affected > 0;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        public DataTable GetStaffAccounts()
        {
            const string sql = @"
SELECT Id,
       UserName,
       Email,
       FullName,
       CreatedAt,
       Role,
       ISNULL(CanManageOrders,0) AS CanManageOrders,
       ISNULL(CanManageInventory,0) AS CanManageInventory,
       ISNULL(CanManageSaleOff,0) AS CanManageSaleOff,
       ISNULL(CanViewRevenue,0) AS CanViewRevenue,
       IsActive
FROM dbo.Users
WHERE Role IN ('Admin','Staff','Shipper')
ORDER BY CASE WHEN Role = 'Admin' THEN 0 WHEN Role = 'Staff' THEN 1 ELSE 2 END, CreatedAt DESC;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                da.Fill(t);
                return t;
            }
        }

        public bool UpdateStaffPermissions(int staffId, bool canManageOrders, bool canManageInventory, bool canManageSaleOff, bool canViewRevenue, bool? isActive = null)
        {
            var sql = @"
UPDATE dbo.Users
SET CanManageOrders = @cOrders,
    CanManageInventory = @cInventory,
    CanManageSaleOff = @cSaleOff,
    CanViewRevenue = @cRevenue";
            if (isActive.HasValue)
            {
                sql += ", IsActive = @isActive";
            }
            sql += " WHERE Id = @Id AND Role IN ('Admin','Staff');";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Id", staffId);
                cmd.Parameters.AddWithValue("@cOrders", canManageOrders);
                cmd.Parameters.AddWithValue("@cInventory", canManageInventory);
                cmd.Parameters.AddWithValue("@cSaleOff", canManageSaleOff);
                cmd.Parameters.AddWithValue("@cRevenue", canViewRevenue);
                if (isActive.HasValue)
                {
                    cmd.Parameters.AddWithValue("@isActive", isActive.Value);
                }
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool ResetStaffPassword(int staffId, byte[] hash, byte[] salt)
        {
            const string sql = @"
UPDATE dbo.Users
SET PasswordHash = @Hash,
    PasswordSalt = @Salt
WHERE Id = @Id AND Role IN ('Admin','Staff')";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Id", staffId);
                cmd.Parameters.Add("@Hash", SqlDbType.VarBinary, hash.Length).Value = hash;
                cmd.Parameters.Add("@Salt", SqlDbType.VarBinary, salt.Length).Value = salt;
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // Products
        // =============================

        public void UpdateUserProfile(int userId, string fullName, string email, string userName)
        {
            const string sql = "UPDATE dbo.Users SET FullName=@FullName, Email=@Email, UserName=@UserName WHERE Id=@UserId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@FullName", (object)fullName ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Email", email);
                cmd.Parameters.AddWithValue("@UserName", userName);
                cmd.Parameters.AddWithValue("@UserId", userId);
                cn.Open();
                cmd.ExecuteNonQuery();
            }
        }

        // =============================
        // Feedback
        // =============================
        public long AddFeedback(int? userId, string customerName, string email, string type, int? rating, string message)
        {
            const string sql = @"INSERT dbo.Feedbacks(UserId,CustomerName,Email,Type,Rating,Message)
VALUES(@UserId,@CustomerName,@Email,@Type,@Rating,@Message);
SELECT CAST(SCOPE_IDENTITY() AS BIGINT);";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@UserId", (object)userId ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@CustomerName", (object)customerName ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Email", (object)email ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Type", type);
                cmd.Parameters.AddWithValue("@Rating", (object)rating ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Message", message);
                cn.Open();
                return (long)cmd.ExecuteScalar();
            }
        }

        public DataTable GetAllProducts()
        {
            const string sql = @"
SELECT Id,
       Name,
       Price,
       Category,
       Image,
       ISNULL(Description, '') AS Description,
       ISNULL(Stock, 0) AS Stock,
       ISNULL(Active, 1) AS Active,
       CreatedAt,
       ISNULL(SalePercent, NULL) AS SalePercent,
       ISNULL(SalePrice, NULL) AS SalePrice,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleActive') IS NOT NULL
            THEN CAST(ISNULL(SaleActive, 0) AS BIT)
            ELSE CAST(0 AS BIT) END AS SaleActive,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleStart') IS NOT NULL
            THEN SaleStart ELSE NULL END AS SaleStart,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleEnd') IS NOT NULL
            THEN SaleEnd ELSE NULL END AS SaleEnd,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleDescription') IS NOT NULL
            THEN SaleDescription ELSE NULL END AS SaleDescription
FROM dbo.Products
WHERE Active = 1
ORDER BY Id";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var dt = new DataTable();
                cn.Open();
                da.Fill(dt);
                return dt;
            }
        }

        public DataRow GetProductById(int productId)
        {
            // Dùng query an toàn - chỉ lấy các cột chắc chắn tồn tại trước
            // rồi thêm cột optional nếu chúng tồn tại
            const string sqlCore = @"
SELECT Id,
       Name,
       Price,
       Category,
       Image,
       ISNULL(Description, '') AS Description,
       ISNULL(Stock, 0) AS Stock,
       ISNULL(Active, 1) AS Active,
       CreatedAt,
       ISNULL(SalePercent, NULL) AS SalePercent,
       ISNULL(SalePrice, NULL) AS SalePrice,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleActive') IS NOT NULL 
            THEN CAST(ISNULL(SaleActive, 0) AS BIT)
            ELSE CAST(0 AS BIT) END AS SaleActive,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleStart') IS NOT NULL 
            THEN SaleStart ELSE NULL END AS SaleStart,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleEnd') IS NOT NULL 
            THEN SaleEnd ELSE NULL END AS SaleEnd,
       CASE WHEN COL_LENGTH('dbo.Products', 'SaleDescription') IS NOT NULL 
            THEN SaleDescription ELSE NULL END AS SaleDescription
FROM dbo.Products
WHERE Id = @ProductId";
            try
            {
                using (var cn = new SqlConnection(_conn))
                using (var cmd = new SqlCommand(sqlCore, cn))
                using (var da = new SqlDataAdapter(cmd))
                {
                    cmd.Parameters.AddWithValue("@ProductId", productId);
                    var dt = new DataTable();
                    cn.Open();
                    da.Fill(dt);
                    return dt.Rows.Count > 0 ? dt.Rows[0] : null;
                }
            }
            catch
            {
                // Fallback: query tối thiểu chỉ các cột cơ bản
                const string sqlFallback = @"
SELECT Id, Name, Price, Category, Image,
       ISNULL(Description, '') AS Description,
       ISNULL(Stock, 0) AS Stock,
       ISNULL(Active, 1) AS Active,
       CreatedAt
FROM dbo.Products
WHERE Id = @ProductId";
                using (var cn = new SqlConnection(_conn))
                using (var cmd = new SqlCommand(sqlFallback, cn))
                using (var da = new SqlDataAdapter(cmd))
                {
                    cmd.Parameters.AddWithValue("@ProductId", productId);
                    var dt = new DataTable();
                    cn.Open();
                    da.Fill(dt);
                    return dt.Rows.Count > 0 ? dt.Rows[0] : null;
                }
            }
        }


        public int CreateProduct(string name, decimal price, string category, string imagePath, string description, int stock)
        {
            const string sql = @"
INSERT INTO dbo.Products (Name, Price, Category, Image, Description, Stock, Active, CreatedAt, TotalStock)
VALUES (@Name, @Price, @Category, @Image, @Description, @Stock, 1, GETDATE(), @TotalStock);
SELECT CAST(SCOPE_IDENTITY() AS INT);";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Name", name);
                cmd.Parameters.AddWithValue("@Price", price);
                cmd.Parameters.AddWithValue("@Category", category ?? string.Empty);
                cmd.Parameters.AddWithValue("@Image", (object)imagePath ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Description", (object)description ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Stock", stock);
                cmd.Parameters.AddWithValue("@TotalStock", stock);
                cn.Open();
                var result = cmd.ExecuteScalar();
                return result != null && result != DBNull.Value ? Convert.ToInt32(result) : 0;
            }
        }

        public bool DeleteProduct(int productId)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        // Xóa OrderItems liên quan
                        var deleteOrderItems = new SqlCommand("DELETE FROM dbo.OrderItems WHERE ProductId = @ProductId", cn, tx);
                        deleteOrderItems.Parameters.AddWithValue("@ProductId", productId);
                        deleteOrderItems.ExecuteNonQuery();

                        // Xóa CartItems liên quan
                        var deleteCartItems = new SqlCommand("DELETE FROM dbo.CartItems WHERE ProductId = @ProductId", cn, tx);
                        deleteCartItems.Parameters.AddWithValue("@ProductId", productId);
                        deleteCartItems.ExecuteNonQuery();

                        // Xóa ProductVariants liên quan
                        var deleteVariants = new SqlCommand("DELETE FROM dbo.ProductVariants WHERE ProductId = @ProductId", cn, tx);
                        deleteVariants.Parameters.AddWithValue("@ProductId", productId);
                        deleteVariants.ExecuteNonQuery();

                        // Xóa ProductComments liên quan (nếu có)
                        var deleteComments = new SqlCommand("DELETE FROM dbo.ProductComments WHERE ProductId = @ProductId", cn, tx);
                        deleteComments.Parameters.AddWithValue("@ProductId", productId);
                        deleteComments.ExecuteNonQuery();

                        // Xóa sản phẩm
                        var deleteProduct = new SqlCommand("DELETE FROM dbo.Products WHERE Id = @ProductId", cn, tx);
                        deleteProduct.Parameters.AddWithValue("@ProductId", productId);
                        var affected = deleteProduct.ExecuteNonQuery();

                        tx.Commit();
                        return affected > 0;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        // =============================
        // Feedback management
        // =============================
        public DataTable GetAllFeedbacks()
        {
            const string sql = @"SELECT Id,
    ISNULL(CustomerName,'') AS CustomerName,
    ISNULL(Email,'') AS Email,
    ISNULL(Type,'') AS Type,
    ISNULL(Rating,0) AS Rating,
    ISNULL(Message,'') AS Message,
    CreatedAt,
    ISNULL(AdminReply,'') AS AdminReply,
    ISNULL(ReplyBy,'') AS ReplyBy,
    ReplyAt,
    IsResolved
FROM dbo.Feedbacks ORDER BY Id DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                da.Fill(t);
                return t;
            }
        }

        public bool DeleteFeedback(long feedbackId)
        {
            const string sql = "DELETE FROM dbo.Feedbacks WHERE Id = @FeedbackId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@FeedbackId", feedbackId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool UpdateFeedbackReply(long feedbackId, string replyMessage, string replyBy)
        {
            const string sql = @"UPDATE dbo.Feedbacks
SET AdminReply = @Reply,
    ReplyBy = @ReplyBy,
    ReplyAt = GETDATE(),
    IsResolved = 1,
    ResolvedAt = GETDATE()
WHERE Id = @FeedbackId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@FeedbackId", feedbackId);
                cmd.Parameters.AddWithValue("@Reply", (object)replyMessage ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@ReplyBy", (object)replyBy ?? DBNull.Value);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public DataTable GetFeedbacksByUser(int userId)
        {
            const string sql = @"SELECT Id,
    ISNULL(Type,'') AS Type,
    ISNULL(Rating,0) AS Rating,
    ISNULL(Message,'') AS Message,
    CreatedAt,
    AdminReply,
    ReplyBy,
    ReplyAt,
    IsResolved
FROM dbo.Feedbacks
WHERE UserId = @UserId
ORDER BY CreatedAt DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                var table = new DataTable();
                da.Fill(table);
                return table;
            }
        }

        // =============================
        // Revenue summary (Approved orders)
        // =============================

        public (int totalUsers, int totalProducts, int totalOrders, int pendingOrders) GetDashboardStats()
        {
            const string sql = @"
SELECT 
  (SELECT COUNT(1) FROM dbo.Users) AS TotalUsers,
  (SELECT COUNT(1) FROM dbo.Products WHERE Active = 1) AS TotalProducts,
  (SELECT COUNT(1) FROM dbo.Orders) AS TotalOrders,
  (SELECT COUNT(1) FROM dbo.Orders WHERE Status = N'Pending') AS PendingOrders;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                if (t.Rows.Count == 0)
                {
                    return (0, 0, 0, 0);
                }
                var row = t.Rows[0];
                return (
                    totalUsers: row.IsNull(0) ? 0 : Convert.ToInt32(row[0]),
                    totalProducts: row.IsNull(1) ? 0 : Convert.ToInt32(row[1]),
                    totalOrders: row.IsNull(2) ? 0 : Convert.ToInt32(row[2]),
                    pendingOrders: row.IsNull(3) ? 0 : Convert.ToInt32(row[3])
                );
            }
        }

        // =============================
        // Revenue detailed stats
        // =============================
        public (decimal today, int todayOrders, decimal month, int monthOrders, decimal total, int totalOrders, decimal average) GetRevenueDetailedStats()
        {
            const string sql = @"
WITH X AS (
  SELECT o.Id,
         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
  FROM dbo.Orders o
  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
  WHERE o.Status = N'Approved'
  GROUP BY o.Id
)
SELECT 
  TodayRevenue = SUM(CASE WHEN CAST(o.CreatedAt AS date) = CAST(GETDATE() AS date) 
                          THEN CASE WHEN o.Total IS NULL OR o.Total = 0 
                                    THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                                    ELSE o.Total END 
                          ELSE 0 END),
  TodayOrders = COUNT(CASE WHEN CAST(o.CreatedAt AS date) = CAST(GETDATE() AS date) THEN 1 END),
  MonthRevenue = SUM(CASE WHEN YEAR(o.CreatedAt) = YEAR(GETDATE()) AND MONTH(o.CreatedAt) = MONTH(GETDATE())
                          THEN CASE WHEN o.Total IS NULL OR o.Total = 0 
                                    THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                                    ELSE o.Total END 
                          ELSE 0 END),
  MonthOrders = COUNT(CASE WHEN YEAR(o.CreatedAt) = YEAR(GETDATE()) AND MONTH(o.CreatedAt) = MONTH(GETDATE()) THEN 1 END),
  TotalRevenue = SUM(CASE WHEN o.Total IS NULL OR o.Total = 0 
                          THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                          ELSE o.Total END),
  TotalOrders = COUNT(1),
  AverageRevenue = AVG(CASE WHEN o.Total IS NULL OR o.Total = 0 
                            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                            ELSE o.Total END)
FROM dbo.Orders o
LEFT JOIN X x ON x.Id = o.Id
WHERE o.Status = N'Approved';";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                if (t.Rows.Count == 0 || t.Rows[0].IsNull(0))
                {
                    return (0m, 0, 0m, 0, 0m, 0, 0m);
                }
                var row = t.Rows[0];
                return (
                    today: row.IsNull(0) ? 0m : Convert.ToDecimal(row[0]),
                    todayOrders: row.IsNull(1) ? 0 : Convert.ToInt32(row[1]),
                    month: row.IsNull(2) ? 0m : Convert.ToDecimal(row[2]),
                    monthOrders: row.IsNull(3) ? 0 : Convert.ToInt32(row[3]),
                    total: row.IsNull(4) ? 0m : Convert.ToDecimal(row[4]),
                    totalOrders: row.IsNull(5) ? 0 : Convert.ToInt32(row[5]),
                    average: row.IsNull(6) ? 0m : Convert.ToDecimal(row[6])
                );
            }
        }

        public DataTable GetApprovedOrdersForRevenue()
        {
            const string sql = @"
WITH X AS (
  SELECT o.Id,
         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal,
         COUNT(oi.Id) AS ItemCount
  FROM dbo.Orders o
  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
  WHERE o.Status = N'Approved'
  GROUP BY o.Id
)
SELECT 
  o.Id,
  o.OrderNumber,
  ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) AS CustomerName,
  o.CreatedAt,
  x.ItemCount AS ProductCount,
  CASE WHEN o.Total IS NULL OR o.Total = 0 
       THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
       ELSE o.Total END AS OrderTotal,
  o.PaymentMethod
FROM dbo.Orders o
LEFT JOIN X x ON x.Id = o.Id
LEFT JOIN dbo.Users u ON o.UserId = u.Id
WHERE o.Status = N'Approved'
ORDER BY o.CreatedAt DESC;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        // Revenue by a specific date
        public (decimal amount, int orders) GetRevenueByDate(DateTime date)
        {
            const string sql = @"
WITH X AS (
  SELECT o.Id,
         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
  FROM dbo.Orders o
  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
  WHERE o.Status = N'Approved' AND CAST(o.CreatedAt AS date) = CAST(@D AS date)
  GROUP BY o.Id
)
SELECT 
  SUM(CASE WHEN o.Total IS NULL OR o.Total = 0 
           THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
           ELSE o.Total END) AS Amount,
  COUNT(1) AS Orders
FROM dbo.Orders o LEFT JOIN X x ON x.Id = o.Id
WHERE o.Status = N'Approved' AND CAST(o.CreatedAt AS date) = CAST(@D AS date);";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@D", date);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                if (t.Rows.Count == 0)
                {
                    return (0m, 0);
                }
                var row = t.Rows[0];
                return (
                    amount: row.IsNull("Amount") ? 0m : Convert.ToDecimal(row["Amount"]),
                    orders: row.IsNull("Orders") ? 0 : Convert.ToInt32(row["Orders"]) 
                );
            }
        }

        // Revenue by month and average per day (calendar days)
        public (decimal amount, int orders, decimal avgPerDay) GetRevenueByMonth(int year, int month)
        {
            const string sql = @"
WITH X AS (
  SELECT o.Id,
         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
  FROM dbo.Orders o
  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
  WHERE o.Status = N'Approved' AND YEAR(o.CreatedAt) = @Y AND MONTH(o.CreatedAt) = @M
  GROUP BY o.Id
)
SELECT 
  SUM(CASE WHEN o.Total IS NULL OR o.Total = 0 
           THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
           ELSE o.Total END) AS Amount,
  COUNT(1) AS Orders
FROM dbo.Orders o LEFT JOIN X x ON x.Id = o.Id
WHERE o.Status = N'Approved' AND YEAR(o.CreatedAt) = @Y AND MONTH(o.CreatedAt) = @M;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@Y", year);
                cmd.Parameters.AddWithValue("@M", month);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                decimal amount = 0m; int orders = 0; 
                if (t.Rows.Count > 0)
                {
                    var row = t.Rows[0];
                    amount = row.IsNull("Amount") ? 0m : Convert.ToDecimal(row["Amount"]);
                    orders = row.IsNull("Orders") ? 0 : Convert.ToInt32(row["Orders"]);
                }
                var daysInMonth = DateTime.DaysInMonth(year, month);
                var avgPerDay = daysInMonth > 0 ? Math.Round(amount / daysInMonth, 2) : 0m;
                return (amount, orders, avgPerDay);
            }
        }

        // ======================= Favorites =======================
        public bool ToggleFavorite(int userId, int productId)
        {
            const string checkSql = "SELECT Id FROM dbo.UserFavorites WHERE UserId=@U AND ProductId=@P";
            const string insertSql = "INSERT INTO dbo.UserFavorites(UserId, ProductId) VALUES(@U, @P)";
            const string deleteSql = "DELETE FROM dbo.UserFavorites WHERE UserId=@U AND ProductId=@P";

            using (var cn = new SqlConnection(_conn))
            using (var checkCmd = new SqlCommand(checkSql, cn))
            {
                checkCmd.Parameters.AddWithValue("@U", userId);
                checkCmd.Parameters.AddWithValue("@P", productId);
                cn.Open();
                var exists = checkCmd.ExecuteScalar();
                if (exists == null || exists == DBNull.Value)
                {
                    using (var ins = new SqlCommand(insertSql, cn))
                    {
                        ins.Parameters.AddWithValue("@U", userId);
                        ins.Parameters.AddWithValue("@P", productId);
                        ins.ExecuteNonQuery();
                    }
                    return true; // now favorited
                }
                else
                {
                    using (var del = new SqlCommand(deleteSql, cn))
                    {
                        del.Parameters.AddWithValue("@U", userId);
                        del.Parameters.AddWithValue("@P", productId);
                        del.ExecuteNonQuery();
                    }
                    return false; // now unfavorited
                }
            }
        }

        public List<int> GetUserFavoriteProductIds(int userId)
        {
            var ids = new List<int>();
            const string sql = "SELECT ProductId FROM dbo.UserFavorites WHERE UserId=@U ORDER BY CreatedAt DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@U", userId);
                cn.Open();
                using (var rd = cmd.ExecuteReader())
                {
                    while (rd.Read())
                    {
                        ids.Add(Convert.ToInt32(rd[0]));
                    }
                }
            }
            return ids;
        }

        public DataTable GetUserFavoriteProducts(int userId)
        {
            const string sql = @"SELECT p.Id, p.Name, p.Image, p.Price
FROM dbo.UserFavorites f
JOIN dbo.Products p ON p.Id = f.ProductId
WHERE f.UserId=@U
ORDER BY f.CreatedAt DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@U", userId);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        // =============================
        // Products Management (Admin)
        // =============================
        public DataTable GetAllProductsForAdmin()
        {
            const string sql = @"
SELECT p.Id, p.Name, p.Price, p.Category, p.Image,
       ISNULL(p.Description, '') AS Description,
       ISNULL(p.Stock, 0) AS Stock,
       ISNULL(p.Active, 1) AS Active,
       p.CreatedAt,
       CASE WHEN COL_LENGTH('dbo.Products', 'TotalStock') IS NOT NULL
            THEN ISNULL(p.TotalStock, 0) ELSE 0 END AS TotalStock,
       (SELECT COUNT(*) FROM dbo.ProductVariants pv WHERE pv.ProductId = p.Id) AS VariantCount
FROM dbo.Products p
ORDER BY p.Id DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public DataTable GetProductVariants(int productId)
        {
            const string sql = @"
SELECT pv.Id, pv.ProductId, pv.SizeId, 
       ISNULL(s.Code, 'N/A') AS SizeCode, 
       ISNULL(s.DisplayName, 'Không size') AS SizeName, 
       pv.SKU, pv.Stock, pv.CreatedAt, pv.UpdatedAt
FROM dbo.ProductVariants pv
LEFT JOIN dbo.Sizes s ON s.Id = pv.SizeId
WHERE pv.ProductId = @ProductId
ORDER BY ISNULL(s.Id, 999999), pv.Id";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cn.Open();
                var adapter = new SqlDataAdapter(cmd);
                var table = new DataTable();
                adapter.Fill(table);
                return table;
            }
        }

        public bool DeactivateProduct(int productId)
        {
            const string sql = "UPDATE dbo.Products SET Active = 0 WHERE Id = @ProductId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool ActivateProduct(int productId)
        {
            const string sql = "UPDATE dbo.Products SET Active = 1 WHERE Id = @ProductId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // Sizes Management
        // =============================
        public DataTable GetAllSizes()
        {
            const string sql = "SELECT Id, Code, DisplayName FROM dbo.Sizes ORDER BY Id";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        // =============================
        // Product Variants Management
        // =============================

        public bool UpsertProductVariant(int productId, string sizeCode, string sku, int stock)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        int? sizeId = null;
                        if (!string.IsNullOrWhiteSpace(sizeCode))
                        {
                            var getSizeCmd = new SqlCommand("SELECT Id FROM dbo.Sizes WHERE Code = @Code", cn, tx);
                            getSizeCmd.Parameters.AddWithValue("@Code", sizeCode);
                            var sizeObj = getSizeCmd.ExecuteScalar();
                            if (sizeObj != null && sizeObj != DBNull.Value)
                            {
                                sizeId = Convert.ToInt32(sizeObj);
                            }
                            else
                            {
                                tx.Rollback();
                                return false;
                            }
                        }

                        var upsertSql = @"
IF EXISTS (SELECT 1 FROM dbo.ProductVariants WHERE ProductId = @ProductId AND (@SizeId IS NULL AND SizeId IS NULL OR SizeId = @SizeId))
BEGIN
    UPDATE dbo.ProductVariants 
    SET Stock = @Stock, SKU = @SKU, UpdatedAt = GETDATE()
    WHERE ProductId = @ProductId AND (@SizeId IS NULL AND SizeId IS NULL OR SizeId = @SizeId);
END
ELSE
BEGIN
    INSERT INTO dbo.ProductVariants(ProductId, SizeId, SKU, Stock, CreatedAt, UpdatedAt)
    VALUES(@ProductId, @SizeId, @SKU, @Stock, GETDATE(), GETDATE());
END

-- Update TotalStock in Products
UPDATE p
SET p.TotalStock = ISNULL((SELECT SUM(v.Stock) FROM dbo.ProductVariants v WHERE v.ProductId = p.Id), 0)
FROM dbo.Products p
WHERE p.Id = @ProductId;";

                        var cmd = new SqlCommand(upsertSql, cn, tx);
                        cmd.Parameters.AddWithValue("@ProductId", productId);
                        cmd.Parameters.AddWithValue("@SizeId", (object)sizeId ?? DBNull.Value);
                        cmd.Parameters.AddWithValue("@SKU", (object)sku ?? DBNull.Value);
                        cmd.Parameters.AddWithValue("@Stock", stock);
                        cmd.ExecuteNonQuery();

                        tx.Commit();
                        return true;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        public bool UpdateVariantStock(int variantId, int newStock)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        var updateSql = @"
UPDATE dbo.ProductVariants 
SET Stock = @Stock, UpdatedAt = GETDATE()
WHERE Id = @VariantId;

-- Update TotalStock in Products
UPDATE p
SET p.TotalStock = ISNULL((SELECT SUM(v.Stock) FROM dbo.ProductVariants v WHERE v.ProductId = p.Id), 0)
FROM dbo.Products p
INNER JOIN dbo.ProductVariants v ON v.ProductId = p.Id
WHERE v.Id = @VariantId;";

                        var cmd = new SqlCommand(updateSql, cn, tx);
                        cmd.Parameters.AddWithValue("@VariantId", variantId);
                        cmd.Parameters.AddWithValue("@Stock", newStock);
                        cmd.ExecuteNonQuery();

                        tx.Commit();
                        return true;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        public bool UpdateVariantStockDelta(int variantId, int delta)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        var updateSql = @"
UPDATE dbo.ProductVariants 
SET Stock = CASE WHEN Stock + @Delta < 0 THEN 0 ELSE Stock + @Delta END, 
    UpdatedAt = GETDATE()
WHERE Id = @VariantId;

-- Update TotalStock in Products
UPDATE p
SET p.TotalStock = ISNULL((SELECT SUM(v.Stock) FROM dbo.ProductVariants v WHERE v.ProductId = p.Id), 0)
FROM dbo.Products p
INNER JOIN dbo.ProductVariants v ON v.ProductId = p.Id
WHERE v.Id = @VariantId;";

                        var cmd = new SqlCommand(updateSql, cn, tx);
                        cmd.Parameters.AddWithValue("@VariantId", variantId);
                        cmd.Parameters.AddWithValue("@Delta", delta);
                        cmd.ExecuteNonQuery();

                        tx.Commit();
                        return true;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        public bool UpdateProductVariantStock(int productId, string sizeCode, int stock)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        int? sizeId = null;
                        if (!string.IsNullOrWhiteSpace(sizeCode))
                        {
                            var getSizeCmd = new SqlCommand("SELECT Id FROM dbo.Sizes WHERE Code = @Code", cn, tx);
                            getSizeCmd.Parameters.AddWithValue("@Code", sizeCode);
                            var sizeObj = getSizeCmd.ExecuteScalar();
                            if (sizeObj != null && sizeObj != DBNull.Value)
                            {
                                sizeId = Convert.ToInt32(sizeObj);
                            }
                        }

                        var updateSql = @"
UPDATE dbo.ProductVariants 
SET Stock = @Stock, UpdatedAt = GETDATE()
WHERE ProductId = @ProductId AND (@SizeId IS NULL AND SizeId IS NULL OR SizeId = @SizeId);

-- Update TotalStock and Stock in Products
UPDATE p
SET p.TotalStock = ISNULL((SELECT SUM(v.Stock) FROM dbo.ProductVariants v WHERE v.ProductId = p.Id), 0),
    p.Stock = ISNULL((SELECT SUM(v.Stock) FROM dbo.ProductVariants v WHERE v.ProductId = p.Id), 0)
FROM dbo.Products p
WHERE p.Id = @ProductId;";

                        var cmd = new SqlCommand(updateSql, cn, tx);
                        cmd.Parameters.AddWithValue("@ProductId", productId);
                        cmd.Parameters.AddWithValue("@SizeId", (object)sizeId ?? DBNull.Value);
                        cmd.Parameters.AddWithValue("@Stock", stock);
                        var rowsAffected = cmd.ExecuteNonQuery();

                        tx.Commit();
                        return rowsAffected > 0;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        public DataTable GetSaleOffProducts(bool includeInactive = false)
        {
            var sql = @"
SELECT p.Id,
       p.Name,
       p.Price,
       p.Category,
       ISNULL(p.SalePercent,0) AS SalePercent,
        p.SalePrice,
       p.SaleActive,
       p.SaleStart,
       p.SaleEnd,
       p.Image,
       p.Description,
       p.SaleDescription
FROM dbo.Products p
WHERE p.SaleActive = 1
  AND (p.SaleStart IS NULL OR p.SaleStart <= GETDATE())
  AND (p.SaleEnd IS NULL OR p.SaleEnd >= GETDATE())";
            if (includeInactive)
            {
                sql = @"
SELECT p.Id,
       p.Name,
       p.Price,
       p.Category,
       ISNULL(p.SalePercent,0) AS SalePercent,
       p.SalePrice,
       p.SaleActive,
       p.SaleStart,
       p.SaleEnd,
       p.Image,
       p.Description,
       p.SaleDescription
FROM dbo.Products p";
            }
            sql += " ORDER BY p.SaleActive DESC, p.SaleStart DESC, p.Id DESC;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public bool SetProductSale(int productId, decimal discountPercent, DateTime? startAt, DateTime? endAt, string description)
        {
            const string sql = @"
UPDATE dbo.Products
SET SalePercent = @Discount,
    SalePrice = CASE 
                    WHEN @Discount <= 0 THEN NULL
                    ELSE ROUND(Price * (100 - @Discount) / 100, 0)
                END,
    SaleActive = CASE WHEN @Discount > 0 THEN 1 ELSE 0 END,
    SaleStart = @StartAt,
    SaleEnd = @EndAt,
    SaleDescription = @SaleDescription
WHERE Id = @ProductId;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cmd.Parameters.AddWithValue("@Discount", discountPercent);
                cmd.Parameters.AddWithValue("@StartAt", (object)startAt ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@EndAt", (object)endAt ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@SaleDescription", (object)description ?? DBNull.Value);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool DisableProductSale(int productId)
        {
            const string sql = @"
UPDATE dbo.Products
SET SalePercent = NULL,
    SalePrice = NULL,
    SaleActive = 0,
    SaleStart = NULL,
    SaleEnd = NULL,
    SaleDescription = NULL
WHERE Id = @ProductId;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // Product Comments Management
        // =============================
        public DataTable GetProductComments(int productId)
        {
            const string sql = @"
SELECT c.Id, c.ProductId, c.UserId, c.UserName, c.UserAvatar, c.Rating, c.Comment, c.ImageUrl, c.MediaUrls, c.CreatedAt, c.UpdatedAt, c.Active,
       u.Avatar AS UserAvatarFromProfile
FROM dbo.ProductComments c
LEFT JOIN dbo.Users u ON c.UserId = u.Id
WHERE c.ProductId = @ProductId AND c.Active = 1
ORDER BY c.CreatedAt DESC";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public long AddProductComment(int productId, int? userId, string userName, string userAvatar, int rating, string comment, string mediaUrls)
        {
            const string sql = @"INSERT INTO dbo.ProductComments(ProductId, UserId, UserName, UserAvatar, Rating, Comment, ImageUrl, MediaUrls, CreatedAt, Active)
VALUES(@ProductId, @UserId, @UserName, @UserAvatar, @Rating, @Comment, @ImageUrl, @MediaUrls, GETDATE(), 1);
SELECT CAST(SCOPE_IDENTITY() AS BIGINT);";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cmd.Parameters.AddWithValue("@UserId", (object)userId ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@UserName", (object)userName ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@UserAvatar", (object)userAvatar ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Rating", rating);
                cmd.Parameters.AddWithValue("@Comment", comment);
                
                // Extract first image from mediaUrls JSON if available
                string imageUrl = null;
                if (!string.IsNullOrWhiteSpace(mediaUrls))
                {
                    try
                    {
                        var media = Json.Decode(mediaUrls);
                        if (media != null && media.images != null && media.images.Length > 0)
                        {
                            imageUrl = media.images[0];
                        }
                    }
                    catch { }
                }
                cmd.Parameters.AddWithValue("@ImageUrl", (object)imageUrl ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@MediaUrls", (object)mediaUrls ?? DBNull.Value);
                
                cn.Open();
                return (long)cmd.ExecuteScalar();
            }
        }

        public DataRow GetProductCommentById(long commentId)
        {
            const string sql = @"
SELECT Id, ProductId, UserId, UserName, UserAvatar, Rating, Comment, ImageUrl, MediaUrls, CreatedAt, UpdatedAt, Active
FROM dbo.ProductComments
WHERE Id = @CommentId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@CommentId", commentId);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t.Rows.Count > 0 ? t.Rows[0] : null;
            }
        }

        public bool UpdateProductComment(long commentId, int? userId, int rating, string comment, string mediaUrls)
        {
            const string sql = @"
UPDATE dbo.ProductComments
SET Rating = @Rating, Comment = @Comment, MediaUrls = @MediaUrls, UpdatedAt = GETDATE()
WHERE Id = @CommentId AND (@UserId IS NULL OR UserId = @UserId)";
            
            // Extract first image from mediaUrls JSON if available
            string imageUrl = null;
            if (!string.IsNullOrWhiteSpace(mediaUrls))
            {
                try
                {
                    var media = System.Web.Helpers.Json.Decode(mediaUrls);
                    if (media != null && media.images != null && media.images.Length > 0)
                    {
                        imageUrl = media.images[0];
                    }
                }
                catch { }
            }

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@CommentId", commentId);
                cmd.Parameters.AddWithValue("@UserId", (object)userId ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Rating", rating);
                cmd.Parameters.AddWithValue("@Comment", comment);
                cmd.Parameters.AddWithValue("@MediaUrls", (object)mediaUrls ?? DBNull.Value);
                
                // Also update ImageUrl if we extracted it
                if (!string.IsNullOrWhiteSpace(imageUrl))
                {
                    var updateImageSql = sql.Replace("MediaUrls = @MediaUrls", "MediaUrls = @MediaUrls, ImageUrl = @ImageUrl");
                    cmd.CommandText = updateImageSql;
                    cmd.Parameters.AddWithValue("@ImageUrl", imageUrl);
                }
                
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool DeleteProductComment(long commentId, int? userId)
        {
            const string sql = @"
UPDATE dbo.ProductComments
SET Active = 0
WHERE Id = @CommentId AND (@UserId IS NULL OR UserId = @UserId)";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@CommentId", commentId);
                cmd.Parameters.AddWithValue("@UserId", (object)userId ?? DBNull.Value);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool DeleteProductCommentForAdmin(long commentId)
        {
            // Admin có th? xóa b?t k? comment nào
            const string sql = @"
UPDATE dbo.ProductComments
SET Active = 0
WHERE Id = @CommentId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@CommentId", commentId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // Enhanced AddToCart with stock checking
        // =============================
        public (bool success, string message, int availableStock) AddToCart(int userId, int productId, int quantity, string size)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        // Get product category to determine if it uses variants
                        var getProductCmd = new SqlCommand("SELECT Category FROM dbo.Products WHERE Id = @ProductId", cn, tx);
                        getProductCmd.Parameters.AddWithValue("@ProductId", productId);
                        var categoryObj = getProductCmd.ExecuteScalar();
                        if (categoryObj == null || categoryObj == DBNull.Value)
                        {
                            tx.Rollback();
                            return (false, "Sản phẩm không tồn tại", 0);
                        }
                        var category = categoryObj.ToString().ToLowerInvariant();
                        bool isApparel = category == "ao" || category == "quan" || category == "vay";

                        int availableStock = 0;
                        if (isApparel && !string.IsNullOrWhiteSpace(size))
                        {
                            // Check variant stock
                            var getVariantCmd = new SqlCommand(@"
SELECT v.Stock 
FROM dbo.ProductVariants v
INNER JOIN dbo.Sizes s ON v.SizeId = s.Id
WHERE v.ProductId = @ProductId AND s.Code = @SizeCode", cn, tx);
                            getVariantCmd.Parameters.AddWithValue("@ProductId", productId);
                            getVariantCmd.Parameters.AddWithValue("@SizeCode", size);
                            var stockObj = getVariantCmd.ExecuteScalar();
                            availableStock = stockObj != null && stockObj != DBNull.Value ? Convert.ToInt32(stockObj) : 0;

                            if (availableStock < quantity)
                            {
                                tx.Rollback();
                                return (false, $"Chỉ còn {availableStock} sản phẩm size {size} trong kho", availableStock);
                            }

                            // Update variant stock
                            var updateVariantCmd = new SqlCommand(@"
UPDATE dbo.ProductVariants 
SET Stock = Stock - @Quantity, UpdatedAt = GETDATE()
FROM dbo.ProductVariants v
INNER JOIN dbo.Sizes s ON v.SizeId = s.Id
WHERE v.ProductId = @ProductId AND s.Code = @SizeCode AND v.Stock >= @Quantity", cn, tx);
                            updateVariantCmd.Parameters.AddWithValue("@ProductId", productId);
                            updateVariantCmd.Parameters.AddWithValue("@SizeCode", size);
                            updateVariantCmd.Parameters.AddWithValue("@Quantity", quantity);
                            if (updateVariantCmd.ExecuteNonQuery() == 0)
                            {
                                tx.Rollback();
                                return (false, $"Không đủ hàng size {size}", availableStock);
                            }
                        }
                        else
                        {
                            // Check product stock or variant without size
                            var getStockCmd = new SqlCommand(@"
SELECT COALESCE(SUM(v.Stock), p.Stock, 0) AS AvailableStock
FROM dbo.Products p
LEFT JOIN dbo.ProductVariants v ON v.ProductId = p.Id AND v.SizeId IS NULL
WHERE p.Id = @ProductId
GROUP BY p.Stock", cn, tx);
                            getStockCmd.Parameters.AddWithValue("@ProductId", productId);
                            var stockObj = getStockCmd.ExecuteScalar();
                            availableStock = stockObj != null && stockObj != DBNull.Value ? Convert.ToInt32(stockObj) : 0;

                            if (availableStock < quantity)
                            {
                                tx.Rollback();
                                return (false, $"Chỉ còn {availableStock} sản phẩm trong kho", availableStock);
                            }

                            // Update stock (prefer variant if exists, otherwise product)
                            var updateStockCmd = new SqlCommand(@"
IF EXISTS (SELECT 1 FROM dbo.ProductVariants WHERE ProductId = @ProductId AND SizeId IS NULL)
BEGIN
    UPDATE dbo.ProductVariants 
    SET Stock = Stock - @Quantity, UpdatedAt = GETDATE()
    WHERE ProductId = @ProductId AND SizeId IS NULL AND Stock >= @Quantity;
END
ELSE
BEGIN
    UPDATE dbo.Products 
    SET Stock = Stock - @Quantity
    WHERE Id = @ProductId AND Stock >= @Quantity;
END", cn, tx);
                            updateStockCmd.Parameters.AddWithValue("@ProductId", productId);
                            updateStockCmd.Parameters.AddWithValue("@Quantity", quantity);
                            if (updateStockCmd.ExecuteNonQuery() == 0)
                            {
                                tx.Rollback();
                                return (false, "Không đủ hàng", availableStock);
                            }
                        }

                        // Update TotalStock in Products
                        var updateTotalStockCmd = new SqlCommand(@"
UPDATE p
SET p.TotalStock = ISNULL((SELECT SUM(v.Stock) FROM dbo.ProductVariants v WHERE v.ProductId = p.Id), p.Stock)
FROM dbo.Products p
WHERE p.Id = @ProductId", cn, tx);
                        updateTotalStockCmd.Parameters.AddWithValue("@ProductId", productId);
                        updateTotalStockCmd.ExecuteNonQuery();

                        // Add to cart
                        var addToCartSql = @"
MERGE dbo.CartItems AS T
USING (SELECT @UserId AS UserId, @ProductId AS ProductId, @Size AS Size) AS S
ON (T.UserId=S.UserId AND T.ProductId=S.ProductId AND ISNULL(T.Size,'') = ISNULL(S.Size,''))
WHEN MATCHED THEN UPDATE SET Quantity = T.Quantity + @Quantity
WHEN NOT MATCHED THEN INSERT(UserId, ProductId, Quantity, Size) VALUES(@UserId, @ProductId, @Quantity, @Size);";
                        var addToCartCmd = new SqlCommand(addToCartSql, cn, tx);
                        addToCartCmd.Parameters.AddWithValue("@UserId", userId);
                        addToCartCmd.Parameters.AddWithValue("@ProductId", productId);
                        addToCartCmd.Parameters.AddWithValue("@Quantity", quantity);
                        addToCartCmd.Parameters.AddWithValue("@Size", (object)size ?? DBNull.Value);
                        addToCartCmd.ExecuteNonQuery();

                        tx.Commit();
                        return (true, "Đã thêm vào giỏ hàng", availableStock - quantity);
                    }
                    catch (Exception ex)
                    {
                        tx.Rollback();
                        return (false, "Lỗi: " + ex.Message, 0);
                    }
                }
            }
        }

        // =============================
        // Discount Codes
        // =============================

        public DataTable GetAllDiscountCodes()
        {
            const string sql = @"
SELECT Id,
       Code,
       DiscountType,
       DiscountValue,
       MinOrderAmount,
       MaxDiscountAmount,
       UsageLimit,
       UsedCount,
       StartAt,
       EndAt,
       Description,
       IsActive,
       CreatedAt,
       UpdatedAt
FROM dbo.DiscountCodes
ORDER BY IsActive DESC, CreatedAt DESC, Code;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public DataTable GetActiveDiscountCodes()
        {
            // Ðon gi?n hóa di?u ki?n: ch? c?n IsActive = 1.
            // (StartAt/EndAt và UsageLimit có th? x? lý sau n?u c?n).
            const string sql = @"
SELECT Id,
       Code,
       DiscountType,
       DiscountValue,
       MinOrderAmount,
       MaxDiscountAmount,
       UsageLimit,
       UsedCount,
       StartAt,
       EndAt,
       Description
FROM dbo.DiscountCodes
WHERE IsActive = 1
ORDER BY CreatedAt DESC, Code;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public DataRow GetActiveDiscountCodeByCode(string code)
        {
            // Normalize code to uppercase for comparison
            code = string.IsNullOrWhiteSpace(code) ? null : code.Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(code))
            {
                return null;
            }

            const string sql = @"
SELECT TOP 1 *
FROM dbo.DiscountCodes
WHERE UPPER(LTRIM(RTRIM(Code))) = @Code
  AND IsActive = 1
  AND (StartAt IS NULL OR StartAt <= GETDATE())
  AND (EndAt IS NULL OR EndAt >= GETDATE())
  AND (UsageLimit IS NULL OR UsedCount < UsageLimit);";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@Code", code);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t.Rows.Count > 0 ? t.Rows[0] : null;
            }
        }

        public int UpsertDiscountCode(
            string code,
            string discountType,
            decimal discountValue,
            decimal? minOrderAmount,
            decimal? maxDiscountAmount,
            int? usageLimit,
            DateTime? startAt,
            DateTime? endAt,
            string description)
        {
            // Normalize code to uppercase for consistency
            code = string.IsNullOrWhiteSpace(code) ? null : code.Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(code))
            {
                throw new ArgumentException("Code cannot be empty");
            }

            const string sql = @"
IF EXISTS (SELECT 1 FROM dbo.DiscountCodes WHERE UPPER(LTRIM(RTRIM(Code))) = @Code)
BEGIN
    UPDATE dbo.DiscountCodes
    SET DiscountType      = @DiscountType,
        DiscountValue     = @DiscountValue,
        MinOrderAmount    = @MinOrderAmount,
        MaxDiscountAmount = @MaxDiscountAmount,
        UsageLimit        = @UsageLimit,
        StartAt           = @StartAt,
        EndAt             = @EndAt,
        Description       = @Description,
        IsActive          = 1,
        UpdatedAt         = SYSUTCDATETIME()
    WHERE UPPER(LTRIM(RTRIM(Code))) = @Code;

    SELECT Id FROM dbo.DiscountCodes WHERE UPPER(LTRIM(RTRIM(Code))) = @Code;
END
ELSE
BEGIN
    INSERT INTO dbo.DiscountCodes
    (
        Code,
        DiscountType,
        DiscountValue,
        MinOrderAmount,
        MaxDiscountAmount,
        UsageLimit,
        StartAt,
        EndAt,
        Description,
        IsActive,
        CreatedAt,
        UpdatedAt
    )
    VALUES
    (
        @Code,
        @DiscountType,
        @DiscountValue,
        @MinOrderAmount,
        @MaxDiscountAmount,
        @UsageLimit,
        @StartAt,
        @EndAt,
        @Description,
        1,
        SYSUTCDATETIME(),
        SYSUTCDATETIME()
    );

    SELECT CAST(SCOPE_IDENTITY() AS INT);
END";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Code", (object)code?.Trim().ToUpperInvariant() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@DiscountType", (object)discountType ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@DiscountValue", discountValue);
                cmd.Parameters.AddWithValue("@MinOrderAmount", (object)minOrderAmount ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@MaxDiscountAmount", (object)maxDiscountAmount ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@UsageLimit", (object)usageLimit ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@StartAt", (object)startAt ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@EndAt", (object)endAt ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@Description", (object)description ?? DBNull.Value);

                cn.Open();
                var result = cmd.ExecuteScalar();
                return Convert.ToInt32(result);
            }
        }

        public bool SetDiscountCodeActive(int id, bool isActive)
        {
            const string sql = @"
UPDATE dbo.DiscountCodes
SET IsActive = @IsActive,
    UpdatedAt = SYSUTCDATETIME()
WHERE Id = @Id;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Id", id);
                cmd.Parameters.AddWithValue("@IsActive", isActive);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool DeleteDiscountCode(int id)
        {
            const string sql = "DELETE FROM dbo.DiscountCodes WHERE Id = @Id;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Id", id);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool IncrementDiscountUsage(string code)
        {
            const string sql = @"
UPDATE dbo.DiscountCodes
SET UsedCount = UsedCount + 1,
    UpdatedAt = SYSUTCDATETIME()
WHERE Code = @Code;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Code", (object)code?.Trim().ToUpperInvariant() ?? DBNull.Value);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // Password Reset
        // =============================
        public string GeneratePasswordResetToken(string email)
        {
            var user = FindByUserNameOrEmail(email);
            if (user == null || !user.IsActive)
            {
                return null; // Don't reveal if user exists
            }

            // Generate secure token
            var token = Guid.NewGuid().ToString("N") + DateTime.UtcNow.Ticks.ToString("X");
            var expiry = DateTime.UtcNow.AddHours(24); // Token valid for 24 hours

            const string sql = @"UPDATE dbo.Users 
                                 SET PasswordResetToken = @Token, 
                                     PasswordResetExpiry = @Expiry 
                                 WHERE Email = @Email";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Token", token);
                cmd.Parameters.AddWithValue("@Expiry", expiry);
                cmd.Parameters.AddWithValue("@Email", email);
                cn.Open();
                cmd.ExecuteNonQuery();
            }

            return token;
        }

        public UserRecord ValidatePasswordResetToken(string token)
        {
            if (string.IsNullOrWhiteSpace(token)) return null;

            const string sql = @"SELECT TOP 1 Id, UserName, Email, FullName, Avatar, PasswordHash, PasswordSalt, IsActive, Role,
                                        ISNULL(CanManageOrders,0) AS CanManageOrders,
                                        ISNULL(CanManageInventory,0) AS CanManageInventory,
                                        ISNULL(CanManageSaleOff,0) AS CanManageSaleOff,
                                        ISNULL(CanViewRevenue,0) AS CanViewRevenue
                                 FROM dbo.Users 
                                 WHERE PasswordResetToken = @Token 
                                   AND PasswordResetExpiry > GETUTCDATE()";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Token", token);
                cn.Open();
                using (var r = cmd.ExecuteReader())
                {
                    if (!r.Read()) return null;
                    return new UserRecord
                    {
                        Id = r.GetInt32(0),
                        UserName = r.GetString(1),
                        Email = r.GetString(2),
                        FullName = r.IsDBNull(3) ? null : r.GetString(3),
                        Avatar = r.IsDBNull(4) ? DefaultAvatarPath : r.GetString(4),
                        PasswordHash = (byte[])r[5],
                        PasswordSalt = (byte[])r[6],
                        IsActive = r.GetBoolean(7),
                        Role = r.IsDBNull(8) ? "Customer" : r.GetString(8),
                        CanManageOrders = !r.IsDBNull(9) && r.GetBoolean(9),
                        CanManageInventory = !r.IsDBNull(10) && r.GetBoolean(10),
                        CanManageSaleOff = !r.IsDBNull(11) && r.GetBoolean(11),
                        CanViewRevenue = !r.IsDBNull(12) && r.GetBoolean(12)
                    };
                }
            }
        }

        public bool ResetPassword(string token, byte[] newHash, byte[] newSalt)
        {
            if (string.IsNullOrWhiteSpace(token)) return false;

            const string sql = @"UPDATE dbo.Users 
                                 SET PasswordHash = @Hash, 
                                     PasswordSalt = @Salt,
                                     PasswordResetToken = NULL,
                                     PasswordResetExpiry = NULL
                                 WHERE PasswordResetToken = @Token 
                                   AND PasswordResetExpiry > GETUTCDATE()";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.Add("@Hash", SqlDbType.VarBinary, newHash.Length).Value = newHash;
                cmd.Parameters.Add("@Salt", SqlDbType.VarBinary, newSalt.Length).Value = newSalt;
                cmd.Parameters.AddWithValue("@Token", token);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // User Management - Set Active Status
        // =============================
        public bool SetUserActive(int userId, bool isActive)
        {
            const string sql = @"
UPDATE dbo.Users
SET IsActive = @IsActive
WHERE Id = @UserId;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                cmd.Parameters.AddWithValue("@IsActive", isActive);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        // =============================
        // Shipper Management
        // =============================
        public DataTable GetAllShippers()
        {
            const string sql = @"
SELECT Id, UserName, Email, FullName, Phone, Address, CreatedAt, IsActive
FROM dbo.Users
WHERE Role = N'Shipper'
ORDER BY CreatedAt DESC;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public DataTable GetShipperAreas(int shipperId)
        {
            const string sql = @"
SELECT Id, ShipperId, AreaName, AreaCode, IsActive, CreatedAt, UpdatedAt
FROM dbo.ShipperAreas
WHERE ShipperId = @ShipperId AND IsActive = 1
ORDER BY AreaName;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@ShipperId", shipperId);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public bool UpsertShipperArea(int shipperId, string areaName, string areaCode = null)
        {
            const string sql = @"
IF EXISTS (SELECT 1 FROM dbo.ShipperAreas WHERE ShipperId = @ShipperId AND AreaName = @AreaName)
BEGIN
    UPDATE dbo.ShipperAreas
    SET AreaCode = @AreaCode, IsActive = 1, UpdatedAt = GETDATE()
    WHERE ShipperId = @ShipperId AND AreaName = @AreaName;
    SELECT Id FROM dbo.ShipperAreas WHERE ShipperId = @ShipperId AND AreaName = @AreaName;
END
ELSE
BEGIN
    INSERT INTO dbo.ShipperAreas(ShipperId, AreaName, AreaCode, IsActive, CreatedAt, UpdatedAt)
    VALUES(@ShipperId, @AreaName, @AreaCode, 1, GETDATE(), GETDATE());
    SELECT CAST(SCOPE_IDENTITY() AS INT);
END";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ShipperId", shipperId);
                cmd.Parameters.AddWithValue("@AreaName", areaName);
                cmd.Parameters.AddWithValue("@AreaCode", (object)areaCode ?? DBNull.Value);
                cn.Open();
                var result = cmd.ExecuteScalar();
                return result != null && result != DBNull.Value;
            }
        }

        // =============================
        // Order Status Management (Shipper)
        // =============================
        public bool PackOrder(long orderId, int adminId)
        {
            // Dùng dynamic SQL để an toàn nếu cột DeliveryStatus/PackedAt chưa có
            const string sql = @"
IF COL_LENGTH('dbo.Orders','DeliveryStatus') IS NOT NULL AND COL_LENGTH('dbo.Orders','PackedAt') IS NOT NULL
BEGIN
    UPDATE dbo.Orders
    SET DeliveryStatus = N'Đã lên đơn', PackedAt = GETDATE()
    WHERE Id = @OrderId AND Status = N'Approved';
END
ELSE
BEGIN
    -- fallback: chỉ check status
    SELECT 1 WHERE EXISTS(SELECT 1 FROM dbo.Orders WHERE Id = @OrderId AND Status = N'Approved');
END";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cn.Open();
                cmd.ExecuteNonQuery();
                // Check if order exists and is Approved
                var checkCmd = new SqlCommand("SELECT COUNT(1) FROM dbo.Orders WHERE Id=@Id AND Status=N'Approved'", cn);
                checkCmd.Parameters.AddWithValue("@Id", orderId);
                return Convert.ToInt32(checkCmd.ExecuteScalar()) > 0;
            }
        }

        public bool AssignOrderToShipper(long orderId, int shipperId, int adminId)
        {
            const string sql = @"
IF COL_LENGTH('dbo.Orders','ShipperId') IS NOT NULL
BEGIN
    UPDATE dbo.Orders
    SET ShipperId = @ShipperId
    WHERE Id = @OrderId AND Status = N'Approved';
END
IF COL_LENGTH('dbo.Orders','DeliveryStatus') IS NOT NULL AND COL_LENGTH('dbo.Orders','AssignedAt') IS NOT NULL
BEGIN
    UPDATE dbo.Orders
    SET DeliveryStatus = N'Đã giao cho shipper', AssignedAt = GETDATE()
    WHERE Id = @OrderId;
END";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cmd.Parameters.AddWithValue("@ShipperId", shipperId);
                cn.Open();
                cmd.ExecuteNonQuery();
                // Verify
                var checkCmd = new SqlCommand("SELECT COUNT(1) FROM dbo.Orders WHERE Id=@Id AND Status=N'Approved'", cn);
                checkCmd.Parameters.AddWithValue("@Id", orderId);
                return Convert.ToInt32(checkCmd.ExecuteScalar()) > 0;
            }
        }

        public bool RejectOrderByShipper(long orderId, int shipperId, string reason)
        {
            const string sql = @"
UPDATE dbo.Orders
SET DeliveryStatus = N'Shipper từ chối',
    RejectionReason = @Reason,
    ShipperId = NULL,
    AssignedAt = NULL
WHERE Id = @OrderId AND ShipperId = @ShipperId AND DeliveryStatus = N'Đã giao cho shipper';";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cmd.Parameters.AddWithValue("@ShipperId", shipperId);
                cmd.Parameters.AddWithValue("@Reason", (object)reason ?? DBNull.Value);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public bool CompleteDelivery(long orderId, int shipperId, string deliveryProofUrl)
        {
            using (var cn = new SqlConnection(_conn))
            {
                cn.Open();
                using (var tx = cn.BeginTransaction())
                {
                    try
                    {
                        // Get order info to check payment method
                        var getOrderCmd = new SqlCommand(@"
SELECT PaymentMethod, RevenueAdded
FROM dbo.Orders
WHERE Id = @OrderId AND ShipperId = @ShipperId", cn, tx);
                        getOrderCmd.Parameters.AddWithValue("@OrderId", orderId);
                        getOrderCmd.Parameters.AddWithValue("@ShipperId", shipperId);
                        string paymentMethod = null;
                        bool revenueAdded = false;
                        using (var reader = getOrderCmd.ExecuteReader())
                        {
                            if (reader.Read())
                            {
                                paymentMethod = reader["PaymentMethod"]?.ToString();
                                revenueAdded = reader["RevenueAdded"] != DBNull.Value && Convert.ToBoolean(reader["RevenueAdded"]);
                            }
                            else
                            {
                                tx.Rollback();
                                return false;
                            }
                        }

                        // Update delivery status
                        var updateCmd = new SqlCommand(@"
UPDATE dbo.Orders
SET DeliveryStatus = N'Đã giao thành công',
    DeliveredAt = GETDATE(),
    DeliveryProofUrl = @ProofUrl
WHERE Id = @OrderId AND ShipperId = @ShipperId", cn, tx);
                        updateCmd.Parameters.AddWithValue("@OrderId", orderId);
                        updateCmd.Parameters.AddWithValue("@ShipperId", shipperId);
                        updateCmd.Parameters.AddWithValue("@ProofUrl", (object)deliveryProofUrl ?? DBNull.Value);
                        updateCmd.ExecuteNonQuery();

                        // If COD and not yet added to revenue, add it now
                        bool isCOD = !string.IsNullOrWhiteSpace(paymentMethod) && 
                                    (paymentMethod.Equals("COD", StringComparison.OrdinalIgnoreCase) || 
                                     paymentMethod.Equals("cash_on_delivery", StringComparison.OrdinalIgnoreCase));
                        
                        if (isCOD && !revenueAdded)
                        {
                            var updateRevenueCmd = new SqlCommand(@"
UPDATE dbo.Orders
SET RevenueAdded = 1
WHERE Id = @OrderId", cn, tx);
                            updateRevenueCmd.Parameters.AddWithValue("@OrderId", orderId);
                            updateRevenueCmd.ExecuteNonQuery();
                        }

                        tx.Commit();
                        return true;
                    }
                    catch
                    {
                        tx.Rollback();
                        return false;
                    }
                }
            }
        }

        public bool AcceptOrderByShipper(long orderId, int shipperId)
        {
            const string sql = @"
UPDATE dbo.Orders
SET DeliveryStatus = N'Đang giao',
    AssignedAt = GETDATE()
WHERE Id = @OrderId
  AND ShipperId = @ShipperId
  AND DeliveryStatus IN (N'Đã giao cho shipper', N'Đã lên đơn')";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cmd.Parameters.AddWithValue("@ShipperId", shipperId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }

        public DataTable GetOrdersForShipper(int shipperId, string status = null)
        {
            // Safe query: cột DeliveryStatus/ShipperId có thể chưa tồn tại
            var sql = @"
WITH X AS (
    SELECT o.Id,
           ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
    FROM dbo.Orders o
    LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
    GROUP BY o.Id
)
SELECT o.Id, o.OrderNumber,
       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) AS CustomerName,
       o.CustomerPhone, o.CustomerAddress,
       o.PaymentMethod,
       CASE WHEN o.Total IS NULL OR o.Total = 0 
            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
            ELSE o.Total END AS TotalAmount,
       CASE WHEN COL_LENGTH('dbo.Orders','DeliveryStatus') IS NOT NULL THEN o.DeliveryStatus ELSE NULL END AS DeliveryStatus,
       CASE WHEN COL_LENGTH('dbo.Orders','PackedAt') IS NOT NULL THEN o.PackedAt ELSE NULL END AS PackedAt,
       CASE WHEN COL_LENGTH('dbo.Orders','AssignedAt') IS NOT NULL THEN o.AssignedAt ELSE NULL END AS AssignedAt,
       CASE WHEN COL_LENGTH('dbo.Orders','DeliveredAt') IS NOT NULL THEN o.DeliveredAt ELSE NULL END AS DeliveredAt,
       CASE WHEN COL_LENGTH('dbo.Orders','RejectionReason') IS NOT NULL THEN o.RejectionReason ELSE NULL END AS RejectionReason,
       CASE WHEN COL_LENGTH('dbo.Orders','DeliveryProofUrl') IS NOT NULL THEN o.DeliveryProofUrl ELSE NULL END AS DeliveryProofUrl,
       CASE WHEN COL_LENGTH('dbo.Orders','RevenueAdded') IS NOT NULL THEN o.RevenueAdded ELSE NULL END AS RevenueAdded,
       o.CreatedAt
FROM dbo.Orders o
LEFT JOIN X x ON x.Id = o.Id
LEFT JOIN dbo.Users u ON o.UserId = u.Id
WHERE CASE WHEN COL_LENGTH('dbo.Orders','ShipperId') IS NOT NULL THEN o.ShipperId ELSE NULL END = @ShipperId";

            // Lọc theo DeliveryStatus nếu có
            if (!string.IsNullOrWhiteSpace(status))
            {
                sql += " AND CASE WHEN COL_LENGTH('dbo.Orders','DeliveryStatus') IS NOT NULL THEN o.DeliveryStatus ELSE NULL END = @Status";
            }

            sql += " ORDER BY o.CreatedAt DESC;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@ShipperId", shipperId);
                if (!string.IsNullOrWhiteSpace(status))
                    cmd.Parameters.AddWithValue("@Status", status);
                using (var da = new SqlDataAdapter(cmd))
                {
                    var t = new DataTable();
                    cn.Open();
                    da.Fill(t);
                    return t;
                }
            }
        }

        public DataTable GetOrdersReadyForPacking()
        {
            // Safe query: DeliveryStatus/PackedAt có thể chưa tồn tại
            const string sql = @"
WITH X AS (
    SELECT o.Id,
           ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
    FROM dbo.Orders o
    LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
    GROUP BY o.Id
)
SELECT o.Id, o.OrderNumber,
       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) AS CustomerName,
       o.CustomerPhone, o.CustomerAddress,
       o.PaymentMethod,
       CASE WHEN o.Total IS NULL OR o.Total = 0 
            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
            ELSE o.Total END AS TotalAmount,
       CASE WHEN COL_LENGTH('dbo.Orders','DeliveryStatus') IS NOT NULL THEN o.DeliveryStatus ELSE NULL END AS DeliveryStatus,
       o.CreatedAt, o.ApprovedAt
FROM dbo.Orders o
LEFT JOIN X x ON x.Id = o.Id
LEFT JOIN dbo.Users u ON o.UserId = u.Id
WHERE o.Status = N'Approved'
ORDER BY o.ApprovedAt DESC, o.CreatedAt DESC;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        public DataTable GetOrdersReadyForAssignment()
        {
            const string sql = @"
WITH X AS (
    SELECT o.Id,
           ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
    FROM dbo.Orders o
    LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
    GROUP BY o.Id
)
SELECT o.Id, o.OrderNumber,
       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) AS CustomerName,
       o.CustomerPhone, o.CustomerAddress,
       o.PaymentMethod,
       CASE WHEN o.Total IS NULL OR o.Total = 0 
            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
            ELSE o.Total END AS TotalAmount,
       o.DeliveryStatus, o.PackedAt
FROM dbo.Orders o
LEFT JOIN X x ON x.Id = o.Id
LEFT JOIN dbo.Users u ON o.UserId = u.Id
WHERE o.Status = N'Approved' 
  AND o.DeliveryStatus = N'Đã lên đơn'
  AND (o.ShipperId IS NULL OR o.DeliveryStatus = N'Shipper từ chối')
ORDER BY o.PackedAt DESC;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t;
            }
        }

        // Update GetOrderInfo to include new fields
        public DataRow GetOrderInfo(long orderId)
        {
            const string sql = @"
                WITH X AS (
                  SELECT oi.OrderId,
                         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
                  FROM dbo.OrderItems oi
                  WHERE oi.OrderId = @OrderId
                  GROUP BY oi.OrderId
                )
                SELECT o.Id, o.OrderNumber, 
                       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) as CustomerName, 
                       o.CustomerPhone as CustomerPhone, 
                       ISNULL(o.CustomerAddress, 'Chua c?p nh?t') as CustomerAddress,
                       o.PaymentMethod,
                       CASE WHEN o.Total IS NULL OR o.Total = 0 
                            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                            ELSE o.Total END AS TotalAmount,
                       o.Status, 
                       ISNULL(o.VoucherCode, '') as VoucherCode, 
                       ISNULL(o.DiscountAmount, 0) as DiscountAmount, 
                       ISNULL(o.ShippingFee, 0) as ShippingFee, 
                       o.CreatedAt, o.ApprovedAt, ISNULL(o.Notes, '') as Notes,
                       u.UserName, u.Email as CustomerEmail,
                       o.PaymentStatus, o.PaymentIntentId, o.PaymentProvider,
                       o.DeliveryStatus, o.ShipperId, o.PackedAt, o.AssignedAt, o.DeliveredAt,
                       o.DeliveryProofUrl, o.RejectionReason, o.RevenueAdded
                FROM dbo.Orders o
                LEFT JOIN X x ON x.OrderId = o.Id
                LEFT JOIN dbo.Users u ON o.UserId = u.Id
                WHERE o.Id = @OrderId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                return t.Rows.Count > 0 ? t.Rows[0] : null;
            }
        }

        // Update UpdateOrderStatus to handle revenue for bank transfer
        public bool UpdateOrderStatus(long orderId, string status, int adminId, string notes = null)
        {
            // Dùng Dynamic SQL để xử lý an toàn các cột có thể chưa tồn tại (DeliveryStatus, RevenueAdded)
            const string sql = @"
DECLARE @prevStatus NVARCHAR(50);
DECLARE @paymentMethod NVARCHAR(50);
SELECT @prevStatus = Status, @paymentMethod = PaymentMethod 
FROM dbo.Orders WHERE Id = @OrderId;

-- Luôn update các cột cơ bản
UPDATE dbo.Orders 
SET Status = @Status, 
    ApprovedAt = CASE WHEN @Status = N'Approved' THEN GETDATE() ELSE ApprovedAt END,
    ApprovedBy = CASE WHEN @Status = N'Approved' THEN @AdminId ELSE ApprovedBy END,
    Notes = @Notes
WHERE Id = @OrderId;

-- Thêm DeliveryStatus nếu cột tồn tại
IF COL_LENGTH('dbo.Orders', 'DeliveryStatus') IS NOT NULL
BEGIN
    UPDATE dbo.Orders 
    SET DeliveryStatus = CASE 
        WHEN @Status = N'Pending'  THEN N'Chờ duyệt'
        WHEN @Status = N'Approved' THEN N'Đã duyệt'
        WHEN @Status = N'Rejected' THEN N'Đã từ chối'
        ELSE DeliveryStatus
    END
    WHERE Id = @OrderId;
END

-- Thêm RevenueAdded nếu cột tồn tại
IF COL_LENGTH('dbo.Orders', 'RevenueAdded') IS NOT NULL
BEGIN
    UPDATE dbo.Orders 
    SET RevenueAdded = CASE 
        WHEN @Status = N'Approved' 
         AND (@paymentMethod = N'bank' OR @paymentMethod = N'BANK_TRANSFER')
         AND (RevenueAdded IS NULL OR RevenueAdded = 0)
        THEN 1
        ELSE RevenueAdded
    END
    WHERE Id = @OrderId;
END

IF (@Status = N'Approved' AND ISNULL(@prevStatus,'') <> N'Approved')
BEGIN
    -- Giảm tồn kho theo size trong ProductVariants
    UPDATE pv
    SET pv.Stock = CASE WHEN pv.Stock - oi.Quantity >= 0 THEN pv.Stock - oi.Quantity ELSE 0 END,
        pv.UpdatedAt = GETDATE()
    FROM dbo.ProductVariants pv
    JOIN dbo.OrderItems oi ON oi.ProductId = pv.ProductId
    JOIN dbo.Sizes s ON s.Code = oi.Size AND s.Id = pv.SizeId
    WHERE oi.OrderId = @OrderId;
    
    -- Cập nhật tổng stock trong Products (tổng của tất cả variants)
    UPDATE p
    SET p.Stock = ISNULL((SELECT SUM(pv.Stock) FROM dbo.ProductVariants pv WHERE pv.ProductId = p.Id), 0)
    FROM dbo.Products p
    WHERE p.Id IN (SELECT DISTINCT oi.ProductId FROM dbo.OrderItems oi WHERE oi.OrderId = @OrderId);
END";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@OrderId", orderId);
                cmd.Parameters.AddWithValue("@Status", status);
                cmd.Parameters.AddWithValue("@AdminId", adminId);
                cmd.Parameters.AddWithValue("@Notes", notes ?? (object)DBNull.Value);
                cn.Open();
                var affected = cmd.ExecuteNonQuery() > 0;
                // L?y thông tin d? g?i mail n?u v?a approved
                if (affected && string.Equals(status, "Approved", StringComparison.OrdinalIgnoreCase))
                {
                    try
                    {
                        // L?y email + order number
                        var infoCmd = new SqlCommand(@"SELECT o.OrderNumber, u.Email, o.DeliveryStatus
FROM dbo.Orders o LEFT JOIN dbo.Users u ON o.UserId = u.Id WHERE o.Id=@OrderId", cn);
                        infoCmd.Parameters.AddWithValue("@OrderId", orderId);
                        using (var r = infoCmd.ExecuteReader())
                        {
                            if (r.Read())
                            {
                                var orderNumber = r[0] as string ?? orderId.ToString();
                                var email = r.IsDBNull(1) ? null : r.GetString(1);
                                var deliveryStatus = r.IsDBNull(2) ? null : r.GetString(2);
                                if (!string.IsNullOrWhiteSpace(email))
                                {
                                    var subject = $"4EVER - Đơn hàng {orderNumber}";
                                    var body = $"Đơn hàng {orderNumber} của bạn đã được duyệt. Trạng thái: {deliveryStatus ?? "Đã duyệt"}";
                                    Utils.EmailService.Send(email, subject, body);
                                }
                            }
                        }
                    }
                    catch { /* ignore email errors */ }
                }
                return affected;
            }
        }

        // Update GetAllOrders to include DeliveryStatus
        public DataTable GetAllOrders()
        {
            const string sqlFull = @"
                WITH X AS (
                  SELECT o.Id,
                         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
                  FROM dbo.Orders o
                  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
                  GROUP BY o.Id
                )
                SELECT o.Id, o.OrderNumber, 
                       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) as CustomerName, 
                       o.CustomerPhone as CustomerPhone, 
                       ISNULL(o.CustomerAddress, '') as CustomerAddress,
                       ISNULL(o.PaymentMethod, 'COD') as PaymentMethod,
                       CASE WHEN o.Total IS NULL OR o.Total = 0 
                            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                            ELSE o.Total END AS Total,
                       ISNULL(o.Status, 'Pending') as Status, 
                       ISNULL(o.VoucherCode, '') as VoucherCode, 
                       ISNULL(o.DiscountAmount, 0) as DiscountAmount, 
                       ISNULL(o.ShippingFee, 0) as ShippingFee, 
                       o.CreatedAt, o.ApprovedAt, ISNULL(o.Notes, '') as Notes,
                       u.UserName, u.Email as CustomerEmail,
                       o.PaymentStatus, o.PaymentIntentId, o.PaymentProvider,
                       o.DeliveryStatus, o.ShipperId, o.PackedAt, o.AssignedAt, o.DeliveredAt
                FROM dbo.Orders o
                LEFT JOIN X x ON x.Id = o.Id
                LEFT JOIN dbo.Users u ON o.UserId = u.Id
                ORDER BY o.CreatedAt DESC";

            const string sqlBasic = @"
                WITH X AS (
                  SELECT o.Id,
                         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
                  FROM dbo.Orders o
                  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
                  GROUP BY o.Id
                )
                SELECT o.Id, o.OrderNumber, 
                       ISNULL(o.CustomerName, ISNULL(u.FullName, u.UserName)) as CustomerName, 
                       ISNULL(o.CustomerPhone, '') as CustomerPhone, 
                       ISNULL(o.CustomerAddress, '') as CustomerAddress,
                       ISNULL(o.PaymentMethod, 'COD') as PaymentMethod,
                       CASE WHEN o.Total IS NULL OR o.Total = 0 
                            THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                            ELSE o.Total END AS Total,
                       ISNULL(o.Status, 'Pending') as Status, 
                       ISNULL(o.VoucherCode, '') as VoucherCode, 
                       ISNULL(o.DiscountAmount, 0) as DiscountAmount, 
                       ISNULL(o.ShippingFee, 0) as ShippingFee, 
                       o.CreatedAt, o.ApprovedAt, ISNULL(o.Notes, '') as Notes,
                       u.UserName, u.Email as CustomerEmail,
                       o.PaymentStatus, o.PaymentIntentId, o.PaymentProvider
                FROM dbo.Orders o
                LEFT JOIN X x ON x.Id = o.Id
                LEFT JOIN dbo.Users u ON o.UserId = u.Id
                ORDER BY o.CreatedAt DESC";

            // Try full query first (includes DeliveryStatus etc.), fallback to basic if columns missing
            try
            {
                using (var cn = new SqlConnection(_conn))
                using (var cmd = new SqlCommand(sqlFull, cn))
                using (var da = new SqlDataAdapter(cmd))
                {
                    var t = new DataTable();
                    cn.Open();
                    da.Fill(t);
                    return t;
                }
            }
            catch
            {
                using (var cn = new SqlConnection(_conn))
                using (var cmd = new SqlCommand(sqlBasic, cn))
                using (var da = new SqlDataAdapter(cmd))
                {
                    var t = new DataTable();
                    cn.Open();
                    da.Fill(t);
                    return t;
                }
            }
        }

        // Update GetOrders to include DeliveryStatus
        public DataTable GetOrders(int userId)
        {
            const string sql = @"
;WITH Items AS (
    SELECT o.Id,
           SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price * oi.Quantity))) AS ItemsTotal
    FROM dbo.Orders o
    LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
    GROUP BY o.Id
)
SELECT  o.Id,
        o.OrderNumber,
        CASE 
            WHEN o.Total IS NULL OR o.Total = 0 
                THEN ISNULL(x.ItemsTotal, 0) + ISNULL(o.ShippingFee, 0) - ISNULL(o.DiscountAmount, 0)
            ELSE o.Total
        END AS Total,
        ISNULL(x.ItemsTotal, 0)    AS ItemsTotal,
        ISNULL(o.ShippingFee, 0)   AS ShippingFee,
        ISNULL(o.DiscountAmount,0) AS DiscountAmount,
        o.Status,
        o.PaymentMethod,
        o.CreatedAt,
        o.DeliveryStatus,
        o.PackedAt,
        o.AssignedAt,
        o.DeliveredAt
FROM dbo.Orders o
LEFT JOIN Items x ON x.Id = o.Id
WHERE o.UserId = @UserId
ORDER BY o.Id DESC;";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                cmd.Parameters.AddWithValue("@UserId", userId);
                var t = new DataTable();
                da.Fill(t);
                return t;
            }
        }

        // Update GetRevenueSummary to use RevenueAdded flag
        public (decimal total, decimal month, decimal today) GetRevenueSummary()
        {
            const string sql = @"
WITH X AS (
  SELECT o.Id,
         ISNULL(SUM(COALESCE(oi.TotalPrice, COALESCE(oi.LineTotal, oi.Price*oi.Quantity))),0) AS ItemsTotal
  FROM dbo.Orders o
  LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.Id
  GROUP BY o.Id
)
SELECT 
  TotalAmount = SUM(CASE WHEN o.RevenueAdded = 1 
                         THEN CASE WHEN o.Total IS NULL OR o.Total = 0 
                                   THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                                   ELSE o.Total END 
                         ELSE 0 END),
  MonthAmount = SUM(CASE WHEN o.RevenueAdded = 1 
                          AND YEAR(o.CreatedAt) = YEAR(GETDATE()) 
                          AND MONTH(o.CreatedAt) = MONTH(GETDATE())
                         THEN CASE WHEN o.Total IS NULL OR o.Total = 0 
                                   THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                                   ELSE o.Total END 
                         ELSE 0 END),
  TodayAmount = SUM(CASE WHEN o.RevenueAdded = 1 
                          AND CAST(o.CreatedAt AS date) = CAST(GETDATE() AS date)
                         THEN CASE WHEN o.Total IS NULL OR o.Total = 0 
                                   THEN (ISNULL(x.ItemsTotal,0) + ISNULL(o.ShippingFee,0) - ISNULL(o.DiscountAmount,0))
                                   ELSE o.Total END 
                         ELSE 0 END)
FROM dbo.Orders o
LEFT JOIN X x ON x.Id = o.Id;";

            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            using (var da = new SqlDataAdapter(cmd))
            {
                var t = new DataTable();
                cn.Open();
                da.Fill(t);
                if (t.Rows.Count == 0)
                {
                    return (0m, 0m, 0m);
                }
                var row = t.Rows[0];
                decimal total = row.IsNull(0) ? 0m : Convert.ToDecimal(row[0]);
                decimal month = row.IsNull(1) ? 0m : Convert.ToDecimal(row[1]);
                decimal today = row.IsNull(2) ? 0m : Convert.ToDecimal(row[2]);
                return (total, month, today);
            }
        }

        public bool UpdateProductName(int productId, string newName)
        {
            const string sql = "UPDATE dbo.Products SET Name = @Name WHERE Id = @ProductId";
            using (var cn = new SqlConnection(_conn))
            using (var cmd = new SqlCommand(sql, cn))
            {
                cmd.Parameters.AddWithValue("@Name", newName);
                cmd.Parameters.AddWithValue("@ProductId", productId);
                cn.Open();
                return cmd.ExecuteNonQuery() > 0;
            }
        }
    }
}
