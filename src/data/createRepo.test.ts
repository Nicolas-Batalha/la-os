import { describe, expect, test } from 'vitest'
import { createRepo, isDemo } from './createRepo'
import { FirebaseRepo } from './firebase/firebaseRepo'
import { MemoryRepo } from './memoryRepo'
import { SupabaseRepo } from './supabaseRepo'

const firebase = {
  VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_AUTH_DOMAIN: 'x.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'x', VITE_FIREBASE_APP_ID: '1:2:web:3',
}
const supabase = { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_x' }

describe('createRepo', () => {
  test('firebase env picks FirebaseRepo', () => {
    expect(createRepo(firebase)).toBeInstanceOf(FirebaseRepo)
    expect(isDemo(firebase)).toBe(false)
  })
  test('supabase env picks SupabaseRepo', () => {
    expect(createRepo(supabase)).toBeInstanceOf(SupabaseRepo)
    expect(isDemo(supabase)).toBe(false)
  })
  test('firebase wins when both are set', () => {
    expect(createRepo({ ...supabase, ...firebase })).toBeInstanceOf(FirebaseRepo)
  })
  test('VITE_DEMO=1 picks MemoryRepo even with firebase env', () => {
    expect(createRepo({ ...firebase, VITE_DEMO: '1' })).toBeInstanceOf(MemoryRepo)
    expect(isDemo({ ...firebase, VITE_DEMO: '1' })).toBe(true)
  })
  test('nothing set is demo', () => {
    expect(createRepo({})).toBeInstanceOf(MemoryRepo)
    expect(isDemo({})).toBe(true)
  })
})
