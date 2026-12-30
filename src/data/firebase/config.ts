/** The four values of a Firebase web app (Console > Configurações do projeto > Seus apps). */
export type FirebaseConfig = { apiKey: string; authDomain: string; projectId: string; appId: string }

/** Reads the VITE_FIREBASE_* variables; null unless all four are set. */
export function readFirebaseConfig(env: Record<string, string | undefined>): FirebaseConfig | null {
  const apiKey = env.VITE_FIREBASE_API_KEY
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN
  const projectId = env.VITE_FIREBASE_PROJECT_ID
  const appId = env.VITE_FIREBASE_APP_ID
  if (!apiKey || !authDomain || !projectId || !appId) return null
  return { apiKey, authDomain, projectId, appId }
}
