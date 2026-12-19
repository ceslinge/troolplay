import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Place from '../components/Place'
import Disclosure from '../components/Disclosure'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { type DirectoryFilters, fetchCharacters, PAGE_SIZE, type Period } from '../api/characters'
import { fetchPlaces, fetchServers } from '../api/servers'
import CharacterCard from '../components/CharacterCard'
import Chips from '../components/Chips'
import type { IconName } from '../components/Icon'
import Medallion from '../components/Medallion'
import Menu from '../components/Menu'
import PlaceCard from '../components/PlaceCard'
import Sheet from '../components/Sheet'
import StoryList from '../components/StoryList'
import TraceList from '../components/TraceList'
import Unreachable from '../components/Unreachable'
import { useActiveCharacter, useMyCharacters } from '../lib/activeCharacter'
import { DAY_OPTIONS, PERIOD_OPTIONS } from '../lib/schedule'
import { useMe, useMember } from '../lib/useMe'
import { useMarks } from '../lib/useFollow'
import { serverOptions } from '../lib/games'
import PageTitle from '../components/PageTitle'
import styles from './CommunityPage.module.css'
import { plural, ofName } from '../lib/text'
import Notice from '../components/Notice'
import StatusPage from '../components/StatusPage'
import buttons from '../components/Button.module.css'
import Pagination from '../components/Pagination'
import { newSheetOn } from '../lib/next'
import { COMMUNITY_SERVER_KEY, readStored, store } from '../lib/storage'

/** Dans l'adresse, à la place d'un serveur : tous à la fois. */
const ALL = 'tous'

/**
 * /communaute tout court : le dernier choix fait sur cet appareil ; sinon, pour un joueur, le serveur
 * de son personnage actif ; sinon tous les serveurs, pour qu'un nouveau venu voie le panneau vivre.
 */
export function CommunityIndex() {
  const servers = useQuery({ queryKey: ['servers'], queryFn: fetchServers })
  const me = useMe()
  const mine = useMyCharacters()
  const active = useActiveCharacter()
  if (servers.isError || me.isError) return <Unreachable />
  // Connecté, on attend ses personnages pour ne pas ouvrir un serveur puis sauter à un autre.
  if (servers.isPending || me.isPending || (me.data && mine === undefined)) return null
  const list = servers.data ?? []
  // Un serveur fermé depuis n'est plus dans la liste : on passe alors au choix suivant.
  const remembered = readStored(COMMUNITY_SERVER_KEY)
  const target =
    remembered === ALL
      ? ALL
      : (list.find((s) => String(s.id) === remembered) ?? list.find((s) => s.id === active?.server?.id))?.id ?? ALL
  return list.length > 0 ? (
    <Navigate to={`/communaute/${target}`} replace />
  ) : (
    <StatusPage
      tab="Aucun serveur"
      icon="compass"
      title="Aucun serveur pour l'instant"
      lead="Le panneau n'a encore aucun serveur où présenter des personnages. Repasse un peu plus tard."
    >
      <Link to="/" className={`${buttons.button} ${buttons.primary}`}>
        Retour à l'accueil
      </Link>
    </StatusPage>
  )
}

type Tab = 'lieux' | 'personnages' | 'histoires'

