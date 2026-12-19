import type { ReplyTarget } from '../api/stories'
import Icon from './Icon'
import StoryLink from './StoryLink'
import styles from './ReplyTag.module.css'

type Props = {
  target: ReplyTarget
  /** Dans l'éditeur : de quoi retirer le lien, plutôt que d'y mener. */
  onRemove?: () => void
}

/** « En réponse à … » (#107) : en tête d'une réponse, une étiquette qui ramène à l'histoire d'origine. */
function ReplyTag({ target, onRemove }: Props) {
  const text = (
    <>
      <Icon name="reply" size={16} />
      <span>
        En réponse à <cite>{target.title}</cite>
        {target.character && <>, de {target.character.name}</>}
      </span>
    </>
  )
  if (!onRemove) {
    return (
      <StoryLink id={target.id} className={styles.tag}>
        {text}
      </StoryLink>
    )
  }
  return (
    <span className={`${styles.tag} ${styles.editing}`}>
      {text}
      <button type="button" className={styles.remove} onClick={onRemove} aria-label={`Retirer le lien vers ${target.title}`}>
        <span aria-hidden="true">×</span>
      </button>
    </span>
  )
}

export default ReplyTag
