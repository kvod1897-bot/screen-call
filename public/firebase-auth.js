import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getMessaging, getToken } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js';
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
  async enablePushNotifications() {
    if (!auth?.currentUser) throw new Error('Сначала войди в аккаунт.');
    const nativePush = window.Capacitor?.Plugins?.PushNotifications;
    const platform = window.Capacitor?.isNativePlatform?.() ? 'android' : 'web';
    const saveToken = async (deviceToken, devicePlatform) => {
      const idToken = await auth.currentUser.getIdToken();
      const response = await fetch('/api/push/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
        body: JSON.stringify({ token: deviceToken, platform: devicePlatform })
      });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Не удалось сохранить push-токен.');
    };

    if (platform === 'android') {
      if (!nativePush) throw new Error('Push-модуль не найден. Установи новую версию Android-приложения.');
      const permission = await nativePush.requestPermissions();
      if (permission.receive !== 'granted') throw new Error('Разреши уведомления Screen Call в настройках Android.');
      await nativePush.addListener('registration', result => {
        if (result?.value) saveToken(result.value, 'android').catch(error => console.warn(error));
      });
      await nativePush.addListener('registrationError', error => console.warn('Push registration:', error));
      await nativePush.register();
      return true;
    }

    if (!('serviceWorker' in navigator) || !('Notification' in window)) {
      throw new Error('Этот браузер не поддерживает push-уведомления.');
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Разреши уведомления в настройках браузера.');
    const configResponse = await fetch('/api/push/config', { cache: 'no-store' });
    const pushConfig = await configResponse.json();
    if (!pushConfig.vapidKey) throw new Error('На сервере ещё не задан FCM_WEB_VAPID_KEY.');
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = getMessaging(auth.app);
    const token = await getToken(messaging, { vapidKey: pushConfig.vapidKey, serviceWorkerRegistration: registration });
    if (!token) throw new Error('Firebase не выдал push-токен. Проверь настройки Web Push.');
    await saveToken(token, 'web');
    return true;
  },
  async resetPassword(email) {
    if (!auth) throw new Error('Firebase ещё не настроен.');
    await sendPasswordResetEmail(auth, email);
  },
  async logout() {
    if (auth) await signOut(auth);
  }
};
