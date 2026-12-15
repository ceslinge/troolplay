import type { SealOwner } from '../lib/seal'
import Seal from './Seal'
import styles from './Signature.module.css'

/** La signature d'une histoire, comme au bas d'une lettre : le sceau pressé, et le nom. */
function Signature({ character }: { character: SealOwner }) {
  return (
    <p className={styles.signature}>
      <Seal character={character} size="lg" />
      <span>{character.name}</span>
    </p>
  )
}

export default Signature
