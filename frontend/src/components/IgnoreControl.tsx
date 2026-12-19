import { type ReactNode, useId, useState } from 'react'
import { Link } from 'react-router'
import type { Character, Gender } from '../api/characters'
import { playerPath } from '../api/players'
import { agree } from '../lib/agree'
import { quoted } from '../lib/text'
import { useIgnore, useIgnorePlayer } from '../lib/useIgnore'
import { useMember } from '../lib/useMe'
import Button from './Button'
import { Toggle } from './FollowControl'
import follow from './FollowControl.module.css'
import Icon from './Icon'
import styles from './IgnoreControl.module.css'

/**
 * Ignorer (#112, #241) : à côté de « Suivre », plus discret. Un personnage, ou un joueur qui
 * montre ses personnages ensemble. Un filtre sur ce que je lis, que personne d'autre ne connaît.
 */

const ignoredLabel = (gender: Gender) => agree(gender, { feminine: 'Ignorée', masculine: 'Ignoré', neutral: 'Ignoré' })

const WHERE = "les listes, l'accueil, les réponses, les citations"

/** Sur la fiche d'un autre : l'ignorer, ou rappeler qu'on l'ignore, lui ou son joueur. */
export function IgnoreCharacterButton({ character: c, onAsk }: { character: Character; onAsk: () => void }) {
  const member = useMember()
  const { unignore } = useIgnore(c.id, c.name)
  if (!member || c.is_mine) return null
  const label = ignoredLabel(c.gender)
  // Comme « Suivi avec … » : c'est sur la page du joueur qu'on revient en arrière.
  if (c.ignored === 'player' && c.player) {
    return (
      <Link to={playerPath(c.player)} className={`${follow.toggle} ${follow.ignored}`}>
        <Icon name="eye-off" size={18} />
        {label} avec {c.player}
      </Link>
    )
  }
  return (
    <Toggle
      on={c.ignored === 'character'}
      busy={unignore.isPending}
      icon="eye-off"
      label="Ignorer"
      done={label}
      undo={`ne plus ignorer ${c.name}`}
      onClick={() => (c.ignored ? unignore.mutate() : onAsk())}
      muted
    />
  )
}

/** Sous les boutons d'une fiche ignorée : ce que ça fait, et comment revenir en arrière. */
export function IgnoredNote({ character: c }: { character: Character }) {
  if (!c.ignored) return null
  const who = agree(c.gender, { feminine: 'Elle', masculine: 'Il', neutral: 'Ce personnage' })
  return (
    <p className={styles.note}>
      {who} n'apparaît plus dans tes listes
      {c.ignored === 'player' && c.player
        ? `, comme tous ceux que ${c.player} montre.`
        : `. Un clic sur ${quoted(ignoredLabel(c.gender))} annule.`}
    </p>
  )
}

/** Sur la page d'un joueur : l'ignorer, lui et ceux qu'il montre. */
export function IgnorePlayerButton({
  pseudo,
  ignored,
  mine,
  onAsk,
}: {
  pseudo: string
  ignored: boolean
  mine: boolean
  onAsk: () => void
}) {
  const member = useMember()
  const { unignore } = useIgnorePlayer(pseudo)
  if (!member || mine) return null
  return (
    <Toggle
      on={ignored}
      busy={unignore.isPending}
      icon="eye-off"
      label="Ignorer"
      done="Ignoré"
      undo={`ne plus ignorer ${pseudo}`}
      onClick={() => (ignored ? unignore.mutate() : onAsk())}
      onWood
      muted
    />
  )
}

/** Dire ce que fait le geste, puis confirmer. */
function Confirm({
  children,
  label,
  busy,
  onConfirm,
  onClose,
}: {
  children: ReactNode
  label: string
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <div className={styles.panel}>
      {children}
      <p className="hint">Pour ce qui enfreint les règles, mieux vaut signaler.</p>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        {/* Fait : le panneau se referme, le bouton dit « Ignoré » et permet d'y revenir. */}
        <Button busy={busy} onClick={onConfirm}>
          {label}
        </Button>
      </div>
    </div>
  )
}

const allOf = (pseudo: string) =>
  `Les personnages que ${pseudo} montre ensemble, et ceux à venir, n'apparaîtront plus dans ce que tu lis ici : ${WHERE}. Leurs fiches s'ouvrent toujours par un lien. Personne n'en saura rien, pas même ${pseudo}.`

/** Ignorer un personnage ; si son joueur se montre, on peut choisir de les ignorer tous. */
export function IgnoreForm({ character: c, onClose }: { character: Character; onClose: () => void }) {
  const id = useId()
  const [all, setAll] = useState(false)
  const { ignore } = useIgnore(c.id, c.name)
  const player = useIgnorePlayer(c.player ?? '')
  const everyone = all && c.player
  return (
    <Confirm
      label={everyone ? `Ignorer ${c.player}` : `Ignorer ${c.name}`}
      busy={ignore.isPending || player.ignore.isPending}
      onConfirm={() => (everyone ? player.ignore : ignore).mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
    >
      {c.player && (
        <fieldset className={styles.choices}>
          <legend>Qui ignorer ?</legend>
          <label>
            <input type="radio" name={id} checked={!all} onChange={() => setAll(false)} /> Seulement {c.name}
          </label>
          <label>
            <input type="radio" name={id} checked={all} onChange={() => setAll(true)} /> Tous les personnages que{' '}
            {c.player} montre ensemble, et ceux à venir
          </label>
        </fieldset>
      )}
      <p>
        {everyone
          ? allOf(c.player as string)
          : `${c.name} n'apparaîtra plus dans ce que tu lis ici : ${WHERE}. Sa fiche s'ouvre toujours par un lien. Personne n'en saura rien, pas même son joueur.`}
      </p>
    </Confirm>
  )
}

/** Sur la page d'un joueur : les ignorer tous. */
export function IgnorePlayerForm({ pseudo, onClose }: { pseudo: string; onClose: () => void }) {
  const { ignore } = useIgnorePlayer(pseudo)
  return (
    <Confirm
      label={`Ignorer ${pseudo}`}
      busy={ignore.isPending}
      onConfirm={() => ignore.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
    >
      <p>{allOf(pseudo)}</p>
    </Confirm>
  )
}
