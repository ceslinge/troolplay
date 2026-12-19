import { Link } from 'react-router'
import type { Character } from '../api/characters'
import { playerPath } from '../api/players'
import type { Story } from '../api/stories'
import { useFollowCharacter, useFollowPlayer, useKeep } from '../lib/useFollow'
import { useMember } from '../lib/useMe'
import Icon, { type IconName } from './Icon'
import styles from './FollowControl.module.css'

type ToggleProps = {
  on: boolean
  busy: boolean
  icon: IconName
  /** Ce que dit le bouton, avant et après : « Suivre », « Suivi ». */
  label: string
  done: string
  /** Pour un lecteur d'écran, ce que fait le bouton une fois actif : « ne plus suivre Gorrik ». */
  undo: string
  onClick: () => void
  /** Posé sur le bois, hors d'une feuille : un fond papier pour rester lisible. */
  onWood?: boolean
  /** Ignorer (#241) : plus rare que suivre, sans cadre ; actif, un papier éteint plutôt que le bois. */
  muted?: boolean
}

/** Un geste privé qui se défait d'un clic : suivre, garder, ignorer. Actif, il se teinte du bois du panneau. */
export function Toggle({ on, busy, icon, label, done, undo, onClick, onWood = false, muted = false }: ToggleProps) {
  const look = muted ? (on ? styles.ignored : styles.quiet) : on ? styles.on : ''
  return (
    <button
      type="button"
      className={`${styles.toggle} ${look} ${onWood && !on ? styles.onWood : ''}`}
      disabled={busy}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      <Icon name={on && !muted ? 'check' : icon} size={18} />
      {on ? (
        <>
          {done}
          <span className="visually-hidden"> : {undo}</span>
        </>
      ) : (
        label
      )}
    </button>
  )
}

/** Sur la fiche d'un autre : la suivre, ou rappeler qu'on la suit déjà par son joueur. */
export function FollowCharacterButton({ character: c }: { character: Character }) {
  const member = useMember()
  const { follow, unfollow } = useFollowCharacter(c.id, c.name)
  // Ignoré : on ne propose pas de suivre ce qu'on vient d'écarter ; le bandeau permet d'y revenir.
  if (!member || c.is_mine || c.ignored) return null
  if (c.followed === 'player' && c.player) {
    return (
      <Link to={playerPath(c.player)} className={`${styles.toggle} ${styles.on}`}>
        <Icon name="check" size={18} />
        Suivi avec {c.player}
      </Link>
    )
  }
  const on = c.followed === 'character'
  return (
    <Toggle
      on={on}
      busy={follow.isPending || unfollow.isPending}
      icon="follow"
      label="Suivre"
      done="Suivi"
      undo={`ne plus suivre ${c.name}`}
      onClick={() => (on ? unfollow : follow).mutate()}
    />
  )
}

/** Sur la page d'un joueur : suivre tous les personnages qu'il montre, et ceux à venir. */
export function FollowPlayerButton({
  pseudo,
  followed,
  mine,
  onWood,
}: {
  pseudo: string
  followed: boolean
  mine: boolean
  onWood?: boolean
}) {
  const member = useMember()
  const { follow, unfollow } = useFollowPlayer(pseudo)
  if (!member || mine) return null
  return (
    <Toggle
      on={followed}
      busy={follow.isPending || unfollow.isPending}
      icon="follow"
      label={`Suivre ${pseudo}`}
      done="Suivi"
      undo={`ne plus suivre ${pseudo}`}
      onClick={() => (followed ? unfollow : follow).mutate()}
      onWood={onWood}
    />
  )
}

/** Sous le titre d'une histoire publiée : la garder, comme un marque-page. */
export function KeepButton({ story }: { story: Story }) {
  const { keep, unkeep } = useKeep(story.id)
  if (story.is_mine || story.kind !== 'story' || !story.published) return null
  return (
    <Toggle
      on={story.kept}
      busy={keep.isPending || unkeep.isPending}
      icon="bookmark"
      label="Garder"
      done="Gardée"
      undo="ne plus la garder"
      onClick={() => (story.kept ? unkeep : keep).mutate()}
    />
  )
}
