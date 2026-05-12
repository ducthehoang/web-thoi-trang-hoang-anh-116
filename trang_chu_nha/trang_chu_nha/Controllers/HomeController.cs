using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Data; // for DataRow
using System.Web;
using System.Web.Mvc;
using System.Dynamic;
using trang_chu_nha.Data;
using trang_chu_nha.Utils;

namespace trang_chu_nha.Controllers
{
    public class HomeController : BaseController
    {
        private readonly UserRepository _users = new UserRepository();
        private const string DefaultAvatarPath = "/Content/image/user.jpg";
        public ActionResult Index()
        {
            return View();
        }

        // GET: /Home/DangKy
        [HttpGet]
        public ActionResult DangKy()
        {
            return View();
        }

        // POST: /Home/DangKy
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult DangKy(
            string userName,
            string lastName,
            string firstName,
            string gender,
            string birthDate,
            string email,
            string phone,
            string address,
            string password,
            string confirmPassword)
        {
            if (string.IsNullOrWhiteSpace(userName) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password) ||
                string.IsNullOrWhiteSpace(firstName) || string.IsNullOrWhiteSpace(lastName) ||
                string.IsNullOrWhiteSpace(phone) || string.IsNullOrWhiteSpace(address))
            {
                ViewBag.ErrorMessage = "Vui lòng nhập đầy đủ thông tin";
                return View();
            }

            var normalizedPhone = new string((phone ?? string.Empty).Where(char.IsDigit).ToArray());
            if (normalizedPhone.Length != 10)
            {
                ViewBag.ErrorMessage = "Số điện thoại phải gồm chính xác 10 chữ số.";
                return View();
            }

            if (string.IsNullOrWhiteSpace(confirmPassword))
            {
                ViewBag.ErrorMessage = "Vui lòng xác nhận mật khẩu";
                return View();
            }

            if (password != confirmPassword)
            {
                ViewBag.ErrorMessage = "Mật khẩu xác nhận không khớp";
                return View();
            }

            if (password.Length < 6)
            {
                ViewBag.ErrorMessage = "Mật khẩu phải có ít nhất 6 ký tự";
                return View();
            }

            if (_users.ExistsByUserNameOrEmail(userName.Trim(), email.Trim()))
            {
                ViewBag.ErrorMessage = "Tên đăng nhập hoặc email đã tồn tại";
                return View();
            }

            var fullName = ((firstName ?? "").Trim() + " " + (lastName ?? "").Trim()).Trim();
            var pair = PasswordHasher.HashPassword(password);
            var newId = _users.CreateUser(
                userName.Trim(),
                email.Trim(),
                fullName,
                pair.hash,
                pair.salt,
                normalizedPhone,
                address?.Trim());

            Session["UserId"] = newId;
            Session["UserName"] = userName.Trim();
            Session["FullName"] = fullName;
            Session["Email"] = email.Trim();
            Session["Phone"] = normalizedPhone;
            Session["Address"] = address?.Trim();
            Session["Gender"] = gender;
            Session["BirthDate"] = birthDate;
            Session["Avatar"] = DefaultAvatarPath;
            Session["UserAvatar"] = DefaultAvatarPath;
            return RedirectToAction("Index");
        }

        // GET: /Home/DangNhap
        [HttpGet]
        public ActionResult DangNhap()
        {
            return View();
        }

        // POST: /Home/DangNhap
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult DangNhap(string userNameOrEmail, string password)
        {
            try
            {
                // Check regular user first
                var u = _users.FindByUserNameOrEmail(userNameOrEmail?.Trim() ?? "");
                if (u == null)
                {
                    ViewBag.ErrorMessage = "Thông tin đăng nhập không hợp lệ.";
                    return View();
                }

                // Kiểm tra tài khoản bị khóa
                if (!u.IsActive)
                {
                    ViewBag.ErrorMessage = "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.";
                    return View();
                }

                // Kiểm tra mật khẩu
                if (!Utils.PasswordHasher.Verify(password ?? "", u.PasswordHash, u.PasswordSalt))
                {
                    ViewBag.ErrorMessage = "Thông tin đăng nhập không hợp lệ.";
                    return View();
                }

                var resolvedRole = (u.Role ?? string.Empty).Trim();
                if (string.IsNullOrEmpty(resolvedRole) && string.Equals(u.UserName, "admin123", StringComparison.OrdinalIgnoreCase))
                {
                    resolvedRole = "Admin";
                }

                bool isAdmin = string.Equals(resolvedRole, "Admin", StringComparison.OrdinalIgnoreCase);
                bool isStaff = string.Equals(resolvedRole, "Staff", StringComparison.OrdinalIgnoreCase);
                bool isShipper = string.Equals(resolvedRole, "Shipper", StringComparison.OrdinalIgnoreCase);

                // Default permission flags
                bool canManageOrders = isAdmin || u.CanManageOrders;
                bool canManageInventory = isAdmin || u.CanManageInventory;
                bool canManageSaleOff = isAdmin || u.CanManageSaleOff;
                bool canViewRevenue = isAdmin || u.CanViewRevenue;

                bool hasOperationalAccess = canManageOrders || canManageInventory || canManageSaleOff || canViewRevenue;
                if ((isAdmin || isStaff) && !hasOperationalAccess)
                {
                    // downgrade to customer if staff account has no permissions configured
                    isAdmin = false;
                    isStaff = false;
                    resolvedRole = "Customer";
                }

                if (!(isAdmin || isStaff || isShipper))
                {
                    resolvedRole = "Customer";
                }

                Session["Role"] = resolvedRole;

                if (isAdmin || isStaff)
                {
                    Session["AdminId"] = u.Id;
                    Session["AdminName"] = u.UserName;
                    Session["AdminFullName"] = string.IsNullOrWhiteSpace(u.FullName) ? u.UserName : u.FullName;
                    Session["IsAdmin"] = true;
                    Session["IsStaff"] = isStaff;
                    Session["CanManageOrders"] = canManageOrders;
                    Session["CanManageInventory"] = canManageInventory;
                    Session["CanManageSaleOff"] = canManageSaleOff;
                    Session["CanViewRevenue"] = canViewRevenue;
                }
                else if (isShipper)
                {
                    Session["AdminId"] = u.Id;
                    Session["AdminName"] = u.UserName;
                    Session["AdminFullName"] = string.IsNullOrWhiteSpace(u.FullName) ? u.UserName : u.FullName;
                    Session["IsAdmin"] = false;
                    Session["IsStaff"] = false;
                    Session["CanManageOrders"] = false;
                    Session["CanManageInventory"] = false;
                    Session["CanManageSaleOff"] = false;
                    Session["CanViewRevenue"] = false;
                }
                else
                {
                    Session["AdminId"] = null;
                    Session["AdminName"] = null;
                    Session["AdminFullName"] = null;
                    Session["IsAdmin"] = false;
                    Session["IsStaff"] = false;
                    Session["CanManageOrders"] = false;
                    Session["CanManageInventory"] = false;
                    Session["CanManageSaleOff"] = false;
                    Session["CanViewRevenue"] = false;
                }

                // Always set regular user session so admin/staff/shipper can browse storefront
                Session["UserId"] = u.Id;
                Session["UserName"] = u.UserName;
                Session["FullName"] = string.IsNullOrWhiteSpace(u.FullName) ? u.UserName : u.FullName;
                Session["Email"] = u.Email;
                Session["Avatar"] = string.IsNullOrWhiteSpace(u.Avatar) ? DefaultAvatarPath : u.Avatar;
                Session["UserAvatar"] = Session["Avatar"];

                if (isAdmin || isStaff)
                {
                    return Redirect("/Admin");
                }
                else if (isShipper)
                {
                    return Redirect("/Shipper");
                }

                return RedirectToAction("Index");
            }
            catch (Exception ex)
            {
                ViewBag.ErrorMessage = "Có lỗi xảy ra: " + ex.Message;
                return View();
            }
        }

        // GET: /Home/Logout
        [HttpGet]
        [ActionName("Logout")]
        public ActionResult LogoutGet()
        {
            Session.Clear();
            return RedirectToAction("Index");
        }

        // GET: /Home/ForgotPassword
        [HttpGet]
        public ActionResult ForgotPassword()
        {
            return View();
        }

        // POST: /Home/ForgotPassword
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult ForgotPassword(string email)
        {
            if (string.IsNullOrWhiteSpace(email))
            {
                ViewBag.ErrorMessage = "Vui lòng nhập email";
                return View();
            }

            try
            {
                var token = _users.GeneratePasswordResetToken(email.Trim());
                if (token != null)
                {
                    // Generate reset link
                    var resetLink = Url.Action("ResetPassword", "Home", new { token = token }, Request.Url.Scheme);
                    
                    // Send email
                    var emailBody = $@"Xin chào,

Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản của mình.

Vui lòng click vào link sau để đặt lại mật khẩu:
{resetLink}

Link này sẽ hết hạn sau 24 giờ.

Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.

Trân trọng,
4EVER Fashion";
                    
                    Utils.EmailService.Send(email.Trim(), "Đặt lại mật khẩu - 4EVER", emailBody);
                }

                // Always show success message (security: don't reveal if email exists)
                ViewBag.SuccessMessage = "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi link đặt lại mật khẩu đến email của bạn.";
                return View();
            }
            catch (Exception ex)
            {
                ViewBag.ErrorMessage = "Có lỗi xảy ra: " + ex.Message;
                return View();
            }
        }

