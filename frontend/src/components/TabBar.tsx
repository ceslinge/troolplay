import { NavLink } from 'react-router'
import Icon, { type IconName } from './Icon'
import styles from './TabBar.module.css'

/** Un onglet : une ancre dans la page (href), ou une page à lui (to). */
export type Tab = { label: string; icon: IconName } & ({ href: string; to?: never } | { to: string; href?: never })

/**
 * Des onglets nommés (#229) : sur une fiche, ils mènent à ses sections ; dans Mon espace, à ses
 * pages. On sait où chacun mène sans deviner une icône ; sur téléphone, la rangée défile.
 */
function TabBar({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav className={`paper-tag ${styles.tabs}`} aria-label={label}>
      {tabs.map((tab) => {
        const content = (
          <>
            <Icon name={tab.icon} size={16} />
            {tab.label}
          </>
        )
        return tab.to !== undefined ? (
          <NavLink key={tab.label} to={tab.to} end className={({ isActive }) => (isActive ? styles.active : undefined)}>
            {content}
          </NavLink>
        ) : (
          <a key={tab.label} href={tab.href}>
            {content}
          </a>
        )
      })}
    </nav>
  )
}

export default TabBar
