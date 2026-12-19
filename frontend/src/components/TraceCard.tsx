import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { deleteStory } from '../api/stories'
import { type Trace, updateTrace } from '../api/traces'
import { storyDate } from '../lib/stories'
import { useToast } from '../lib/toast'
import MentionActions from './MentionActions'
import ReportForm from './ReportForm'
import MoreMenu from './MoreMenu'
import Seal from './Seal'
import Sheet from './Sheet'
import StoryText from './StoryText'
import TraceForm from './TraceForm'
import styles from './TraceCard.module.css'

/** Une trace (#198) : un bout de papier scotché, signé, avec ceux qu'elle cite. */
type Props = {
  trace: Trace
  /** Dans une liste de tous les serveurs : on dit lequel. */
  showServer?: boolean
  /** Sur la fiche d'un de mes personnages : celui que cette trace cite, dont je peux retirer le lien. */
  citedAs?: { id: number; name: string }
}

function TraceCard({ trace, showServer = false, citedAs }: Props) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [reporting, setReporting] = useState(false)
  const report = { label: 'Signaler cette trace', onSelect: () => setReporting(true) }
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['traces'] })
  const remove = useMutation({
    mutationFn: () => deleteStory(trace.id),
    onSuccess: async () => {
      await refresh()
      toast.show('Trace supprimée.', 'success')
    },
    onError: (error) => toast.show(`Pas supprimée : ${error.message}`, 'error'),
  })
  const c = trace.character

  return (
    <Sheet as="article" seed={`trace-${trace.id}`} swing={1} fastener="tape" contentClassName={styles.card}>
      <p className={styles.meta}>
        {c && (
          <>
            <Seal character={c} />
            <Link to={`/personnages/${c.id}`} className={styles.who}>
              {c.name}
            </Link>
          </>
        )}
        {/* D'un seul tenant : le « · » ne part jamais seul à la ligne. */}
        <span className={styles.when}>
          {[showServer && c?.server && `sur ${c.server.name}`, trace.published_at && storyDate(trace.published_at)]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </p>
      {editing && c ? (
        <TraceForm
          signer={c}
          initial={trace.body}
          submitLabel="Enregistrer"
          onSubmit={(body) => updateTrace(trace.id, body)}
          onDone={() => {
            setEditing(false)
            void refresh()
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <StoryText body={trace.body} mentions={trace.mentions} dropCap={false} />
      )}
      {reporting && <ReportForm target="story" targetId={trace.id} onClose={() => setReporting(false)} />}
      {/* Les gestes rares derrière « ⋯ » (#229) ; supprimer demande encore confirmation, sur place. */}
      {!editing && (
        <div className={styles.actions}>
          {confirming ? (
            <>
              <span>La supprimer pour de bon ?</span>
              <button type="button" className="action-link" onClick={() => setConfirming(false)}>
                Non, la garder
              </button>
              <button type="button" className="action-link" disabled={remove.isPending} onClick={() => remove.mutate()}>
                Oui, supprimer
              </button>
            </>
          ) : trace.is_mine ? (
            <MoreMenu
              label="Plus d'actions sur ma trace"
              items={[
                { label: 'Corriger', onSelect: () => setEditing(true) },
                { label: 'Supprimer', onSelect: () => setConfirming(true) },
              ]}
            />
          ) : citedAs && c && c.id !== citedAs.id ? (
            <MentionActions citing={trace} character={citedAs} extra={[report]} />
          ) : (
            <MoreMenu label={`Plus d'actions sur la trace${c ? ` de ${c.name}` : ''}`} items={[report]} />
          )}
        </div>
      )}
    </Sheet>
  )
}

export default TraceCard
