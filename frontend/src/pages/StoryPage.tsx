import { useQuery } from '@tanstack/react-query'
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { fetchStory, type Story } from '../api/stories'
import MembersOnly from '../components/MembersOnly'
import PageTitle from '../components/PageTitle'
import ReplyTag from '../components/ReplyTag'
import { markOpened } from '../lib/fresh'
import MoreMenu from '../components/MoreMenu'
import ReportForm from '../components/ReportForm'
import StoryReplies from '../components/StoryReplies'
import { KeepButton } from '../components/FollowControl'
import Button from '../components/Button'
import Seal from '../components/Seal'
import Sheet from '../components/Sheet'
import Signature from '../components/Signature'
import TeamBox from '../components/TeamBox'
import StoryText from '../components/StoryText'
import Unreachable from '../components/Unreachable'
import { readingLabel, readingMinutes, storyDate, WARNING_LABELS, titleOf } from '../lib/stories'
import { useMe, useMember } from '../lib/useMe'
import styles from './StoryPage.module.css'
import { ofName, quoted } from '../lib/text'
import { useCameFrom } from '../lib/place'
import Icon from '../components/Icon'
import Place from '../components/Place'

/** Une fine barre en haut de l'écran : où l'on en est dans un long texte. */
function ReadingProgress({ target }: { target: RefObject<HTMLElement | null> }) {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    function measure() {
      const el = target.current
      if (!el) return
      const { top, height } = el.getBoundingClientRect()
      const span = height - window.innerHeight
      setProgress(span <= 0 ? 1 : Math.min(1, Math.max(0, -top / span)))
    }
    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [target])
  return <div className={styles.progress} style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
}

/**
 * En haut de l'histoire (#229) : revenir là d'où l'on vient, à sa place, comme le bouton précédent
 * du navigateur. Arrivé par un lien partagé, sans page d'avant : les histoires de qui la signe.
 */
function Back({ story }: { story: Story }) {
  const from = useCameFrom()
  const navigate = useNavigate()
  const arrow = <Icon name="arrow" size={16} />
  if (from) {
    return (
      <a
        href={from.path}
        className={styles.backLink}
        onClick={(event) => {
          // Ouvrir dans un autre onglet reste possible ; un simple clic revient en arrière.
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          navigate(-1)
        }}
      >
        {arrow} Retour {from.back}
      </a>
    )
  }
  const c = story.character
  if (!c) return null
  return (
    <Link to={`/personnages/${c.id}#histoires`} className={styles.backLink}>
      {arrow} Les histoires {ofName(c.name)}
    </Link>
  )
}

