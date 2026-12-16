import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import type { CharacterSummary } from '../api/characters'
import CharacterCard from './CharacterCard'
import styles from './CharacterPeek.module.css'

/**
 * Un aperçu de la fiche d'un personnage cité (#130), par-dessus l'histoire : sa carte, et
 * « Voir la fiche ». On ne perd pas sa place dans le texte. Un vrai dialogue : le focus y
 * entre, Échap ou un clic à côté le ferment, et il revient au nom cliqué.
 */
function CharacterPeek({ character, onClose }: { character: CharacterSummary; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  // Ouvert dès qu'il est là. Pas de close() en partant : il déclencherait onClose, et le
  // double passage des effets en développement refermerait l'aperçu aussitôt ouvert.
  // Retiré de la page, un dialogue ouvert se ferme de lui-même.
  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="apercu-nom"
      onClose={onClose}
      // Un clic sur le fond (le dialogue lui-même, hors de sa feuille) le ferme.
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
    >
      <div className={styles.inner}>
        <p id="apercu-nom" className="visually-hidden">
          Aperçu de la fiche de {character.name}
        </p>
        <CharacterCard character={character} preview showServer />
        <div className={styles.actions}>
          <button type="button" className="action-link" onClick={() => dialog.current?.close()}>
            Revenir à l'histoire
          </button>
          <Link to={`/personnages/${character.id}`} className={styles.see}>
            Voir la fiche
          </Link>
        </div>
      </div>
    </dialog>
  )
}

export default CharacterPeek
