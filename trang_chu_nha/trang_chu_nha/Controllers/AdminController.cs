using System;
using System.Collections.Generic;
using System.Data;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Mvc;
using trang_chu_nha.Data;
using trang_chu_nha.Utils;

namespace trang_chu_nha.Controllers
{
    [RoutePrefix("Admin")]
    public class AdminController : BaseController
    {
        private readonly UserRepository _users = new UserRepository();

        public class DiscountCodeInput
        {
            public string Code { get; set; }
            public string DiscountType { get; set; }
            public decimal DiscountValue { get; set; }
            public decimal? MinOrderAmount { get; set; }
            public decimal? MaxDiscountAmount { get; set; }
            public int? UsageLimit { get; set; }
            public DateTime? StartDate { get; set; }
            public DateTime? EndDate { get; set; }
            public string Description { get; set; }
        }

        private bool IsPortalAuthenticated()
        {
            return Session["IsAdmin"] != null && Session["IsAdmin"] is bool flag && flag;
        }

        private bool IsSuperAdmin()
        {
            var role = Session["Role"] as string;
            return !string.IsNullOrWhiteSpace(role) && role.Equals("Admin", StringComparison.OrdinalIgnoreCase);
        }

        private bool IsStaffUser()
        {
            var role = Session["Role"] as string;
            return !string.IsNullOrWhiteSpace(role) && role.Equals("Staff", StringComparison.OrdinalIgnoreCase);
        }

        private bool HasPermission(string permissionKey)
        {
            if (!IsPortalAuthenticated()) return false;
            if (IsSuperAdmin()) return true;
            if (string.IsNullOrWhiteSpace(permissionKey)) return true;
            return Session[permissionKey] is bool allowed && allowed;
        }

        private JsonResult UnauthorizedJson(JsonRequestBehavior behavior = JsonRequestBehavior.DenyGet)
        {
            return Json(new { success = false, message = "Unauthorized" }, behavior);
        }

        private static bool ParseCheckbox(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return false;
            var normalized = input.Trim().ToLowerInvariant();
            return normalized == "true" || normalized == "1" || normalized == "on" || normalized == "checked";
        }

        private static DateTime? ParseNullableDateTime(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return null;
            DateTime parsed;
            if (DateTime.TryParse(input, out parsed))
            {
                return parsed;
            }
            return null;
        }
        private static string NormalizeStatus(string s)
        {
            if (string.IsNullOrWhiteSpace(s)) return "Pending";
            s = s.Trim();
            if (string.Equals(s, "Approved", StringComparison.OrdinalIgnoreCase)) return "Approved";
            if (string.Equals(s, "Rejected", StringComparison.OrdinalIgnoreCase)) return "Rejected";
            if (string.Equals(s, "Pending", StringComparison.OrdinalIgnoreCase)) return "Pending";
            return s;
        }
        private static string NormalizePayment(string p)
        {
            if (string.IsNullOrWhiteSpace(p)) return "COD";
            p = p.Trim();
            if (p.Equals("cod", StringComparison.OrdinalIgnoreCase)) return "COD";
            return p;
        }

        private static string NormalizeCategoryKey(string category)
        {
            if (string.IsNullOrWhiteSpace(category)) return string.Empty;
            var normalized = category.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
            var builder = new StringBuilder(normalized.Length);
            foreach (var ch in normalized)
            {
                var categoryInfo = CharUnicodeInfo.GetUnicodeCategory(ch);
                if (categoryInfo != UnicodeCategory.NonSpacingMark && !char.IsWhiteSpace(ch))
                {
                    builder.Append(ch);
                }
            }
            return builder.ToString();
        }

        // GET: /Admin
        [Route("")]
        [Route("Index")]
        public ActionResult Index()
        {
            // Check if user is admin
            if (!IsPortalAuthenticated())
            {
                return RedirectToAction("Index", "Home");
            }

            ViewBag.IsSuperAdmin = IsSuperAdmin();
            ViewBag.IsStaffUser = IsStaffUser();
            ViewBag.CanManageOrders = HasPermission("CanManageOrders");
            ViewBag.CanManageInventory = HasPermission("CanManageInventory");
            ViewBag.CanManageSaleOff = HasPermission("CanManageSaleOff");
            ViewBag.CanViewRevenue = HasPermission("CanViewRevenue");

            return View("Admin");
        }

        // GET: /Admin/Logout
        public ActionResult Logout()
        {
            Session.Clear();
            return RedirectToAction("Index", "Home");
        }

        // API: Get all users
        [HttpGet]
        [Route("GetAllUsers")]
        public ActionResult GetAllUsers()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!IsSuperAdmin())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var usersTable = _users.GetAllUsers();
                var users = new List<object>();

                foreach (DataRow row in usersTable.Rows)
                {
                    users.Add(new
                    {
                        id = Convert.ToInt64(row["Id"]),
                        userName = row["UserName"] as string,
                        email = row["Email"] as string,
                        fullName = row["FullName"] as string,
                        createdAt = row["CreatedAt"] as DateTime?,
                        isActive = row.Table.Columns.Contains("IsActive") && row["IsActive"] != DBNull.Value 
                            ? Convert.ToBoolean(row["IsActive"]) 
                            : true
                    });
                }

