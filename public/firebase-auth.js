import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  reload
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { firebaseConfig } from './firebase-config.js';

const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
const configured = required.every((key) =>
  typeof firebaseConfig[key] === 'string' &&
  firebaseConfig[key] &&
  !firebaseConfig[key].startsWith('PASTE_')
);

let auth = null;
let currentUser = null;

if (configured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  auth.languageCode = 'ru';
  await setPersistence(auth, browserLocalPersistence);
  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    window.dispatchEvent(new CustomEvent('screen-call-auth-state', { detail: user }));
  });
} else {
  console.warn('Firebase is not configured. Fill public/firebase-config.js');
  window.dispatchEvent(new CustomEvent('screen-call-auth-state', { detail: null }));
}

window.ScreenCallAuth = {
  configured,
  currentUser: () => currentUser,
  async register(email, password) {
    if (!auth) throw new Error('Сначала заполни public/firebase-config.js данными Firebase.');
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(credential.user);
    currentUser = credential.user;
    return credential;
  },
  async login(email, password) {
    if (!auth) throw new Error('Сначала заполни public/firebase-config.js данными Firebase.');
    const credential = await signInWithEmailAndPassword(auth, email, password);
    currentUser = credential.user;
    return credential;
  },
  async resendVerification() {
    if (!auth?.currentUser) throw new Error('Сначала войди в аккаунт.');
    await sendEmailVerification(auth.currentUser);
  },
  async reloadCurrentUser() {
    if (!auth?.currentUser) throw new Error('Сначала войди в аккаунт.');
    await reload(auth.currentUser);
    currentUser = auth.currentUser;
    window.dispatchEvent(new CustomEvent('screen-call-auth-state', { detail: currentUser }));
    return currentUser;
  },
  async resetPassword(email) {
    if (!auth) throw new Error('Firebase ещё не настроен.');
    await sendPasswordResetEmail(auth, email);
  },
  async logout() {
    if (auth) await signOut(auth);
  }
};
