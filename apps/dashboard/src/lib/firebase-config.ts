import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase web config for the gdoc.js project ("gdoc-72a00").
 *
 * These values are public by design: Firebase's web config identifies the
 * project, it doesn't grant access. Every browser that loads the dashboard
 * gets them anyway. What protects sign-in is the authorized-domains list in
 * the Firebase console (localhost, gdoc.dev, www.gdoc.dev,
 * gdoc-js.vercel.app), plus Google's own consent screen. So they're
 * committed here as defaults, and a NEXT_PUBLIC_FIREBASE_* env var overrides
 * each one (for a fork or a staging project).
 *
 * Next only inlines `process.env.NEXT_PUBLIC_*` when it's written out in full,
 * so each one is spelled out below.
 */
export const firebaseConfig: FirebaseOptions = {
    apiKey:
        process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
        'AIzaSyB4h4Vdip81e5v1DoJygWJrzK_SMJ87jno',
    authDomain:
        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
        'gdoc-72a00.firebaseapp.com',
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'gdoc-72a00',
    storageBucket:
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
        'gdoc-72a00.firebasestorage.app',
    messagingSenderId:
        process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '28551376238',
    appId:
        process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
        '1:28551376238:web:80929a2ea75678a782a57f',
};

/**
 * Lets the dashboard make and edit only the files it creates (or that the
 * person opens with it), nothing else in their Drive. Sheets calls work on
 * those files with this scope too.
 */
export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
