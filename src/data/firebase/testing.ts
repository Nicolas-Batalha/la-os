import { FirebaseRepo } from './firebaseRepo'

/** Emulator-only project; `demo-` projects never reach real Firebase. */
export const TEST_PROJECT = 'demo-juntinhos'
const AUTH_URL = 'http://127.0.0.1:9099'
const FIRESTORE_HOST = '127.0.0.1'
const FIRESTORE_PORT = 8080

let seq = 0

/** A repo on its own Firebase app: each call is a separate "device" with its own sign-in. */
export function testRepo(device = `device-${++seq}`): FirebaseRepo {
  return new FirebaseRepo(
    { apiKey: 'demo-key', authDomain: `${TEST_PROJECT}.firebaseapp.com`, projectId: TEST_PROJECT, appId: 'demo-app' },
    { appName: device, emulator: { authUrl: AUTH_URL, firestoreHost: FIRESTORE_HOST, firestorePort: FIRESTORE_PORT } },
  )
}

/** Wipes every document and every account in the emulators. */
export async function resetEmulators(): Promise<void> {
  const fs = await fetch(
    `http://${FIRESTORE_HOST}:${FIRESTORE_PORT}/emulator/v1/projects/${TEST_PROJECT}/databases/(default)/documents`,
    { method: 'DELETE' },
  )
  const auth = await fetch(`${AUTH_URL}/emulator/v1/projects/${TEST_PROJECT}/accounts`, { method: 'DELETE' })
  if (!fs.ok || !auth.ok) throw new Error(`emulator reset failed: ${fs.status} ${auth.status}`)
}

/** Polls until check() is true or the timeout passes. */
export async function eventually(check: () => boolean, timeoutMs = 5000): Promise<void> {
  const end = Date.now() + timeoutMs
  while (!check()) {
    if (Date.now() > end) throw new Error('condition not met in time')
    await new Promise((r) => setTimeout(r, 50))
  }
}
