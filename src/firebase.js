import { initializeApp } from 'firebase/app'
import { getMessaging, getToken, isSupported } from 'firebase/messaging'

const firebaseConfig = {
  apiKey: 'AIzaSyD9hjvqjgMKWcZuD6IaEEZMaMFJVfN2Gbo',
  authDomain: 'humsfr.firebaseapp.com',
  projectId: 'humsfr',
  storageBucket: 'humsfr.firebasestorage.app',
  messagingSenderId: '945728991428',
  appId: '1:945728991428:web:a68f0075d3307445155991',
  measurementId: 'G-PVWMLWBGYS'
}

const app = initializeApp(firebaseConfig)
export const firebaseMessagingReady = Boolean(import.meta.env.VITE_FIREBASE_VAPID_KEY)
export async function getHumsfrPushToken(){
  if(!firebaseMessagingReady || !(await isSupported())) return null
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  const messaging = getMessaging(app)
  return getToken(messaging,{vapidKey:import.meta.env.VITE_FIREBASE_VAPID_KEY,serviceWorkerRegistration:registration})
}
