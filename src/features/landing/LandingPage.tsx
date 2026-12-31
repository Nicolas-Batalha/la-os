import { Link } from 'react-router'
import { Icon, type IconName } from '../../ui/Icon'
import { Logo } from '../../ui/Logo'
import s from './landing.module.css'

const SIGN_UP = '/entrar?conta=nova'

/* Only what the app does today: the page must not promise features that do not exist. */
const groups: { title: string; dot: string; tint: 'blush' | 'lilac'; items: { name: string; text: string }[] }[] = [
  {
    title: 'Dinheiro do casal',
    dot: 'var(--c-coral)',
    tint: 'blush',
    items: [
      { name: 'Saldo dos dois', text: 'Quanto está livre e quanto já está separado para cada sonho.' },
      { name: 'Histórico', text: 'Cada depósito e gasto, com quem fez e quando.' },
    ],
  },
  {
    title: 'Planejar o mês',
    dot: 'var(--c-lavender)',
    tint: 'lilac',
    items: [
      { name: 'Contribuições', text: 'Quanto cada um coloca, combinado entre vocês.' },
      { name: 'Guardar e gastar', text: 'A meta de guardar e o limite de gastos, acompanhados ao vivo.' },
    ],
  },
  {
    title: 'Metas',
    dot: 'var(--c-primary)',
    tint: 'blush',
    items: [
      { name: 'Casa, carro, casamento', text: 'Quanto falta e quanto guardar por mês para chegar no prazo.' },
      { name: 'Lista do casamento', text: 'O que já foi comprado e o que ainda falta.' },
    ],
  },
  {
    title: 'Casa em dia',
    dot: 'var(--c-ameixa)',
    tint: 'lilac',
    items: [
      { name: 'Precisamos', text: 'A lista do que falta em casa, com o preço estimado.' },
      { name: 'Gastos por categoria', text: 'Para onde foi o dinheiro do mês, num gráfico simples.' },
    ],
  },
]

const steps: { icon: IconName; title: string; text: string }[] = [
  { icon: 'heart', title: 'Criem o espaço', text: 'Um de vocês cria a conta e dá um nome ao espaço do casal.' },
  { icon: 'copy', title: 'Convide seu par', text: 'Mande o código de convite. Seu par entra pelo celular dele.' },
  { icon: 'check', title: 'Lancem juntos', text: 'O que um registra aparece na hora para o outro.' },
]

export function LandingPage() {
  return (
    <div className={s.page}>
      <header className={s.bar}>
        <Link to="/" aria-label="laço, página inicial" className={s.logo}>
          <Logo size={28} />
        </Link>
        <nav className={s.links} aria-label="Seções">
          <a href="#recursos">Recursos</a>
          <a href="#como-funciona">Como funciona</a>
        </nav>
        <div className={s.actions}>
          <Link to="/entrar" className={s.textLink}>
            Entrar
          </Link>
          <Link to={SIGN_UP} className={s.dark}>
            Criar conta
          </Link>
        </div>
      </header>

      <section className={s.hero}>
        <div className={s.heroText}>
          <span className={s.pill}>Um app só para vocês dois</span>
          <h1>A vida a dois, organizada com carinho.</h1>
          <p className={s.lead}>
            O dinheiro do casal, as metas e a lista do que falta em casa num lugar só. Cada um no seu celular, tudo junto e
            atualizado na hora.
          </p>
          <div className={s.ctas}>
            <Link to={SIGN_UP} className={s.primary}>
              Criar nosso espaço
            </Link>
            <a href="#recursos" className={s.ghost}>
              Ver recursos
            </a>
          </div>
          <p className={s.small}>Grátis. Funciona no navegador, no iPhone e no Android.</p>
        </div>
        <div className={s.visual} aria-hidden>
          <span className={`${s.blob} ${s.blobCoral}`} />
          <span className={`${s.blob} ${s.blobLilac}`} />
          <div className={s.phone}>
            <div className={s.phoneTop}>
              <span>
                <small>Bom dia,</small>
                <b>Ana &amp; Léo</b>
              </span>
              <span className={s.pair}>
                <i style={{ background: 'var(--c-coral)' }}>A</i>
                <i style={{ background: 'var(--c-lavender)' }}>L</i>
              </span>
            </div>
            <div className={s.phoneCard}>
              <small>Meta · Casa</small>
              <b>Faltam R$ 12.400</b>
              <span>Guardem R$ 900 por mês até dez/2027</span>
            </div>
            <div className={s.phoneRow}>
              <span className={s.ring} />
              <span>
                <b>Pode gastar R$ 480</b>
                <small>Dezembro · 62% do limite</small>
              </span>
            </div>
            <p className={s.phoneHead}>Hoje</p>
            <ul className={s.phoneList}>
              <li>
                <i style={{ background: 'var(--c-coral)' }} />
                Mercado <em>−R$ 86</em>
              </li>
              <li>
                <i style={{ background: 'var(--c-lavender)' }} />
                Guardado na viagem <em>R$ 200</em>
              </li>
              <li>
                <i style={{ background: 'var(--c-primary)' }} />
                Precisamos: toalha <em>~R$ 80</em>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section id="recursos" className={s.section}>
        <h2>Tudo o que o casal precisa</h2>
        <p className={s.sectionLead}>Organizado em quatro cantinhos, para cada um achar o que precisa em dois toques.</p>
        <div className={s.grid}>
          {groups.map((g) => (
            <article key={g.title} className={`${s.card} ${g.tint === 'lilac' ? s.lilac : ''}`}>
              <span className={s.dot} style={{ background: g.dot }} />
              <h3>{g.title}</h3>
              {g.items.map((i) => (
                <p key={i.name}>
                  <b>{i.name}</b>
                  {i.text}
                </p>
              ))}
            </article>
          ))}
        </div>
      </section>

      <section id="como-funciona" className={s.section}>
        <h2>Como funciona</h2>
        <ol className={s.steps}>
          {steps.map((st, n) => (
            <li key={st.title}>
              <span className={s.stepIcon}>
                <Icon name={st.icon} size={22} />
              </span>
              <b>
                {n + 1}. {st.title}
              </b>
              <p>{st.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.band}>
        <div>
          <h2>Comecem hoje, juntos.</h2>
          <p>Criem o espaço de vocês em um minuto. É grátis.</p>
        </div>
        <Link to={SIGN_UP} className={s.light}>
          Criar nosso espaço
        </Link>
      </section>

      <footer className={s.footer}>
        <span>© laço · feito para casais</span>
        <Link to="/entrar">Já temos conta</Link>
      </footer>
    </div>
  )
}