/** La case « Ceux que je suis » (#136), dans les filtres des personnages et au-dessus des histoires. */
function FollowedOnly({ checked, onChange, className = '' }: { checked: boolean; onChange: (on: boolean) => void; className?: string }) {
  return (
    <label className={`${styles.check} ${className}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      Ceux que je suis
    </label>
  )
}

const TABS: { tab: Tab; icon: IconName; label: string }[] = [
  { tab: 'lieux', icon: 'pin', label: 'Qui traîne ici ?' },
  { tab: 'personnages', icon: 'eye', label: 'Personnages' },
  { tab: 'histoires', icon: 'quill', label: 'Histoires' },
]

function CommunityPage({ tab }: { tab: Tab }) {
  const { serverId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  const servers = useQuery({ queryKey: ['servers'], queryFn: fetchServers })
  const all = serverId === ALL
  const member = useMember()
  const server = all ? undefined : servers.data?.find((s) => String(s.id) === serverId)
  // « Ceux que je suis » (#136) : proposé dès qu'on suit quelqu'un, ou s'il est déjà coché.
  const marks = useMarks()
  const followed = Boolean(member) && params.get('suivis') === 'oui'
  const canFilterFollowed = followed || marks.characters.size > 0

  // Les filtres vivent dans l'adresse : une recherche se partage par un simple lien.
  const filters: DirectoryFilters = {
    serverId: server?.id,
    day: Number(params.get('day')) || undefined,
    period: (params.get('period') as Period | null) ?? undefined,
    q: params.get('q')?.trim().slice(0, 60) || undefined,
    includeInactive: params.get('retrait') === 'oui',
    followed,
    page: Number(params.get('page')) || 1,
  }

  const characters = useQuery({
    queryKey: ['characters', filters],
    queryFn: () => fetchCharacters(filters),
    enabled: (all || server !== undefined) && tab === 'personnages',
    placeholderData: keepPreviousData,
  })
  const places = useQuery({
    queryKey: ['places', filters.serverId, filters.day, filters.period],
    queryFn: () => fetchPlaces(filters.serverId, filters),
    enabled: (all || server !== undefined) && tab === 'lieux',
    placeholderData: keepPreviousData,
  })

  /** L'adresse d'un onglet : jour et créneau suivent, nom et retrait ne valent que pour l'annuaire. */
  function tabLink(target: Tab, id: number | string = serverId) {
    const kept = new URLSearchParams()
    const keys = { lieux: ['day', 'period'], personnages: ['day', 'period', 'q', 'retrait', 'suivis'], histoires: ['suivis'] }[
      target
    ]
    for (const key of keys) {
      const value = params.get(key)
      if (value) kept.set(key, value)
    }
    const query = kept.size ? `?${kept}` : ''
    return `/communaute/${id}${target === 'personnages' ? '' : `/${target}`}${query}`
  }

  function setFilter(key: string, value: string | undefined, options?: { replace?: boolean }) {
    // Toujours à partir de l'adresse du moment : une recherche différée ne doit pas effacer un filtre choisi entre-temps.
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      next.delete('page')
      return next
    }, options)
  }

  // Ce qu'on tape s'affiche tout de suite, la recherche part après une courte pause.
  const [typed, setTyped] = useState(params.get('q') ?? '')
  // L'adresse peut changer sans nous (« Retour », un autre onglet) : le champ la suit alors.
  const inAddress = params.get('q') ?? ''
  const [seen, setSeen] = useState(inAddress)
  if (inAddress !== seen) {
    setSeen(inAddress)
    if (typed.trim() !== inAddress) setTyped(inAddress)
  }
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(pending.current), [])
  function search(text: string) {
    setTyped(text)
    clearTimeout(pending.current)
    // Chaque lettre ne crée pas une page d'historique : « Retour » ramène d'où l'on vient.
    pending.current = setTimeout(() => setFilter('q', text.trim() || undefined, { replace: true }), 300)
  }

  // Sur téléphone, les filtres se replient derrière « Affiner » ; un filtre déjà choisi les laisse ouverts.
  const active = [filters.day, filters.period, filters.q, filters.includeInactive || undefined, followed || undefined].filter(
    Boolean,
  ).length
  const [refining, setRefining] = useState(active > 0)

  function goToPage(page: number) {
    const next = new URLSearchParams(params)
    next.set('page', String(page))
    setParams(next)
  }

  if (servers.isError) {
    return <Unreachable />
  }
  if (servers.isPending) {
    return null
  }
  if (!all && !server) {
    return (
      <StatusPage
        tab="Serveur introuvable"
        icon="compass"
        title="Ce serveur n'existe pas, ou plus"
        lead="Il a peut-être fermé. Les fiches et les histoires qui y vivaient restent lisibles depuis leurs liens."
      >
        <Link to="/communaute" className={`${buttons.button} ${buttons.primary}`}>
          Voir la communauté
        </Link>
      </StatusPage>
    )
  }

  const of = server ? ofName(server.name) : 'de tous les serveurs'
  const total = characters.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <Place back={`aux histoires ${of}`}>
    <main className={styles.page}>
      <PageTitle>{`Communauté ${of}`}</PageTitle>
      <div className={styles.top}>
        <Sheet seed={`${serverId}-titre`} contentClassName={styles.title}>
          {/* Le titre se lit « Communauté du serveur » et le menu des serveurs : le h1 le dit d'un trait. */}
          <h1 className="visually-hidden">Communauté {of}</h1>
          <span className={styles.kicker} aria-hidden="true">
            {server ? 'Communauté du serveur' : 'Communauté de'}
          </span>
          <Menu
            label="Changer de serveur"
            hideLabel
            variant="title"
            value={server ? String(server.id) : ALL}
            options={[{ value: ALL, label: 'Tous les serveurs' }, ...serverOptions(servers.data, (s) => String(s.id))]}
            onChange={(id) => {
              // Retenu sur l'appareil : /communaute y ramène la prochaine fois.
              store(COMMUNITY_SERVER_KEY, id)
              navigate(tabLink(tab, id))
            }}
          />
        </Sheet>

        <nav className={styles.tabs} aria-label="Sections de la communauté">
          {TABS.map(({ tab: each, icon, label }) => (
            <Link
              key={each}
              to={tabLink(each)}
              className={`${styles.tab} ${tab === each ? styles.current : ''}`}
              aria-current={tab === each ? 'page' : undefined}
            >
              <Medallion icon={icon} tone={tab === each ? 'dark' : 'light'} /> {label}
            </Link>
          ))}
        </nav>
      </div>
      {/* Le titre de l'onglet ouvert, pour qui navigue de titre en titre. */}
      <h2 className="visually-hidden">{TABS.find((t) => t.tab === tab)?.label}</h2>

      {tab !== 'histoires' && (
        <button
          type="button"
          className={styles.refine}
          aria-expanded={refining}
          onClick={() => setRefining(!refining)}
        >
          {refining ? 'Masquer les filtres' : active > 0 ? `Affiner (${active})` : 'Affiner'}
        </button>
      )}
      {tab !== 'histoires' && (
        <Sheet className={refining ? undefined : styles.folded} contentClassName={styles.filters}>
          {tab === 'personnages' && (
            <>
              <label className={styles.field}>
                <span>Chercher un nom</span>
                <input
                  type="search"
                  value={typed}
                  onChange={(event) => search(event.target.value)}
                  placeholder="Maëlis, ou son nom en jeu…"
                  maxLength={60}
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={filters.includeInactive}
                  onChange={(event) => setFilter('retrait', event.target.checked ? 'oui' : undefined)}
                />
                Inclure ceux en retrait
              </label>
              {canFilterFollowed && <FollowedOnly checked={followed} onChange={(on) => setFilter('suivis', on ? 'oui' : undefined)} />}
            </>
          )}
          {/* Un horaire déclaré reste approximatif (#229) : on peut s'en servir, la recherche n'en dépend pas. */}
          <div className={styles.when}>
            <Disclosure label="Selon l'horaire indiqué sur la fiche" open={Boolean(filters.day || filters.period)}>
              <div className={styles.whenChips}>
                <Chips
                  legend="Joue le"
                  options={DAY_OPTIONS}
                  value={filters.day}
                  onChange={(day) => setFilter('day', day ? String(day) : undefined)}
                />
                <Chips
                  legend="Plutôt"
                  options={PERIOD_OPTIONS}
                  value={filters.period}
                  onChange={(period) => setFilter('period', period)}
                />
              </div>
            </Disclosure>
          </div>
        </Sheet>
      )}

      {tab === 'histoires' ? (
        <>
          {/* Les traces de scène (#198) d'abord : courtes, elles disent ce qui se joue en ce moment.
              Entre membres seulement : un visiteur trouve juste dessous de quoi se connecter. */}
          {member && (
            <section className={styles.part} aria-labelledby="traces">
              <TraceList
                heading={{ id: 'traces', title: 'Croisés en jeu', level: 3 }}
                filters={{ serverId: server?.id }}
                first={6}
                more={12}
                empty={`Pas encore de trace${server ? ` sur ${server.name}` : ''}.`}
                showServer={all}
              />
            </section>
          )}
          <section className={styles.part} aria-labelledby="histoires">
            <StoryList
              heading={{
                id: 'histoires',
                title: 'Histoires',
                level: 3,
                extra: canFilterFollowed && (
                  <FollowedOnly
                    checked={followed}
                    onChange={(on) => setFilter('suivis', on ? 'oui' : undefined)}
                    className={`paper-tag ${styles.onWood}`}
                  />
                ),
              }}
              filters={{ serverId: server?.id, page: Number(params.get('page')) || 1, followed }}
              onPage={goToPage}
              empty={
                followed
                  ? `Pas encore d'histoire de ceux que tu suis${server ? ` sur ${server.name}` : ''}.`
                  : `Aucune histoire${server ? ` sur ${server.name}` : ''} pour l'instant. La première attend peut-être la tienne.`
              }
            />
          </section>
        </>
      ) : tab === 'lieux' ? (
        <>
          {/* En panne, on ne compte rien : « personne » serait faux. */}
          <p className="tally" aria-live="polite" hidden={places.isError}>
            {places.isPending
              ? 'On parcourt le panneau…'
              : places.data?.length
                ? `${plural(places.data.length, 'lieu', 'lieux')} où traîner`
                : 'Personne n’a encore épinglé de lieu, à ce moment-là.'}
          </p>
          {places.isError && (
            <Notice tone="error">
              <p>Impossible de charger les lieux. Réessaie dans un moment.</p>
            </Notice>
          )}
          <div className={styles.places}>
            {places.data?.map((place) => (
              <PlaceCard key={`${place.server.id}-${place.area}-${place.x}-${place.y}`} place={place} showServer={all} />
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="tally" aria-live="polite" hidden={characters.isError}>
            {characters.isPending
              ? 'On parcourt le panneau…'
              : total === 0
                ? followed
                  ? 'Personne que tu suis ne correspond, pour l’instant.'
                  : 'Personne ne correspond, pour l’instant.'
                : plural(total, 'personnage')}
          </p>

          {characters.isError && (
            <Notice tone="error">
              <p>Impossible de charger les personnages. Réessaie dans un moment.</p>
            </Notice>
          )}
          {/* Un serveur encore vide, sans filtre : on invite à y présenter le premier (#139). */}
          {characters.isSuccess && total === 0 && active === 0 && (
            <p className={`paper-tag ${styles.invite}`}>
              <Link to={server ? newSheetOn(server.id) : '/personnages/nouveau'}>
                Présenter le premier personnage{server && ` ${ofName(server.name)}`}
              </Link>
            </p>
          )}

          <div className={styles.grid}>
            {characters.data?.items.map((character) => (
              <CharacterCard key={character.id} character={character} showServer={all} />
            ))}
          </div>

          <Pagination page={filters.page} pages={pages} onPage={goToPage} previous="Précédents" next="Suivants" />
        </>
      )}
    </main>
    </Place>
  )
}

export default CommunityPage
