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
// Public FCM VAPID key is safe to bundle; env value takes priority, fallback avoids stale/missing Vercel build env.
const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || 'BJwp41yJ1W6giPENqS8uUWRRRq4mxuIBUnrpso5F78lIvm47ZiZyI7LQArCmYw79F5_l0NVz-tB4RqmmuqXcsBM'
export const firebaseMessagingReady = Boolean(VAPID_KEY)
export async function getHumsfrPushToken(){
  if(!VAPID_KEY || !(await isSupported())) return null
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  const messaging = getMessaging(app)
  return getToken(messaging,{vapidKey:VAPID_KEY,serviceWorkerRegistration:registration})
}
