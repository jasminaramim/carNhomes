export interface SmsSendResult {
  sent: boolean;
  provider: string;
  error?: string;
}

/**
 * Configurable Bangladeshi SMS OTP sender.
 * Reads SMS_PROVIDER and SMS_API_KEY (+ optional SMS_SENDER_ID) from server/.env or Vercel env.
 * Supported providers:
 *   - bulksmsbd: https://bulksmsbd.net/api/smsapi
 *   - greenweb:  https://api.greenweb.com.bd/api.php
 */
export async function sendOtpSms(phone: string, otp: string): Promise<SmsSendResult> {
  const provider = (process.env.SMS_PROVIDER?.trim() || '').toLowerCase();
  const apiKey = process.env.SMS_API_KEY?.trim() || '';
  const senderId = process.env.SMS_SENDER_ID?.trim() || 'CarNhomes';

  if (!provider || !apiKey) {
    return {
      sent: false,
      provider: provider || 'none',
      error: 'SMS গেটওয়ে (SMS_PROVIDER / SMS_API_KEY) এখনো কনফিগার করা হয়নি।',
    };
  }

  const normalizedPhone = phone.startsWith('88') ? phone : `88${phone}`;
  const message = `Your CarNhomes seller verification OTP is: ${otp}. Valid for 5 minutes. Do not share this code.`;

  try {
    if (provider === 'bulksmsbd') {
      const url = new URL('http://bulksmsbd.net/api/smsapi');
      url.searchParams.set('api_key', apiKey);
      url.searchParams.set('type', 'text');
      url.searchParams.set('number', normalizedPhone);
      url.searchParams.set('senderid', senderId);
      url.searchParams.set('message', message);
      const res = await fetch(url.toString());
      const text = await res.text();
      if (!res.ok || /error|invalid|insufficient/i.test(text)) {
        return { sent: false, provider, error: text.slice(0, 160) || 'BulkSMSBD error' };
      }
      return { sent: true, provider };
    }

    if (provider === 'greenweb') {
      const body = new URLSearchParams({
        token: apiKey,
        to: normalizedPhone,
        message,
      });
      const res = await fetch('https://api.greenweb.com.bd/api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const text = await res.text();
      if (!res.ok || !/ok/i.test(text)) {
        return { sent: false, provider, error: text.slice(0, 160) || 'GreenWeb SMS error' };
      }
      return { sent: true, provider };
    }

    return {
      sent: false,
      provider,
      error: `অজানা SMS প্রোভাইডার: ${provider}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'SMS পাঠাতে ব্যর্থ হয়েছে।';
    return { sent: false, provider, error: msg };
  }
}
