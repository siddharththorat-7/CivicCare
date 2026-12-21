import crypto from 'node:crypto';

export interface OtpStatus {
  active: string;
  configured: boolean;
  devMode: boolean;
  costNote: string;
}

export function getOtpStatus(): OtpStatus {
  const active = (process.env.OTP_PROVIDER || 'dev').toLowerCase();
  if (active === 'twilio') {
    const configured = Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM_NUMBER
    );
    return {
      active: 'twilio',
      configured,
      devMode: false,
      costNote: 'Paid add-on: Twilio SMS OTP bills per message segment (approx. $0.0079-$0.05+ depending on destination country).',
    };
  }

  if (active === 'aws_sns') {
    return {
      active: 'aws_sns',
      configured: Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY),
      devMode: false,
      costNote: 'Paid add-on: AWS SNS SMS delivery incurs per-SMS and sender-ID charges after free trial credits.',
    };
  }

  return {
    active: 'dev',
    configured: true,
    devMode: true,
    costNote: 'Zero-cost development mode: generates an in-memory test code without sending paid SMS messages.',
  };
}

export function generateDevOtpCode(): { code: string; expiresAt: string; note: string } {
  const numeric = crypto.randomInt(100000, 999999).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  return {
    code: numeric,
    expiresAt,
    note: 'Development mode only. No SMS was dispatched and no carrier charge occurred.',
  };
}
