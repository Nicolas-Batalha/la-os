/// <reference types="node" />
import { readFileSync } from 'node:fs'
import {
  assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  arrayUnion, collection, doc, getDoc, getDocs, query, setDoc, Timestamp, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-juntinhos',
    firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

const now = () => Timestamp.now()
// The test context hands out the compat Firestore; the modular functions accept it at runtime.
const asModular = (f: unknown) => f as Firestore
const db = (uid: string): Firestore => asModular(env.authenticatedContext(uid).firestore())

/** Writes a couple and its members directly, bypassing the rules. */
async function seedCouple(coupleId: string, uids: string[], code = 'ABC234') {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = asModular(ctx.firestore())
    await setDoc(doc(d, 'couples', coupleId), { name: 'Nós', inviteCode: code, memberIds: uids, createdAt: now() })
    await setDoc(doc(d, 'invites', code), { coupleId })
    for (const u of uids) await setDoc(doc(d, 'members', u), { coupleId, name: u, color: '#C6F432', createdAt: now() })
    await setDoc(doc(d, 'couples', coupleId, 'goals', 'g1'), { name: 'Casa', icon: 'house', target: 0, deadline: null, sortOrder: 0 })
    await setDoc(doc(d, 'couples', coupleId, 'categories', 'k1'), { name: 'Mercado', icon: 'cart', color: null, sortOrder: 0 })
  })
}

function creatorBatch(d: Firestore, uid: string, coupleId: string, code: string) {
  const b = writeBatch(d)
  b.set(doc(d, 'couples', coupleId), { name: 'Nós', inviteCode: code, memberIds: [uid], createdAt: now() })
  b.set(doc(d, 'members', uid), { coupleId, name: 'Ana', color: '#C6F432', createdAt: now() })
  b.set(doc(d, 'invites', code), { coupleId })
  b.set(doc(d, 'couples', coupleId, 'goals', 'g1'), { name: 'Casa', icon: 'house', target: 0, deadline: null, sortOrder: 0 })
  return b
}

function joinBatch(d: Firestore, uid: string, coupleId: string, code: string) {
  const b = writeBatch(d)
  b.set(doc(d, 'members', uid), { coupleId, name: 'Bia', color: '#FFB38A', createdAt: now(), inviteCode: code })
  b.update(doc(d, 'couples', coupleId), { memberIds: arrayUnion(uid) })
  return b
}

const tx = (over: Record<string, unknown> = {}) => ({
  type: 'expense', amount: 1500, categoryId: 'k1', goalId: null, memberId: 'ana', date: '2026-12-30',
  note: null, isContribution: false, createdAt: now(), ...over,
})

describe('creating and joining a couple', () => {
  test('creator batch succeeds', async () => {
    await assertSucceeds(creatorBatch(db('ana'), 'ana', 'c1', 'ABC234').commit())
  })

  test('creating a couple when already a member is denied', async () => {
    await seedCouple('c1', ['ana'])
    await assertFails(creatorBatch(db('ana'), 'ana', 'c2', 'XYZ789').commit())
  })

  test('invite code collision is denied', async () => {
    await seedCouple('c1', ['ana'], 'ABC234')
    await assertFails(creatorBatch(db('bia'), 'bia', 'c2', 'ABC234').commit())
  })

  test('join batch with valid code succeeds', async () => {
    await seedCouple('c1', ['ana'])
    await assertSucceeds(joinBatch(db('bia'), 'bia', 'c1', 'ABC234').commit())
  })

  test('join with code of another couple is denied', async () => {
    await seedCouple('c1', ['ana'], 'ABC234')
    await seedCouple('c2', ['caio'], 'XYZ789')
    await assertFails(joinBatch(db('bia'), 'bia', 'c1', 'XYZ789').commit())
  })

  test('third member is denied', async () => {
    await seedCouple('c1', ['ana', 'bia'])
    await assertFails(joinBatch(db('caio'), 'caio', 'c1', 'ABC234').commit())
  })

  test('member update may change only name and color', async () => {
    await seedCouple('c1', ['ana'])
    await assertSucceeds(updateDoc(doc(db('ana'), 'members', 'ana'), { name: 'Aninha', color: '#FFB38A' }))
    await assertFails(updateDoc(doc(db('ana'), 'members', 'ana'), { coupleId: 'c2' }))
  })

  test('invites cannot be listed', async () => {
    await seedCouple('c1', ['ana'])
    await assertFails(getDocs(collection(db('bia'), 'invites')))
    await assertSucceeds(getDoc(doc(db('bia'), 'invites', 'ABC234')))
  })
})

