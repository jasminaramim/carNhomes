import nodemailer from 'nodemailer';
import type { OtpPurpose } from '../models/otp.ts';

function getMailConfig() {
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = (process.env.SMTP_PASS?.trim() || '').replace(/\s+/g, '');
  const from = process.env.SMTP_FROM?.trim() || (user ? `CarNhomes <${user}>` : '');
  return { user, pass, from, configured: Boolean(user && pass) };
}

let cachedTransporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  const cfg = getMailConfig();
  if (!cfg.configured) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
  }
  return cachedTransporter;
}

export async function sendOtpEmail(
  to: string,
  otp: string,
  purpose: OtpPurpose
): Promise<{ sent: boolean; error?: string }> {
  const cfg = getMailConfig();
  const transporter = getTransporter();
  if (!transporter || !cfg.configured) {
    return { sent: false, error: 'SMTP is not configured.' };
  }

  const isSignup = purpose === 'signup';
  const isSellerEmail = purpose === 'seller_email';
  const subject = isSignup
    ? `${otp} — CarNhomes ইমেইল যাচাই OTP কোড`
    : isSellerEmail
      ? `${otp} — CarNhomes বিক্রেতা ইমেইল যাচাই OTP কোড`
      : `${otp} — CarNhomes পাসওয়ার্ড রিসেট OTP কোড`;
  const heading = isSignup
    ? 'ইমেইল যাচাই করুন'
    : isSellerEmail
      ? 'বিক্রেতা আবেদনের ইমেইল যাচাই'
      : 'পাসওয়ার্ড রিসেট অনুরোধ';
  const bodyText = isSignup
    ? 'কারএনহোমস-এ অ্যাকাউন্ট তৈরি করার জন্য ধন্যবাদ! আপনার ইমেইল ঠিকানা যাচাই করতে নিচের ৬ সংখ্যার OTP কোডটি ব্যবহার করুন:'
    : isSellerEmail
      ? 'বিক্রেতা (Seller) হিসেবে আপনার ইমেইল ঠিকানা যাচাই করতে নিচের ৬ সংখ্যার OTP কোডটি ব্যবহার করুন:'
      : 'আপনার কারএনহোমস অ্যাকাউন্টের পাসওয়ার্ড রিসেট করতে নিচের ৬ সংখ্যার OTP কোডটি ব্যবহার করুন:';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #f8faf9; padding: 24px; border-radius: 16px;">
      <div style="background: linear-gradient(135deg, #0c2317, #0f7640); padding: 22px 24px; border-radius: 12px 12px 0 0; text-align: center; color: #ffffff;">
        <h1 style="margin: 0; font-size: 22px; letter-spacing: 0.5px;">CarNhomes</h1>
        <p style="margin: 6px 0 0; font-size: 13px; color: #d1fae5;">${heading}</p>
      </div>
      <div style="background: #ffffff; padding: 28px 24px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px; color: #1e293b;">
        <p style="font-size: 14px; line-height: 1.6; margin: 0 0 20px;">${bodyText}</p>
        <div style="background: #edf8f1; border: 2px dashed #0f7640; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0c5e33; font-family: monospace;">${otp}</span>
        </div>
        <p style="font-size: 12px; color: #64748b; line-height: 1.5; margin: 0;">
          • এই OTP কোডের মেয়াদ <strong>৫ মিনিট</strong>।<br/>
          • নিরাপত্তার স্বার্থে এই কোডটি কারো সাথে শেয়ার করবেন না।<br/>
          • আপনি যদি এই অনুরোধ না করে থাকেন, তাহলে এই ইমেইলটি উপেক্ষা করুন।
        </p>
      </div>
      <p style="text-align: center; font-size: 11px; color: #94a3b8; margin: 16px 0 0;">
        © ${new Date().getFullYear()} CarNhomes Bangladesh · 37 No. Bagichartek, Rampura, Dhaka
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text: `${heading}\n\nYour CarNhomes OTP code is: ${otp}\nValid for 5 minutes. Do not share this code with anyone.`,
      html,
    });
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send email.';
    console.error('[Mail Error]', message);
    return { sent: false, error: message };
  }
}
