import { Timestamp, type DocumentData } from 'firebase/firestore'
import type { Category, Couple, Goal, Member, MonthPlan, NeedItem, NeedList, Transaction, WeddingItem } from '../../domain/types'

/* Firestore documents → domain. Docs under couples/{id}/… carry no coupleId: it comes from the path. */

export function tsToIso(v: unknown): string | null {
  return v instanceof Timestamp ? v.toDate().toISOString() : null
}
const num = (v: unknown): number => Number(v ?? 0)
const numOrNull = (v: unknown): number | null => (v == null ? null : Number(v))

export const toCouple = (id: string, d: DocumentData): Couple => ({ id, name: d.name, inviteCode: d.inviteCode })
export const toMember = (id: string, d: DocumentData): Member => ({ id, coupleId: d.coupleId, name: d.name, color: d.color })
export const toGoal = (id: string, coupleId: string, d: DocumentData): Goal => ({
  id, coupleId, name: d.name, icon: d.icon, target: num(d.target), deadline: d.deadline ?? null, sortOrder: num(d.sortOrder),
})
export const toCategory = (id: string, coupleId: string, d: DocumentData): Category => ({
  id, coupleId, name: d.name, icon: d.icon, color: d.color ?? null, sortOrder: num(d.sortOrder),
})
export const toTransaction = (id: string, coupleId: string, d: DocumentData): Transaction => ({
  id, coupleId, type: d.type, amount: num(d.amount), categoryId: d.categoryId ?? null, goalId: d.goalId ?? null,
  memberId: d.memberId, date: d.date, note: d.note ?? null, isContribution: Boolean(d.isContribution),
  createdAt: tsToIso(d.createdAt) ?? new Date().toISOString(),
})
export const toMonthPlan = (id: string, coupleId: string, d: DocumentData): MonthPlan => ({
  id, coupleId, month: d.month, savingsTarget: num(d.savingsTarget), spendingLimit: num(d.spendingLimit),
  incomes: d.incomes ?? [], categoryLimits: d.categoryLimits ?? [],
})
export const toWeddingItem = (id: string, coupleId: string, d: DocumentData): WeddingItem => ({
  id, coupleId, name: d.name, price: num(d.price), bought: Boolean(d.bought), sortOrder: num(d.sortOrder),
})
export const toNeedList = (id: string, coupleId: string, d: DocumentData): NeedList => ({
  id, coupleId, name: d.name, icon: d.icon, categoryId: d.categoryId ?? null, sortOrder: num(d.sortOrder),
})
export const toNeedItem = (id: string, coupleId: string, d: DocumentData): NeedItem => ({
  id, coupleId, listId: d.listId, name: d.name, price: numOrNull(d.price), requestedBy: d.requestedBy,
  url: d.url ?? null, imageUrl: d.imageUrl ?? null, boughtAt: tsToIso(d.boughtAt),
  createdAt: tsToIso(d.createdAt) ?? new Date().toISOString(),
})
