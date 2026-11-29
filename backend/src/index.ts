import { env } from './config/env.js';
import { initializeFirebaseAdmin } from './config/firebase.js';
import { createApp } from './app.js';

initializeFirebaseAdmin();
const app = createApp();

app.listen(env.port, () => {
  console.log(`[ZAVO Backend] Running on http://localhost:${env.port}`);
});
