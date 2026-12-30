import { FirebaseError, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithEmailAndPassword, signInWithPopup, signOut, type Auth,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, onSnapshot, query, serverTimestamp, setDoc, Timestamp,
  updateDoc, where, writeBatch, type DocumentData, type Firestore, type Query, type Unsubscribe, type WriteBatch,
} from 'firebase/firestore'
import type { Member } from '../../domain/types'
import {
  RepoError, type CategoryInput, type GoalInput, type MemberUpdate, type MonthPlanInput, type NeedItemInput, type NeedListInput,
  type Repository, type Table, type TransactionInput, type WeddingItemInput,
} from '../repository'
import type { FirebaseConfig } from './config'
import { createCoupleBatch, joinCoupleBatch } from './couple'
import {
  toCategory, toCouple, toGoal, toMember, toMonthPlan, toNeedItem, toNeedList, toTransaction, toWeddingItem,
} from './mappers'

type Options = {
  /** Separate apps have separate sign-ins: tests use one per "device". */
  appName?: string
  emulator?: { authUrl: string; firestoreHost: string; firestorePort: number }
}

/** Apps already pointed at the emulators; connecting twice throws. */
const emulated = new Set<string>()

function authFail(e: unknown): never {
  const code = e instanceof FirebaseError ? e.code : ''
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].includes(code)) {
    throw new RepoError('invalid_credentials', code)
  }
  if (code === 'auth/email-already-in-use') throw new RepoError('email_taken', code)
  if (code === 'auth/weak-password') throw new RepoError('weak_password', code)
  throw new RepoError('unknown', code || String(e))
}