        // GET: /Home/ResetPassword
        [HttpGet]
        public ActionResult ResetPassword(string token)
        {
            if (string.IsNullOrWhiteSpace(token))
            {
                ViewBag.ErrorMessage = "Token không hợp lệ";
                return View();
            }

            var user = _users.ValidatePasswordResetToken(token);
            if (user == null)
            {
                ViewBag.ErrorMessage = "Token không hợp lệ hoặc đã hết hạn";
                return View();
            }

            ViewBag.Token = token;
            return View();
        }

        // POST: /Home/ResetPassword
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult ResetPassword(string token, string newPassword, string confirmPassword)
        {
            if (string.IsNullOrWhiteSpace(token))
            {
                ViewBag.ErrorMessage = "Token không hợp lệ";
                return View();
            }

            if (string.IsNullOrWhiteSpace(newPassword))
            {
                ViewBag.ErrorMessage = "Vui lòng nhập mật khẩu mới";
                ViewBag.Token = token;
                return View();
            }

            if (newPassword != confirmPassword)
            {
                ViewBag.ErrorMessage = "Mật khẩu xác nhận không khớp";
                ViewBag.Token = token;
                return View();
            }

            if (newPassword.Length < 6)
            {
                ViewBag.ErrorMessage = "Mật khẩu phải có ít nhất 6 ký tự";
                ViewBag.Token = token;
                return View();
            }

            try
            {
                var user = _users.ValidatePasswordResetToken(token);
                if (user == null)
                {
                    ViewBag.ErrorMessage = "Token không hợp lệ hoặc đã hết hạn";
                    return View();
                }

                // Hash new password
                var pair = Utils.PasswordHasher.HashPassword(newPassword);
                var success = _users.ResetPassword(token, pair.hash, pair.salt);

                if (success)
                {
                    ViewBag.SuccessMessage = "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay bây giờ.";
                    return View();
                }
                else
                {
                    ViewBag.ErrorMessage = "Không thể đặt lại mật khẩu. Vui lòng thử lại.";
                    ViewBag.Token = token;
                    return View();
                }
            }
            catch (Exception ex)
            {
                ViewBag.ErrorMessage = "Có lỗi xảy ra: " + ex.Message;
                ViewBag.Token = token;
                return View();
            }
        }

        public ActionResult About()
        {
            ViewBag.Message = "Your application description page.";

            return View();
        }

        public ActionResult Contact()
        {
            ViewBag.Message = "Your contact page.";

            return View();
        }

        // GET: /Home/AboutUs
        public ActionResult AboutUs()
        {
            return View();
        }

        // GET: /Home/New
        public ActionResult New()
        {
            return View();
        }

        // GET: /Home/SanPham
        public ActionResult SanPham()
        {
            return View();
        }

        // GET: /Home/SanPhamTrungBay
        public ActionResult SanPhamTrungBay()
        {
            return View();
        }

        // GET: /Home/SaleOff
        public ActionResult SaleOff()
        {
            return View();
        }

