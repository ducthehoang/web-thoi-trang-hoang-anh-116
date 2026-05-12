using System;
using System.Net;
using System.Net.Mail;
using System.Configuration;

namespace trang_chu_nha.Utils
{
    public static class EmailService
    {
        public static void Send(string toEmail, string subject, string body)
        {
            if (string.IsNullOrWhiteSpace(toEmail)) return;

            var host = ConfigurationManager.AppSettings["SmtpHost"];
            var portStr = ConfigurationManager.AppSettings["SmtpPort"];
            var enableSslStr = ConfigurationManager.AppSettings["SmtpEnableSsl"];
            var user = ConfigurationManager.AppSettings["SmtpUser"];
            var pass = ConfigurationManager.AppSettings["SmtpPass"];
            var from = ConfigurationManager.AppSettings["MailFrom"] ?? user;

            int port = 587;
            int.TryParse(portStr, out port);
            bool enableSsl = true;
            bool.TryParse(enableSslStr, out enableSsl);

            using (var client = new SmtpClient(host, port))
            {
                client.EnableSsl = enableSsl;
                if (!string.IsNullOrWhiteSpace(user))
                {
                    client.Credentials = new NetworkCredential(user, pass);
                }

                var message = new MailMessage(from, toEmail, subject, body);
                message.IsBodyHtml = false;
                client.Send(message);
            }
        }
    }
}






