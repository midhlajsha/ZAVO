import { env } from '../config/env.js';
import { getAuth, getDb, initializeFirebaseAdmin } from '../config/firebase.js';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
}

async function main() {
  const email = getArg('--email');
  const secret = getArg('--secret');

  if (!env.adminSetupSecret) {
    console.error('Error: ADMIN_SETUP_SECRET must be configured in backend/.env.');
    process.exit(1);
  }
  if (!secret || secret !== env.adminSetupSecret) {
    console.error('Error: Invalid or missing --secret.');
    process.exit(1);
  }
  if (!email) {
    console.error('Usage: npm run setup:admin -- --email admin@zavo.com --secret YOUR_SECRET');
    process.exit(1);
  }

  initializeFirebaseAdmin();
  const auth = getAuth();
  const db = getDb();

  const user = await auth.getUserByEmail(email);
  await auth.setCustomUserClaims(user.uid, { admin: true });

  const now = new Date().toISOString();
  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      email: user.email || email,
      displayName: user.displayName || 'ZAVO Administrator',
      role: 'admin',
      isAdmin: true,
      updatedAt: now,
    },
    { merge: true }
  );

  console.log(`Success: ${email} (UID: ${user.uid}) has been granted ZAVO admin privileges.`);
  console.log('Note: The user must sign out and sign back in to refresh their ID token claims.');
}

main().catch((err) => {
  console.error('Admin setup failed:', err.message);
  process.exit(1);
});
