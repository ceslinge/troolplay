import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { fetchStories, STORIES_PAGE_SIZE, type StoryFilters, type StoryOrder, type StorySummary } from '../api/stories'
import { useMember } from '../lib/useMe'
import ListHead, { type Heading } from './ListHead'
import MembersOnly from './MembersOnly'
import Menu from './Menu'
import StoryCard from './StoryCard'
import styles from './StoryList.module.css'
import { plural, ofName } from '../lib/text'
import Pagination from './Pagination'
import Notice from './Notice'

type Group = { key: number; stories: StorySummary[] }

/** Personne n'occupe tout le panneau : les histoires qui se suivent d'un même personnage
 * se rangent sous la première (décision 28). */
function groupByCharacter(stories: StorySummary[]): Group[] {
  const groups: Group[] = []
  for (const story of stories) {
    const last = groups.at(-1)
    if (last && last.stories[0].character?.id === story.character?.id) last.stories.push(story)
    else groups.push({ key: story.id, stories: [story] })
  }
  return groups
}

function StoryGroup({ group, showServer }: { group: Group; showServer: boolean }) {
  const [open, setOpen] = useState(false)
  const [first, ...more] = group.stories
  const name = first.character?.name
  return (
    <div className={styles.group}>
      <StoryCard story={first} showServer={showServer} />
      {more.length > 0 &&
        (open ? (
          more.map((story) => <StoryCard key={story.id} story={story} showServer={showServer} />)
        ) : (
          <button type="button" className={styles.more} onClick={() => setOpen(true)}>
            Et {plural(more.length, 'autre histoire', 'autres histoires')} {name ? ofName(name) : 'du même personnage'}
          </button>
        ))}
    </div>
  )
}

type Props = {
  filters: StoryFilters
  /** Sur la fiche d'un personnage : pas de regroupement, et pas besoin de le nommer. */
  ofCharacter?: boolean
  onPage?: (page: number) => void
  /** Ce qu'on dit quand la liste est vide. */
  empty: string
  /** En bas de chaque carte, sur une fiche : ce qu'on peut faire de cette histoire. */
  action?: (story: StorySummary) => ReactNode
  /** Le titre de la liste (#229) : il porte le nombre d'histoires, et le tri à droite. */
  heading: Heading
}

const storyCount = (n: number) => plural(n, 'histoire')

/** Le titre et son nombre ; une liste vide le dit juste dessous. */
function Head({ heading, total, pending, empty, sort }: { heading: Heading; total: number; pending: boolean; empty: string; sort?: ReactNode }) {
  return (
    <>
      <ListHead {...heading} count={pending ? undefined : total} noun={storyCount} extra={<>{heading.extra}{sort}</>} />
      {!pending && total === 0 && empty && <p className={`paper-tag ${styles.empty}`}>{empty}</p>}
    </>
  )
}

/** Avant la liste : rien tant qu'on ne sait pas qui lit, une invitation pour un visiteur, ou l'erreur. */
function gate(member: unknown, failed: boolean, heading: Heading): ReactNode | undefined {
  if (member === undefined) return null
  if (!member)
    return (
      <>
        <ListHead {...heading} />
        <MembersOnly />
      </>
    )
  if (failed)
    return (
      <Notice tone="error">
        <p>Impossible de charger les histoires. Réessaie dans un moment.</p>
      </Notice>
    )
  return undefined
}

/** Les histoires d'un serveur, ou de tous, page par page, regroupées par personnage. */
function ServerStories({ filters, onPage, empty, heading }: Props) {
  const member = useMember()
  const stories = useQuery({
    queryKey: ['stories', filters],
    queryFn: () => fetchStories(filters),
    enabled: Boolean(member),
    placeholderData: keepPreviousData,
  })

  const blocked = gate(member, stories.isError, heading)
  if (blocked !== undefined) return blocked

  const total = stories.data?.total ?? 0
  const page = filters.page ?? 1
  const pages = Math.max(1, Math.ceil(total / STORIES_PAGE_SIZE))

  return (
    <>
      <Head heading={heading} total={total} pending={stories.isPending} empty={empty} />
      <div className={styles.list}>
        {groupByCharacter(stories.data?.items ?? []).map((group) => (
          <StoryGroup key={group.key} group={group} showServer={filters.serverId === undefined} />
        ))}
      </div>
      {onPage && <Pagination page={page} pages={pages} onPage={onPage} previous="Plus récentes" next="Plus anciennes" />}
    </>
  )
}

// Sur une fiche : quelques histoires d'abord, la fiche ne doit pas devenir un mur ; la suite à la demande.
const FIRST = 5
const MORE = 10

/**
 * Sur une fiche, les histoires d'un personnage, ou celles qui le citent (#130) : les plus
 * récentes, puis « Voir plus » jusqu'au bout.
 */
function CharacterStories({ filters, empty, action, heading }: Props) {
  const member = useMember()
  const [order, setOrder] = useState<StoryOrder>('newest')
  const stories = useInfiniteQuery({
    queryKey: ['stories', 'character', filters.characterId, filters.mentioning, order],
    // pageParam : combien d'histoires sont déjà affichées. Les premières, puis un paquet de plus à chaque clic.
    queryFn: ({ pageParam }) => fetchStories({ ...filters, order }, pageParam === 0 ? FIRST : MORE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => {
      const shown = all.reduce((n, page) => n + page.items.length, 0)
      return shown < last.total ? shown : undefined
    },
    enabled: Boolean(member),
  })

  const blocked = gate(member, stories.isError, heading)
  if (blocked !== undefined) return blocked

  const items = stories.data?.pages.flatMap((page) => page.items) ?? []
  const total = stories.data?.pages[0]?.total ?? 0

  return (
    <>
      <Head
        heading={heading}
        total={total}
        pending={stories.isPending}
        empty={empty}
        sort={
          total > 1 && (
          <Menu<StoryOrder>
            label="Ordre des histoires"
            hideLabel
            variant="compact"
            value={order}
            options={[
              { value: 'newest', label: "Les plus récentes d'abord" },
              { value: 'oldest', label: 'Depuis le début' },
            ]}
            onChange={setOrder}
          />
          )
        }
      />
      <div className={styles.list}>
        {items.map((story) => (
          <StoryCard key={story.id} story={story} showCharacter={filters.characterId === undefined} footer={action?.(story)} />
        ))}
      </div>
      {stories.hasNextPage && (
        <button
          type="button"
          className={styles.more}
          disabled={stories.isFetchingNextPage}
          onClick={() => void stories.fetchNextPage()}
        >
          {stories.isFetchingNextPage
            ? 'Un instant…'
            : Math.min(MORE, total - items.length) === 1
              ? 'Voir la suivante'
              : `Voir les ${Math.min(MORE, total - items.length)} suivantes`}
        </button>
      )}
    </>
  )
}

/** Les histoires publiées d'un serveur ou d'un personnage, pour les membres seulement. */
function StoryList(props: Props) {
  return props.ofCharacter ? <CharacterStories {...props} /> : <ServerStories {...props} />
}

export default StoryList
