import type { Character } from '../api/characters'
import { useIgnore } from '../lib/useIgnore'
import Button from './Button'
import styles from './IgnoreControl.module.css'

/** Ignorer un personnage, ouvert depuis « ⋯ » (#229) : dire ce que ça fait, puis confirmer. */
export function IgnoreForm({ character, onClose }: { character: Character; onClose: () => void }) {
  const { ignore } = useIgnore(character.id, character.name)
  return (
    <div className={styles.panel}>
      <p>
        {character.name} n'apparaîtra plus dans tes listes : l'annuaire, « Qui traîne ici ? », les histoires du serveur,
        l'accueil. Personne n'en saura rien, pas même son joueur. Sa fiche reste ouverte par un lien.
      </p>
      <p className="hint">Pour ce qui enfreint les règles, mieux vaut signaler.</p>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        {/* Fait : le panneau se referme, le bandeau en haut de la fiche prend le relais. */}
        <Button busy={ignore.isPending} onClick={() => ignore.mutate(undefined, { onSuccess: onClose })}>
          Ignorer {character.name}
        </Button>
      </div>
    </div>
  )
}

/** En haut d'une fiche ignorée : le rappeler, et pouvoir revenir en arrière. */
export function IgnoredBanner({ character }: { character: Character }) {
  const { unignore } = useIgnore(character.id, character.name)
  if (!character.ignored) return null
  return (
    <div className={styles.banner} role="status">
      <span>Tu ignores ce personnage : il n'apparaît plus dans tes listes.</span>
      <Button variant="secondary" busy={unignore.isPending} onClick={() => unignore.mutate()}>
        Ne plus l'ignorer
      </Button>
    </div>
  )
}
