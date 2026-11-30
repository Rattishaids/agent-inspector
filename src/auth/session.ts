import { browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import type { Auth } from 'firebase/auth'

export function googleSignIn(auth: Auth) {
  return signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver)
}

export function authMessage(error: unknown) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : ''
  switch (code) {
    case 'auth/popup-blocked': return 'Your browser blocked the Google window. Allow pop-ups for this site or continue as a guest.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request': return 'The Google window closed before sign-in finished. You can try again or continue as a guest.'
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found': return 'This sign-in option is unavailable on this site. Open the public guide to explore the mission.'
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded': return 'Firebase has temporarily limited sign-ins. The public guide is available below.'
    case 'auth/network-request-failed': return 'Firebase could not be reached. Check your connection or open the public guide.'
    case 'auth/user-disabled':
    case 'auth/user-token-expired': return 'Your session has ended. Sign in again to continue.'
    default: return 'Firebase could not complete this sign-in. Try again or open the public guide.'
  }
}