                return Json(new { success = true, users = users }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        [Route("GetStaffAccounts")]
        public ActionResult GetStaffAccounts()
        {
            try
            {
                if (!IsPortalAuthenticated() || !IsSuperAdmin())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var table = _users.GetStaffAccounts();
                var list = new List<object>();
                foreach (DataRow row in table.Rows)
                {
                    list.Add(new
                    {
                        id = row.Field<int>("Id"),
                        userName = row["UserName"] as string,
                        email = row["Email"] as string,
                        fullName = row["FullName"] as string,
                        createdAt = row["CreatedAt"] as DateTime?,
                        role = row["Role"] as string,
                        canManageOrders = row.Field<bool?>("CanManageOrders") ?? false,
                        canManageInventory = row.Field<bool?>("CanManageInventory") ?? false,
                        canManageSaleOff = row.Field<bool?>("CanManageSaleOff") ?? false,
                        canViewRevenue = row.Field<bool?>("CanViewRevenue") ?? false,
                        isActive = row.Field<bool?>("IsActive") ?? true
                    });
                }

                return Json(new { success = true, staff = list }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpPost]
        [Route("CreateStaffAccount")]
        public ActionResult CreateStaffAccount()
        {
            try
            {
                if (!IsPortalAuthenticated() || !IsSuperAdmin())
                {
                    return UnauthorizedJson();
                }

                var userName = (Request.Form["userName"] ?? string.Empty).Trim();
                var email = (Request.Form["email"] ?? string.Empty).Trim();
                var fullName = (Request.Form["fullName"] ?? string.Empty).Trim();
                var password = Request.Form["password"] ?? string.Empty;

                if (string.IsNullOrWhiteSpace(userName) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
                {
                    return Json(new { success = false, message = "Vui lòng nhập đầy đủ tên đăng nhập, email và mật khẩu." });
                }

                if (_users.ExistsByUserNameOrEmail(userName, email))
                {
                    return Json(new { success = false, message = "Tên đăng nhập hoặc email đã tồn tại." });
                }

                var canManageOrders = ParseCheckbox(Request.Form["canManageOrders"]);
                var canManageInventory = ParseCheckbox(Request.Form["canManageInventory"]);
                var canManageSaleOff = ParseCheckbox(Request.Form["canManageSaleOff"]);
                var canViewRevenue = ParseCheckbox(Request.Form["canViewRevenue"]);

                var pair = PasswordHasher.HashPassword(password);
                var newId = _users.CreateUser(
                    userName,
                    email,
                    string.IsNullOrWhiteSpace(fullName) ? userName : fullName,
                    pair.hash,
                    pair.salt,
                    phone: null,
                    address: null,
                    role: "Staff",
                    canManageOrders: canManageOrders,
                    canManageInventory: canManageInventory,
                    canManageSaleOff: canManageSaleOff,
                    canViewRevenue: canViewRevenue);

                return Json(new
                {
                    success = true,
                    staffId = newId,
                    message = "Đã tạo tài khoản nhân viên thành công."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("UpdateStaffPermissions")]
        public ActionResult UpdateStaffPermissions(int staffId, bool canManageOrders, bool canManageInventory, bool canManageSaleOff, bool canViewRevenue, bool? isActive = null)
        {
            try
            {
                if (!IsPortalAuthenticated() || !IsSuperAdmin())
                {
                    return UnauthorizedJson();
                }

                if (staffId <= 0)
                {
                    return Json(new { success = false, message = "ID nhân viên không hợp lệ." });
                }

                var success = _users.UpdateStaffPermissions(staffId, canManageOrders, canManageInventory, canManageSaleOff, canViewRevenue, isActive);
                return Json(new
                {
                    success,
                    message = success ? "Đã cập nhật quyền cho nhân viên." : "Không thể cập nhật quyền."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Get all cart items
        [HttpGet]
        [Route("GetAllCartItems")]
        public ActionResult GetAllCartItems()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var cartItemsTable = _users.GetAllCartItems();
                var cartItems = new List<object>();

                foreach (DataRow row in cartItemsTable.Rows)
                {
                    cartItems.Add(new
                    {
                        id = row.Field<long>("Id"),
                        userId = row.Field<int>("UserId"),
                        userName = row.Field<string>("UserName"),
                        productId = row.Field<int>("ProductId"),
                        productName = row.Field<string>("ProductName"),
                        quantity = row.Field<int>("Quantity"),
                        size = row.Field<string>("Size"),
                        price = row.Field<decimal?>("Price") ?? 0m,
                        totalPrice = row.Field<decimal?>("TotalPrice") ?? 0m,
                        addedAt = row.Field<DateTime?>("AddedAt")
                    });
                }

                return Json(new { success = true, cartItems = cartItems }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Get all orders
        [HttpGet]
        [Route("GetAllOrders")]
        public ActionResult GetAllOrders()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var ordersTable = _users.GetAllOrders();
                var orders = new List<object>();

                foreach (DataRow row in ordersTable.Rows)
                {
                    Func<string, string> getString = col =>
                        ordersTable.Columns.Contains(col) && row[col] != DBNull.Value ? row[col]?.ToString() : null;
                    Func<string, decimal?> getDecimal = col =>
                        ordersTable.Columns.Contains(col) && row[col] != DBNull.Value ? (decimal?)Convert.ToDecimal(row[col]) : null;
                    Func<string, DateTime?> getDate = col =>
                        ordersTable.Columns.Contains(col) && row[col] != DBNull.Value ? (DateTime?)Convert.ToDateTime(row[col]) : null;

                    orders.Add(new
                    {
                        id = Convert.ToInt64(row["Id"]),
                        orderNumber = getString("OrderNumber"),
                        customerName = getString("CustomerName"),
                        customerPhone = getString("CustomerPhone"),
                        customerAddress = getString("CustomerAddress"),
                        paymentMethod = NormalizePayment(getString("PaymentMethod")),
                        paymentProvider = getString("PaymentProvider"),
                        totalAmount = getDecimal("Total") ?? 0m,
                        status = NormalizeStatus(getString("Status")),
                        paymentStatus = getString("PaymentStatus"),
                        paymentProofUrl = getString("PaymentIntentId"),
                        voucherCode = getString("VoucherCode"),
                        discountAmount = getDecimal("DiscountAmount") ?? 0m,
                        shippingFee = getDecimal("ShippingFee") ?? 0m,
                        createdAt = getDate("CreatedAt"),
                        approvedAt = getDate("ApprovedAt"),
                        notes = getString("Notes"),
                        userName = getString("UserName"),
                        customerEmail = getString("CustomerEmail")
                    });
                }

                return Json(new { success = true, orders = orders }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }


        // API: Get order items
        [HttpGet]
        [Route("GetOrderItems/{orderId}")]
        public ActionResult GetOrderItems(int orderId)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var orderInfo = _users.GetOrderInfo(orderId);
                var orderItemsTable = _users.GetOrderItems(orderId);
                var orderItems = new List<object>();

                foreach (DataRow row in orderItemsTable.Rows)
                {
                    var unitObj = row["UnitPrice"];
                    var totalObj = row["TotalPrice"];
                    orderItems.Add(new
                    {
                        id = row.Field<long>("Id"),
                        productId = row.Field<int>("ProductId"),
                        productName = row.Field<string>("ProductName"),
                        size = row.Field<string>("Size"),
                        quantity = row.Field<int>("Quantity"),
                        unitPrice = unitObj == DBNull.Value ? 0m : Convert.ToDecimal(unitObj),
                        totalPrice = totalObj == DBNull.Value ? (unitObj == DBNull.Value ? 0m : Convert.ToDecimal(unitObj) * row.Field<int>("Quantity")) : Convert.ToDecimal(totalObj),
                        image = row.Field<string>("Image")
                    });
                }

                var info = orderInfo == null ? null : new
                {
                    id = orderInfo.Field<long>("Id"),
                    orderNumber = orderInfo.Field<string>("OrderNumber"),
                    customerName = orderInfo.Field<string>("CustomerName"),
                    customerEmail = orderInfo.Field<string>("CustomerEmail"),
                    customerPhone = orderInfo.Field<string>("CustomerPhone"),
                    customerAddress = orderInfo.Field<string>("CustomerAddress"),
                    paymentMethod = orderInfo.Field<string>("PaymentMethod"),
                    paymentProvider = orderInfo.Field<string>("PaymentProvider"),
                    totalAmount = orderInfo.Field<decimal?>("TotalAmount") ?? 0m,
                    status = orderInfo.Field<string>("Status"),
                    createdAt = orderInfo.Field<DateTime?>("CreatedAt"),
                    paymentStatus = orderInfo.Field<string>("PaymentStatus"),
                    paymentProofUrl = orderInfo.Field<string>("PaymentIntentId"),
                    voucherCode = orderInfo.Field<string>("VoucherCode"),
                    discountAmount = orderInfo.Field<decimal?>("DiscountAmount") ?? 0m,
                    shippingFee = orderInfo.Field<decimal?>("ShippingFee") ?? 0m
                };

                return Json(new { success = true, order = info, orderItems = orderItems }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Update order status
        [HttpPost]
        [Route("UpdateOrderStatus")]
        public ActionResult UpdateOrderStatus(int orderId, string status, string notes = null)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson();
                }

                int adminId = (int)Session["AdminId"];
                bool success = _users.UpdateOrderStatus(orderId, status, adminId, notes);

                if (success)
                {
                    return Json(new { success = true, message = "Cập nhật trạng thái đơn hàng thành công" });
                }
                else
                {
                    return Json(new { success = false, message = "Cập nhật trạng thái đơn hàng thất bại" });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Update product stock
        [HttpPost]
        [Route("UpdateProductStock")]
        public ActionResult UpdateProductStock(int productId, int newStock)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }

                bool success = _users.UpdateProductStock(productId, newStock);

                if (success)
                {
                    return Json(new { success = true, message = "Cập nhật kho thành công" });
                }
                else
                {
                    return Json(new { success = false, message = "Cập nhật kho thất bại" });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Get all products for inventory management
        [HttpGet]
        [Route("GetAllProducts")]
        public ActionResult GetAllProducts()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var productsTable = _users.GetAllProductsForAdmin();
                var products = new List<object>();

                foreach (DataRow row in productsTable.Rows)
                {
                    products.Add(new
                    {
                        id = (int)row["Id"],
                        name = row["Name"] as string,
                        price = Convert.ToDecimal(row["Price"]),
                        category = row["Category"] as string,
                        image = row["Image"] as string,
                        description = row["Description"] as string,
                        stock = Convert.ToInt32(row["Stock"]),
                        active = Convert.ToBoolean(row["Active"])
                    });
                }

                return Json(new { success = true, products = products }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        [Route("GetSalePrograms")]
        public ActionResult GetSalePrograms(bool includeInactive = false)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var table = _users.GetSaleOffProducts(includeInactive);
                var list = new List<object>();
                foreach (DataRow row in table.Rows)
                {
                    list.Add(new
                    {
                        productId = row.Field<int>("Id"),
                        name = row["Name"] as string,
                        category = row["Category"] as string,
                        price = row.Field<decimal?>("Price") ?? 0m,
                        salePercent = row.Field<decimal?>("SalePercent") ?? 0m,
                        salePrice = row.Field<decimal?>("SalePrice") ?? 0m,
                        saleActive = row.Field<bool>("SaleActive"),
                        saleStart = row["SaleStart"] as DateTime?,
                        saleEnd = row["SaleEnd"] as DateTime?,
                        image = row["Image"] as string,
                        description = row["SaleDescription"] as string ?? row["Description"] as string
                    });
                }

                return Json(new { success = true, salePrograms = list }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // =============================
        // Discount Codes Management
        // =============================


        [HttpPost]
        [Route("UpsertDiscountCode")]
        public ActionResult UpsertDiscountCode(DiscountCodeInput model)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson();
                }

                if (model == null || string.IsNullOrWhiteSpace(model.Code) || string.IsNullOrWhiteSpace(model.DiscountType))
                {
                    return Json(new { success = false, message = "Vui lòng nhập đầy đủ thông tin mã giảm giá." });
                }

                var code = model.Code.Trim().ToUpperInvariant();
                var type = model.DiscountType == "Fixed" ? "Fixed" : "Percentage";

                if (model.DiscountValue <= 0)
                {
                    return Json(new { success = false, message = "Giá trị giảm phải lớn hơn 0." });
                }

                if (type == "Percentage" && model.DiscountValue > 90)
                {
                    return Json(new { success = false, message = "Phần trăm giảm không nên vượt quá 90%." });
                }

                if (model.StartDate.HasValue && model.EndDate.HasValue && model.EndDate < model.StartDate)
                {
                    return Json(new { success = false, message = "Ngày kết thúc phải sau ngày bắt đầu." });
                }

                var id = _users.UpsertDiscountCode(
                    code,
                    type,
                    model.DiscountValue,
                    model.MinOrderAmount,
                    model.MaxDiscountAmount,
                    model.UsageLimit,
                    model.StartDate,
                    model.EndDate,
                    model.Description
                );

                return Json(new { success = true, id, message = "Đã lưu mã giảm giá." });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("SetDiscountCodeActive")]
        public ActionResult SetDiscountCodeActive(int id, bool isActive)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson();
                }

                if (id <= 0)
                {
                    return Json(new { success = false, message = "Mã giảm giá không hợp lệ." });
                }

                var ok = _users.SetDiscountCodeActive(id, isActive);
                return Json(new
                {
                    success = ok,
                    message = ok ? (isActive ? "Đã kích hoạt mã giảm giá." : "Đã gỡ mã giảm giá.") : "Không thể cập nhật trạng thái mã."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("SetSaleProgram")]
        public ActionResult SetSaleProgram(int productId, string discountPercent, string startDate, string endDate, string description)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson();
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                decimal discount;
                if (!TryParseDecimal(discountPercent, out discount) || discount <= 0 || discount >= 90)
                {
                    return Json(new { success = false, message = "Phần trăm giảm giá phải lớn hơn 0 và nhỏ hơn 90." });
                }

                var startAt = ParseNullableDateTime(startDate);
                var endAt = ParseNullableDateTime(endDate);
                if (startAt.HasValue && endAt.HasValue && endAt < startAt)
                {
                    return Json(new { success = false, message = "Thời gian kết thúc phải sau thời gian bắt đầu." });
                }

                var ok = _users.SetProductSale(productId, discount, startAt, endAt, description);
                return Json(new
                {
                    success = ok,
                    message = ok ? "Đã cập nhật chương trình sale cho sản phẩm." : "Không thể cập nhật sale."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("DisableSaleProgram")]
        public ActionResult DisableSaleProgram(int productId)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson();
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                var ok = _users.DisableProductSale(productId);
                return Json(new
                {
                    success = ok,
                    message = ok ? "Đã tắt chương trình sale của sản phẩm." : "Không thể tắt chương trình sale."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("~/Admin/CreateProduct")]
        public ActionResult CreateProduct()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }

                var name = (Request.Form["name"] ?? string.Empty).Trim();
                var category = (Request.Form["category"] ?? string.Empty).Trim();
                var description = Request.Form["description"] ?? string.Empty;
                var priceRaw = (Request.Form["price"] ?? string.Empty).Trim();
                var stockRaw = (Request.Form["stock"] ?? string.Empty).Trim();

                if (string.IsNullOrWhiteSpace(name))
                {
                    return Json(new { success = false, message = "Tên sản phẩm không được để trống." });
                }

                if (string.IsNullOrWhiteSpace(category))
                {
                    return Json(new { success = false, message = "Vui lòng chọn danh mục." });
                }

                decimal price;
                if (!TryParseDecimal(priceRaw, out price) || price < 0)
                {
                    return Json(new { success = false, message = "Giá sản phẩm không hợp lệ." });
                }

                int stock = 0;
                if (!string.IsNullOrWhiteSpace(stockRaw) && !int.TryParse(stockRaw, NumberStyles.Integer, CultureInfo.InvariantCulture, out stock))
                {
                    return Json(new { success = false, message = "Số lượng tồn không hợp lệ." });
                }
                if (stock < 0) stock = 0;

                var categoryKey = NormalizeCategoryKey(category);
                bool isSizeCategory = categoryKey == "ao" || categoryKey == "quan" || categoryKey == "vay";

                var sizeCodes = new[] { "S", "M", "L", "XL" };
                var sizeStocks = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                
                if (isSizeCategory)
                {
                    foreach (var code in sizeCodes)
                    {
                        var key = $"stock_{code}";
                        var raw = Request.Form[key];
                        if (string.IsNullOrWhiteSpace(raw))
                        {
                            sizeStocks[code] = 0;
                            continue;
                        }

                        int parsed;
                        if (!int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out parsed) || parsed < 0)
                        {
                            return Json(new { success = false, message = $"Số lượng cho size {code} không hợp lệ." });
                        }
                        sizeStocks[code] = parsed;
                    }
                    stock = sizeStocks.Values.Sum();
                }

                string imagePath = null;
                var file = Request.Files["image"];
                if (file != null && file.ContentLength > 0)
                {
                    var uploadsFolder = Server.MapPath("~/Content/uploads/products");
                    if (!Directory.Exists(uploadsFolder))
                    {
                        Directory.CreateDirectory(uploadsFolder);
                    }

                    var extension = Path.GetExtension(file.FileName);
                    var safeExtension = string.IsNullOrWhiteSpace(extension) ? ".jpg" : extension;
                    var filename = $"{Guid.NewGuid():N}{safeExtension}";
                    var physicalPath = Path.Combine(uploadsFolder, filename);
                    file.SaveAs(physicalPath);
                    imagePath = $"/Content/uploads/products/{filename}";
                }

                var newProductId = _users.CreateProduct(name, price, category, imagePath, description, stock);
                if (newProductId <= 0)
                {
                    return Json(new { success = false, message = "Không thể tạo sản phẩm." });
                }

                bool variantSuccess = true;
                if (isSizeCategory)
                {
                    foreach (var code in sizeCodes)
                    {
                        sizeStocks.TryGetValue(code, out int variantStock);
                        if (!_users.UpsertProductVariant(newProductId, code, null, variantStock))
                        {
                            variantSuccess = false;
                        }
                    }
                }
                else
                {
                    variantSuccess = _users.UpsertProductVariant(newProductId, null, null, stock);
                }

                if (!variantSuccess)
                {
                    return Json(new { success = false, message = "Không thể tạo biến thể sản phẩm." });
                }

                return Json(new
                {
                    success = true,
                    productId = newProductId,
                    image = imagePath
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("~/Admin/DeactivateProduct")]
        public ActionResult DeactivateProduct(int productId)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                var ok = _users.DeactivateProduct(productId);
                return Json(new { success = ok, message = ok ? "Đã gỡ sản phẩm khỏi cửa hàng." : "Không thể gỡ sản phẩm." });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("~/Admin/ActivateProduct")]
        public ActionResult ActivateProduct(int productId)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                var ok = _users.ActivateProduct(productId);
                return Json(new { success = ok, message = ok ? "Đã kích hoạt sản phẩm thành công." : "Không thể kích hoạt sản phẩm." });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("~/Admin/UpdateProductName")]
        public ActionResult UpdateProductName(int productId, string newName)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                newName = (newName ?? string.Empty).Trim();
                if (string.IsNullOrWhiteSpace(newName))
                {
                    return Json(new { success = false, message = "Tên sản phẩm không được để trống." });
                }

                if (newName.Length > 255)
                {
                    return Json(new { success = false, message = "Tên sản phẩm không được vượt quá 255 ký tự." });
                }

                var ok = _users.UpdateProductName(productId, newName);
                return Json(new
                {
                    success = ok,
                    message = ok ? "Đã cập nhật tên sản phẩm thành công." : "Không thể cập nhật tên sản phẩm."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("DeleteProduct")]
        public ActionResult DeleteProduct(int productId)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "Mã sản phẩm không hợp lệ." });
                }

                var success = _users.DeleteProduct(productId);
                return Json(new
                {
                    success,
                    message = success ? "Đã xóa sản phẩm vĩnh viễn thành công." : "Không thể xóa sản phẩm. Có thể sản phẩm đang được sử dụng trong đơn hàng."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        private static bool TryParseDecimal(string input, out decimal value)
        {
            value = 0m;
            if (string.IsNullOrWhiteSpace(input)) return false;
            var normalized = input.Trim().Replace(".", "").Replace(" ", "");
            normalized = normalized.Replace(",", ".");
            return decimal.TryParse(normalized, NumberStyles.AllowDecimalPoint | NumberStyles.AllowThousands, CultureInfo.InvariantCulture, out value);
        }

        // ===== Inventory variants APIs =====
        [HttpGet]
        [Route("GetAllSizes")]
        public ActionResult GetAllSizes()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }
                var t = _users.GetAllSizes();
                var sizes = new List<object>();
                foreach (DataRow row in t.Rows)
                {
                    sizes.Add(new { id = row.Field<int>("Id"), code = row.Field<string>("Code"), name = row.Field<string>("DisplayName") });
                }
                return Json(new { success = true, sizes = sizes }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        [Route("GetProductVariants")]
        public ActionResult GetProductVariants(int productId)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (productId <= 0)
                {
                    return Json(new { success = false, message = "ID sản phẩm không hợp lệ" }, JsonRequestBehavior.AllowGet);
                }

                var t = _users.GetProductVariants(productId);
                var variants = new List<object>();
                
                if (t != null && t.Rows != null && t.Rows.Count > 0)
                {
                    foreach (DataRow row in t.Rows)
                    {
                        try
                        {
                            // Check if SizeCode column exists
                            string sizeCode = null;
                            string sizeName = null;
                            
                            if (row.Table.Columns.Contains("SizeCode") && !row.IsNull("SizeCode"))
                            {
                                sizeCode = row.Field<string>("SizeCode");
                            }
                            
                            if (row.Table.Columns.Contains("SizeName") && !row.IsNull("SizeName"))
                            {
                                sizeName = row.Field<string>("SizeName");
                            }
                            else if (!string.IsNullOrEmpty(sizeCode))
                            {
                                sizeName = sizeCode;
                            }
                            
                            variants.Add(new
                            {
                                id = row.Field<int>("Id"),
                                productId = row.Field<int>("ProductId"),
                                sizeCode = sizeCode,
                                sizeName = sizeName ?? "N/A",
                                sku = row.Table.Columns.Contains("SKU") && !row.IsNull("SKU") ? row.Field<string>("SKU") : null,
                                stock = row.Table.Columns.Contains("Stock") && !row.IsNull("Stock") ? row.Field<int>("Stock") : 0,
                                updatedAt = row.Table.Columns.Contains("UpdatedAt") && !row.IsNull("UpdatedAt") ? (DateTime?)row.Field<DateTime?>("UpdatedAt") : null
                            });
                        }
                        catch (Exception rowEx)
                        {
                            // Log row error but continue processing other rows
                            System.Diagnostics.Debug.WriteLine($"Error processing variant row: {rowEx.Message}");
                        }
                    }
                }

                return Json(new { success = true, variants = variants }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                System.Diagnostics.Debug.WriteLine($"GetProductVariants error: {ex.Message}");
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpPost]
        [Route("UpdateProductVariantStock")]
        public ActionResult UpdateProductVariantStock(int productId, string sizeCode, int stock)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return Json(new { success = false, message = "Bạn không có quyền quản lý kho hàng" });
                }

                var success = _users.UpdateProductVariantStock(productId, sizeCode, stock);
                if (success)
                {
                    return Json(new { success = true, message = "Cập nhật tồn kho thành công" });
                }
                else
                {
                    return Json(new { success = false, message = "Không tìm thấy sản phẩm hoặc size" });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("UpsertVariant")]
        public ActionResult UpsertVariant(int productId, string sizeCode, string sku, int stock)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }
                bool ok = _users.UpsertProductVariant(productId, string.IsNullOrWhiteSpace(sizeCode) ? null : sizeCode, sku, stock);
                return Json(new { success = ok });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("UpdateVariantStock")]
        public ActionResult UpdateVariantStock(int variantId, int newStock)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }
                bool ok = _users.UpdateVariantStock(variantId, newStock);
                return Json(new { success = ok });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("AdjustVariantStock")]
        public ActionResult AdjustVariantStock(int variantId, int delta)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageInventory"))
                {
                    return UnauthorizedJson();
                }
                bool ok = _users.UpdateVariantStockDelta(variantId, delta);
                return Json(new { success = ok });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Get all feedbacks
        [HttpGet]
        [Route("GetFeedbacks")]
        public ActionResult GetFeedbacks()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var t = _users.GetAllFeedbacks();
                var list = new List<object>();
                foreach (DataRow row in t.Rows)
                {
                    list.Add(new
                    {
                        id = row.Field<long>("Id"),
                        customerName = row.Field<string>("CustomerName"),
                        email = row.Field<string>("Email"),
                        type = row.Table.Columns.Contains("Type") ? (row["Type"] as string) : null,
                        rating = row.Field<int?>("Rating") ?? 0,
                        message = row.Field<string>("Message"),
                        createdAt = row.Field<DateTime?>("CreatedAt"),
                        adminReply = row.Table.Columns.Contains("AdminReply") ? row["AdminReply"] as string : null,
                        replyBy = row.Table.Columns.Contains("ReplyBy") ? row["ReplyBy"] as string : null,
                        replyAt = row.Table.Columns.Contains("ReplyAt") ? row.Field<DateTime?>("ReplyAt") : null,
                        isResolved = row.Table.Columns.Contains("IsResolved") && row["IsResolved"] != DBNull.Value ? (bool)row["IsResolved"] : false
                    });
                }
                return Json(new { success = true, feedbacks = list }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpGet]
        [Route("GetDashboardStats")]
        public ActionResult GetDashboardStats()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var s = _users.GetDashboardStats();
                return Json(new
                {
                    success = true,
                    totalUsers = s.totalUsers,
                    totalProducts = s.totalProducts,
                    totalOrders = s.totalOrders,
                    pendingOrders = s.pendingOrders
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpPost]
        [Route("ReplyFeedback")]
        public ActionResult ReplyFeedback(long feedbackId, string replyMessage)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }
                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson();
                }
                if (feedbackId <= 0)
                {
                    return Json(new { success = false, message = "Feedback không hợp lệ." });
                }
                replyMessage = (replyMessage ?? string.Empty).Trim();
                if (replyMessage.Length < 3)
                {
                    return Json(new { success = false, message = "Nội dung phản hồi phải có ít nhất 3 ký tự." });
                }

                var adminName = (Session["AdminFullName"] as string)?.Trim();
                if (string.IsNullOrWhiteSpace(adminName))
                {
                    adminName = Session["AdminName"] as string ?? "Admin";
                }

                var success = _users.UpdateFeedbackReply(feedbackId, replyMessage, adminName);
                if (!success)
                {
                    return Json(new { success = false, message = "Không thể cập nhật phản hồi. Vui lòng thử lại." });
                }

                return Json(new
                {
                    success = true,
                    reply = replyMessage,
                    replyBy = adminName,
                    replyAt = DateTime.Now
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Revenue summary
        [HttpGet]
        [Route("GetRevenueSummary")]
        public ActionResult GetRevenueSummary()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanViewRevenue"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var s = _users.GetRevenueSummary();
                return Json(new { success = true, total = s.total, month = s.month, today = s.today }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Revenue detailed stats
        [HttpGet]
        [Route("GetRevenueDetailedStats")]
        public ActionResult GetRevenueDetailedStats()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanViewRevenue"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var s = _users.GetRevenueDetailedStats();
                return Json(new { 
                    success = true, 
                    today = s.today, 
                    todayOrders = s.todayOrders,
                    month = s.month, 
                    monthOrders = s.monthOrders,
                    total = s.total, 
                    totalOrders = s.totalOrders,
                    average = s.average
                }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Get approved orders for revenue page
        [HttpGet]
        [Route("GetApprovedOrdersForRevenue")]
        public ActionResult GetApprovedOrdersForRevenue()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanViewRevenue"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var ordersTable = _users.GetApprovedOrdersForRevenue();
                var orders = new List<object>();

                foreach (DataRow row in ordersTable.Rows)
                {
                    orders.Add(new
                    {
                        id = row.Field<long>("Id"),
                        orderNumber = row.Field<string>("OrderNumber"),
                        customerName = row.Field<string>("CustomerName"),
                        createdAt = row.Field<DateTime?>("CreatedAt"),
                        productCount = row.IsNull("ProductCount") ? 0 : Convert.ToInt32(row["ProductCount"]),
                        orderTotal = row.Field<decimal?>("OrderTotal") ?? 0m,
                        paymentMethod = NormalizePayment(row.Field<string>("PaymentMethod"))
                    });
                }

                return Json(new { success = true, orders = orders }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Revenue by date
        [HttpGet]
        [Route("GetRevenueByDate")]
        public ActionResult GetRevenueByDate(string date)
        {
            try
            {
                if (!IsPortalAuthenticated()) return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                if (!HasPermission("CanViewRevenue")) return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                DateTime d;
                if (!DateTime.TryParse(date, out d)) d = DateTime.UtcNow.Date;
                var r = _users.GetRevenueByDate(d);
                return Json(new { success = true, amount = r.amount, orders = r.orders }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // API: Revenue by month
        [HttpGet]
        [Route("GetRevenueByMonth")]
        public ActionResult GetRevenueByMonth(int year, int month)
        {
            try
            {
                if (!IsPortalAuthenticated()) return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                if (!HasPermission("CanViewRevenue")) return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                var r = _users.GetRevenueByMonth(year, month);
                return Json(new { success = true, amount = r.amount, orders = r.orders, avgPerDay = r.avgPerDay }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // ===== Discount Codes Management APIs =====
        [HttpGet]
        [Route("GetAllDiscountCodes")]
        public ActionResult GetAllDiscountCodes()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                if (!HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var discountCodesTable = _users.GetAllDiscountCodes();
                var discountCodes = new List<object>();

                foreach (DataRow row in discountCodesTable.Rows)
                {
                    discountCodes.Add(new
                    {
                        id = row.Field<int>("Id"),
                        code = row.Field<string>("Code"),
                        discountType = row.Field<string>("DiscountType"),
                        discountValue = row.Field<decimal?>("DiscountValue") ?? 0m,
                        minOrderAmount = row.Field<decimal?>("MinOrderAmount"),
                        maxDiscountAmount = row.Field<decimal?>("MaxDiscountAmount"),
                        startDate = row.Field<DateTime?>("StartAt"),
                        endDate = row.Field<DateTime?>("EndAt"),
                        usageLimit = row.Field<int?>("UsageLimit"),
                        usedCount = row.Field<int?>("UsedCount") ?? 0,
                        isActive = row.Field<bool?>("IsActive") ?? true,
                        description = row.Field<string>("Description"),
                        createdAt = row.Field<DateTime?>("CreatedAt")
                    });
                }

                return Json(new { success = true, discountCodes = discountCodes }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpPost]
        [Route("CreateDiscountCode")]
        public ActionResult CreateDiscountCode()
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson();
                }

                var code = (Request.Form["code"] ?? string.Empty).Trim().ToUpperInvariant();
                var discountType = (Request.Form["discountType"] ?? string.Empty).Trim();
                var discountValueRaw = (Request.Form["discountValue"] ?? string.Empty).Trim();
                var minOrderAmountRaw = (Request.Form["minOrderAmount"] ?? string.Empty).Trim();
                var maxDiscountAmountRaw = (Request.Form["maxDiscountAmount"] ?? string.Empty).Trim();
                var startDateRaw = Request.Form["startDate"];
                var endDateRaw = Request.Form["endDate"];
                var usageLimitRaw = Request.Form["usageLimit"];
                var description = (Request.Form["description"] ?? string.Empty).Trim();

                if (string.IsNullOrWhiteSpace(code))
                {
                    return Json(new { success = false, message = "Mã giảm giá không được để trống." });
                }

                if (string.IsNullOrWhiteSpace(discountType) || (discountType != "Percentage" && discountType != "Fixed"))
                {
                    return Json(new { success = false, message = "Loại giảm giá phải là 'Percentage' hoặc 'Fixed'." });
                }

                decimal discountValue;
                if (!TryParseDecimal(discountValueRaw, out discountValue) || discountValue <= 0)
                {
                    return Json(new { success = false, message = "Giá trị giảm giá không hợp lệ." });
                }

                if (discountType == "Percentage" && discountValue > 100)
                {
                    return Json(new { success = false, message = "Phần trăm giảm giá không được vượt quá 100%." });
                }

                decimal? minOrderAmount = null;
                if (!string.IsNullOrWhiteSpace(minOrderAmountRaw))
                {
                    decimal parsed;
                    if (TryParseDecimal(minOrderAmountRaw, out parsed) && parsed > 0)
                    {
                        minOrderAmount = parsed;
                    }
                }

                decimal? maxDiscountAmount = null;
                if (!string.IsNullOrWhiteSpace(maxDiscountAmountRaw))
                {
                    decimal parsed;
                    if (TryParseDecimal(maxDiscountAmountRaw, out parsed) && parsed > 0)
                    {
                        maxDiscountAmount = parsed;
                    }
                }

                DateTime? startDate = ParseNullableDateTime(startDateRaw);
                DateTime? endDate = ParseNullableDateTime(endDateRaw);
                if (startDate.HasValue && endDate.HasValue && endDate < startDate)
                {
                    return Json(new { success = false, message = "Ngày kết thúc phải sau ngày bắt đầu." });
                }

                int? usageLimit = null;
                if (!string.IsNullOrWhiteSpace(usageLimitRaw))
                {
                    int parsed;
                    if (int.TryParse(usageLimitRaw, out parsed) && parsed > 0)
                    {
                        usageLimit = parsed;
                    }
                }

                int? createdBy = Session["AdminId"] as int?;
                // Dùng UpsertDiscountCode thay cho CreateDiscountCode cũ
                var newId = _users.UpsertDiscountCode(
                    code,
                    discountType,
                    discountValue,
                    minOrderAmount,
                    maxDiscountAmount,
                    usageLimit,
                    startDate,
                    endDate,
                    description);

                if (newId <= 0)
                {
                    return Json(new { success = false, message = "Không thể tạo mã giảm giá. Có thể mã đã tồn tại." });
                }

                return Json(new { success = true, discountCodeId = newId, message = "Đã tạo mã giảm giá thành công." });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        [Route("DeleteDiscountCode")]
        public ActionResult DeleteDiscountCode(int discountCodeId)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageSaleOff"))
                {
                    return UnauthorizedJson();
                }

                if (discountCodeId <= 0)
                {
                    return Json(new { success = false, message = "ID mã giảm giá không hợp lệ." });
                }

                var success = _users.DeleteDiscountCode(discountCodeId);
                return Json(new
                {
                    success,
                    message = success ? "Đã xóa mã giảm giá vĩnh viễn." : "Không thể xóa mã giảm giá."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }


        // API: Toggle user active status (Khóa/Mở khóa tài khoản)
        [HttpPost]
        [Route("ToggleUserActive")]
        public ActionResult ToggleUserActive(int userId, bool isActive)
        {
            try
            {
                if (!IsPortalAuthenticated() || !IsSuperAdmin())
                {
                    return UnauthorizedJson();
                }

                if (userId <= 0)
                {
                    return Json(new { success = false, message = "ID người dùng không hợp lệ." });
                }

                // Không cho phép khóa chính mình
                var currentUserId = Session["AdminId"] as int?;
                if (currentUserId.HasValue && currentUserId.Value == userId && !isActive)
                {
                    return Json(new { success = false, message = "Bạn không thể khóa tài khoản của chính mình." });
                }

                var success = _users.SetUserActive(userId, isActive);
                return Json(new
                {
                    success,
                    message = success 
                        ? (isActive ? "Đã mở khóa tài khoản thành công." : "Đã khóa tài khoản thành công.") 
                        : "Không thể cập nhật trạng thái tài khoản."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // API: Delete feedback
        [HttpPost]
        [Route("DeleteFeedback")]
        public ActionResult DeleteFeedback(long feedbackId)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson();
                }

                if (feedbackId <= 0)
                {
                    return Json(new { success = false, message = "ID feedback không hợp lệ." });
                }

                var success = _users.DeleteFeedback(feedbackId);
                return Json(new
                {
                    success,
                    message = success ? "Đã xóa feedback thành công." : "Không thể xóa feedback."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        // =============================
        // Shipper Management APIs
        // =============================
        [HttpPost]
        [Route("CreateShipper")]
        public ActionResult CreateShipper(string userName, string email, string fullName, string password, string phone = null, string address = null)
        {
            try
            {
                if (!IsPortalAuthenticated() || !IsSuperAdmin())
                {
                    return UnauthorizedJson();
                }

                if (string.IsNullOrWhiteSpace(userName) || string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
                {
                    return Json(new { success = false, message = "Vui lòng nhập đầy đủ thông tin." });
                }

                if (_users.ExistsByUserNameOrEmail(userName.Trim(), email.Trim()))
                {
                    return Json(new { success = false, message = "Tên đăng nhập hoặc email đã tồn tại." });
                }

                var pair = PasswordHasher.HashPassword(password);
                var newId = _users.CreateUser(
                    userName.Trim(),
                    email.Trim(),
                    string.IsNullOrWhiteSpace(fullName) ? userName : fullName,
                    pair.hash,
                    pair.salt,
                    phone: phone,
                    address: address,
                    role: "Shipper");

                return Json(new
                {
                    success = true,
                    shipperId = newId,
                    message = "Đã tạo tài khoản shipper thành công."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpGet]
        [Route("GetAllShippers")]
        public ActionResult GetAllShippers()
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var shippersTable = _users.GetAllShippers();
                var shippers = new List<object>();

                foreach (DataRow row in shippersTable.Rows)
                {
                    shippers.Add(new
                    {
                        id = row.Field<int>("Id"),
                        userName = row.Field<string>("UserName"),
                        email = row.Field<string>("Email"),
                        fullName = row.Field<string>("FullName"),
                        phone = row["Phone"] == DBNull.Value ? null : row.Field<string>("Phone"),
                        address = row["Address"] == DBNull.Value ? null : row.Field<string>("Address"),
                        createdAt = row.Field<DateTime?>("CreatedAt"),
                        isActive = row["IsActive"] == DBNull.Value ? true : row.Field<bool>("IsActive")
                    });
                }

                return Json(new { success = true, shippers = shippers }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // =============================
        // Order Packing & Assignment APIs
        // =============================
        [HttpGet]
        [Route("GetOrdersReadyForPacking")]
        public ActionResult GetOrdersReadyForPacking()
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var ordersTable = _users.GetOrdersReadyForPacking();
                var orders = new List<object>();

                foreach (DataRow row in ordersTable.Rows)
                {
                    orders.Add(new
                    {
                        id = row.Field<long>("Id"),
                        orderNumber = row.Field<string>("OrderNumber"),
                        customerName = row.Field<string>("CustomerName"),
                        customerPhone = row["CustomerPhone"] == DBNull.Value ? null : row.Field<string>("CustomerPhone"),
                        customerAddress = row["CustomerAddress"] == DBNull.Value ? null : row.Field<string>("CustomerAddress"),
                        paymentMethod = row["PaymentMethod"] == DBNull.Value ? null : row.Field<string>("PaymentMethod"),
                        totalAmount = row["TotalAmount"] == DBNull.Value ? 0m : Convert.ToDecimal(row["TotalAmount"]),
                        deliveryStatus = row["DeliveryStatus"] == DBNull.Value ? null : row.Field<string>("DeliveryStatus"),
                        createdAt = row.Field<DateTime?>("CreatedAt"),
                        approvedAt = row["ApprovedAt"] == DBNull.Value ? (DateTime?)null : row.Field<DateTime?>("ApprovedAt")
                    });
                }

                return Json(new { success = true, orders = orders }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        [HttpPost]
        [Route("PackOrder")]
        public ActionResult PackOrder(long orderId)
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson();
                }

                int adminId = (int)Session["AdminId"];
                bool success = _users.PackOrder(orderId, adminId);

                if (success)
                {
                    // Send email notification
                    try
                    {
                        var orderInfo = _users.GetOrderInfo(orderId);
                        if (orderInfo != null)
                        {
                            var email = orderInfo["CustomerEmail"]?.ToString();
                            var orderNumber = orderInfo["OrderNumber"]?.ToString() ?? orderId.ToString();
                            if (!string.IsNullOrWhiteSpace(email))
                            {
                                var subject = $"4EVER - Đơn hàng {orderNumber}";
                                var body = $"Đơn hàng {orderNumber} của bạn đã được lên đơn và đang chuẩn bị giao hàng.";
                                Utils.EmailService.Send(email, subject, body);
                            }
                        }
                    }
                    catch { /* ignore email errors */ }

                    return Json(new { success = true, message = "Đã lên đơn thành công" });
                }
                else
                {
                    return Json(new { success = false, message = "Không thể lên đơn. Vui lòng kiểm tra lại." });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpGet]
        [Route("GetOrdersReadyForAssignment")]
        public ActionResult GetOrdersReadyForAssignment()
        {
            try
            {
                if (!IsPortalAuthenticated() || !HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson(JsonRequestBehavior.AllowGet);
                }

                var ordersTable = _users.GetOrdersReadyForAssignment();
                var orders = new List<object>();

                foreach (DataRow row in ordersTable.Rows)
                {
                    orders.Add(new
                    {
                        id = row.Field<long>("Id"),
                        orderNumber = row.Field<string>("OrderNumber"),
                        customerName = row.Field<string>("CustomerName"),
                        customerPhone = row["CustomerPhone"] == DBNull.Value ? null : row.Field<string>("CustomerPhone"),
                        customerAddress = row["CustomerAddress"] == DBNull.Value ? null : row.Field<string>("CustomerAddress"),
                        paymentMethod = row["PaymentMethod"] == DBNull.Value ? null : row.Field<string>("PaymentMethod"),
                        totalAmount = row["TotalAmount"] == DBNull.Value ? 0m : Convert.ToDecimal(row["TotalAmount"]),
                        deliveryStatus = row["DeliveryStatus"] == DBNull.Value ? null : row.Field<string>("DeliveryStatus"),
                        packedAt = row["PackedAt"] == DBNull.Value ? (DateTime?)null : row.Field<DateTime?>("PackedAt")
                    });
                }

                return Json(new { success = true, orders = orders }, JsonRequestBehavior.AllowGet);
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message }, JsonRequestBehavior.AllowGet);
            }
        }

        // =============================
        // Shipper Assignment
        // =============================
        [HttpPost]
        [Route("AssignOrderToShipper")]
        public ActionResult AssignOrderToShipper(long? orderId, int? shipperId)
        {
            try
            {
                if (!IsPortalAuthenticated())
                {
                    return UnauthorizedJson();
                }

                if (!HasPermission("CanManageOrders"))
                {
                    return UnauthorizedJson();
                }

                if (!orderId.HasValue || orderId.Value <= 0)
                {
                    return Json(new { success = false, message = "Mã đơn hàng không hợp lệ." });
                }

                if (!shipperId.HasValue || shipperId.Value <= 0)
                {
                    return Json(new { success = false, message = "Mã shipper không hợp lệ." });
                }

                int adminId = (int)Session["AdminId"];
                bool success = _users.AssignOrderToShipper(orderId.Value, shipperId.Value, adminId);

                return Json(new
                {
                    success,
                    message = success ? "Đã giao đơn hàng cho shipper thành công." : "Không thể giao đơn hàng. Vui lòng kiểm tra lại trạng thái đơn."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

    }
}