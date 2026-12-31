import { beforeEach, describe, expect, test } from 'vitest'
import { computeBalances } from '../../domain/balances'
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
    expect(me).toMatchObject({ coupleId: c.id, name: 'Ana', color: '#F0616D' })
  })

  test('second member joins with lowercase code, third is rejected', async () => {
    const { repo, c } = await coupleWithOne()
    const b = await joiner(` ${c.inviteCode.toLowerCase()} `)
    const joined = await b.join()
    expect(joined.id).toBe(c.id)
    expect((await b.repo.getMe())?.color).toBe('#8B7BE8')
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

describe('FirebaseRepo couple data', () => {
  const plan = (month: string, savingsTarget = 50000) => ({
    month, savingsTarget, spendingLimit: 200000, incomes: [], categoryLimits: [],
  })

  test('save and list goals ordered by sortOrder, update keeps id', async () => {
    const { repo } = await coupleWithOne()
    const g = await repo.saveGoal({ name: 'Viagem', icon: 'plane', target: 300000, deadline: '2027-06-01', sortOrder: -1 })
    expect((await repo.listGoals())[0]).toEqual(g)
    const updated = await repo.saveGoal({ ...g, name: 'Viagem a dois', target: 400000 })
    expect(updated.id).toBe(g.id)
    expect((await repo.listGoals()).filter((x) => x.id === g.id)).toEqual([{ ...g, name: 'Viagem a dois', target: 400000 }])
    await repo.deleteGoal(g.id)
    expect((await repo.listGoals()).map((x) => x.id)).not.toContain(g.id)
  })

  test('categories keep colour and can be deleted', async () => {
    const { repo } = await coupleWithOne()
    const k = await repo.saveCategory({ name: 'Pet', icon: 'pet', color: '#FFB38A', sortOrder: 9 })
    expect(k).toMatchObject({ name: 'Pet', icon: 'pet', color: '#FFB38A', sortOrder: 9 })
    expect((await repo.saveCategory({ name: 'Pet', icon: 'pet', sortOrder: 9, id: k.id })).color).toBeNull()
    await repo.deleteCategory(k.id)
    expect((await repo.listCategories()).map((x) => x.id)).not.toContain(k.id)
  })

  test('transactions ordered by date desc then createdAt desc', async () => {
    const { repo } = await coupleWithOne()
    const me = (await repo.getMe())!
    const base = { type: 'expense' as const, categoryId: null, goalId: null, memberId: me.id, note: null, isContribution: false }
    const a = await repo.saveTransaction({ ...base, amount: 100, date: '2026-12-01' })
    const b = await repo.saveTransaction({ ...base, amount: 200, date: '2026-12-02' })
    const c = await repo.saveTransaction({ ...base, amount: 300, date: '2026-12-02', note: 'depois' })
    expect((await repo.listTransactions()).map((t) => t.id)).toEqual([c.id, b.id, a.id])
    const edited = await repo.saveTransaction({ ...base, id: a.id, amount: 150, date: '2026-12-01' })
    expect(edited).toMatchObject({ id: a.id, amount: 150, createdAt: a.createdAt })
    await repo.deleteTransaction(b.id)
    expect((await repo.listTransactions()).map((t) => t.id)).toEqual([c.id, a.id])
  })

  test('saveMonthPlan upserts by month', async () => {
    const { repo } = await coupleWithOne()
    await repo.saveMonthPlan(plan('2026-12'))
    const p = await repo.saveMonthPlan(plan('2026-12', 80000))
    expect(p).toMatchObject({ month: '2026-12', savingsTarget: 80000, spendingLimit: 200000 })
    expect(await repo.getMonthPlan('2026-12')).toEqual(p)
    expect(await repo.getMonthPlan('2027-01')).toBeNull()
  })

  test('wedding items CRUD', async () => {
    const { repo } = await coupleWithOne()
    const w = await repo.saveWeddingItem({ name: 'Buffet', price: 900000, bought: false, sortOrder: 0 })
    await repo.saveWeddingItem({ ...w, bought: true })
    expect(await repo.listWeddingItems()).toEqual([{ ...w, bought: true }])
    await repo.deleteWeddingItem(w.id)
    expect(await repo.listWeddingItems()).toEqual([])
  })

  test('need items keep url, imageUrl and boughtAt', async () => {
    const { repo } = await coupleWithOne()
    const me = (await repo.getMe())!
    const [list] = await repo.listNeedLists()
    const i = await repo.saveNeedItem({
      listId: list.id, name: 'Sofá', price: 250000, requestedBy: me.id, boughtAt: null,
      url: 'https://loja.com/sofa', imageUrl: 'https://loja.com/sofa.jpg',
    })
    expect(i).toMatchObject({ url: 'https://loja.com/sofa', imageUrl: 'https://loja.com/sofa.jpg', boughtAt: null, price: 250000 })
    const bought = await repo.saveNeedItem({ ...i, boughtAt: '2026-12-30T10:00:00.000Z' })
    expect(bought.boughtAt).toBe('2026-12-30T10:00:00.000Z')
    expect(bought.createdAt).toBe(i.createdAt)
    expect(await repo.listNeedItems()).toEqual([bought])
    const l2 = await repo.saveNeedList({ name: 'Pet', icon: 'pet', categoryId: null, sortOrder: 5 })
    expect((await repo.listNeedLists()).at(-1)).toEqual(l2)
  })

  test('deleting a goal returns its money to free balance', async () => {
    const { repo } = await coupleWithOne()
    const me = (await repo.getMe())!
    const [goal] = await repo.listGoals()
    const base = { categoryId: null, memberId: me.id, date: '2026-12-30', note: null, isContribution: false }
    await repo.saveTransaction({ ...base, type: 'deposit', amount: 10000, goalId: null })
    await repo.saveTransaction({ ...base, type: 'goal_in', amount: 4000, goalId: goal.id })
    expect(computeBalances(await repo.listTransactions()).free).toBe(6000)
    await repo.deleteGoal(goal.id)
    const txs = await repo.listTransactions()
    expect(txs.every((t) => t.goalId === null)).toBe(true)
    expect(computeBalances(txs).free).toBe(10000)
  })

  test('deleting a category nulls categoryId on transactions and lists', async () => {
    const { repo } = await coupleWithOne()
    const me = (await repo.getMe())!
    const [cat] = await repo.listCategories()
    const [list] = await repo.listNeedLists()
    await repo.saveNeedList({ ...list, categoryId: cat.id })
    await repo.saveTransaction({
      type: 'expense', amount: 500, categoryId: cat.id, goalId: null, memberId: me.id, date: '2026-12-30', note: null, isContribution: false,
    })
    await repo.deleteCategory(cat.id)
    expect((await repo.listTransactions())[0].categoryId).toBeNull()
    expect((await repo.listNeedLists()).find((l) => l.id === list.id)?.categoryId).toBeNull()
  })

  test('deleting a need list deletes its items', async () => {
    const { repo } = await coupleWithOne()
    const me = (await repo.getMe())!
    const [casa, make] = await repo.listNeedLists()
    await repo.saveNeedItem({ listId: casa.id, name: 'Mesa', price: null, requestedBy: me.id, boughtAt: null })
    const keep = await repo.saveNeedItem({ listId: make.id, name: 'Batom', price: 3000, requestedBy: me.id, boughtAt: null })
    await repo.deleteNeedList(casa.id)
    expect((await repo.listNeedLists()).map((l) => l.id)).toEqual([make.id])
    expect(await repo.listNeedItems()).toEqual([keep])
  })

  test('partner sees data saved by the other device', async () => {
    const { repo, c } = await coupleWithOne()
    const b = await joiner(c.inviteCode)
    await b.join()
    const w = await b.repo.saveWeddingItem({ name: 'Flores', price: 50000, bought: false, sortOrder: 0 })
    expect(await repo.listWeddingItems()).toEqual([w])
  })
})

describe('FirebaseRepo realtime', () => {
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

  async function pair() {
    const { repo: a, c } = await coupleWithOne()
    const b = await joiner(c.inviteCode)
    await b.join()
    const bMe = (await b.repo.getMe())!
    return { a, b: b.repo, bMe }
  }
  const expense = (memberId: string) => ({
    type: 'expense' as const, amount: 990, categoryId: null, goalId: null, memberId, date: '2026-12-30', note: null, isContribution: false,
  })

  test('subscribe notifies when the partner adds a transaction', async () => {
    const { a, b, bMe } = await pair()
    const seen: string[] = []
    const off = a.subscribe((t) => seen.push(t))
    await pause(800)
    await b.saveTransaction(expense(bMe.id))
    await eventually(() => seen.includes('transactions'))
    off()
  })

  test('subscribe ignores the initial snapshot', async () => {
    const { a } = await pair()
    const seen: string[] = []
    const off = a.subscribe((t) => seen.push(t))
    await pause(1500)
    off()
    expect(seen).toEqual([])
  })

  test('unsubscribe stops notifications', async () => {
    const { a, b, bMe } = await pair()
    const seen: string[] = []
    const off = a.subscribe((t) => seen.push(t))
    await pause(800)
    off()
    await b.saveTransaction(expense(bMe.id))
    await pause(1500)
    expect(seen).toEqual([])
  })

  test("member rename notifies 'members'", async () => {
    const { a, b } = await pair()
    const seen: string[] = []
    const off = a.subscribe((t) => seen.push(t))
    await pause(800)
    await b.updateMe({ name: 'Bia Nova', color: '#FFB38A' })
    await eventually(() => seen.includes('members'))
    off()
  })

  test('table names match the Repository contract', async () => {
    const { a, b, bMe } = await pair()
    const seen = new Set<string>()
    const off = a.subscribe((t) => seen.add(t))
    await pause(800)
    const [list] = await b.listNeedLists()
    await b.saveMonthPlan({ month: '2026-12', savingsTarget: 0, spendingLimit: 0, incomes: [], categoryLimits: [] })
    await b.saveWeddingItem({ name: 'Bolo', price: 1000, bought: false, sortOrder: 0 })
    await b.saveNeedItem({ listId: list.id, name: 'Mesa', price: null, requestedBy: bMe.id, boughtAt: null })
    await eventually(() => ['month_plans', 'wedding_items', 'need_items'].every((t) => seen.has(t)))
    off()
  })
})
