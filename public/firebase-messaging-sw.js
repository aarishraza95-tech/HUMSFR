importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: 'AIzaSyD9hjvqjgMKWcZuD6IaEEZMaMFJVfN2Gbo',
  authDomain: 'humsfr.firebaseapp.com',
  projectId: 'humsfr',
  storageBucket: 'humsfr.firebasestorage.app',
  messagingSenderId: '945728991428',
  appId: '1:945728991428:web:a68f0075d3307445155991'
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'HUMSFR';
  const options = { body: payload.notification?.body || 'You have a new notification.', icon: '/icon-192.png', data: { url: payload.fcmOptions?.link || '/?tab=notifications' }, tag: 'humsfr-message' };
  self.registration.showNotification(title, options);
});
