importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyAMvNVFQYG_JSKS00sF6Tn6Cj61bd32rfs',
  authDomain: 'screen-call-81885.firebaseapp.com',
  projectId: 'screen-call-81885',
  storageBucket: 'screen-call-81885.firebasestorage.app',
  messagingSenderId: '654367264827',
  appId: '1:654367264827:web:944801a10ec026644b8c1e'
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage(payload => {
  const title = payload.notification?.title || 'Новое сообщение Screen Call';
  const options = {
    body: payload.notification?.body || 'Тебе пришло новое сообщение.',
    icon: '/favicon.ico',
    data: { url: payload.fcmOptions?.link || 'https://screen-call.onrender.com' },
    tag: payload.data?.type === 'group' ? 'screen-call-group' : 'screen-call-message',
    renotify: true
  };
  return self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data?.url || 'https://screen-call.onrender.com';
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) { await client.focus(); return; }
    }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});
