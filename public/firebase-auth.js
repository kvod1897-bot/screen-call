import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth,
  setPersistence,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  inMemoryPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  reload
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { firebaseConfig } from './firebase-config.js';
import { PushNotifications as CapacitorPushNotifications } from '@capacitor/push-notifications';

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
  // Do not block module initialization while browser storage is being configured.
  void (async () => {
    let persistenceConfigured = false;
    try {
      // Основное хранилище: IndexedDB — сохраняет сессию между перезапусками.
      await setPersistence(auth, indexedDBLocalPersistence);
      persistenceConfigured = true;
    } catch (indexedDbError) {
      console.warn('IndexedDB недоступна, пробуем localStorage:', indexedDbError);
      try {
        await setPersistence(auth, browserLocalPersistence);
        persistenceConfigured = true;
      } catch (localStorageError) {
        console.warn('LocalStorage недоступен, пробуем временную сессию:', localStorageError);
        try {
          await setPersistence(auth, inMemoryPersistence);
          persistenceConfigured = true;
        } catch (memoryError) {
          console.error('Не удалось настроить хранилище авторизации:', memoryError);
        }
      }
    }
    if (!persistenceConfigured) {
      console.error('Не удалось настроить хранилище авторизации.');
    }
  })();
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
    const isNativeAndroid =
      window.Capacitor?.isNativePlatform?.() === true ||
      window.Capacitor?.getPlatform?.() === 'android';
    const platform = isNativeAndroid ? 'android' : 'web';
    // Импортируем нативный Capacitor-плагин статически через import map.
    // Это гарантирует, что JS-прокси зарегистрирован до нажатия кнопки.
    const nativePush = platform === 'android' ? CapacitorPushNotifications : null;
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
      // FCM messages from the server use the "messages" channel on Android 8+.
      if (typeof nativePush.createChannel === 'function') {
        await nativePush.createChannel({
          id: 'messages',
          name: 'Сообщения',
          description: 'Новые сообщения Screen Call',
          importance: 5,
          sound: 'default',
          vibration: true
        });
      }
      const permission = await nativePush.requestPermissions();
      if (permission.receive !== 'granted') throw new Error('Разреши уведомления Screen Call в настройках Android.');
      return await new Promise(async (resolve, reject) => {
        let settled = false;
        let registrationListener;
        let errorListener;
        const finish = async (error, token) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          try { await registrationListener?.remove(); } catch {}
          try { await errorListener?.remove(); } catch {}
          if (error) return reject(error);
          try {
            await saveToken(token, 'android');
            resolve(true);
          } catch (saveError) { reject(saveError); }
        };
        const timeout = setTimeout(() => finish(new Error('Android не вернул push-токен. Перезапусти приложение и попробуй ещё раз.')), 15000);
        try {
          registrationListener = await nativePush.addListener('registration', result => {
            if (result?.value) finish(null, result.value);
            else finish(new Error('Android вернул пустой push-токен.'));
          });
          errorListener = await nativePush.addListener('registrationError', error => {
            console.error('Screen Call Android FCM registrationError:', error);
            const details = [
              error?.code ? `код: ${error.code}` : '',
              error?.message || error?.error?.message || '',
              error?.error ? String(error.error) : '',
              (!error?.code && !error?.message && !error?.error?.message)
                ? (() => { try { return JSON.stringify(error); } catch { return ''; } })()
                : ''
            ].filter(Boolean).join(' — ');
            const normalized = `${error?.message || ''} ${error?.error?.message || ''} ${error?.error || ''}`;
            if (/MISSING_INSTANCEID_SERVICE/i.test(normalized)) {
              finish(new Error('На телефоне не найден или отключён сервис Google Play Services. FCM push работает только при наличии Google Play Services. Обнови Google Play Services и Google Play Маркет, включи их и перезапусти телефон.'));
              return;
            }
            finish(new Error(details
              ? `Ошибка регистрации Android Push: ${details}`
              : 'Ошибка регистрации Android Push: Android/Google Play Services не вернули описание ошибки. Проверь обновления Google Play Services и подключение к интернету.'));
          });
          await nativePush.register();
        } catch (error) { finish(error); }
      });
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
    const { getMessaging, getToken } = await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js');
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
