import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { type Character, fetchCharacter } from '../api/characters'
import { fetchStories } from '../api/stories'
import CharacterTraces from '../components/CharacterTraces'
import CopyButton from '../components/CopyButton'
import Icon, { type IconName } from '../components/Icon'
import Medallion from '../components/Medallion'
import SamePlayer from '../components/SamePlayer'
import MentionActions from '../components/MentionActions'
import RetreatControl from '../components/RetreatControl'
import Seal from '../components/Seal'
import Section from '../components/Section'
import { IgnoreForm, IgnoredBanner } from '../components/IgnoreControl'
import { FollowCharacterButton } from '../components/FollowControl'
import MoreMenu from '../components/MoreMenu'
import ReportForm from '../components/ReportForm'
import Sheet from '../components/Sheet'
import StoryList from '../components/StoryList'
import TeamBox from '../components/TeamBox'
import { agree } from '../lib/agree'
import { CLASS_LABELS } from '../lib/classes'
import { formatSchedule } from '../lib/schedule'
import PageTitle from '../components/PageTitle'
import buttons from '../components/Button.module.css'
import styles from './CharacterPage.module.css'
import { ofName, quoted } from '../lib/text'
import Place from '../components/Place'
import { useMember } from '../lib/useMe'
import { useScrollToHash } from '../lib/useScrollToHash'

type SectionData = {
  id: string
  icon: IconName
  title: string
  /** Son nom court, dans les onglets en tête de fiche (#229). */
  tab: string
  text: string | null
  tone?: 'rumor'
}

function sectionsOf(c: Character): SectionData[] {
  const sections: SectionData[] = [
    {
      id: 'apparence',
      icon: 'eye',
      tab: 'Allure',
      title: agree(c.gender, {
        feminine: 'À quoi on la reconnaît',
        masculine: 'À quoi on le reconnaît',
        neutral: 'À quoi on reconnaît ce personnage',
      }),
      text: c.appearance,
    },
    { id: 'caractere', icon: 'mask', tab: 'Caractère', title: 'Son caractère', text: c.personality },
    {
      id: 'histoire',
      icon: 'path',
      tab: 'Passé',
      title: agree(c.gender, { feminine: "D'où elle vient", masculine: "D'où il vient", neutral: 'Son histoire' }),
      text: c.backstory,
    },
    {
      id: 'quete',
      icon: 'compass',
      tab: 'Quête',
      title: agree(c.gender, {
        feminine: "Ce qu'elle cherche",
        masculine: "Ce qu'il cherche",
        neutral: 'Ce que ce personnage cherche',
      }),
      text: c.goals,
    },
    {
      id: 'failles',
      icon: 'chain',
      tab: 'Failles',
      title: agree(c.gender, { feminine: 'Ce qui la perdra', masculine: 'Ce qui le perdra', neutral: 'Ses failles' }),
      text: c.flaws,
    },
    { id: 'rumeurs', icon: 'bubbles', tab: 'Rumeurs', title: "Ce qu'on raconte au comptoir", text: c.rumors, tone: 'rumor' },
  ]
  return sections.filter((section) => section.text)
}

/** De 0 à 1 : une fiche jaunit sur deux ans. */
function ageOf(character: Character): number {
  const twoYears = 2 * 365 * 24 * 3600 * 1000
  return (Date.now() - Date.parse(character.created_at)) / twoYears
}