        [HttpGet]
        [Route("Home/GetSaleOffProducts")]
        public ActionResult GetSaleOffProducts()
        {
            try
            {
                var saleTable = _users.GetSaleOffProducts();
                var products = new List<object>();
                foreach (DataRow row in saleTable.Rows)
                {
                    var originalPrice = row.Field<decimal?>("Price") ?? 0m;
                    var discountPercent = row.Field<decimal?>("SalePercent") ?? 0m;
                    var salePrice = row.Field<decimal?>("SalePrice");
                    var finalPrice = salePrice ?? Math.Round(originalPrice * (100 - discountPercent) / 100, 0, MidpointRounding.AwayFromZero);
                    products.Add(new
                    {
                        id = row.Field<int>("Id"),
                        name = row.Field<string>("Name"),
                        category = row["Category"] as string,
                        image = row["Image"] as string,
                        description = row["SaleDescription"] as string ?? row["Description"] as string,
                        price = originalPrice,
                        discountPercent = discountPercent,
                        finalPrice = finalPrice,
                        saleStart = row["SaleStart"] as DateTime?,
                        saleEnd = row["SaleEnd"] as DateTime?
                    });
                }

                return Json(new { success = true, products = products }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // GET: /Home/ChiTietSanPham
        public ActionResult ChiTietSanPham()
        {
            return View();
        }

        // GET: /Home/ProductJson/5
        [HttpGet]
        [Route("Home/ProductJson/{id:int}")]
        public ActionResult ProductJson(int id)
        {
            var row = _users.GetProductById(id);
            if (row == null)
            {
                return Json(new { success = false, message = "Product not found" }, JsonRequestBehavior.AllowGet);
            }

            decimal basePrice = row["Price"] == DBNull.Value ? 0m : Convert.ToDecimal(row["Price"]);
            decimal? salePercent = row.Table.Columns.Contains("SalePercent") && row["SalePercent"] != DBNull.Value 
                ? Convert.ToDecimal(row["SalePercent"]) : (decimal?)null;
            decimal? salePrice = row.Table.Columns.Contains("SalePrice") && row["SalePrice"] != DBNull.Value 
                ? Convert.ToDecimal(row["SalePrice"]) : (decimal?)null;
            bool rawSaleActive = row.Table.Columns.Contains("SaleActive") && row["SaleActive"] != DBNull.Value 
                && Convert.ToBoolean(row["SaleActive"]);
            DateTime? saleStart = row.Table.Columns.Contains("SaleStart") && row["SaleStart"] != DBNull.Value 
                ? Convert.ToDateTime(row["SaleStart"]) : (DateTime?)null;
            DateTime? saleEnd = row.Table.Columns.Contains("SaleEnd") && row["SaleEnd"] != DBNull.Value 
                ? Convert.ToDateTime(row["SaleEnd"]) : (DateTime?)null;

            var now = DateTime.UtcNow;
            bool withinWindow = (!saleStart.HasValue || saleStart.Value <= now) && (!saleEnd.HasValue || saleEnd.Value >= now);
            bool hasSaleValue = (salePercent.HasValue && salePercent.Value > 0) || (salePrice.HasValue && salePrice.Value > 0);
            bool isOnSale = rawSaleActive && withinWindow && hasSaleValue;

            decimal finalPriceDecimal = basePrice;
            if (isOnSale)
            {
                if (salePrice.HasValue && salePrice.Value > 0)
                {
                    finalPriceDecimal = salePrice.Value;
                }
                else if (salePercent.HasValue && salePercent.Value > 0 && salePercent.Value < 100)
                {
                    finalPriceDecimal = Math.Round(basePrice * (100m - salePercent.Value) / 100m, 0, MidpointRounding.AwayFromZero);
                }
            }

            int basePriceInt = (int)Math.Round(basePrice, 0, MidpointRounding.AwayFromZero);
            int finalPriceInt = (int)Math.Round(finalPriceDecimal, 0, MidpointRounding.AwayFromZero);
            int? discountPercent = isOnSale && basePrice > 0 && finalPriceDecimal < basePrice
                ? (int?)Math.Round((basePrice - finalPriceDecimal) / basePrice * 100m, 0, MidpointRounding.AwayFromZero)
                : null;
            
            // Ensure isOnSale is only true if finalPrice is actually less than basePrice
            if (isOnSale && finalPriceDecimal >= basePrice)
            {
                isOnSale = false;
            }

            return Json(new
            {
                success = true,
                id = (int)row["Id"],
                name = (string)row["Name"],
                price = basePriceInt,
                finalPrice = finalPriceInt,
                isOnSale = isOnSale,
                salePercent = salePercent.HasValue ? (int?)Math.Round(salePercent.Value, 0) : null,
                salePrice = salePrice.HasValue ? (int?)Math.Round(salePrice.Value, 0) : null,
                discountPercent = discountPercent,
                category = row["Category"] as string,
                image = row["Image"] as string,
                description = row.Table.Columns.Contains("Description") ? (row["Description"] as string ?? "") : "",
                stock = row.Table.Columns.Contains("Stock") ? Convert.ToInt32(row["Stock"]) : 0
            }, JsonRequestBehavior.AllowGet);
        }

        [HttpGet]
        [Route("Home/GetProductInventory/{id:int}")]
        public ActionResult GetProductInventory(int id)
        {
            try
            {
                var productRow = _users.GetProductById(id);
                if (productRow == null)
                {
                    return Json(new { success = false, message = "Không tìm thấy sản phẩm" }, JsonRequestBehavior.AllowGet);
                }

                var category = productRow["Category"] as string ?? string.Empty;
                var normalizedCategory = NormalizeCategory(category);
                
                var variantTable = _users.GetProductVariants(id);
                // Calculate total stock from variants
                var totalStock = 0;
                if (variantTable != null && variantTable.Rows != null && variantTable.Rows.Count > 0)
                {
                    foreach (DataRow vRow in variantTable.Rows)
                    {
                        if (vRow.Table.Columns.Contains("Stock") && vRow["Stock"] != DBNull.Value)
                        {
                            totalStock += Convert.ToInt32(vRow["Stock"]);
                        }
                    }
                }
                // Fallback to Products.Stock if no variants
                if (totalStock == 0)
                {
                    totalStock = productRow.Table.Columns.Contains("Stock") && productRow["Stock"] != DBNull.Value
                        ? Convert.ToInt32(productRow["Stock"])
                        : 0;
                }
                var variants = new List<object>();

                bool isApparel = normalizedCategory == "ao" || normalizedCategory == "quan" || normalizedCategory == "vay";
                if (isApparel)
                {
                    var requiredSizes = new[] { "S", "M", "L", "XL" };
                    var lookup = new Dictionary<string, DataRow>(StringComparer.OrdinalIgnoreCase);
                    foreach (DataRow row in variantTable.Rows)
                    {
                        if (row.Table.Columns.Contains("SizeCode"))
                    {
                        var code = row["SizeCode"] as string;
                        if (!string.IsNullOrWhiteSpace(code))
                        {
                            lookup[code] = row;
                            }
                        }
                    }

                    foreach (var sizeCode in requiredSizes)
                    {
                        DataRow match;
                        int stock = 0;
                        int variantId = 0;
                        if (lookup.TryGetValue(sizeCode, out match) && match != null)
                        {
                            stock = match["Stock"] != DBNull.Value ? Convert.ToInt32(match["Stock"]) : 0;
                            variantId = match["Id"] != DBNull.Value ? Convert.ToInt32(match["Id"]) : 0;
                        }

                        variants.Add(new
                        {
                            sizeCode,
                            sizeName = sizeCode,
                            stock,
                            variantId
                        });
                    }
                }
                else
                {
                    if (variantTable.Rows.Count > 0)
                    {
                        foreach (DataRow row in variantTable.Rows)
                        {
                            var sizeCode = row.Table.Columns.Contains("SizeCode") ? (row["SizeCode"] as string) : null;
                            var sizeName = row.Table.Columns.Contains("SizeName") ? (row["SizeName"] as string) : null;
                            int stock = row.Table.Columns.Contains("Stock") && row["Stock"] != DBNull.Value ? Convert.ToInt32(row["Stock"]) : totalStock;
                            int variantId = row.Table.Columns.Contains("Id") && row["Id"] != DBNull.Value ? Convert.ToInt32(row["Id"]) : 0;

                            variants.Add(new
                            {
                                sizeCode = string.IsNullOrWhiteSpace(sizeCode) ? null : sizeCode,
                                sizeName = string.IsNullOrWhiteSpace(sizeName) ? (string.IsNullOrWhiteSpace(sizeCode) ? "Không size" : sizeCode) : sizeName,
                                stock,
                                variantId
                            });
                        }
                    }
                    else
                    {
                        variants.Add(new
                        {
                            sizeCode = (string)null,
                            sizeName = "Không size",
                            stock = totalStock,
                            variantId = 0
                        });
                    }
                }

                return Json(new
                {
                    success = true,
                    category,
                    normalizedCategory,
                    totalStock,
                    variants
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // GET: /Home/GetAllProducts
        [HttpGet]
        [Route("Home/GetAllProducts")]
        public ActionResult GetAllProducts()
        {
            try
            {
                var productsTable = _users.GetAllProducts();
                var products = new List<object>();
                
                var now = DateTime.UtcNow;
                foreach (System.Data.DataRow row in productsTable.Rows)
                {
                    bool isActive = row["Active"] != DBNull.Value && Convert.ToBoolean(row["Active"]);
                    if (!isActive) continue;

                    decimal basePrice = row["Price"] == DBNull.Value ? 0m : Convert.ToDecimal(row["Price"]);
                    decimal? salePercent = row["SalePercent"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["SalePercent"]);
                    decimal? salePrice = row["SalePrice"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["SalePrice"]);
                    bool rawSaleActive = row["SaleActive"] != DBNull.Value && Convert.ToBoolean(row["SaleActive"]);
                    DateTime? saleStart = row["SaleStart"] == DBNull.Value ? (DateTime?)null : Convert.ToDateTime(row["SaleStart"]);
                    DateTime? saleEnd = row["SaleEnd"] == DBNull.Value ? (DateTime?)null : Convert.ToDateTime(row["SaleEnd"]);
                    string saleDescription = row["SaleDescription"] as string;

                    bool withinWindow = (!saleStart.HasValue || saleStart.Value <= now) &&
                                        (!saleEnd.HasValue || saleEnd.Value >= now);
                    bool hasSaleValue = (salePercent.HasValue && salePercent.Value > 0) ||
                                        (salePrice.HasValue && salePrice.Value > 0);
                    bool isOnSale = rawSaleActive && withinWindow && hasSaleValue;

                    decimal finalPriceDecimal = basePrice;
                    if (isOnSale)
                    {
                        if (salePrice.HasValue && salePrice.Value > 0)
                        {
                            finalPriceDecimal = salePrice.Value;
                        }
                        else if (salePercent.HasValue && salePercent.Value > 0 && basePrice > 0)
                        {
                            finalPriceDecimal = Math.Max(0, Math.Round(basePrice * (100m - salePercent.Value) / 100m, 0, MidpointRounding.AwayFromZero));
                        }
                    }

                    int basePriceInt = Convert.ToInt32(Math.Round(basePrice, MidpointRounding.AwayFromZero));
                    int finalPriceInt = Convert.ToInt32(Math.Round(finalPriceDecimal, MidpointRounding.AwayFromZero));
                    int? discountPercent = null;
                    if (isOnSale && basePrice > 0)
                    {
                        if (salePercent.HasValue)
                        {
                            discountPercent = Convert.ToInt32(Math.Round(salePercent.Value, MidpointRounding.AwayFromZero));
                        }
                        else
                        {
                            var computed = 100m - (finalPriceDecimal / basePrice) * 100m;
                            discountPercent = Convert.ToInt32(Math.Max(0, Math.Round(computed, MidpointRounding.AwayFromZero)));
                        }
                    }

                    products.Add(new
                    {
                        id = (int)row["Id"],
                        name = row["Name"] as string,
                        price = basePriceInt,
                        finalPrice = finalPriceInt,
                        isOnSale,
                        salePercent = salePercent,
                        salePrice = salePrice.HasValue ? Convert.ToInt32(Math.Round(salePrice.Value, MidpointRounding.AwayFromZero)) : (int?)null,
                        discountPercent,
                        saleActive = rawSaleActive,
                        saleStart,
                        saleEnd,
                        saleDescription,
                        category = row["Category"] as string,
                        image = row["Image"] as string,
                        description = row["Description"] as string,
                        stock = row.Table.Columns.Contains("TotalStock") && row["TotalStock"] != DBNull.Value 
                            ? Convert.ToInt32(row["TotalStock"]) 
                            : (row.Table.Columns.Contains("Stock") && row["Stock"] != DBNull.Value 
                                ? Convert.ToInt32(row["Stock"]) 
                                : 0),
                        active = true
                    });
                }
                
                return Json(new { success = true, products = products }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                System.Diagnostics.Debug.WriteLine("[GetAllProducts ERROR] " + ex.ToString());
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // GET: /Home/GetUserProfile
        [HttpGet]
        [Route("Home/GetUserProfile")]
        public ActionResult GetUserProfile()
        {
            try
            {
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Chưa đăng nhập" }, JsonRequestBehavior.AllowGet);
                }

                int userId = (int)Session["UserId"];
                var userProfile = _users.GetUserProfile(userId);
                
                if (userProfile == null)
                {
                    return Json(new { success = false, message = "Không tìm thấy thông tin người dùng" }, JsonRequestBehavior.AllowGet);
                }

                Func<string, string> getString = column =>
                    userProfile.Table.Columns.Contains(column) && !(userProfile[column] is DBNull)
                        ? userProfile[column]?.ToString()
                        : null;

                string phone = getString("Phone");
                if (string.IsNullOrWhiteSpace(phone))
                {
                    phone = getString("AddrPhone");
                }

                string address = getString("Address");
                if (string.IsNullOrWhiteSpace(address))
                {
                    var addrParts = new[]
                    {
                        getString("AddrLine1"),
                        getString("AddrWard"),
                        getString("AddrDistrict"),
                        getString("AddrCity")
                    }
                    .Where(part => !string.IsNullOrWhiteSpace(part));

                    address = string.Join(", ", addrParts);
                }

                string fullName = getString("FullName");
                if (string.IsNullOrWhiteSpace(fullName))
                {
                    fullName = getString("AddrFullName");
                }

                string createdAtIso = null;
                var createdAtValue = userProfile["CreatedAt"];
                if (createdAtValue != null && createdAtValue != DBNull.Value)
                {
                    createdAtIso = ((DateTime)createdAtValue).ToString("o");
                }

                var latestContact = _users.GetLatestOrderContact((int)Session["UserId"]);
                if (latestContact != null)
                {
                    string getContact(string field) =>
                        latestContact.Table.Columns.Contains(field) && !(latestContact[field] is DBNull)
                            ? latestContact[field]?.ToString()
                            : null;

                    if (string.IsNullOrWhiteSpace(phone))
                    {
                        phone = getContact("CustomerPhone") ?? phone;
                    }

                    if (string.IsNullOrWhiteSpace(fullName))
                    {
                        fullName = getContact("CustomerName") ?? fullName;
                    }

                    if (string.IsNullOrWhiteSpace(address))
                    {
                        address = getContact("CustomerAddress") ?? address;
                    }
                }

                var profileData = new
                {
                    UserName = getString("UserName"),
                    Email = getString("Email"),
                    FullName = fullName,
                    Phone = string.IsNullOrWhiteSpace(phone) ? null : phone,
                    Address = string.IsNullOrWhiteSpace(address) ? null : address,
                    CreatedAt = createdAtIso,
                    Avatar = getString("Avatar")
                };

                return Json(new { success = true, profile = profileData }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        public ActionResult Feedback()
        {
            return View();
        }


        // GET: /Home/User
        [HttpGet]
        [ActionName("User")]
        public ActionResult UserPage()
        {
            return View();
        }

        // POST: /Home/UpdateAvatar
        [HttpPost]
        [ValidateAntiForgeryToken]
        public ActionResult UpdateAvatar(HttpPostedFileBase avatar)
        {
            try
            {
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Chưa đăng nhập" });
                }

                if (avatar == null || avatar.ContentLength == 0)
                {
                    return Json(new { success = false, message = "Chưa chọn ảnh" });
                }

                var ext = Path.GetExtension(avatar.FileName)?.ToLowerInvariant() ?? "";
                var allowed = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
                if (!allowed.Contains(ext))
                {
                    return Json(new { success = false, message = "Định dạng ảnh không hỗ trợ" });
                }

                var userId = (int)Convert.ToInt64(Session["UserId"]);
                var fileName = $"avatar_{userId}_{DateTime.UtcNow.Ticks}{ext}";
                var relativePath = $"/Content/uploads/avatars/{fileName}";
                var physicalPath = Server.MapPath(relativePath);
                var directory = Path.GetDirectoryName(physicalPath);
                if (!Directory.Exists(directory)) Directory.CreateDirectory(directory);
                avatar.SaveAs(physicalPath);

                _users.UpdateUserAvatar(userId, relativePath);
                Session["Avatar"] = relativePath;
                Session["UserAvatar"] = relativePath;
                return Json(new { success = true, url = relativePath });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // =============================
        // Cart Actions
        // =============================
        
        // POST: /Home/AddToCart
        [HttpPost]
        [Route("Home/AddToCart")]
        public ActionResult AddToCart(int productId, int quantity, string size)
        {
            if (Session["UserId"] == null)
            {
                return Json(new { success = false, message = "Vui lòng đăng nhập để thêm vào giỏ hàng" });
            }

            try
            {
                var userId = (int)Session["UserId"];
                if (!_users.ProductExists(productId))
                {
                    return Json(new { success = false, message = "Sản phẩm không tồn tại trong dữ liệu thật" });
                }
                var result = _users.AddToCart(userId, productId, quantity, size);
                if (!result.success)
                {
                    return Json(new { success = false, message = result.message, available = result.availableStock });
                }

                return Json(new { success = true, message = result.message, available = result.availableStock });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // GET: /Home/CheckStock
        [HttpGet]
        [Route("Home/CheckStock")]
        public ActionResult CheckStock(int productId, string size, int quantity = 1)
        {
            try
            {
                var stockCheck = _users.CheckProductStock(productId, size, quantity);
                return Json(new { 
                    success = stockCheck.IsAvailable, 
                    message = stockCheck.Message, 
                    available = stockCheck.AvailableStock 
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // =============================
        // Voucher / Discount Code
        // =============================
        
        // GET: /Home/GetActiveDiscountCodes
        [HttpGet]
        [Route("Home/GetActiveDiscountCodes")]
        public ActionResult GetActiveDiscountCodes()
        {
            try
            {
                var table = _users.GetActiveDiscountCodes();
                var list = new List<object>();
                foreach (DataRow row in table.Rows)
                {
                    list.Add(new
                    {
                        code = row["Code"]?.ToString() ?? "",
                        discountType = row["DiscountType"]?.ToString() ?? "Percentage",
                        discountValue = row["DiscountValue"] == DBNull.Value ? 0m : Convert.ToDecimal(row["DiscountValue"]),
                        minOrderAmount = row["MinOrderAmount"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["MinOrderAmount"]),
                        maxDiscountAmount = row["MaxDiscountAmount"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["MaxDiscountAmount"]),
                        usageLimit = row["UsageLimit"] == DBNull.Value ? (int?)null : Convert.ToInt32(row["UsageLimit"]),
                        usedCount = row["UsedCount"] == DBNull.Value ? 0 : Convert.ToInt32(row["UsedCount"]),
                        startAt = row["StartAt"] == DBNull.Value ? (DateTime?)null : Convert.ToDateTime(row["StartAt"]),
                        endAt = row["EndAt"] == DBNull.Value ? (DateTime?)null : Convert.ToDateTime(row["EndAt"]),
                        description = row["Description"]?.ToString() ?? ""
                    });
                }
                return Json(new { success = true, discountCodes = list }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // POST: /Home/ValidateVoucher
        [HttpPost]
        [Route("Home/ValidateVoucher")]
        public ActionResult ValidateVoucher(string voucherCode)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(voucherCode))
                {
                    return Json(new { success = false, message = "Vui lòng nhập mã giảm giá" });
                }

                var row = _users.GetActiveDiscountCodeByCode(voucherCode.Trim().ToUpperInvariant());
                if (row == null)
                {
                    return Json(new { success = false, message = "Mã giảm giá không hợp lệ hoặc đã hết hạn" });
                }

                var discountType = row["DiscountType"]?.ToString() ?? "Percentage";
                var discountValue = row["DiscountValue"] == DBNull.Value ? 0m : Convert.ToDecimal(row["DiscountValue"]);
                var minOrderAmount = row["MinOrderAmount"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["MinOrderAmount"]);
                var maxDiscountAmount = row["MaxDiscountAmount"] == DBNull.Value ? (decimal?)null : Convert.ToDecimal(row["MaxDiscountAmount"]);
                var description = row["Description"]?.ToString() ?? "";

                string msg = discountType == "Fixed"
                    ? $"Giảm {discountValue:N0} VND"
                    : $"Giảm {discountValue}%";

                return Json(new { 
                    success = true, 
                    message = $"Mã giảm giá hợp lệ! {msg}",
                    discountType = discountType,
                    discountValue = discountValue,
                    minOrderAmount = minOrderAmount,
                    maxDiscountAmount = maxDiscountAmount,
                    description = description
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // =============================
        // Feedback
        // =============================
        [HttpPost]
        [Route("Home/SubmitFeedback")]
        public ActionResult SubmitFeedback(string customerName, string email, string type, int? rating, string message)
        {
            try
            {
                // Yêu cầu đăng nhập để đánh giá trang web
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Vui lòng đăng nhập để có thể đánh giá trang web." });
                }

                int userId = (int)Session["UserId"];

                type = string.IsNullOrWhiteSpace(type) ? "General" : type.Trim();
                _users.AddFeedback(userId, customerName, email, type, rating, message);
                return Json(new { success = true, message = "Đã gửi phản hồi thành công" });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // GET: /Home/GetProductComments/{productId}
        [HttpGet]
        [Route("Home/GetProductComments/{productId:int}")]
        public ActionResult GetProductComments(int productId)
        {
            try
            {
                var commentsTable = _users.GetProductComments(productId);
                var comments = new List<object>();

                foreach (DataRow row in commentsTable.Rows)
                {
                    // Ưu tiên avatar từ profile, nếu không có thì dùng avatar từ comment
                    var avatar = row["UserAvatarFromProfile"] != DBNull.Value 
                        ? row["UserAvatarFromProfile"] as string 
                        : (row["UserAvatar"] != DBNull.Value ? row["UserAvatar"] as string : null);
                    
                    var mediaUrls = row["MediaUrls"] != DBNull.Value ? row["MediaUrls"] as string : null;
                    
                    comments.Add(new
                    {
                        id = (long)row["Id"],
                        productId = (int)row["ProductId"],
                        userId = row["UserId"] != DBNull.Value ? (int?)row["UserId"] : null,
                        userName = row["UserName"] != DBNull.Value ? row["UserName"] as string : "Khách",
                        userAvatar = avatar ?? DefaultAvatarPath,
                        rating = (int)row["Rating"],
                        comment = row["Comment"] as string ?? "",
                        imageUrl = row["ImageUrl"] != DBNull.Value ? row["ImageUrl"] as string : null,
                        mediaUrls = mediaUrls,
                        createdAt = row["CreatedAt"] != DBNull.Value ? ((DateTime)row["CreatedAt"]).ToString("dd/MM/yyyy HH:mm") : ""
                    });
                }

                return Json(new { success = true, comments = comments }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // POST: /Home/AddProductComment
        [HttpPost]
        [Route("Home/AddProductComment")]
        public ActionResult AddProductComment()
        {
            try
            {
                // Yêu cầu đăng nhập để đánh giá sản phẩm
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Vui lòng đăng nhập để có thể đánh giá sản phẩm." });
                }

                var productIdStr = Request.Form["productId"];
                var ratingStr = Request.Form["rating"];
                var comment = Request.Form["comment"] ?? string.Empty;
                var imageUrl = Request.Form["imageUrl"] ?? string.Empty;

                if (string.IsNullOrEmpty(productIdStr) || !int.TryParse(productIdStr, out int productId) || productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                if (string.IsNullOrEmpty(ratingStr) || !int.TryParse(ratingStr, out int rating) || rating < 1 || rating > 5)
                {
                    return Json(new { success = false, message = "Vui lòng chọn đánh giá từ 1 đến 5 sao." });
                }

                if (string.IsNullOrWhiteSpace(comment))
                {
                    return Json(new { success = false, message = "Vui lòng nhập nội dung bình luận." });
                }

                int userId = (int)Session["UserId"];

                // Kiểm tra xem user đã mua sản phẩm này chưa
                if (!_users.HasUserPurchasedProduct(userId, productId))
                {
                    return Json(new { success = false, message = "Bạn chỉ có thể đánh giá sản phẩm mà bạn đã mua. Vui lòng mua sản phẩm trước khi đánh giá." });
                }

                string userName = Session["UserName"] as string ?? "Người dùng";
                string userAvatar = Session["Avatar"] as string;
                if (string.IsNullOrWhiteSpace(userAvatar) && Session["UserAvatar"] != null)
                {
                    userAvatar = Session["UserAvatar"] as string;
                }
                if (string.IsNullOrWhiteSpace(userAvatar))
                {
                    userAvatar = DefaultAvatarPath;
                }

                // Xử lý upload nhiều ảnh (tối đa 5) và video (tối đa 30s)
                var imageUrls = new List<string>();
                var videoUrls = new List<string>();
                var uploadPath = Server.MapPath("~/Content/images/comments/");
                var videoPath = Server.MapPath("~/Content/videos/comments/");
                
                if (!Directory.Exists(uploadPath)) Directory.CreateDirectory(uploadPath);
                if (!Directory.Exists(videoPath)) Directory.CreateDirectory(videoPath);

                // Xử lý các file được upload
                // FormData gửi lên với key "images" cho nhiều ảnh và "video" cho video
                // Khi dùng cùng key nhiều lần, tất cả files sẽ có cùng key name
                // Lặp qua tất cả files và kiểm tra key name
                for (int i = 0; i < Request.Files.Count; i++)
                {
                    var file = Request.Files[i];
                    if (file == null || file.ContentLength == 0) continue;

                    // Lấy key name của file
                    string fileKey = Request.Files.AllKeys[i] ?? "";
                    
                    // Phân loại file dựa trên key name hoặc content type
                    bool isImage = (fileKey == "images" || file.ContentType.StartsWith("image/"));
                    bool isVideo = (fileKey == "video" || (file.ContentType.StartsWith("video/") && !isImage));

                    if (isImage)
                    {
                        if (imageUrls.Count >= 5)
                        {
                            return Json(new { success = false, message = "Chỉ được upload tối đa 5 ảnh." });
                        }
                        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? "";
                        var allowedImages = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
                        if (!allowedImages.Contains(ext))
                        {
                            return Json(new { success = false, message = "Định dạng ảnh không hỗ trợ. Chỉ chấp nhận: JPG, PNG, GIF, WEBP." });
                        }
                        var fileName = Guid.NewGuid().ToString() + ext;
                        var filePath = Path.Combine(uploadPath, fileName);
                        file.SaveAs(filePath);
                        imageUrls.Add("/Content/images/comments/" + fileName);
                    }
                    else if (isVideo)
                    {
                        if (videoUrls.Count >= 1)
                        {
                            return Json(new { success = false, message = "Chỉ được upload tối đa 1 video." });
                        }
                        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? "";
                        var allowedVideos = new[] { ".mp4", ".webm", ".mov" };
                        if (!allowedVideos.Contains(ext))
                        {
                            return Json(new { success = false, message = "Định dạng video không hỗ trợ. Chỉ chấp nhận: MP4, WEBM, MOV." });
                        }
                        // Kiểm tra độ dài video (tối đa 30s = ~30MB cho video chất lượng thấp)
                        // Note: Kiểm tra thời lượng video cần dùng thư viện bên ngoài, ở đây chỉ kiểm tra kích thước file
                        if (file.ContentLength > 50 * 1024 * 1024) // 50MB
                        {
                            return Json(new { success = false, message = "Video quá lớn. Vui lòng chọn video không quá 30 giây." });
                        }
                        var fileName = Guid.NewGuid().ToString() + ext;
                        var filePath = Path.Combine(videoPath, fileName);
                        file.SaveAs(filePath);
                        videoUrls.Add("/Content/videos/comments/" + fileName);
                    }
                }

                // Tạo JSON cho MediaUrls
                var mediaUrlsJson = "{\"images\":[" + string.Join(",", imageUrls.Select(url => "\"" + url.Replace("\"", "\\\"") + "\"")) + "],\"videos\":[" + string.Join(",", videoUrls.Select(url => "\"" + url.Replace("\"", "\\\"") + "\"")) + "]}";

                var commentId = _users.AddProductComment(productId, userId, userName, userAvatar, rating, comment, mediaUrlsJson);

                return Json(new { success = true, message = "Đã thêm bình luận thành công!", commentId = commentId });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // GET: /Home/GetProductComment/{commentId}
        [HttpGet]
        [Route("Home/GetProductComment/{commentId:long}")]
        public ActionResult GetProductComment(long commentId)
        {
            try
            {
                var commentRow = _users.GetProductCommentById(commentId);
                if (commentRow == null)
                {
                    return Json(new { success = false, message = "Không tìm thấy bình luận." }, JsonRequestBehavior.AllowGet);
                }

                // Kiểm tra quyền: chỉ user tạo comment mới được xem để edit
                int? currentUserId = Session["UserId"] != null ? (int?)Session["UserId"] : null;
                var commentUserId = commentRow["UserId"] != DBNull.Value ? (int?)commentRow["UserId"] : null;

                if (currentUserId != commentUserId)
                {
                    return Json(new { success = false, message = "Bạn không có quyền chỉnh sửa bình luận này." }, JsonRequestBehavior.AllowGet);
                }

                var mediaUrls = commentRow["MediaUrls"] != DBNull.Value ? commentRow["MediaUrls"] as string : null;
                return Json(new
                {
                    success = true,
                    comment = new
                    {
                        id = (long)commentRow["Id"],
                        productId = (int)commentRow["ProductId"],
                        userId = commentUserId,
                        rating = (int)commentRow["Rating"],
                        comment = commentRow["Comment"] as string ?? "",
                        imageUrl = commentRow["ImageUrl"] != DBNull.Value ? commentRow["ImageUrl"] as string : null,
                        mediaUrls = mediaUrls
                    }
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // POST: /Home/UpdateProductComment
        [HttpPost]
        [Route("Home/UpdateProductComment")]
        public ActionResult UpdateProductComment()
        {
            try
            {
                var commentIdStr = Request.Form["commentId"];
                var ratingStr = Request.Form["rating"];
                var comment = Request.Form["comment"] ?? string.Empty;
                var imageUrl = Request.Form["imageUrl"] ?? string.Empty;

                if (string.IsNullOrEmpty(commentIdStr) || !long.TryParse(commentIdStr, out long commentId) || commentId <= 0)
                {
                    return Json(new { success = false, message = "Mã bình luận không hợp lệ." });
                }

                if (string.IsNullOrEmpty(ratingStr) || !int.TryParse(ratingStr, out int rating) || rating < 1 || rating > 5)
                {
                    return Json(new { success = false, message = "Vui lòng chọn đánh giá từ 1 đến 5 sao." });
                }

                if (string.IsNullOrWhiteSpace(comment))
                {
                    return Json(new { success = false, message = "Vui lòng nhập nội dung bình luận." });
                }

                // Lấy thông tin user hiện tại
                int? userId = Session["UserId"] != null ? (int?)Session["UserId"] : null;

                // Xử lý upload nhiều ảnh (tối đa 5) và video (tối đa 30s)
                var imageUrls = new List<string>();
                var videoUrls = new List<string>();
                var uploadPath = Server.MapPath("~/Content/images/comments/");
                var videoPath = Server.MapPath("~/Content/videos/comments/");
                
                if (!Directory.Exists(uploadPath)) Directory.CreateDirectory(uploadPath);
                if (!Directory.Exists(videoPath)) Directory.CreateDirectory(videoPath);

                // Xử lý các file được upload
                for (int i = 0; i < Request.Files.Count; i++)
                {
                    var file = Request.Files[i];
                    if (file == null || file.ContentLength == 0) continue;

                    if (file.ContentType.StartsWith("image/"))
                    {
                        if (imageUrls.Count >= 5)
                        {
                            return Json(new { success = false, message = "Chỉ được upload tối đa 5 ảnh." });
                        }
                        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? "";
                        var allowedImages = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
                        if (!allowedImages.Contains(ext))
                        {
                            return Json(new { success = false, message = "Định dạng ảnh không hỗ trợ. Chỉ chấp nhận: JPG, PNG, GIF, WEBP." });
                        }
                        var fileName = Guid.NewGuid().ToString() + ext;
                        var filePath = Path.Combine(uploadPath, fileName);
                        file.SaveAs(filePath);
                        imageUrls.Add("/Content/images/comments/" + fileName);
                    }
                    else if (file.ContentType.StartsWith("video/"))
                    {
                        if (videoUrls.Count >= 1)
                        {
                            return Json(new { success = false, message = "Chỉ được upload tối đa 1 video." });
                        }
                        var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? "";
                        var allowedVideos = new[] { ".mp4", ".webm", ".mov" };
                        if (!allowedVideos.Contains(ext))
                        {
                            return Json(new { success = false, message = "Định dạng video không hỗ trợ. Chỉ chấp nhận: MP4, WEBM, MOV." });
                        }
                        if (file.ContentLength > 50 * 1024 * 1024) // 50MB
                        {
                            return Json(new { success = false, message = "Video quá lớn. Vui lòng chọn video không quá 30 giây." });
                        }
                        var fileName = Guid.NewGuid().ToString() + ext;
                        var filePath = Path.Combine(videoPath, fileName);
                        file.SaveAs(filePath);
                        videoUrls.Add("/Content/videos/comments/" + fileName);
                    }
                }

                // Nếu không có file mới, giữ nguyên mediaUrls cũ từ form
                string mediaUrlsJson = null;
                if (imageUrls.Count > 0 || videoUrls.Count > 0)
                {
                    mediaUrlsJson = "{\"images\":[" + string.Join(",", imageUrls.Select(url => "\"" + url.Replace("\"", "\\\"") + "\"")) + "],\"videos\":[" + string.Join(",", videoUrls.Select(url => "\"" + url.Replace("\"", "\\\"") + "\"")) + "]}";
                }
                else
                {
                    // Lấy từ form nếu có (khi edit không thay đổi media)
                    var existingMediaUrls = Request.Form["mediaUrls"];
                    if (!string.IsNullOrEmpty(existingMediaUrls))
                    {
                        mediaUrlsJson = existingMediaUrls;
                    }
                }

                var success = _users.UpdateProductComment(commentId, userId, rating, comment, mediaUrlsJson ?? "{\"images\":[],\"videos\":[]}");
                if (success)
                {
                    return Json(new { success = true, message = "Đã cập nhật bình luận thành công!" });
                }
                else
                {
                    return Json(new { success = false, message = "Không thể cập nhật bình luận. Bạn chỉ có thể chỉnh sửa bình luận của chính mình." });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // POST: /Home/DeleteProductComment
        [HttpPost]
        [Route("Home/DeleteProductComment")]
        public ActionResult DeleteProductComment()
        {
            try
            {
                var commentIdStr = Request.Form["commentId"];
                if (string.IsNullOrEmpty(commentIdStr) || !long.TryParse(commentIdStr, out long commentId) || commentId <= 0)
                {
                    return Json(new { success = false, message = "Mã bình luận không hợp lệ." });
                }

                // Lấy thông tin user hiện tại
                int? userId = Session["UserId"] != null ? (int?)Session["UserId"] : null;

                var success = _users.DeleteProductComment(commentId, userId);
                if (success)
                {
                    return Json(new { success = true, message = "Đã xóa bình luận thành công!" });
                }
                else
                {
                    return Json(new { success = false, message = "Không thể xóa bình luận. Bạn chỉ có thể xóa bình luận của chính mình." });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        private static string NormalizeCategory(string category)
        {
            if (string.IsNullOrWhiteSpace(category)) return string.Empty;
            var normalized = category.Trim().ToLowerInvariant();

            if (normalized.Contains("áo") || normalized.Contains("ao")) return "ao";
            if (normalized.Contains("quần") || normalized.Contains("quan")) return "quan";
            if (normalized.Contains("váy") || normalized.Contains("vay")) return "vay";
            if (normalized.Contains("phụ") || normalized.Contains("phu")) return "phukien";

            return normalized;
        }

        // GET: /Home/GetCart
        [HttpGet]
        [Route("Home/GetCart")]
        public ActionResult GetCart()
        {
            if (Session["UserId"] == null)
            {
                return Json(new { success = false, message = "Vui lòng đăng nhập" }, JsonRequestBehavior.AllowGet);
            }

            try
            {
                var userId = (int)Session["UserId"];
                var cartTable = _users.GetCart(userId);
                
                var cartItems = new List<object>();
                foreach (System.Data.DataRow row in cartTable.Rows)
                {
                    cartItems.Add(new
                    {
                        id = row["Id"],
                        productId = row["ProductId"],
                        name = row["Name"],
                        image = row["Image"],
                        price = row["Price"],
                        quantity = row["Quantity"],
                        size = row["Size"],
                        lineTotal = row["LineTotal"]
                    });
                }
                
                return Json(new { success = true, items = cartItems }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // POST: /Home/RemoveFromCart
        [HttpPost]
        [Route("Home/RemoveFromCart")]
        public ActionResult RemoveFromCart(long cartItemId)
        {
            if (Session["UserId"] == null)
            {
                return Json(new { success = false, message = "Vui lòng đăng nhập" });
            }

            try
            {
                var userId = (int)Session["UserId"];
                _users.RemoveCartItem(userId, cartItemId);
                return Json(new { success = true, message = "Đã xóa khỏi giỏ hàng" });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // GET: /Home/Checkout
        [HttpGet]
        [Route("Home/Checkout")]
        public ActionResult Checkout(int? productId = null, string size = "", int quantity = 1, bool fromCart = false, string selected = "")
        {
            if (Session["UserId"] == null)
            {
                TempData["AuthMessage"] = "Vui lòng đăng nhập để tiếp tục thanh toán.";
                return RedirectToAction("DangNhap");
            }

            if (quantity < 1) quantity = 1;
            ViewBag.InitialProductId = productId;
            ViewBag.InitialSize = size;
            ViewBag.InitialQuantity = quantity;
            var userId = (int)Session["UserId"];

            ViewBag.IsCartCheckout = false;
            ViewBag.CartItems = null;
            ViewBag.CartSubtotal = 0m;
            ViewBag.CartSelectedIds = string.Empty;
            ViewBag.ProductId = 0;
            ViewBag.ProductName = string.Empty;
            ViewBag.ProductPrice = 0m;
            ViewBag.ProductSize = size ?? string.Empty;
            ViewBag.ProductQuantity = quantity;
            var profileRow = _users.GetUserProfile(userId);

            Func<DataRow, string, string> getValue = (row, col) =>
                row != null && row.Table.Columns.Contains(col) && !(row[col] is DBNull)
                    ? row[col]?.ToString()
                    : null;

            string phone = getValue(profileRow, "Phone") ?? getValue(profileRow, "AddrPhone") ?? (Session["Phone"] as string ?? string.Empty);
            string fullName = getValue(profileRow, "FullName") ?? getValue(profileRow, "AddrFullName") ?? (Session["FullName"] as string ?? string.Empty);
            string address = getValue(profileRow, "Address");

            if (string.IsNullOrWhiteSpace(address) && profileRow != null)
            {
                var parts = new[]
                {
                    getValue(profileRow, "AddrLine1"),
                    getValue(profileRow, "AddrWard"),
                    getValue(profileRow, "AddrDistrict"),
                    getValue(profileRow, "AddrCity")
                }
                .Where(part => !string.IsNullOrWhiteSpace(part));

                address = string.Join(", ", parts);
            }

            if (string.IsNullOrWhiteSpace(phone) || string.IsNullOrWhiteSpace(fullName) || string.IsNullOrWhiteSpace(address))
            {
                var orderContact = _users.GetLatestOrderContact(userId);
                if (orderContact != null)
                {
                    phone = string.IsNullOrWhiteSpace(phone) ? getValue(orderContact, "CustomerPhone") : phone;
                    fullName = string.IsNullOrWhiteSpace(fullName) ? getValue(orderContact, "CustomerName") : fullName;
                    address = string.IsNullOrWhiteSpace(address) ? getValue(orderContact, "CustomerAddress") : address;
                }
            }

            ViewBag.CustomerPhone = phone ?? string.Empty;
            ViewBag.CustomerName = fullName ?? string.Empty;
            ViewBag.CustomerAddress = address ?? string.Empty;

            var voucherList = new List<Dictionary<string, string>>();
            var voucherTable = _users.GetActiveDiscountCodes();
            foreach (DataRow row in voucherTable.Rows)
            {
                var code = row["Code"]?.ToString();
                if (string.IsNullOrWhiteSpace(code))
                {
                    continue;
                }

                var discountType = row["DiscountType"]?.ToString() ?? "Percentage";
                var discountValue = row["DiscountValue"] == DBNull.Value ? 0m : Convert.ToDecimal(row["DiscountValue"]);
                var description = row["Description"]?.ToString() ?? string.Empty;
                var formatted = discountType.Equals("Fixed", StringComparison.OrdinalIgnoreCase)
                    ? $"Giảm {discountValue:N0}đ"
                    : $"Giảm {discountValue}%";

                voucherList.Add(new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
                {
                    ["Code"] = code.Trim().ToUpperInvariant(),
                    ["Label"] = string.IsNullOrWhiteSpace(description) ? formatted : $"{formatted} · {description}"
                });
            }
            ViewBag.Vouchers = voucherList;

            if (fromCart)
            {
                var cartTable = _users.GetCart(userId);
                var selectedIds = ParseCartItemIds(selected);
                var cartItems = new List<object>();
                var processedIds = new List<long>();
                decimal subtotal = 0m;

                bool filterSelection = selectedIds.Count > 0;
                foreach (DataRow row in cartTable.Rows)
                {
                    long cartItemId = Convert.ToInt64(row["Id"]);
                    if (filterSelection && !selectedIds.Contains(cartItemId))
                    {
                        continue;
                    }

                    var price = row.Field<decimal?>("Price") ?? 0m;
                    var qty = row.Field<int>("Quantity");
                    var lineTotal = row.Field<decimal?>("LineTotal") ?? (price * qty);
                    
                    cartItems.Add(new
                    {
                        id = cartItemId,
                        productId = row.Field<int>("ProductId"),
                        name = row.Field<string>("Name") ?? string.Empty,
                        size = row.Field<string>("Size") ?? string.Empty,
                        quantity = qty,
                        price = price,
                        lineTotal = lineTotal
                    });
                    subtotal += lineTotal;
                    processedIds.Add(cartItemId);
                }

                // If user selected ids but none matched, fallback to entire cart to avoid empty summary
                if (!cartItems.Any() && cartTable.Rows.Count > 0)
                {
                    processedIds.Clear();
                    foreach (DataRow row in cartTable.Rows)
                    {
                        long cartItemId = Convert.ToInt64(row["Id"]);
                        var price = row.Field<decimal?>("Price") ?? 0m;
                        var qty = row.Field<int>("Quantity");
                        var lineTotal = row.Field<decimal?>("LineTotal") ?? (price * qty);
                        
                        cartItems.Add(new
                        {
                            id = cartItemId,
                            productId = row.Field<int>("ProductId"),
                            name = row.Field<string>("Name") ?? string.Empty,
                            size = row.Field<string>("Size") ?? string.Empty,
                            quantity = qty,
                            price = price,
                            lineTotal = lineTotal
                        });
                        subtotal += lineTotal;
                        processedIds.Add(cartItemId);
                    }
                }

                if (cartItems.Any())
                {
                    ViewBag.IsCartCheckout = true;
                    ViewBag.CartItems = cartItems;
                    ViewBag.CartSubtotal = subtotal;
                    // Use processedIds which contains all cart item IDs that were added
                    ViewBag.CartSelectedIds = string.Join(",", processedIds);
                }
                else
                {
                    return RedirectToAction("SanPhamTrungBay");
                }
            }

            if (!fromCart && productId.HasValue && productId.Value > 0)
            {
                var productRow = _users.GetProductById(productId.Value);
                if (productRow == null)
                {
                    TempData["CheckoutError"] = "Sản phẩm bạn chọn không còn tồn tại.";
                    return RedirectToAction("SanPhamTrungBay");
                }

                decimal basePrice = productRow["Price"] == DBNull.Value ? 0m : Convert.ToDecimal(productRow["Price"]);
                decimal finalPrice = basePrice;
                if (productRow.Table.Columns.Contains("SaleActive") &&
                    productRow["SaleActive"] != DBNull.Value &&
                    Convert.ToBoolean(productRow["SaleActive"]))
                {
                    decimal? salePercent = productRow.Table.Columns.Contains("SalePercent") && productRow["SalePercent"] != DBNull.Value
                        ? Convert.ToDecimal(productRow["SalePercent"])
                        : (decimal?)null;
                    decimal? salePrice = productRow.Table.Columns.Contains("SalePrice") && productRow["SalePrice"] != DBNull.Value
                        ? Convert.ToDecimal(productRow["SalePrice"])
                        : (decimal?)null;

                    if (salePrice.HasValue && salePrice.Value > 0)
                    {
                        finalPrice = salePrice.Value;
                    }
                    else if (salePercent.HasValue && salePercent.Value > 0 && salePercent.Value < 100)
                    {
                        finalPrice = Math.Round(basePrice * (100m - salePercent.Value) / 100m, 0, MidpointRounding.AwayFromZero);
                    }
                }

                ViewBag.ProductId = productId.Value;
                ViewBag.ProductName = productRow["Name"] as string ?? string.Empty;
                ViewBag.ProductPrice = finalPrice;
                ViewBag.ProductSize = size ?? string.Empty;
                ViewBag.ProductQuantity = quantity;
            }

            return View();
        }

        // POST: /Home/Checkout
        [HttpPost]
        [Route("Home/Checkout")]
        public ActionResult Checkout(string paymentMethod, string customerPhone = "", string customerName = "", string customerAddress = "", string voucherCode = "", string selectedCartIds = "", HttpPostedFileBase paymentProof = null, int? productId = null, string size = "", int quantity = 1)
        {
            if (Session["UserId"] == null)
            {
                return Json(new { success = false, message = "Vui lòng đăng nhập" });
            }

            try
            {
                var userId = (int)Session["UserId"];
                paymentMethod = string.IsNullOrWhiteSpace(paymentMethod) ? "cod" : paymentMethod.Trim().ToLowerInvariant();
                bool isBankTransfer = paymentMethod == "bank";
                voucherCode = voucherCode?.Trim();
                selectedCartIds = selectedCartIds?.Trim();
                bool hasCartSelection = !string.IsNullOrWhiteSpace(selectedCartIds);
                bool hasDirectProduct = productId.HasValue && productId.Value > 0;

                if (isBankTransfer)
                {
                    var proofValidation = ValidatePaymentProof(paymentProof);
                    if (proofValidation != null)
                    {
                        return Json(new { success = false, message = proofValidation });
                    }
                }

                if (!hasCartSelection && !hasDirectProduct)
                {
                    return Json(new { success = false, message = "Không xác định được sản phẩm cần mua." });
                }

                (long orderId, string orderNumber) result;

                if (hasCartSelection)
                {
                    result = _users.CreateOrderFromCartSelection(userId, selectedCartIds, paymentMethod, customerPhone, customerName, customerAddress, voucherCode);
                }
                else
                {
                    if (quantity < 1) quantity = 1;
                    result = _users.CreateOrderForProduct(userId, productId.Value, quantity, size ?? string.Empty, paymentMethod, customerPhone, customerName, customerAddress, voucherCode);
                }
                _users.UpdateOrderPaymentMeta(result.orderId, paymentMethod);

                if (isBankTransfer && paymentProof != null)
                {
                    var proofPath = SavePaymentProofFile(paymentProof, result.orderNumber);
                    if (!string.IsNullOrWhiteSpace(proofPath))
                    {
                        _users.SavePaymentProof(result.orderId, proofPath);
                    }
                }

                return Json(new { 
                    success = true, 
                    message = "Đặt hàng thành công", 
                    orderId = result.orderId, 
                    orderNumber = result.orderNumber
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // GET: /Home/OrderSuccess
        [HttpGet]
        public ActionResult OrderSuccess(string orderNumber, string paymentMethod = "cod")
        {
            if (string.IsNullOrWhiteSpace(orderNumber))
            {
                return RedirectToAction("Index");
            }

            ViewBag.OrderNumber = orderNumber;
            ViewBag.PaymentMethod = paymentMethod;
            return View();
        }

        // GET: /Home/BankPayment
        [HttpGet]
        public ActionResult BankPayment(string orderNumber)
        {
            if (string.IsNullOrWhiteSpace(orderNumber))
            {
                return RedirectToAction("Index");
            }

            ViewBag.OrderNumber = orderNumber;
            return View();
        }

        private static HashSet<long> ParseCartItemIds(string csv)
        {
            var ids = new HashSet<long>();
            if (string.IsNullOrWhiteSpace(csv))
            {
                return ids;
            }

            var parts = csv.Split(new[] { ',', ';', '|' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var part in parts)
            {
                if (long.TryParse(part.Trim(), out var id) && id > 0)
                {
                    ids.Add(id);
                }
            }

            return ids;
        }

        [ChildActionOnly]
        public ActionResult CartCount()
        {
            int count = 0;
            try
            {
                if (Session["UserId"] != null)
                {
                    int userId = (int)Session["UserId"];
                    var cartTable = _users.GetCart(userId);
                    count = cartTable?.Rows?.Count ?? 0; // hiển thị số dòng sản phẩm thay vì tổng số lượng
                }
            }
            catch
            {
                count = 0;
            }

            return Content(count.ToString());
        }

        // POST: /Home/UpdateCartItem
        [HttpPost]
        [Route("Home/UpdateCartItem")]
        public ActionResult UpdateCartItem(long cartItemId, int quantity)
        {
            if (Session["UserId"] == null)
            {
                return Json(new { success = false, message = "Vui lòng đăng nhập" });
            }

            if (quantity < 1) quantity = 1;
            if (quantity > 99) quantity = 99;

            try
            {
                var userId = (int)Session["UserId"];
                _users.UpdateCartItemQuantity(userId, cartItemId, quantity);
                return Json(new { success = true });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Get user orders
        [HttpGet]
        public ActionResult GetUserOrders()
        {
            try
            {
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Chưa đăng nhập" }, JsonRequestBehavior.AllowGet);
                }

                int userId = (int)Session["UserId"];
                var ordersTable = _users.GetOrders(userId);
                var orders = new List<object>();

                foreach (DataRow row in ordersTable.Rows)
                {
                    var statusStr = row["Status"] as string;
                    if (!string.Equals(statusStr, "Approved", StringComparison.OrdinalIgnoreCase))
                    {
                        continue; // Only include approved orders for user purchase history
                    }
                    orders.Add(new
                    {
                        id = (int)Convert.ToInt64(row["Id"]),
                        orderNumber = row.Field<string>("OrderNumber"),
                        paymentMethod = row.Field<string>("PaymentMethod"),
                        totalAmount = row.Field<decimal?>("Total") ?? 0m,
                        itemsTotal = row.Field<decimal?>("ItemsTotal") ?? 0m,
                        shippingFee = row.Field<decimal?>("ShippingFee") ?? 0m,
                        discountAmount = row.Field<decimal?>("DiscountAmount") ?? 0m,
                        status = statusStr,
                        createdAt = row.Field<DateTime?>("CreatedAt")
                    });
                }

                return Json(new { success = true, orders = orders }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Get order items for user
        [HttpGet]
        public ActionResult GetOrderItems(int id)
        {
            try
            {
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Chưa đăng nhập" }, JsonRequestBehavior.AllowGet);
                }

                int userId = (int)Session["UserId"];
                var orderItemsTable = _users.GetOrderItems(id);
                var orderItems = new List<object>();

                foreach (DataRow row in orderItemsTable.Rows)
                {
                    orderItems.Add(new
                    {
                        id = (int)Convert.ToInt64(row["Id"]),
                        productId = row.Field<int>("ProductId"),
                        productName = row.Field<string>("ProductName"),
                        size = row.Field<string>("Size"),
                        quantity = row.Field<int>("Quantity"),
                        unitPrice = row.Field<decimal?>("UnitPrice") ?? 0m,
                        totalPrice = row.Field<decimal?>("TotalPrice") ?? 0m,
                        image = row.Field<string>("Image")
                    });
                }

                return Json(new { success = true, orderItems = orderItems }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        [Route("Home/GetUserFeedbackReplies")]
        public ActionResult GetUserFeedbackReplies()
        {
            try
            {
                if (Session["UserId"] == null)
                {
                    return Json(new { success = false, message = "Chưa đăng nhập" }, JsonRequestBehavior.AllowGet);
                }

                var userId = (int)Session["UserId"];
                var table = _users.GetFeedbacksByUser(userId);
                var list = new List<object>();
                foreach (DataRow row in table.Rows)
                {
                    list.Add(new
                    {
                        id = row.Field<long>("Id"),
                        type = row.Field<string>("Type"),
                        rating = row.Field<int?>("Rating") ?? 0,
                        message = row.Field<string>("Message"),
                        createdAt = row.Field<DateTime?>("CreatedAt"),
                        adminReply = row.Table.Columns.Contains("AdminReply") ? row["AdminReply"] as string : null,
                        replyBy = row.Table.Columns.Contains("ReplyBy") ? row["ReplyBy"] as string : null,
                        replyAt = row.Table.Columns.Contains("ReplyAt") ? row.Field<DateTime?>("ReplyAt") : null,
                        isResolved = row.Table.Columns.Contains("IsResolved") && row["IsResolved"] != DBNull.Value && (bool)row["IsResolved"]
                    });
                }

                return Json(new { success = true, feedbacks = list }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Logout
        [HttpPost]
        [ActionName("Logout")]
        public ActionResult LogoutPost()
        {
            try
            {
                Session.Clear();
                return Json(new { success = true, message = "Đăng xuất thành công" });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        private string ValidatePaymentProof(HttpPostedFileBase file)
        {
            if (file == null || file.ContentLength == 0)
            {
                return "Vui lòng tải lên ảnh chứng từ chuyển khoản.";
            }

            const int maxSizeBytes = 5 * 1024 * 1024;
            if (file.ContentLength > maxSizeBytes)
            {
                return "Ảnh chứng từ không được vượt quá 5MB.";
            }

            var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
            var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? string.Empty;
            if (!allowedExtensions.Contains(ext))
            {
                return "Định dạng ảnh không hợp lệ. Vui lòng chọn JPG, PNG, GIF hoặc WEBP.";
            }

            if (string.IsNullOrWhiteSpace(file.ContentType) || !file.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
            {
                return "Vui lòng chọn đúng file hình ảnh.";
            }

            return null;
        }

        private string SavePaymentProofFile(HttpPostedFileBase file, string orderNumber)
        {
            try
            {
                var ext = Path.GetExtension(file.FileName)?.ToLowerInvariant() ?? ".jpg";
                var uploadsFolder = Server.MapPath("~/Content/uploads/payment_proofs");
                if (!Directory.Exists(uploadsFolder))
                {
                    Directory.CreateDirectory(uploadsFolder);
                }

                var safeOrder = string.IsNullOrWhiteSpace(orderNumber)
                    ? "order"
                    : new string(orderNumber.Where(char.IsLetterOrDigit).ToArray());
                var fileName = $"{safeOrder}_{DateTime.UtcNow:yyyyMMddHHmmssfff}_{Guid.NewGuid():N}{ext}";
                var physicalPath = Path.Combine(uploadsFolder, fileName);
                file.SaveAs(physicalPath);
                return $"/Content/uploads/payment_proofs/{fileName}";
            }
            catch
            {
                return null;
            }
        }

        // ===== Favorites APIs =====
        [HttpPost]
        [Route("Home/ToggleFavorite")]
        public ActionResult ToggleFavorite(int? productId)
        {
            // Guard: productId phải hợp lệ - tránh 500 do model binding fail
            if (!productId.HasValue || productId.Value <= 0)
                return Json(new { success = false, message = "ProductId không hợp lệ." });

            if (Session["UserId"] == null)
                return Json(new { success = false, message = "Chưa đăng nhập" });

            var userId = (int)Session["UserId"];
            try
            {
                var nowFav = _users.ToggleFavorite(userId, productId.Value);
                return Json(new { success = true, favorited = nowFav });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpGet]
        [Route("Home/GetUserFavoriteIds")]
        public ActionResult GetUserFavoriteIds()
        {
            if (Session["UserId"] == null) return Json(new { success = false, message = "Chưa đăng nhập" }, JsonRequestBehavior.AllowGet);
            var userId = (int)Session["UserId"];
            try
            {
                var ids = _users.GetUserFavoriteProductIds(userId);
                return Json(new { success = true, ids = ids }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        [Route("Home/GetUserFavoriteProducts")]
        public ActionResult GetUserFavoriteProducts()
        {
            if (Session["UserId"] == null) return Json(new { success = false, message = "Chưa đăng nhập" }, JsonRequestBehavior.AllowGet);
            var userId = (int)Session["UserId"];
            try
            {
                var dt = _users.GetUserFavoriteProducts(userId);
                var list = new System.Collections.Generic.List<object>();
                foreach (System.Data.DataRow row in dt.Rows)
                {
                    list.Add(new { id = (int)row["Id"], name = (string)row["Name"], image = row["Image"] as string, price = Convert.ToInt32(row["Price"]) });
                }
                return Json(new { success = true, products = list }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // POST: Upload image (for delivery proof, payment proof, etc.)
        [HttpPost]
        public ActionResult UploadImage()
        {
            try
            {
                if (Request.Files.Count == 0)
                {
                    return Json(new { success = false, message = "Không có file được upload" });
                }

                var file = Request.Files[0];
                if (file == null || file.ContentLength == 0)
                {
                    return Json(new { success = false, message = "File rỗng" });
                }

                // Validate file type
                var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
                var fileExtension = System.IO.Path.GetExtension(file.FileName)?.ToLowerInvariant();
                if (string.IsNullOrEmpty(fileExtension) || !allowedExtensions.Contains(fileExtension))
                {
                    return Json(new { success = false, message = "Chỉ chấp nhận file ảnh (jpg, jpeg, png, gif, webp)" });
                }

                // Validate file size (max 5MB)
                if (file.ContentLength > 5 * 1024 * 1024)
                {
                    return Json(new { success = false, message = "File quá lớn. Tối đa 5MB" });
                }

                // Generate unique filename
                var fileName = Guid.NewGuid().ToString("N") + fileExtension;
                var uploadPath = Server.MapPath("~/Content/uploads/");
                
                // Create directory if not exists
                if (!System.IO.Directory.Exists(uploadPath))
                {
                    System.IO.Directory.CreateDirectory(uploadPath);
                }

                var filePath = System.IO.Path.Combine(uploadPath, fileName);
                file.SaveAs(filePath);

                var fileUrl = Url.Content($"~/Content/uploads/{fileName}");
                return Json(new { success = true, url = fileUrl, message = "Upload thành công" });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi khi upload: " + ex.Message });
            }
        }
    }
}