import { Timestamp } from 'firebase/firestore'
import { describe, expect, test } from 'vitest'
import { readFirebaseConfig } from './config'
import { newInviteCode } from './couple'
import { toTransaction, tsToIso } from './mappers'

describe('firebase mappers', () => {
  test('tsToIso converts a Timestamp and returns null when absent', () => {
    expect(tsToIso(Timestamp.fromMillis(Date.UTC(2026, 11, 30, 12)))).toBe('2026-12-30T12:00:00.000Z')
    expect(tsToIso(null)).toBeNull()
    expect(tsToIso(undefined)).toBeNull()
  })

  test('toTransaction takes coupleId from the argument, not the doc', () => {
    const t = toTransaction('t1', 'c1', {
      type: 'expense', amount: 1500, categoryId: null, goalId: null, memberId: 'ana', date: '2026-12-30',
      note: null, isContribution: false, createdAt: Timestamp.fromMillis(0), coupleId: 'other',
    })
    expect(t).toEqual({
      id: 't1', coupleId: 'c1', type: 'expense', amount: 1500, categoryId: null, goalId: null, memberId: 'ana',
      date: '2026-12-30', note: null, isContribution: false, createdAt: '1970-01-01T00:00:00.000Z',
    })
  })
})

describe('invite code', () => {
  test('lowest random gives AAAAAA', () => {
    expect(newInviteCode(() => 0)).toBe('AAAAAA')
  })

  test('six characters from the unambiguous alphabet', () => {
    for (let i = 0; i < 50; i++) expect(newInviteCode()).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
  })
})

describe('firebase config', () => {
  const full = {
    VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_AUTH_DOMAIN: 'x.firebaseapp.com', VITE_FIREBASE_PROJECT_ID: 'x', VITE_FIREBASE_APP_ID: '1:2:web:3',
  }
  test('reads the four variables', () => {
    expect(readFirebaseConfig(full)).toEqual({ apiKey: 'k', authDomain: 'x.firebaseapp.com', projectId: 'x', appId: '1:2:web:3' })
  })
  test('missing one gives null', () => {
    expect(readFirebaseConfig({ ...full, VITE_FIREBASE_APP_ID: '' })).toBeNull()
  })
})