function Reading({ story }: { story: Story }) {
  const text = useRef<HTMLElement>(null)
  // Ouverte : son ruban « nouveau » se décolle des cartes (#229).
  useEffect(() => markOpened(story.id), [story.id])
  // L'auteur sait ce qu'il a écrit : seul le lecteur passe par l'avertissement.
  const [revealed, setRevealed] = useState(story.is_mine || story.content_warnings.length === 0)
  const c = story.character
  const [reporting, setReporting] = useState(false)

  return (
    // Ses réponses, et l'histoire à laquelle elle répond, ramènent ici (#229).
    <Place back={`à ${quoted(titleOf(story))}`}>
      <ReadingProgress target={text} />
      <Back story={story} />
      <Sheet as="article" seed={`histoire-${story.id}`} contentClassName={styles.sheet}>
        <header className={styles.header}>
          {(!story.published || story.hidden) && (
            <p className={`${styles.state} ${story.hidden ? 'sealed' : ''}`}>
              {story.hidden && <Seal team />}
              {story.hidden ? 'Masquée par la modération : toi seul la vois.' : 'Brouillon : toi seul le vois.'}
            </p>
          )}
          {story.reply_to && <ReplyTag target={story.reply_to} />}
          <h1 className={styles.title}>{titleOf(story)}</h1>
          <p className={styles.meta}>
            {c ? (
              <>
                <Seal character={c} />
                <Link to={`/personnages/${c.id}`} className={styles.character}>
                  {c.name}
                </Link>
                {c.server && <span>sur {c.server.name}</span>}
              </>
            ) : (
              <span>Un personnage qui a quitté le panneau</span>
            )}
            <span aria-hidden="true">·</span>
            {story.published_at && <span>{storyDate(story.published_at)}</span>}
            <span aria-hidden="true">·</span>
            <span>{readingLabel(readingMinutes(story.body))}</span>
          </p>
          {story.is_mine &&
            (story.kind === 'trace' ? (
              // Une trace se corrige là où elle est née : sur la fiche de celui qui la signe.
              c && (
                <Link to={`/personnages/${c.id}#traces`} className={styles.edit}>
                  La corriger depuis la fiche
                </Link>
              )
            ) : (
              <Link to={`/histoires/${story.id}/modifier`} className={styles.edit}>
                Modifier mon histoire
              </Link>
            ))}
          <div className={styles.actions}>
            <KeepButton story={story} />
            <MoreMenu
              label={`Plus d'actions sur ${titleOf(story)}`}
              items={[story.published && !story.is_mine && { label: `Signaler ${story.kind === 'trace' ? 'cette trace' : 'cette histoire'}`, onSelect: () => setReporting(true) }]}
            />
          </div>
          {reporting && <ReportForm target="story" targetId={story.id} onClose={() => setReporting(false)} />}
        </header>

        {story.content_warnings.length > 0 && (
          <div className={styles.warning} role="note">
            <p>
              <strong>Avertissement :</strong> {story.content_warnings.map((w) => WARNING_LABELS[w]).join(', ')}.
              {story.content_note && <> {story.content_note}</>}
            </p>
            {!revealed && (
              <Button variant="secondary" onClick={() => setRevealed(true)}>
                Lire quand même
              </Button>
            )}
          </div>
        )}

        {revealed && (
          <section ref={text} className={styles.text} aria-label="L'histoire">
            <StoryText body={story.body} mentions={story.mentions} />
          </section>
        )}

        {revealed && c && (
          <div className={styles.signature}>
            <Signature character={c} />
          </div>
        )}

        {revealed && story.author_note && (
          <aside className={styles.note} aria-label="Mot de l'auteur">
            <span className={styles.noteLabel}>Mot de l'auteur, hors RP</span>
            <p>{story.author_note}</p>
          </aside>
        )}

        <div className={styles.report}>
          <TeamBox target="story" id={story.id} />
        </div>
      </Sheet>
      <StoryReplies story={story} />
      {c && (
        <p className={styles.back}>
          <Link to={`/personnages/${c.id}`}>Les autres histoires {ofName(c.name)}</Link>
          {/* Un serveur fermé n'a plus de page Communauté. */}
          {c.server && !c.server.closed && <Link to={`/communaute/${c.server.id}/histoires`}>Les histoires {ofName(c.server.name)}</Link>}
        </p>
      )}
    </Place>
  )
}

/** /histoires/:id : une histoire, pour la lire tranquillement. */
function StoryPage() {
  const { id = '' } = useParams()
  const me = useMe()
  const member = useMember()
  const story = useQuery({ queryKey: ['story', Number(id)], queryFn: () => fetchStory(Number(id)), enabled: Boolean(member) })

  // Sans histoire à lire, la page garde un titre visible : celui de l'histoire est dans la lecture.
  const main = (title: string, content: ReactNode, heading = true) => (
    <main className={styles.page}>
      <PageTitle>{title}</PageTitle>
      {heading && <h1 className="paper-tag page-heading">{title}</h1>}
      {content}
    </main>
  )

  if (me.isError) return <Unreachable />
  if (me.isPending) return null
  if (!member) return main('Une histoire', <MembersOnly />)
  if (story.isPending) return null
  if (story.isError) {
    if (story.error instanceof ApiError && story.error.status === 404) {
      return main('Histoire introuvable', <p className={styles.missing}>Cette histoire n'est pas sur le panneau, ou plus.</p>)
    }
    return <Unreachable />
  }
  return main(titleOf(story.data), <Reading key={story.data.id} story={story.data} />, false)
}

export default StoryPage
