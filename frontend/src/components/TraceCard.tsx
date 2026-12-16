import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { deleteStory } from '../api/stories'
import { type Trace, updateTrace } from '../api/traces'
import { storyDate } from '../lib/stories'
import { useToast } from '../lib/toast'
import ReportButton from './ReportButton'
import Seal from './Seal'
import Sheet from './Sheet'
import StoryText from './StoryText'
import TraceForm from './TraceForm'
import styles from './TraceCard.module.css'

/** Une trace (#198) : un bout de papier scotché, signé, avec ceux qu'elle cite. */
function TraceCard({ trace }: { trace: Trace }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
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
        {trace.published_at && <span>{storyDate(trace.published_at)}</span>}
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
      {!editing && (
        <div className={styles.actions}>
          {trace.is_mine ? (
            confirming ? (
              <>
                <span>La supprimer pour de bon ?</span>
                <button type="button" className="action-link" onClick={() => setConfirming(false)}>
                  Non, la garder
                </button>
                <button type="button" className="action-link" disabled={remove.isPending} onClick={() => remove.mutate()}>
                  Oui, supprimer
                </button>
              </>
            ) : (
              <>
                <button type="button" className="action-link" onClick={() => setEditing(true)}>
                  Corriger
                </button>
                <button type="button" className="action-link" onClick={() => setConfirming(true)}>
                  Supprimer
                </button>
              </>
            )
          ) : (
            <ReportButton target="story" targetId={trace.id} mine={false} />
          )}
        </div>
      )}
    </Sheet>
  )
}

export default TraceCard
