const nodemailer = require('nodemailer');

const createTransporter = () => nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// FIX: Parameter was named 'temporaryPassword' but received a full URL (inviteLink).
// The old template reconstructed the URL from FRONTEND_URL + token, double-building it.
// Now the full inviteLink is used directly as-is.
const sendInviteEmail = async (email, name, role, inviteLink) => {
  try {
    const transporter = createTransporter();
    const mailOptions = {
      from: `"QuickStyle Admin" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `You've been invited as a ${role} on QuickStyle!`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #4CAF50;">Welcome to QuickStyle, ${name}!</h2>
          <p>You have been invited to join the QuickStyle platform as a <strong>${role}</strong>.</p>
          <p>Please set your password and activate your account by clicking the button below:</p>
          <a href="${inviteLink}" style="display: inline-block; padding: 10px 20px; background-color: #4CAF50; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px; margin-bottom: 10px;">Set Password</a>
          <p>This link will expire in 24 hours.</p>
          <br>
          <p>Best regards,<br>The QuickStyle Team</p>
        </div>
      `,
    };
    await transporter.sendMail(mailOptions);
    console.log(`Invite email sent successfully to ${email}`);
  } catch (error) {
    console.error('Error sending invite email:', error);
    throw error;
  }
};

const sendOtpEmail = async (email, otp) => {
  try {
    const transporter = createTransporter();
    const mailOptions = {
      from: `"QuickStyle" <${process.env.SMTP_USER}>`,
      to: email,
      subject: `Your OTP for QuickStyle Registration`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #4CAF50;">QuickStyle Verification Code</h2>
          <p>Please use the following OTP to complete your registration:</p>
          <h1 style="letter-spacing: 5px; color: #4CAF50; background: #e8f5e9; padding: 10px; display: inline-block; border-radius: 5px;">${otp}</h1>
          <p>This OTP will expire in 10 minutes. Do not share it with anyone.</p>
          <br>
          <p>Best regards,<br>The QuickStyle Team</p>
        </div>
      `,
    };
    await transporter.sendMail(mailOptions);
    console.log(`OTP email sent successfully to ${email}`);
  } catch (error) {
    console.error('Error sending OTP email:', error);
    throw error;
  }
};


// FIX: Consolidated from services/emailService.js — single email service file
// Previously two files with separate transporters could drift out of sync
const sendInvoiceEmail = async (order, pdfBuffer, userEmail) => {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.warn('SMTP credentials not configured. Skipping invoice email.');
      return false;
    }
    const transporter = createTransporter();
    const mailOptions = {
      from: `"QuickStyle" <${process.env.SMTP_USER}>`,
      to: userEmail,
      subject: `Invoice for your QuickStyle Order #${order._id}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #111;">Order Delivered!</h2>
          <p>Hi ${order.userId?.name || 'Customer'},</p>
          <p>Your order <strong>#${order._id}</strong> has been delivered. Please find your invoice attached.</p>
          <p><em>Note: We offer replacements (max 2 per item) for defective products only. No returns or refunds.</em></p>
          <p>Thank you for shopping with QuickStyle!</p>
        </div>
      `,
      attachments: [{
        filename: `invoice_${order._id}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf'
      }]
    };
    const info = await transporter.sendMail(mailOptions);
    console.log('Invoice email sent:', info.messageId);
    return true;
  } catch (error) {
    console.error('Error sending invoice email:', error.message);
    return false;
  }
};

module.exports = { sendInviteEmail, sendOtpEmail, sendInvoiceEmail };
