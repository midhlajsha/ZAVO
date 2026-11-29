import { initializeFirebaseAdmin } from '../src/config/firebase.js';
import { createApp } from '../src/app.js';

initializeFirebaseAdmin();
const app = createApp();

export default app;
