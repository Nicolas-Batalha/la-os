import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { Icon, type IconName } from '../ui/Icon'
import { useTxSheet } from '../features/transactions/TxSheetContext'
import s from './layout.module.css'

const items: { to: string; label: string; icon: IconName; extra?: boolean }[] = [
  { to: '/', label: 'Início', icon: 'home' },
  { to: '/metas', label: 'Metas', icon: 'target' },
  { to: '/gastos', label: 'Gastos', icon: 'pie' },
  { to: '/mes', label: 'Mês', icon: 'calendar' },
  // Reached from Início on a phone; listed in the side menu on a computer.
  { to: '/precisamos', label: 'Precisamos', icon: 'list', extra: true },
  { to: '/historico', label: 'Histórico', icon: 'history', extra: true },
  { to: '/ajustes', label: 'Ajustes', icon: 'settings', extra: true },
]

/** One navigation: a bottom bar on phones, a side menu from 1024px (see layout.module.css). */
export function BottomNav() {
  const tx = useTxSheet()
  const link = (i: (typeof items)[number]) => (
    <NavLink key={i.to} to={i.to} end={i.to === '/'} className={i.extra ? `${s.link} ${s.extra}` : s.link}>
      <Icon name={i.icon} size={24} />
      <span>{i.label}</span>
    </NavLink>
  )
  return (
    <nav className={s.nav} aria-label="Principal">
      <span className={s.brand} aria-hidden>
        <img src="/icon.svg" width={28} height={28} alt="" />
        Juntinhos
      </span>
      {link(items[0])}
      {link(items[1])}
      <button type="button" className={s.add} onClick={() => tx.open()} aria-label="Nova movimentação">
        <Icon name="plus" size={28} strokeWidth={2.4} />
        <span className={s.addLabel}>Nova movimentação</span>
      </button>
      {items.slice(2).map(link)}
    </nav>
  )
}

export function PageHeader({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  return (
    <header className={s.header}>
      {back && (
        <Link to={back} className={s.back} aria-label="Voltar">
          <Icon name="chevronLeft" size={22} />
        </Link>
      )}
      <h1 className={s.headerTitle} style={{ flex: 1 }}>
        {title}
      </h1>
      {action}
    </header>
  )
}

export function Splash() {
  return (
    <div className={s.splash} aria-busy="true">
      <img src="/icon.svg" width={64} height={64} alt="Carregando" />
    </div>
  )
}
