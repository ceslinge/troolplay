import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import type { Character } from '../api/characters'
import { createTrace, fetchTraces } from '../api/traces'
import { useMember } from '../lib/useMe'
import { plural } from '../lib/text'
import { useToast } from '../lib/toast'
import Notice from './Notice'
import Sheet from './Sheet'
import TraceCard from './TraceCard'
import TraceForm from './TraceForm'
import styles from './CharacterTraces.module.css'

// Quelques traces d'abord, la fiche ne doit pas devenir un mur ; la suite à la demande.
const FIRST = 5
const MORE = 10

/**
 * « Croisés en jeu » (#198), sur une fiche : les traces que ce personnage signe, et celles qui
 * le citent. Son propriétaire en note une nouvelle juste au-dessus.
 */
function CharacterTraces({ character }: { character: Character }) {
  const member = useMember()
  const queryClient = useQueryClient()
  const toast = useToast()
  const traces = useInfiniteQuery({
    queryKey: ['traces', 'character', character.id],
    queryFn: ({ pageParam }) => fetchTraces({ characterId: character.id }, pageParam === 0 ? FIRST : MORE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => {
      const shown = all.reduce((n, page) => n + page.items.length, 0)
      return shown < last.total ? shown : undefined
    },
    enabled: Boolean(member),
  })

  if (member === undefined) return null
  // Les boutons pour se connecter sont juste au-dessus, sous « Ses histoires » : une ligne suffit.
  if (!member) return <p className="tally">Les traces se lisent entre membres, comme les histoires.</p>

  const items = traces.data?.pages.flatMap((page) => page.items) ?? []
  const total = traces.data?.pages[0]?.total ?? 0
  const left = total - items.length

  return (
    <div className={styles.traces}>
      {character.is_mine && (
        <Sheet seed={`trace-nouvelle-${character.id}`} contentClassName={styles.composer}>
          <TraceForm
            signer={character}
            submitLabel="Noter"
            onSubmit={(body) => createTrace(character.id, body)}
            onDone={() => {
              void queryClient.invalidateQueries({ queryKey: ['traces'] })
              toast.show('Trace notée.', 'success')
            }}
          />
        </Sheet>
      )}
      {traces.isError ? (
        <Notice tone="error">
          <p>Impossible de charger les traces. Réessaie dans un moment.</p>
        </Notice>
      ) : (
        <p className="tally" aria-live="polite">
          {traces.isPending ? 'On parcourt le panneau…' : total === 0 ? 'Pas encore de trace.' : plural(total, 'trace')}
        </p>
      )}
      <div className={styles.list}>
        {items.map((trace) => (
          <TraceCard key={trace.id} trace={trace} />
        ))}
      </div>
      {traces.hasNextPage && (
        <button
          type="button"
          className={styles.more}
          disabled={traces.isFetchingNextPage}
          onClick={() => void traces.fetchNextPage()}
        >
          {traces.isFetchingNextPage ? 'Un instant…' : Math.min(MORE, left) === 1 ? 'Voir la suivante' : `Voir les ${Math.min(MORE, left)} suivantes`}
        </button>
      )}
    </div>
  )
}

export default CharacterTraces