describe('couple data is private', () => {
  test('outsider cannot read or write couple data', async () => {
    await seedCouple('c1', ['ana'])
    const d = db('eve')
    await assertFails(getDoc(doc(d, 'couples', 'c1')))
    await assertFails(getDocs(collection(d, 'couples', 'c1', 'goals')))
    await assertFails(getDocs(query(collection(d, 'members'), where('coupleId', '==', 'c1'))))
    await assertFails(setDoc(doc(d, 'couples', 'c1', 'goals', 'g9'), { name: 'X', icon: 'car', target: 0, deadline: null, sortOrder: 0 }))
  })

  test('member reads couple, members and goals', async () => {
    await seedCouple('c1', ['ana', 'bia'])
    const d = db('bia')
    await assertSucceeds(getDoc(doc(d, 'couples', 'c1')))
    await assertSucceeds(getDocs(query(collection(d, 'members'), where('coupleId', '==', 'c1'))))
    await assertSucceeds(getDocs(collection(d, 'couples', 'c1', 'goals')))
  })

  test('valid transaction is allowed', async () => {
    await seedCouple('c1', ['ana'])
    await assertSucceeds(setDoc(doc(db('ana'), 'couples', 'c1', 'transactions', 't1'), tx({ goalId: 'g1' })))
  })

  test("transaction pointing to another couple's goal is denied", async () => {
    await seedCouple('c1', ['ana'], 'ABC234')
    await seedCouple('c2', ['caio'], 'XYZ789')
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(asModular(ctx.firestore()), 'couples', 'c2', 'goals', 'g2'), { name: 'Carro', icon: 'car', target: 0, deadline: null, sortOrder: 0 }))
    await assertFails(setDoc(doc(db('ana'), 'couples', 'c1', 'transactions', 't1'), tx({ goalId: 'g2' })))
  })

  test('transaction for a member of another couple is denied', async () => {
    await seedCouple('c1', ['ana'], 'ABC234')
    await seedCouple('c2', ['caio'], 'XYZ789')
    await assertFails(setDoc(doc(db('ana'), 'couples', 'c1', 'transactions', 't1'), tx({ memberId: 'caio' })))
  })
})

describe('field validation', () => {
  beforeEach(() => seedCouple('c1', ['ana']))
  const at = (...path: string[]) => doc(db('ana'), 'couples', 'c1', ...path)

  test('amount 0 is denied', async () => {
    await assertFails(setDoc(at('transactions', 't1'), tx({ amount: 0 })))
  })
  test('unknown icon is denied', async () => {
    await assertFails(setDoc(at('categories', 'k2'), { name: 'Foguete', icon: 'rocket', color: null, sortOrder: 1 }))
  })
  test('note longer than 140 is denied', async () => {
    await assertFails(setDoc(at('transactions', 't1'), tx({ note: 'x'.repeat(141) })))
  })
  test('malformed month is denied', async () => {
    await assertFails(setDoc(at('monthPlans', '2026-1'), {
      month: '2026-1', savingsTarget: 0, spendingLimit: 0, incomes: [], categoryLimits: [],
    }))
    await assertSucceeds(setDoc(at('monthPlans', '2026-12'), {
      month: '2026-12', savingsTarget: 0, spendingLimit: 0, incomes: [], categoryLimits: [],
    }))
  })
  test('non-http url is denied', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(asModular(ctx.firestore()), 'couples', 'c1', 'needLists', 'l1'), { name: 'Casa', icon: 'house', categoryId: null, sortOrder: 0 }))
    const item = (url: string) => ({
      listId: 'l1', name: 'Sofá', price: null, requestedBy: 'ana', url, imageUrl: null, boughtAt: null, createdAt: now(),
    })
    await assertFails(setDoc(at('needItems', 'i1'), item('ftp://x')))
    await assertSucceeds(setDoc(at('needItems', 'i1'), item('https://loja.com/sofa')))
  })
  test('color must be #RRGGBB', async () => {
    await assertFails(setDoc(at('categories', 'k2'), { name: 'Pet', icon: 'pet', color: 'red', sortOrder: 1 }))
  })
})
