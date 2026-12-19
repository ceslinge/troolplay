import { useState } from 'react'
import { Link } from 'react-router'
import { detachReply, reattachReply, type Story, type StorySummary } from '../api/stories'
import { useMember } from '../lib/useMe'
import { useToggle } from '../lib/useToggle'
import { ofName, plural } from '../lib/text'
import buttons from './Button.module.css'
import Button from './Button'
import Icon from './Icon'
import MoreMenu from './MoreMenu'
import Seal from './Seal'
import StoryCard from './StoryCard'
import StoryLink from './StoryLink'
import styles from './StoryReplies.module.css'

/**
 * Sous une histoire (#107) : celles qui lui répondent, et de quoi répondre. Son auteur peut en
 * détacher une, et la rattacher ; elle reste en ligne, sur la fiche de qui l'a écrite.
 * Une réponse n'en prend pas : un seul niveau.
 */
function StoryReplies({ story }: { story: Story }) {
  const member = useMember()
  // Celle qu'on vient de détacher garde sa place, le temps de changer d'avis.
  const [undo, setUndo] = useState<{ reply: StorySummary; at: number } | null>(null)
  // Ici et pas sur chaque carte : la carte disparaît avant la fin du geste.
  const { on: detach, off: reattach } = useToggle<StorySummary>(
    { run: (r) => detachReply(story.id, r.id), done: '' },
    { run: (r) => reattachReply(story.id, r.id), done: 'Réponse rattachée.' },
  )
  if (story.kind !== 'story' || !story.published || story.reply_to) return null

  const mine = story.is_mine
  const shown: (StorySummary | 'undo')[] = story.replies.filter((r) => r.id !== undo?.reply.id)
  if (undo) shown.splice(Math.min(undo.at, shown.length), 0, 'undo')
  const away = story.detached_replies.filter((r) => r.id !== undo?.reply.id)
  const canReply = Boolean(member) && !mine && story.open_to_replies
  if (!shown.length && !away.length && !canReply && story.open_to_replies) return null
  const busy = (r: StorySummary) => reattach.isPending && reattach.variables?.id === r.id

  return (
    <section className={styles.replies} aria-labelledby="reponses">
      <div className={styles.head}>
        <h2 id="reponses" className={shown.length ? 'band' : 'visually-hidden'}>
          {shown.length ? plural(shown.length, 'réponse') : 'Réponses'}
        </h2>
        {canReply && (
          <Link to={`/histoires/nouvelle?reponse=${story.id}`} className={`${buttons.button} ${buttons.secondary} ${buttons.onWood} ${styles.reply}`}>
            <Icon name="reply" size={18} /> Répondre avec un de mes personnages
          </Link>
        )}
        {!story.open_to_replies && (
          <p className={`paper-tag ${styles.closed}`}>
            {mine ? 'Tu ne prends plus de nouvelles réponses.' : `${story.character?.name ?? 'Son auteur'} ne prend plus de nouvelles réponses.`}
          </p>
        )}
      </div>
      {shown.length > 0 && (
        <div className={styles.grid}>
          {shown.map((r, i) =>
            r === 'undo' ? (
              <div key="undo" className={`paper-tag ${styles.undo}`} role="status">
                <span>
                  Réponse détachée.
                  {undo!.reply.character && (
                    <>
                      {' '}
                      Elle reste sur <Link to={`/personnages/${undo!.reply.character.id}`}>la fiche {ofName(undo!.reply.character.name)}</Link>.
                    </>
                  )}
                </span>
                <Button
                  variant="secondary"
                  busy={busy(undo!.reply)}
                  onClick={() => reattach.mutate(undo!.reply, { onSuccess: () => setUndo(null) })}
                >
                  Annuler
                </Button>
              </div>
            ) : (
              <StoryCard
                key={r.id}
                story={r}
                showServer
                showReplyTo={false}
                footer={
                  mine && (
                    <MoreMenu
                      label={`Plus d'actions sur la réponse ${r.title}`}
                      items={[
                        {
                          label: 'Détacher de mon histoire',
                          onSelect: () => {
                            setUndo({ reply: r, at: i })
                            detach.mutate(r, { onError: () => setUndo(null) })
                          },
                        },
                      ]}
                    />
                  )
                }
              />
            ),
          )}
        </div>
      )}
      {mine && away.length > 0 && (
        <details className={`paper-tag ${styles.away}`}>
          <summary>{plural(away.length, 'réponse détachée', 'réponses détachées')}, que toi seul vois</summary>
          <ul>
            {away.map((r) => (
              <li key={r.id}>
                {r.character && <Seal character={r.character} />}
                <span>
                  <StoryLink id={r.id}>{r.title}</StoryLink>
                  {r.character && <span className={styles.by}> de {r.character.name}</span>}
                </span>
                <Button variant="secondary" busy={busy(r)} onClick={() => reattach.mutate(r)}>
                  Rattacher
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

export default StoryReplies
