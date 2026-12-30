import {
  arrayUnion, collection, doc, getDoc, serverTimestamp, writeBatch, type Firestore,
} from 'firebase/firestore'
import type { Couple } from '../../domain/types'
import { RepoError } from '../repository'
import { toCouple } from './mappers'

export const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CREATOR_COLOR = '#C6F432'
const JOINER_COLOR = '#FFB38A'

const STARTER_GOALS = [['Casa', 'house'], ['Carro', 'car'], ['Habilitação', 'license'], ['Móveis', 'sofa'], ['Casamento', 'rings']] as const
const STARTER_CATEGORIES = [['Mercado', 'cart'], ['Contas da casa', 'bolt'], ['Lazer', 'party'], ['Transporte', 'bus'], ['Outros', 'dots']] as const
const STARTER_NEED_LISTS = [['Casa', 'house'], ['Maquiagem', 'makeup']] as const

export function newInviteCode(random: () => number = Math.random): string {
  let code = ''
  for (let i = 0; i < 6; i++) code += INVITE_ALPHABET[Math.floor(random() * INVITE_ALPHABET.length)]
  return code
}

const isDenied = (e: unknown) => (e as { code?: string })?.code === 'permission-denied'

async function assertNotMember(db: Firestore, uid: string) {
  if ((await getDoc(doc(db, 'members', uid))).exists()) throw new RepoError('already_member')
}

/** One batch: couple, creator member, invite and the starter goals, categories and lists. */
export async function createCoupleBatch(db: Firestore, uid: string, name: string, memberName: string): Promise<Couple> {
  await assertNotMember(db, uid)
  for (let attempt = 0; attempt < 5; attempt++) {
    const coupleRef = doc(collection(db, 'couples'))
    const code = newInviteCode()
    const b = writeBatch(db)
    b.set(coupleRef, { name: name.trim(), inviteCode: code, memberIds: [uid], createdAt: serverTimestamp() })
    b.set(doc(db, 'members', uid), { coupleId: coupleRef.id, name: memberName.trim(), color: CREATOR_COLOR, createdAt: serverTimestamp() })
    b.set(doc(db, 'invites', code), { coupleId: coupleRef.id })
    STARTER_GOALS.forEach(([n, icon], i) =>
      b.set(doc(collection(coupleRef, 'goals')), { name: n, icon, target: 0, deadline: null, sortOrder: i }))
    STARTER_CATEGORIES.forEach(([n, icon], i) =>
      b.set(doc(collection(coupleRef, 'categories')), { name: n, icon, color: null, sortOrder: i }))
    STARTER_NEED_LISTS.forEach(([n, icon], i) =>
      b.set(doc(collection(coupleRef, 'needLists')), { name: n, icon, categoryId: null, sortOrder: i }))
    try {
      await b.commit()
      return toCouple(coupleRef.id, { name: name.trim(), inviteCode: code })
    } catch (e) {
      // A taken invite code is the only expected denial: try another code.
      if (!isDenied(e) || !(await getDoc(doc(db, 'invites', code))).exists()) throw new RepoError('unknown', String(e))
    }
  }
  throw new RepoError('unknown', 'no free invite code')
}

/** Adds the signed-in user to the couple of `code`; the rules cap it at two members. */
export async function joinCoupleBatch(db: Firestore, uid: string, rawCode: string, memberName: string): Promise<Couple> {
  await assertNotMember(db, uid)
  const code = rawCode.trim().toUpperCase()
  const invite = code ? await getDoc(doc(db, 'invites', code)) : null
  if (!invite?.exists()) throw new RepoError('invalid_code')
  const coupleId = invite.data().coupleId as string
  const b = writeBatch(db)
  b.set(doc(db, 'members', uid), { coupleId, name: memberName.trim(), color: JOINER_COLOR, createdAt: serverTimestamp(), inviteCode: code })
  b.update(doc(db, 'couples', coupleId), { memberIds: arrayUnion(uid) })
  try {
    await b.commit()
  } catch (e) {
    if (isDenied(e)) throw new RepoError('couple_full', String(e))
    throw new RepoError('unknown', String(e))
  }
  const couple = await getDoc(doc(db, 'couples', coupleId))
  return toCouple(couple.id, couple.data() ?? {})
}
