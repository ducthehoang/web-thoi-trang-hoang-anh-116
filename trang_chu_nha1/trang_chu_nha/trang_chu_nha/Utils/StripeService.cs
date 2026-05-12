using System;
using System.Collections.Generic;
using System.Configuration;
using Stripe;
using Stripe.Checkout;

namespace trang_chu_nha.Utils
{
    public class StripeService
    {
        private readonly string publishableKey;
        private readonly string secretKey;

        public StripeService()
        {
            publishableKey = ConfigurationManager.AppSettings["StripePublishableKey"] ?? string.Empty;
            secretKey = ConfigurationManager.AppSettings["StripeSecretKey"] ?? string.Empty;
            if (!string.IsNullOrWhiteSpace(secretKey))
            {
                StripeConfiguration.ApiKey = secretKey;
            }
        }

        public string GetPublishableKey()
        {
            return publishableKey;
        }

        public Session CreateCheckoutSession(
            long totalAmountMinorUnit,
            string currency,
            string successUrl,
            string cancelUrl,
            IList<SessionLineItemOptions> lineItems = null,
            string customerEmail = null,
            string orderNumber = null)
        {
            if (string.IsNullOrWhiteSpace(currency)) currency = "usd";

            var items = lineItems != null
                ? new List<SessionLineItemOptions>(lineItems)
                : new List<SessionLineItemOptions>
                {
                    new SessionLineItemOptions
                    {
                        Quantity = 1,
                        PriceData = new SessionLineItemPriceDataOptions
                        {
                            Currency = currency.ToLowerInvariant(),
                            UnitAmount = totalAmountMinorUnit,
                            ProductData = new SessionLineItemPriceDataProductDataOptions
                            {
                                Name = "Thanh toán đơn hàng"
                            }
                        }
                    }
                };

            var createOptions = new SessionCreateOptions
            {
                Mode = "payment",
                PaymentMethodTypes = new List<string> { "card" },
                SuccessUrl = successUrl,
                CancelUrl = cancelUrl,
                LineItems = items,
                Metadata = new Dictionary<string, string>()
            };

            if (!string.IsNullOrWhiteSpace(customerEmail))
            {
                createOptions.CustomerEmail = customerEmail;
            }
            if (!string.IsNullOrWhiteSpace(orderNumber))
            {
                createOptions.Metadata["order_number"] = orderNumber;
            }

            var sessionService = new SessionService();
            return sessionService.Create(createOptions);
        }

        public static IList<SessionLineItemOptions> BuildLineItems(IEnumerable<(string name, long unitAmountMinor, long quantity)> products, string currency)
        {
            var list = new List<SessionLineItemOptions>();
            if (products == null) return list;
            foreach (var p in products)
            {
                list.Add(new SessionLineItemOptions
                {
                    Quantity = p.quantity,
                    PriceData = new SessionLineItemPriceDataOptions
                    {
                        Currency = (currency ?? "usd").ToLowerInvariant(),
                        UnitAmount = p.unitAmountMinor,
                        ProductData = new SessionLineItemPriceDataProductDataOptions
                        {
                            Name = p.name
                        }
                    }
                });
            }
            return list;
        }
    }
}



