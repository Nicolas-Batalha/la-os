import { readFirebaseConfig } from './firebase/config'
import { FirebaseRepo } from './firebase/firebaseRepo'
import { MemoryRepo } from './memoryRepo'
import type { Repository } from './repository'
import { SupabaseRepo } from './supabaseRepo'

type Env = Record<string, string | undefined>
const appEnv = import.meta.env as unknown as Env

const supabaseConfig = (env: Env) =>
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY ? { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_ANON_KEY } : null

/** Picks the storage from env: Firebase, else Supabase; demo (in-memory) when VITE_DEMO=1 or neither is configured. */
export function createRepo(env: Env = appEnv): Repository {
  if (isDemo(env)) return new MemoryRepo('demo')
  const firebase = readFirebaseConfig(env)
  if (firebase) return new FirebaseRepo(firebase)
  const supabase = supabaseConfig(env)!
  return new SupabaseRepo(supabase.url, supabase.key)
}

export const isDemo = (env: Env = appEnv): boolean =>
  env.VITE_DEMO === '1' || (!readFirebaseConfig(env) && !supabaseConfig(env))
