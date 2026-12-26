from email.message import EmailMessage

import aiosmtplib

from app.config.settings import (
    SMTP_HOST, SMTP_PASSWORD, SMTP_PORT, SMTP_USER)


class MailService:
    async def send_otp(self, email: str, otp: str) -> None:
        message = EmailMessage()
        message["From"] = f"YOLOGEN Portal <{SMTP_USER}>"
        message["To"] = email
        message["Subject"] = "YOLOGEN password reset code"
        message.set_content(
            f"Your code is {otp}. It expires in 10 minutes.\n"
            "If you did not request this, ignore this email.")
        message.add_alternative(f"""\
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 12px;background:#edf4ff;
               font-family:Arial,Helvetica,sans-serif;color:#1d293b">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
           style="max-width:460px;margin:0 auto;background:#fff;
                  border:1px solid #e3eaf3;border-radius:12px;
                  overflow:hidden">
      <tr>
        <td style="padding:20px;background:#8500ff;color:#fff;
                   text-align:center;font-size:19px;font-weight:700">
          YOLOGEN Portal
        </td>
      </tr>
      <tr>
        <td style="padding:28px 24px;text-align:center">
          <p style="margin:0 0 8px;color:#7900e8;font-size:11px;
                    font-weight:700;letter-spacing:2px">
            ACCOUNT RECOVERY
          </p>
          <h1 style="margin:0;color:#1d293b;font-size:22px;
                     font-weight:600">Reset your password</h1>
          <p style="margin:16px 0;color:#64748b;font-size:14px;
                    line-height:1.6">
            Enter this one-time code to reset your password.
          </p>
          <div style="display:inline-block;padding:14px 20px;
                      border:1px solid #eadcf8;border-radius:8px;
                      background:#f6efff;color:#7900e8;font-size:30px;
                      font-weight:700;letter-spacing:8px">
            {otp}
          </div>
          <p style="margin:16px 0 0;color:#64748b;font-size:13px">
            This code expires in <strong>10 minutes</strong>.
          </p>
          <p style="margin:22px 0 0;color:#8491a3;font-size:11px;
                    line-height:1.6">
            If you did not request this, you can safely ignore this email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>
""", subtype="html")
        await aiosmtplib.send(
            message, hostname=SMTP_HOST, port=SMTP_PORT, start_tls=True,
            username=SMTP_USER, password=SMTP_PASSWORD, timeout=20)
