import { FirebaseError, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged,
  signInWithEmailAndPassword, signInWithPopup, signOut, type Auth,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, updateDoc, where, type DocumentData, type Firestore,
} from 'firebase/firestore'
import type { Member } from '../../domain/types'
import {
  RepoError, type CategoryInput, type GoalInput, type MemberUpdate, type MonthPlanInput, type NeedItemInput, type NeedListInput,
  type Repository, type Table, type TransactionInput, type WeddingItemInput,
} from '../repository'
import type { FirebaseConfig } from './config'
import { createCoupleBatch, joinCoupleBatch } from './couple'
import { toCategory, toCouple, toGoal, toMember, toNeedList } from './mappers'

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

const notYet = (): never => {
  throw new RepoError('unknown', 'not implemented')
}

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
  async saveGoal(_g: GoalInput) { return notYet() }
  async deleteGoal(_id: string) { return notYet() }
  async listCategories() {
    return (await this.list('categories', toCategory)).sort(bySortOrder)
  }
  async saveCategory(_c: CategoryInput) { return notYet() }
  async deleteCategory(_id: string) { return notYet() }
  async listTransactions() { return notYet() }
  async saveTransaction(_t: TransactionInput) { return notYet() }
  async deleteTransaction(_id: string) { return notYet() }
  async getMonthPlan(_month: string) { return notYet() }
  async saveMonthPlan(_p: MonthPlanInput) { return notYet() }
  async listWeddingItems() { return notYet() }
  async saveWeddingItem(_w: WeddingItemInput) { return notYet() }
  async deleteWeddingItem(_id: string) { return notYet() }
  async listNeedLists() {
    return (await this.list('needLists', toNeedList)).sort(bySortOrder)
  }
  async saveNeedList(_l: NeedListInput) { return notYet() }
  async deleteNeedList(_id: string) { return notYet() }
  async listNeedItems() { return notYet() }
  async saveNeedItem(_i: NeedItemInput) { return notYet() }
  async deleteNeedItem(_id: string) { return notYet() }
  subscribe(_onChange: (table: Table) => void) { return () => {} }
}
