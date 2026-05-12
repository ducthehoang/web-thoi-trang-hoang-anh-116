using System.Text;
using System.Web;
using System.Web.Mvc;

namespace trang_chu_nha.Controllers
{
    public class BaseController : Controller
    {
        protected override void OnActionExecuting(ActionExecutingContext filterContext)
        {
            if (!Response.IsRequestBeingRedirected)
            {
                Response.Charset = "utf-8";
                Response.ContentEncoding = Encoding.UTF8;
            }
            base.OnActionExecuting(filterContext);
        }

        protected override void OnResultExecuting(ResultExecutingContext filterContext)
        {
            if (!Response.IsRequestBeingRedirected)
            {
                Response.Charset = "utf-8";
                Response.ContentEncoding = Encoding.UTF8;
            }
            base.OnResultExecuting(filterContext);
        }
    }
}