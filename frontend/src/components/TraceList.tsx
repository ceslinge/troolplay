import { useInfiniteQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { fetchTraces, type TraceFilters } from '../api/traces'
import { useMember } from '../lib/useMe'
import { plural } from '../lib/text'
import ListHead, { type Heading } from './ListHead'
import Notice from './Notice'
import TraceCard from './TraceCard'
import styles from './TraceList.module.css'

type Props = {
  filters: TraceFilters
  /** Combien d'abord, puis combien à chaque « Voir plus ». Sans more, pas de suite : un aperçu. */
  first: number
  more?: number
  /** Ce qu'on dit quand il n'y en a pas. Vide : la liste ne dit rien. */
  empty: string
  /** Dans une liste de tous les serveurs : chaque trace dit le sien. */
  showServer?: boolean
  /** Sur la fiche d'un de mes personnages : on peut retirer le lien des traces qui le citent. */
  citedAs?: { id: number; name: string }
  /** Le titre de la liste (#229), qui porte son nombre. Sans lui, un simple aperçu. */
  heading?: Heading
  /** Entre le titre et les traces : de quoi en noter une. */
  intro?: ReactNode
}

const traceCount = (n: number) => plural(n, 'trace')

/** Des traces (#198), les plus récentes d'abord. Rien pour qui n'est pas membre : chaque page le dit à sa façon. */
function TraceList({ filters, first, more, empty, showServer = false, citedAs, heading, intro }: Props) {
  const member = useMember()
  const traces = useInfiniteQuery({
    queryKey: ['traces', filters, first],
    // pageParam : combien de traces sont déjà affichées.
    queryFn: ({ pageParam }) => fetchTraces(filters, pageParam === 0 ? first : (more ?? first), pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => {
      const shown = all.reduce((n, page) => n + page.items.length, 0)
      return more && shown < last.total ? shown : undefined
    },
    enabled: Boolean(member),
  })

  if (!member) return null
  if (traces.isError)
    return (
      <Notice tone="error">
        <p>Impossible de charger les traces. Réessaie dans un moment.</p>
      </Notice>
    )

  const items = traces.data?.pages.flatMap((page) => page.items) ?? []
  const total = traces.data?.pages[0]?.total ?? 0
  const left = Math.min(more ?? 0, total - items.length)
  if (!traces.isPending && total === 0 && !empty) return null

  return (
    <div className={styles.traces}>
      {/* Un aperçu, sans suite, ne dit pas son nombre : il promettrait des traces qu'on ne montre pas. */}
      {heading && <ListHead {...heading} count={more && !traces.isPending ? total : undefined} noun={traceCount} />}
      {intro}
      {!traces.isPending && total === 0 && <p className={`paper-tag ${styles.empty}`}>{empty}</p>}
      <div className={styles.list}>
        {items.map((trace) => (
          <TraceCard key={trace.id} trace={trace} showServer={showServer} citedAs={citedAs} />
        ))}
      </div>
      {traces.hasNextPage && (
        <button
          type="button"
          className={styles.more}
          disabled={traces.isFetchingNextPage}
          onClick={() => void traces.fetchNextPage()}
        >
          {traces.isFetchingNextPage ? 'Un instant…' : left === 1 ? 'Voir la suivante' : `Voir les ${left} suivantes`}
        </button>
      )}
    </div>
  )
}

export default TraceList
