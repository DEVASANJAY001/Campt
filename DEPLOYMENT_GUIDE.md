# Deployment Guide — FrameBill Studio Admin

This guide covers deploying the production build to **Firebase Hosting** (recommended) or **Vercel**, plus publishing Firestore/Storage security rules and indexes on **`campt-f8f11`**.

---

## 1. Prerequisites
- Node.js `>= 20`
- Firebase project **`campt-f8f11`** with:
  - **Authentication → Sign-in method → Email/Password** enabled
  - **Cloud Firestore** database created
  - Admin user document at **`users/{adminUid}`** with `{ role: "admin" }`
- Firebase CLI access via **`npx -y firebase-tools@latest`** logged in as the owning account (**`devasanjay14@gmail.com`**):
  ```bash
  npx -y firebase-tools@latest login:add
  ```

---

## 2. Environment Variables
Keep secrets out of Git (`.env.local` is already in `.gitignore`).  
Populate `.env.local` (or Vercel/CI environment settings) with your public Firebase web config from `.env.example`:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=campt-f8f11.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://campt-f8f11-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=campt-f8f11
VITE_FIREBASE_STORAGE_BUCKET=campt-f8f11.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=836958881958
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
```

> **Security:** Never add Firebase Admin SDK service-account JSON keys or Razorpay secret keys to `VITE_*` variables.

---

## 3. Build & Verify Locally
```bash
npm install
npm run test     # All 33 unit tests should pass
npm run build    # Runs TypeScript check + production build into dist/
```

---

## 4. Deploy to Firebase (Rules + Indexes + Hosting)
`firebase.json` is pre-configured with Firestore rules/indexes, Storage rules, immutable asset caching, and SPA route rewrites.

```bash
# Deploy security rules and indexes first
npx -y firebase-tools@latest deploy --only firestore,storage --project campt-f8f11

# Deploy the frontend app
npx -y firebase-tools@latest deploy --only hosting --project campt-f8f11
```

To deploy everything in one command:
```bash
npx -y firebase-tools@latest deploy --project campt-f8f11
```

---

## 5. Alternative: Deploy to Vercel
`vercel.json` is pre-configured with SPA rewrites (`/(.*) -> /index.html`).
1. Import the Git repository in Vercel.
2. Framework preset: **Vite** · Build command: `npm run build` · Output directory: `dist`.
3. Add all `VITE_FIREBASE_*` environment variables in Vercel Project Settings.
4. Still deploy `firestore.rules`, `firestore.indexes.json`, and `storage.rules` via Firebase CLI above.
5. Add your Vercel domain under **Firebase Console → Authentication → Settings → Authorized domains**.

---

## 6. Post-Deployment Verification
1. Open the deployed URL → confirm Admin Sign-In screen appears with zero mock data.
2. Sign in with your admin account → confirm green **`Live · Real-time`** badge appears in the topbar.
3. Open **Settings**: enter your real business name, contact info, address, payment instructions, and click **Save Settings**.
4. Open **Services & Pricing**: click **Initialize Default Services** (first time only) to populate the INR service catalog in Firestore.
5. Confirm unauthorized users cannot access any business data (try opening Firestore Console Rules Playground or an account with `role: "pending"`).
