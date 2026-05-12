using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Web.Mvc;
using trang_chu_nha.Data;
using trang_chu_nha.Utils;

namespace trang_chu_nha.Controllers
{
    public class ShipperController : BaseController
    {
        private readonly UserRepository _users = new UserRepository();

        private bool IsShipperAuthenticated()
        {
            var role = Session["Role"] as string;
            return !string.IsNullOrWhiteSpace(role) && role.Equals("Shipper", StringComparison.OrdinalIgnoreCase);
        }

        public ActionResult Index()
        {
            if (!IsShipperAuthenticated())
            {
                return RedirectToAction("DangNhap", "Home");
            }

            return View();
        }

        [HttpGet]
        public ActionResult GetMyOrders(string status = null)
        {
            try
            {
                if (!IsShipperAuthenticated())
                {
                    return Json(new { success = false, message = "Unauthorized" }, JsonRequestBehavior.AllowGet);
                }

                int shipperId = (int)Session["AdminId"];
                var ordersTable = _users.GetOrdersForShipper(shipperId, status);
                var orders = new List<object>();

                foreach (DataRow row in ordersTable.Rows)
                {
                    var paymentMethod = row["PaymentMethod"]?.ToString() ?? "";
                    bool isPaid = !string.IsNullOrWhiteSpace(paymentMethod) && 
                                 (paymentMethod.Equals("bank", StringComparison.OrdinalIgnoreCase) || 
                                  paymentMethod.Equals("BANK_TRANSFER", StringComparison.OrdinalIgnoreCase));
                    bool revenueAdded = row["RevenueAdded"] != DBNull.Value && Convert.ToBoolean(row["RevenueAdded"]);

                    orders.Add(new
                    {
                        id = row.Field<long>("Id"),
                        orderNumber = row.Field<string>("OrderNumber"),
                        customerName = row.Field<string>("CustomerName"),
                        customerPhone = row["CustomerPhone"] == DBNull.Value ? null : row.Field<string>("CustomerPhone"),
                        customerAddress = row["CustomerAddress"] == DBNull.Value ? null : row.Field<string>("CustomerAddress"),
                        paymentMethod = paymentMethod,
                        totalAmount = row["TotalAmount"] == DBNull.Value ? 0m : Convert.ToDecimal(row["TotalAmount"]),
                        deliveryStatus = row["DeliveryStatus"] == DBNull.Value ? null : row.Field<string>("DeliveryStatus"),
                        packedAt = row["PackedAt"] == DBNull.Value ? (DateTime?)null : row.Field<DateTime?>("PackedAt"),
                        assignedAt = row["AssignedAt"] == DBNull.Value ? (DateTime?)null : row.Field<DateTime?>("AssignedAt"),
                        deliveredAt = row["DeliveredAt"] == DBNull.Value ? (DateTime?)null : row.Field<DateTime?>("DeliveredAt"),
                        rejectionReason = row["RejectionReason"] == DBNull.Value ? null : row.Field<string>("RejectionReason"),
                        deliveryProofUrl = row["DeliveryProofUrl"] == DBNull.Value ? null : row.Field<string>("DeliveryProofUrl"),
                        isPaid = isPaid,
                        revenueAdded = revenueAdded,
                        collectAmount = isPaid ? 0m : (row["TotalAmount"] == DBNull.Value ? 0m : Convert.ToDecimal(row["TotalAmount"]))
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
        public ActionResult RejectOrder(long orderId, string reason)
        {
            try
            {
                if (!IsShipperAuthenticated())
                {
                    return Json(new { success = false, message = "Unauthorized" });
                }

                if (string.IsNullOrWhiteSpace(reason))
                {
                    return Json(new { success = false, message = "Vui lòng nhập lý do từ chối." });
                }

                int shipperId = (int)Session["AdminId"];
                bool success = _users.RejectOrderByShipper(orderId, shipperId, reason);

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
                                var body = $"Đơn hàng {orderNumber} của bạn đã bị shipper từ chối. Lý do: {reason}";
                                Utils.EmailService.Send(email, subject, body);
                            }
                        }
                    }
                    catch { /* ignore email errors */ }

                    return Json(new { success = true, message = "Đã từ chối đơn hàng thành công" });
                }
                else
                {
                    return Json(new { success = false, message = "Không thể từ chối đơn hàng. Vui lòng kiểm tra lại." });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }

        [HttpPost]
        public ActionResult CompleteDelivery(long orderId, string deliveryProofUrl)
        {
            try
            {
                if (!IsShipperAuthenticated())
                {
                    return Json(new { success = false, message = "Unauthorized" });
                }

                if (string.IsNullOrWhiteSpace(deliveryProofUrl))
                {
                    return Json(new { success = false, message = "Vui lòng upload ảnh chứng từ giao hàng." });
                }

                int shipperId = (int)Session["AdminId"];
                bool success = _users.CompleteDelivery(orderId, shipperId, deliveryProofUrl);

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
                                var body = $"Đơn hàng {orderNumber} của bạn đã được giao thành công. Cảm ơn bạn đã mua sắm tại 4EVER!";
                                Utils.EmailService.Send(email, subject, body);
                            }
                        }
                    }
                    catch { /* ignore email errors */ }

                    return Json(new { success = true, message = "Đã xác nhận giao hàng thành công" });
                }
                else
                {
                    return Json(new { success = false, message = "Không thể xác nhận giao hàng. Vui lòng kiểm tra lại." });
                }
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }
        [HttpPost]
        public ActionResult AcceptOrder(long? orderId)
        {
            try
            {
                if (!IsShipperAuthenticated())
                    return Json(new { success = false, message = "Unauthorized" });

                if (!orderId.HasValue || orderId.Value <= 0)
                    return Json(new { success = false, message = "Mã đơn hàng không hợp lệ." });

                int shipperId = (int)Session["AdminId"];
                bool success = _users.AcceptOrderByShipper(orderId.Value, shipperId);

                return Json(new
                {
                    success,
                    message = success ? "Đã nhận đơn hàng thành công." : "Không thể nhận đơn hàng. Trạng thái đơn có thể đã thay đổi."
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Lỗi: " + ex.Message });
            }
        }
    }
}

