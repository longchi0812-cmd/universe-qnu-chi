const nodemailer = require('nodemailer');

function createTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    const err = new Error(
      'Chưa cấu hình Gmail SMTP (SMTP_USER / SMTP_PASS) trên máy chủ.'
    );
    err.status = 500;
    throw err;
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass,
    },
  });
}

/**
 * Gửi mã OTP đặt lại mật khẩu qua Gmail SMTP.
 */
async function sendOtpEmail(toEmail, otpCode) {
  const transporter = createTransporter();
  const fromAddress =
    process.env.SMTP_FROM || `UniVerse QNU <${process.env.SMTP_USER}>`;

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: '[UniVerse QNU] Mã OTP xác thực đặt lại mật khẩu',
    text: `Mã OTP đặt lại mật khẩu của bạn là: ${otpCode}. Mã có hiệu lực trong 10 phút. Không chia sẻ mã này cho bất kỳ ai.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #1d4ed8; margin-top: 0;">UniVerse QNU</h2>
        <p>Bạn vừa yêu cầu đặt lại mật khẩu tài khoản sinh viên.</p>
        <p>Mã OTP xác thực của bạn là:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0f172a; background: #f1f5f9; padding: 12px 16px; text-align: center; border-radius: 8px; margin: 16px 0;">
          ${otpCode}
        </div>
        <p style="color: #475569; font-size: 13px;">Mã có hiệu lực trong <strong>10 phút</strong>. Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.</p>
      </div>
    `,
  });
}

module.exports = {
  sendOtpEmail,
};
