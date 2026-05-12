using System;
using System.Collections.Generic;
using System.Linq;
using System.Web;
using System.Web.Mvc;
using System.Web.Routing;

namespace trang_chu_nha
{
    public class RouteConfig
    {
        public static void RegisterRoutes(RouteCollection routes)
        {
            routes.IgnoreRoute("{resource}.axd/{*pathInfo}");

            // Enable attribute routing for explicit action routes
            routes.MapMvcAttributeRoutes();

            // Explicit routes for favorites APIs
            routes.MapRoute(
                name: "CheckoutPage",
                url: "Home/Checkout",
                defaults: new { controller = "Home", action = "Checkout" }
            );

            routes.MapRoute(
                name: "ToggleFavorite",
                url: "Home/ToggleFavorite",
                defaults: new { controller = "Home", action = "ToggleFavorite" }
            );

            routes.MapRoute(
                name: "GetUserFavoriteIds",
                url: "Home/GetUserFavoriteIds",
                defaults: new { controller = "Home", action = "GetUserFavoriteIds" }
            );

            routes.MapRoute(
                name: "GetUserFavoriteProducts",
                url: "Home/GetUserFavoriteProducts",
                defaults: new { controller = "Home", action = "GetUserFavoriteProducts" }
            );

            routes.MapRoute(
                name: "SaleOffPage",
                url: "Home/SaleOff",
                defaults: new { controller = "Home", action = "SaleOff" }
            );

            routes.MapRoute(
                name: "Default",
                url: "{controller}/{action}/{id}",
                defaults: new { controller = "Home", action = "Index", id = UrlParameter.Optional }
            );
        }
    }
}
