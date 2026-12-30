import { beforeEach, describe, expect, test } from 'vitest'
import { RepoError } from '../repository'
import { eventually, resetEmulators, testRepo } from './testing'

beforeEach(() => resetEmulators())

let n = 0
const email = () => `u${++n}-${Date.now()}@x.com`

async function coupleWithOne() {
  const repo = testRepo()
  await repo.signUp(email(), 'secret1')
  const c = await repo.createCouple('Nós', 'Ana')
  return { repo, c }
}

async function joiner(code: string, name = 'Bia') {
  const repo = testRepo()
  await repo.signUp(email(), 'secret1')
  return { repo, join: () => repo.joinCouple(code, name) }
}

describe('FirebaseRepo couples', () => {
  test('create couple seeds goals, categories and need lists', async () => {
    const { repo, c } = await coupleWithOne()
    expect(c.name).toBe('Nós')
    expect(c.inviteCode).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
    expect((await repo.listGoals()).map((g) => g.name)).toEqual(['Casa', 'Carro', 'Habilitação', 'Móveis', 'Casamento'])
    expect((await repo.listCategories()).map((k) => k.name)).toEqual(['Mercado', 'Contas da casa', 'Lazer', 'Transporte', 'Outros'])
    expect((await repo.listNeedLists()).map((l) => [l.name, l.icon])).toEqual([['Casa', 'house'], ['Maquiagem', 'makeup']])
    const me = await repo.getMe()
    expect(me).toMatchObject({ coupleId: c.id, name: 'Ana', color: '#C6F432' })
  })

  test('second member joins with lowercase code, third is rejected', async () => {
    const { repo, c } = await coupleWithOne()
    const b = await joiner(` ${c.inviteCode.toLowerCase()} `)
    const joined = await b.join()
    expect(joined.id).toBe(c.id)
    expect((await b.repo.getMe())?.color).toBe('#FFB38A')
    expect((await repo.listMembers()).map((m) => m.name).sort()).toEqual(['Ana', 'Bia'])
    const third = await joiner(c.inviteCode, 'Caio')
    await expect(third.join()).rejects.toMatchObject({ code: 'couple_full' })
  })

  test('third member rejected even when couple update races', async () => {
    const { repo, c } = await coupleWithOne()
    const b = await joiner(c.inviteCode, 'Bia')
    const d = await joiner(c.inviteCode, 'Duda')
    const results = await Promise.allSettled([b.join(), d.join()])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    expect(rejected.reason).toMatchObject({ code: 'couple_full' })
    expect(await repo.listMembers()).toHaveLength(2)
  })

  test('invalid code', async () => {
    await coupleWithOne()
    const b = await joiner('NOPE00')
    const err = await b.join().catch((e) => e)
    expect(err).toBeInstanceOf(RepoError)
    expect(err.code).toBe('invalid_code')
  })

  test('already_member when creating or joining again', async () => {
    const { repo, c } = await coupleWithOne()
    await expect(repo.createCouple('Outro', 'Ana')).rejects.toMatchObject({ code: 'already_member' })
    await expect(repo.joinCouple(c.inviteCode, 'Ana')).rejects.toMatchObject({ code: 'already_member' })
  })

  test('updateMe changes name and color', async () => {
    const { repo } = await coupleWithOne()
    const me = await repo.updateMe({ name: 'Aninha', color: '#FFB38A' })
    expect(me).toMatchObject({ name: 'Aninha', color: '#FFB38A' })
    expect(await repo.getMe()).toMatchObject({ name: 'Aninha', color: '#FFB38A' })
  })
})

describe('FirebaseRepo auth', () => {
  test('signUp returns needsConfirmation false and signs in', async () => {
    const repo = testRepo()
    expect(await repo.signUp(email(), 'secret1')).toEqual({ needsConfirmation: false })
    expect(await repo.getSessionUserId()).toBeTruthy()
  })

  test('wrong password', async () => {
    const repo = testRepo()
    const e = email()
    await repo.signUp(e, 'secret1')
    await repo.signOut()
    await expect(repo.signIn(e, 'nope123')).rejects.toMatchObject({ code: 'invalid_credentials' })
  })

  test('email taken', async () => {
    const e = email()
    await testRepo().signUp(e, 'secret1')
    await expect(testRepo().signUp(e, 'secret1')).rejects.toMatchObject({ code: 'email_taken' })
  })

  test('weak password', async () => {
    await expect(testRepo().signUp(email(), '123')).rejects.toMatchObject({ code: 'weak_password' })
  })
})

describe('FirebaseRepo session', () => {
  test('signed-in user without couple gets null me and couple', async () => {
    const repo = testRepo()
    await repo.signUp(email(), 'secret1')
    expect(await repo.getMe()).toBeNull()
    expect(await repo.getCouple()).toBeNull()
    expect(await repo.listMembers()).toEqual([])
    const err = await repo.listGoals().catch((e) => e)
    expect(err).toBeInstanceOf(RepoError)
    expect(err.code).toBe('unknown')
  })

  test('getSessionUserId waits for auth to be ready', async () => {
    const device = `reload-${Date.now()}`
    const first = testRepo(device)
    await first.signUp(email(), 'secret1')
    const uid = await first.getSessionUserId()
    const reloaded = testRepo(device)
    expect(await reloaded.getSessionUserId()).toBe(uid)
  })

  test('onAuthChange fires on sign in and sign out', async () => {
    const repo = testRepo()
    const seen: (string | null)[] = []
    const off = repo.onAuthChange((u) => seen.push(u))
    await repo.signUp(email(), 'secret1')
    await repo.signOut()
    await eventually(() => seen.filter((u) => u === null).length >= 1 && seen.some((u) => u !== null))
    off()
    expect(seen.at(-1)).toBeNull()
  })

  test('signOut clears cached member', async () => {
    const { repo } = await coupleWithOne()
    expect(await repo.getMe()).not.toBeNull()
    await repo.signOut()
    expect(await repo.getMe()).toBeNull()
  })
})