const bySortOrder = (a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder

/** Subcollections of a couple and the Table name the UI knows them by. */
const SUBCOLLECTIONS: [string, Table][] = [
  ['transactions', 'transactions'], ['goals', 'goals'], ['categories', 'categories'], ['monthPlans', 'month_plans'],
  ['weddingItems', 'wedding_items'], ['needLists', 'need_lists'], ['needItems', 'need_items'],
]

/** Firestore's limit of writes per batch. */
const MAX_BATCH = 500

/** Repository on Firestore + Firebase Auth; security comes from firestore.rules. */
export class FirebaseRepo implements Repository {
  private app: FirebaseApp
  private auth: Auth
  private db: Firestore
  private meCache: Member | null = null

  constructor(config: FirebaseConfig, opts: Options = {}) {
    const name = opts.appName ?? '[DEFAULT]'
    this.app = getApps().find((a) => a.name === name) ?? initializeApp(config, name)
    this.auth = getAuth(this.app)
    this.db = getFirestore(this.app)
    if (opts.emulator && !emulated.has(name)) {
      emulated.add(name)
      connectAuthEmulator(this.auth, opts.emulator.authUrl, { disableWarnings: true })
      connectFirestoreEmulator(this.db, opts.emulator.firestoreHost, opts.emulator.firestorePort)
    }
  }

  private async uid(): Promise<string> {
    const uid = await this.getSessionUserId()
    if (!uid) throw new RepoError('unknown', 'not signed in')
    return uid
  }

  async getSessionUserId() {
    await this.auth.authStateReady()
    return this.auth.currentUser?.uid ?? null
  }
  onAuthChange(cb: (userId: string | null) => void) {
    return onAuthStateChanged(this.auth, (user) => {
      this.meCache = null
      cb(user?.uid ?? null)
    })
  }
  async signIn(email: string, password: string) {
    try {
      await signInWithEmailAndPassword(this.auth, email.trim(), password)
    } catch (e) {
      authFail(e)
    }
  }
  async signUp(email: string, password: string) {
    try {
      await createUserWithEmailAndPassword(this.auth, email.trim(), password)
    } catch (e) {
      authFail(e)
    }
    return { needsConfirmation: false }
  }
  async signInWithGoogle() {
    try {
      await signInWithPopup(this.auth, new GoogleAuthProvider())
    } catch (e) {
      if (e instanceof FirebaseError && ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return
      authFail(e)
    }
  }
  async signOut() {
    this.meCache = null
    await signOut(this.auth)
  }

  async getMe() {
    const uid = await this.getSessionUserId()
    if (!uid) return null
    const snap = await getDoc(doc(this.db, 'members', uid))
    this.meCache = snap.exists() ? toMember(snap.id, snap.data()) : null
    return this.meCache
  }
  async getCouple() {
    const me = await this.getMe()
    if (!me) return null
    const snap = await getDoc(doc(this.db, 'couples', me.coupleId))
    return snap.exists() ? toCouple(snap.id, snap.data()) : null
  }
  async listMembers() {
    const me = this.meCache ?? (await this.getMe())
    if (!me) return []
    const snap = await getDocs(query(collection(this.db, 'members'), where('coupleId', '==', me.coupleId)))
    return snap.docs
      .map((d) => ({ m: toMember(d.id, d.data()), at: d.data().createdAt?.toMillis?.() ?? 0 }))
      .sort((a, b) => a.at - b.at)
      .map((x) => x.m)
  }
  async updateMe(patch: MemberUpdate) {
    const uid = await this.uid()
    await updateDoc(doc(this.db, 'members', uid), { name: patch.name, color: patch.color })
    const me = await this.getMe()
    if (!me) throw new RepoError('unknown', 'member vanished')
    return me
  }
  async createCouple(name: string, memberName: string) {
    const couple = await createCoupleBatch(this.db, await this.uid(), name, memberName)
    this.meCache = null
    return couple
  }
  async joinCouple(code: string, memberName: string) {
    const couple = await joinCoupleBatch(this.db, await this.uid(), code, memberName)
    this.meCache = null
    return couple
  }

  private async coupleId(): Promise<string> {
    const me = this.meCache ?? (await this.getMe())
    if (!me) throw new RepoError('unknown', 'no couple')
    return me.coupleId
  }
  private async list<T>(sub: string, map: (id: string, c: string, d: DocumentData) => T): Promise<T[]> {
    const c = await this.coupleId()
    const snap = await getDocs(collection(this.db, 'couples', c, sub))
    return snap.docs.map((d) => map(d.id, c, d.data()))
  }

  async listGoals() {
    return (await this.list('goals', toGoal)).sort(bySortOrder)
  }
  async saveGoal(g: GoalInput) {
    return this.save('goals', g.id, { name: g.name, icon: g.icon, target: g.target, deadline: g.deadline, sortOrder: g.sortOrder }, toGoal)
  }
  async deleteGoal(id: string) {
    // Its money returns to the free balance: contributions lose the link.
    await this.cascade('goals', id, [{ sub: 'transactions', field: 'goalId', action: 'unlink' }])
  }
  async listCategories() {
    return (await this.list('categories', toCategory)).sort(bySortOrder)
  }
  async saveCategory(k: CategoryInput) {
    return this.save('categories', k.id, { name: k.name, icon: k.icon, color: k.color ?? null, sortOrder: k.sortOrder }, toCategory)
  }
  async deleteCategory(id: string) {
    await this.cascade('categories', id, [
      { sub: 'transactions', field: 'categoryId', action: 'unlink' },
      { sub: 'needLists', field: 'categoryId', action: 'unlink' },
    ])
  }

  async listTransactions() {
    return (await this.list('transactions', toTransaction)).sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    )
  }
  async saveTransaction(t: TransactionInput) {
    const fields = {
      type: t.type, amount: t.amount, categoryId: t.categoryId, goalId: t.goalId, memberId: t.memberId,
      date: t.date, note: t.note, isContribution: t.isContribution,
    }
    return this.save('transactions', t.id, fields, toTransaction, true)
  }
  async deleteTransaction(id: string) {
    await deleteDoc(doc(this.db, 'couples', await this.coupleId(), 'transactions', id))
  }

  async getMonthPlan(month: string) {
    const c = await this.coupleId()
    const snap = await getDoc(doc(this.db, 'couples', c, 'monthPlans', month))
    return snap.exists() ? toMonthPlan(snap.id, c, snap.data()) : null
  }
  async saveMonthPlan(p: MonthPlanInput) {
    const c = await this.coupleId()
    const ref = doc(this.db, 'couples', c, 'monthPlans', p.month)
    await setDoc(ref, {
      month: p.month, savingsTarget: p.savingsTarget, spendingLimit: p.spendingLimit, incomes: p.incomes, categoryLimits: p.categoryLimits,
    })
    const snap = await getDoc(ref)
    return toMonthPlan(snap.id, c, snap.data() ?? {})
  }

  async listWeddingItems() {
    return (await this.list('weddingItems', toWeddingItem)).sort(bySortOrder)
  }
  async saveWeddingItem(w: WeddingItemInput) {
    return this.save('weddingItems', w.id, { name: w.name, price: w.price, bought: w.bought, sortOrder: w.sortOrder }, toWeddingItem)
  }
  async deleteWeddingItem(id: string) {
    await deleteDoc(doc(this.db, 'couples', await this.coupleId(), 'weddingItems', id))
  }

  async listNeedLists() {
    return (await this.list('needLists', toNeedList)).sort(bySortOrder)
  }
  async saveNeedList(l: NeedListInput) {
    return this.save('needLists', l.id, { name: l.name, icon: l.icon, categoryId: l.categoryId, sortOrder: l.sortOrder }, toNeedList)
  }
  async deleteNeedList(id: string) {
    await this.cascade('needLists', id, [{ sub: 'needItems', field: 'listId', action: 'delete' }])
  }
  async listNeedItems() {
    return (await this.list('needItems', toNeedItem)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }
  async saveNeedItem(i: NeedItemInput) {
    const fields = {
      listId: i.listId, name: i.name, price: i.price, requestedBy: i.requestedBy, url: i.url ?? null, imageUrl: i.imageUrl ?? null,
      boughtAt: i.boughtAt ? Timestamp.fromDate(new Date(i.boughtAt)) : null,
    }
    return this.save('needItems', i.id, fields, toNeedItem, true)
  }
  async deleteNeedItem(id: string) {
    await deleteDoc(doc(this.db, 'couples', await this.coupleId(), 'needItems', id))
  }

  /**
   * Creates (no id) or replaces (id) a document of the couple and reads it back.
   * Docs with createdAt get it from the server once and keep it on later saves.
   */
  private async save<T>(
    sub: string, id: string | undefined, fields: DocumentData, map: (id: string, c: string, d: DocumentData) => T, stamped = false,
  ): Promise<T> {
    const c = await this.coupleId()
    const col = collection(this.db, 'couples', c, sub)
    const ref = id ? doc(col, id) : doc(col)
    if (!id) await setDoc(ref, stamped ? { ...fields, createdAt: serverTimestamp() } : fields)
    else if (stamped) await updateDoc(ref, fields)
    else await setDoc(ref, fields)
    const snap = await getDoc(ref)
    return map(snap.id, c, snap.data() ?? {})
  }

  /** Deletes a document and, in the same batches, unlinks or deletes the documents that point at it. */
  private async cascade(sub: string, id: string, dependents: { sub: string; field: string; action: 'unlink' | 'delete' }[]) {
    const c = await this.coupleId()
    const writes: ((b: WriteBatch) => void)[] = []
    for (const dep of dependents) {
      const snap = await getDocs(query(collection(this.db, 'couples', c, dep.sub), where(dep.field, '==', id)))
      for (const d of snap.docs) {
        writes.push(dep.action === 'delete' ? (b) => b.delete(d.ref) : (b) => b.update(d.ref, { [dep.field]: null }))
      }
    }
    writes.push((b) => b.delete(doc(this.db, 'couples', c, sub, id)))
    for (let i = 0; i < writes.length; i += MAX_BATCH) {
      const b = writeBatch(this.db)
      writes.slice(i, i + MAX_BATCH).forEach((w) => w(b))
      await b.commit()
    }
  }

  subscribe(onChange: (table: Table) => void) {
    let cancelled = false
    const offs: Unsubscribe[] = []
    const listen = (target: Query, table: Table) => {
      // The first snapshots are the current state (cache, then server): only later ones are changes.
      let synced = false
      offs.push(onSnapshot(target, (snap) => {
        if (!synced) synced = !snap.metadata.fromCache
        else if (snap.docChanges().length > 0) onChange(table)
      }, () => {}))
    }
    void this.coupleId().then((c) => {
      if (cancelled) return
      for (const [sub, table] of SUBCOLLECTIONS) listen(collection(this.db, 'couples', c, sub), table)
      listen(query(collection(this.db, 'members'), where('coupleId', '==', c)), 'members')
    }, () => {})
    return () => {
      cancelled = true
      offs.forEach((off) => off())
    }
  }
}