function CharacterPage() {
  const { id = '' } = useParams()
  const member = useMember()
  // Signaler, ignorer : ouverts depuis « ⋯ », sous l'en-tête (#229).
  const [panel, setPanel] = useState<'report' | 'ignore' | null>(null)
  const query = useQuery({
    queryKey: ['character', id],
    queryFn: async () => {
      const character = await fetchCharacter(id)
      // L'âge se calcule au chargement : l'affichage doit rester pur.
      return character && { character, age: ageOf(character) }
    },
  })
  // Un lien vers une section de la fiche (« La corriger depuis la fiche » mène à #traces) :
  // on y descend une fois la fiche arrivée, juste sous l'en-tête collé (#214).
  useScrollToHash('traces', query.isSuccess)
  useScrollToHash('histoires', query.isSuccess)
  if (query.isPending || query.isError || !query.data) {
    const message = query.isPending
      ? 'On cherche la fiche…'
      : query.isError
        ? "Le panneau est inaccessible pour l'instant. Réessaie dans un moment."
        : 'Personne ne répond à ce nom sur le panneau.'
    return (
      <main className={styles.page}>
        <PageTitle>Fiche introuvable</PageTitle>
        {!query.isPending && <h1 className="paper-tag page-heading">Fiche introuvable</h1>}
        <Sheet>
          <p className={styles.message}>{message}</p>
        </Sheet>
      </main>
    )
  }

  const { character: c, age } = query.data
  const sections = sectionsOf(c)
  const schedule = formatSchedule(c.play_days, c.play_periods)
  // En tête de fiche, en une ligne : où il joue, ce qu'il est.
  const kicker = [
    c.server && `${c.server.name}${c.server.closed ? ' (serveur fermé)' : ''}`,
    c.class && CLASS_LABELS[c.class],
    // Le niveau, comme on le dit en RP : son cercle.
    c.level && `cercle ${c.level}`,
  ]
    .filter(Boolean)
    .join(' · ')
  const findTitle = agree(c.gender, {
    feminine: 'La retrouver en jeu',
    masculine: 'Le retrouver en jeu',
    neutral: 'Croiser ce personnage en jeu',
  })

  return (
    <Place back={`à la fiche ${ofName(c.name)}`}>
    <main className={styles.page}>
      <PageTitle>{c.name}</PageTitle>
      <IgnoredBanner character={c} />
      <Sheet as="section" contentClassName={styles.header} seed={`${c.id}-entete`} age={age}>
        {/* En attendant de vrais portraits (#177), le sceau en grand. */}
        <Seal character={c} size="xl" />
        <div className={styles.identity}>
          {kicker && <span className={styles.kicker}>{kicker}</span>}
          <h1 className={styles.name}>{c.name}</h1>
          {c.title && <p className={styles.title}>{c.title}</p>}
          {/* Son joueur a choisi de montrer ses personnages ensemble (#201). */}
          {c.player && <SamePlayer pseudo={c.player} characterId={c.id} />}
          <div className={styles.actions}>
            <FollowCharacterButton character={c} />
            <MoreMenu
              label={`Plus d'actions sur ${c.name}`}
              items={[
                member && !c.is_mine && { label: 'Signaler cette fiche', onSelect: () => setPanel('report') },
                member && !c.is_mine && !c.ignored && { label: `Ignorer ${c.name}`, onSelect: () => setPanel('ignore') },
              ]}
            />
          </div>
          {c.is_mine && (
            <div className={styles.ownerActions}>
              <Link to={`/personnages/${c.id}/modifier`} className={`${buttons.button} ${buttons.secondary}`}>
                Modifier ma fiche
              </Link>
              <RetreatControl character={c} />
            </div>
          )}
          {c.inactive && (
            <span className={styles.inactive}>En retrait{c.inactive_note && ` : ${c.inactive_note}`}</span>
          )}
          {c.hook && (
            <>
              <blockquote className={styles.hook}>{quoted(c.hook)}</blockquote>
              <span className={styles.meta}>
                {agree(c.gender, {
                  feminine: "Ce qu'elle répond, en général, quand on l'aborde",
                  masculine: "Ce qu'il répond, en général, quand on l'aborde",
                  neutral: 'Sa réponse habituelle quand on vient lui parler',
                })}
              </span>
            </>
          )}
        </div>
      </Sheet>
      {panel === 'report' && <ReportForm target="character" targetId={c.id} onClose={() => setPanel(null)} />}
      {panel === 'ignore' && <IgnoreForm character={c} onClose={() => setPanel(null)} />}

      {/* Des onglets nommés (#229) : on sait où chacun mène sans deviner une icône. */}
      <nav className={`paper-tag ${styles.summary}`} aria-label="Sections de la fiche">
        {[
          ...sections.map((s) => ({ id: s.id, icon: s.icon, tab: s.tab })),
          { id: 'en-jeu', icon: 'pin' as const, tab: 'En jeu' },
          { id: 'histoires', icon: 'quill' as const, tab: 'Histoires' },
          { id: 'traces', icon: 'crossed' as const, tab: 'Croisés en jeu' },
        ].map((link) => (
          <a key={link.id} href={`#${link.id}`}>
            <Icon name={link.icon} size={16} />
            {link.tab}
          </a>
        ))}
      </nav>

      <div className={styles.columns}>
        {sections.length > 0 && (
          <Sheet
            as="article"
            className={styles.storySheet}
            contentClassName={styles.story}
            seed={`${c.id}-histoire`}
            age={age}
          >
            {sections.map((section) => (
              <Section key={section.id} id={section.id} icon={section.icon} title={section.title} tone={section.tone}>
                <p className={styles.sectionText}>{section.text}</p>
              </Section>
            ))}
          </Sheet>
        )}

        {/* Pas d'aside : un repère « complémentaire » ne se range pas dans main. */}
        <div className={styles.aside}>
          <Sheet as="section" seed={`${c.id}-en-jeu`} swing={1} fastener="pin" age={age}>
            <div id="en-jeu" className={styles.findTitle}>
              <Medallion icon="pin" />
              <h2>{findTitle}</h2>
            </div>
            <dl className={styles.facts}>
              {c.ingame_name && (
                <div>
                  <dt>Nom en jeu</dt>
                  <dd className={styles.copyRow}>
                    <strong>{c.ingame_name}</strong>
                    <CopyButton text={c.ingame_name} label="Copier le nom en jeu" />
                  </dd>
                </div>
              )}
              {c.hangouts.length > 0 && (
                <div>
                  <dt>Où</dt>
                  {c.hangouts.map((h) => (
                    <dd key={h.id}>
                      {h.label ? `${h.label}, ` : ''}
                      {h.area} [{h.x}, {h.y}]{h.habits && <span className={styles.habits}>{h.habits}</span>}
                    </dd>
                  ))}
                </div>
              )}
              {schedule && (
                <div>
                  <dt>Quand</dt>
                  <dd>{schedule}</dd>
                </div>
              )}
            </dl>
          </Sheet>

          {c.ooc_note && (
            <Sheet variant="note" seed={`${c.id}-hrp`} swing={1.2} fastener="tape" age={age}>
              <h2 className={styles.oocTitle}>Un mot hors RP</h2>
              <p className={styles.ooc}>{c.ooc_note}</p>
            </Sheet>
          )}

          <TeamBox target="character" id={c.id} />
        </div>
      </div>

      <section id="histoires" className={styles.stories} aria-labelledby="histoires-titre">
        <StoryList
          heading={{
            id: 'histoires-titre',
            title: 'Ses histoires',
            icon: 'quill',
            // Pas encore confirmé (#200) : les histoires attendent, la liste le dit déjà.
            extra: c.is_mine && member && <Link to="/histoires/nouvelle">Écrire une histoire</Link>,
          }}
          filters={{ characterId: c.id }}
          ofCharacter
          empty={agree(c.gender, {
            feminine: "Elle n'a encore rien raconté.",
            masculine: "Il n'a encore rien raconté.",
            neutral: "Rien de raconté pour l'instant.",
          })}
        />
      </section>

      <section id="traces" className={styles.stories} aria-labelledby="traces-titre">
        <CharacterTraces character={c} heading={{ id: 'traces-titre', title: 'Croisés en jeu', icon: 'crossed' }} />
      </section>

      <CitedIn character={c} member={Boolean(member)} />
    </main>
    </Place>
  )
}

/**
 * « Cité dans » (#130) : les histoires qui citent ce personnage. Rien s'il n'y en a pas. Son
 * propriétaire peut y retirer un lien, et le rétablir.
 */
function CitedIn({ character, member }: { character: Character; member: boolean }) {
  const cited = useQuery({
    queryKey: ['stories', 'cited', character.id],
    queryFn: () => fetchStories({ mentioning: character.id }, 1),
    enabled: member,
  })
  if (!cited.data?.total) return null
  return (
    <section className={styles.stories} aria-labelledby="cite-titre">
      <StoryList
        heading={{
          id: 'cite-titre',
          title: agree(character.gender, { feminine: 'Elle est citée dans', masculine: 'Il est cité dans', neutral: 'Cité dans' }),
          icon: 'quill',
        }}
        filters={{ mentioning: character.id }}
        ofCharacter
        empty=""
        action={character.is_mine ? (story) => <MentionActions citing={story} character={character} /> : undefined}
      />
    </section>
  )
}

export default CharacterPage
