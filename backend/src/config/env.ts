import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 8080),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
  firebaseStorageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  googleApplicationCredentials: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
  useLocalDb: process.env.USE_LOCAL_DB === 'true',

  adminSetupSecret: process.env.ADMIN_SETUP_SECRET || '',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  defaultCurrency: (process.env.DEFAULT_CURRENCY || 'INR') as 'INR',
  standardShippingFeeInr: Number(process.env.STANDARD_SHIPPING_FEE_INR || 199),
  freeShippingThresholdInr: Number(process.env.FREE_SHIPPING_THRESHOLD_INR || 2999),
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    env.useLocalDb ||
      env.firebaseServiceAccountJson ||
      env.googleApplicationCredentials ||
      process.env.FIRESTORE_EMULATOR_HOST
  );
}

export function isRazorpayConfigured(): boolean {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}
