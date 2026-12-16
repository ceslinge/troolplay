import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { CharacterSummary } from '../api/characters'
import { MENTION } from '../lib/mentions'
import styles from './StoryText.module.css'

/** Les personnages cités, par numéro. Absent : un aperçu à l'écriture, sans liens encore. */
type Cited = Map<number, CharacterSummary> | undefined

// *italique* ou **gras**, sur une seule ligne, sans espace juste après l'ouverture ni juste avant la fermeture.
const MARK = /\*\*(?=\S)(.+?)(?<=\S)\*\*|\*(?=\S)(.+?)(?<=\S)\*/

/**
 * Les mentions d'un bout de texte (#130). Une fiche visible devient un lien, sous son nom
 * d'aujourd'hui ; une autre (masquée, supprimée, ignorée) garde le nom écrit, en texte simple.
 */
function withMentions(text: string, key: string, cited: Cited): ReactNode[] {
  const nodes: ReactNode[] = []
  let rest = text
  let n = 0
  for (let match = MENTION.exec(rest); match; match = MENTION.exec(rest)) {
    if (match.index > 0) nodes.push(rest.slice(0, match.index))
    const [, written, id] = match
    const character = cited?.get(Number(id))
    nodes.push(
      character ? (
        <Link key={`${key}-m${n}`} to={`/personnages/${character.id}`} className={styles.mention}>
          {character.name}
        </Link>
      ) : cited === undefined ? (
        <span key={`${key}-m${n}`} className={styles.mention}>
          {written}
        </span>
      ) : (
        written
      ),
    )
    n += 1
    rest = rest.slice(match.index + match[0].length)
  }
  if (rest) nodes.push(rest)
  return nodes
}

/** Une ligne, avec son italique, son gras et ses mentions. Un astérisque seul reste un astérisque. */
function inline(text: string, key: string, cited: Cited): ReactNode[] {
  const nodes: ReactNode[] = []
  let rest = text
  let n = 0
  for (let match = MARK.exec(rest); match; match = MARK.exec(rest)) {
    if (match.index > 0) nodes.push(...withMentions(rest.slice(0, match.index), `${key}-${n}a`, cited))
    const [, bold, italic] = match
    // Le gras peut contenir de l'italique : « **un *vrai* cri** ».
    nodes.push(
      bold !== undefined ? (
        <strong key={`${key}-${n}`}>{inline(bold, `${key}-${n}`, cited)}</strong>
      ) : (
        <em key={`${key}-${n}`}>{withMentions(italic, `${key}-${n}`, cited)}</em>
      ),
    )
    n += 1
    rest = rest.slice(match.index + match[0].length)
  }
  if (rest) nodes.push(...withMentions(rest, `${key}-z`, cited))
  return nodes
}

/**
 * Le texte d'une histoire, mis en page : une ligne vide sépare deux paragraphes, un simple
 * retour à la ligne reste un retour à la ligne. Seuls *italique* et **gras** sont mis en forme :
 * avec les mentions de personnages : rien d'autre n'est interprété, et surtout pas du HTML.
 * Sans mentions connues (l'aperçu à l'écriture), une mention se montre sans lien.
 */
function StoryText({
  body,
  mentions,
  dropCap = true,
}: {
  body: string
  mentions?: CharacterSummary[]
  /** La lettrine d'un début de chapitre : pas pour une trace de trois lignes. */
  dropCap?: boolean
}) {
  const cited: Cited = mentions && new Map(mentions.map((c) => [c.id, c]))
  const paragraphs = body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

  return (
    <div className={`${styles.text} ${dropCap ? styles.dropCap : ''}`}>
      {paragraphs.map((paragraph, p) => (
        <p key={p}>
          {paragraph.split('\n').map((line, l) => (
            <Fragment key={l}>
              {l > 0 && <br />}
              {inline(line, `${p}-${l}`, cited)}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  )
}

export default StoryText
