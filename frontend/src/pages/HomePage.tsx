import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import TraceList from '../components/TraceList'
import type { Period } from '../api/characters'
import { fetchHome, fetchOverheard, type Overheard, type RightNow } from '../api/home'
import { fetchServers } from '../api/servers'
import type { CharacterSummary } from '../api/characters'
import CharacterCard from '../components/CharacterCard'
import Medallion from '../components/Medallion'
import Menu from '../components/Menu'
import Seal from '../components/Seal'
import Sheet from '../components/Sheet'
import { serverOptions } from '../lib/games'
import { HOME_SERVER_KEY, readStored, store } from '../lib/storage'
import { useToast } from '../lib/toast'
import { useMe, useMember } from '../lib/useMe'
import PageTitle from '../components/PageTitle'
import buttons from '../components/Button.module.css'
import styles from './HomePage.module.css'
import { ofName, plural, quoted } from '../lib/text'
import Notice from '../components/Notice'
import FollowedFeed from '../components/FollowedFeed'
import Place from '../components/Place'
import Welcome from '../components/Welcome'
import MoreLink from '../components/MoreLink'
import { newSheetOn } from '../lib/next'
import type { SealWax } from '../lib/seal'

const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

/** « Ce jeudi soir »… La nuit est à cheval sur deux jours : « Cette nuit, de jeudi à vendredi ». */
function moment(day: number, period: Period): string {
  const name = DAY_NAMES[day - 1]
  const before = DAY_NAMES[(day + 5) % 7]
  const forms: Record<Period, string> = {
    morning: `Ce ${name} matin`,
    afternoon: `Ce ${name} après-midi`,
    evening: `Ce ${name} soir`,
    night: `Cette nuit, de ${before} à ${name}`,
  }
  return forms[period]
}

// Le serveur choisi est retenu sur l'appareil, d'une visite à l'autre.
function savedServer(): number | undefined {
  return Number(readStored(HOME_SERVER_KEY)) || undefined
}

function RightNowSheet({ data, onServer }: { data: RightNow; onServer: (id: number) => void }) {
  const servers = useQuery({ queryKey: ['servers'], queryFn: fetchServers })
  const me = useMe()
  const who =
    data.count === 0
      ? `personne n'a encore indiqué jouer à cette heure-ci sur ${data.server.name}.`
      : `${plural(data.count, 'personnage a', 'personnages ont')} l'habitude d'être sur ${data.server.name}.`

  return (
    <Sheet seed="accueil-maintenant" as="section" contentClassName={styles.card}>
      <div className={styles.cardHead}>
        <Medallion icon="pin" tone="dark" />
        <h2 className={styles.cardTitle}>À cette heure-ci</h2>
        {servers.data && servers.data.length > 1 && (
          <Menu
            label="Serveur"
            hideLabel
            variant="compact"
            value={data.server.id}
            options={serverOptions(servers.data, (s) => s.id)}
            onChange={onServer}
          />
        )}
      </div>
      {data.count > 0 ? (
        <>
          <p className={styles.big}>
            {moment(data.day, data.period)}, {who}
          </p>
          {data.places.length > 0 && <p>Où les trouver : {data.places.join(', ')}.</p>}
          <Link to={`/communaute/${data.server.id}?day=${data.day}&period=${data.period}`}>Voir qui</Link>
          <p className={styles.note}>D'après les horaires indiqués sur les fiches : ce n'est pas qui est connecté.</p>
        </>
      ) : (
        // Personne pour l'instant : plutôt qu'un panneau vide, une invitation à être le premier.
        <>
          <p className={styles.big}>Le panneau {ofName(data.server.name)} attend ses premiers habitués.</p>
          <p>
            Indique sur ta fiche quand tu joues : on saura à quelle heure te croiser.{' '}
            <Link to={me.data ? '/compte' : newSheetOn(data.server.id)}>
              {me.data ? 'Compléter mes fiches' : 'Présenter mon personnage'}
            </Link>
          </p>
        </>
      )}
    </Sheet>
  )
}

function OverheardSheet({ first }: { first: Overheard }) {
  const [quote, setQuote] = useState(first)
  const toast = useToast()
  const another = useMutation({
    mutationFn: fetchOverheard,
    onSuccess: (next) => next && setQuote(next),
    onError: (failure) => toast.show(failure.message, 'error'),
  })

  return (
    <Sheet seed="accueil-comptoir" as="section" contentClassName={styles.card}>
      <div className={styles.cardHead}>
        <Medallion icon="bubbles" tone="dark" />
        <h2 className={styles.cardTitle}>Entendu au comptoir</h2>
      </div>
      <blockquote className={styles.quote}>{quoted(quote.hook)}</blockquote>
      <p className={styles.by}>
        <Link to={`/personnages/${quote.character_id}`}>{quote.name}</Link>
        {quote.server && `, ${quote.server}`}
      </p>
      <button type="button" className={`action-link ${styles.again}`} onClick={() => another.mutate()} disabled={another.isPending}>
        Tendre l'oreille encore
      </button>
    </Sheet>
  )
}

/** Comment ça marche, pour qui découvre le site : chaque étape numérotée d'un sceau. */
const STEPS: { wax: SealWax; title: string; text: string }[] = [
  {
    wax: 'sang',
    title: 'Épingle ta fiche',
    text: 'Son histoire, son caractère, son sceau gravé dans la cire. Deux minutes suffisent pour commencer.',
  },
  {
    wax: 'lagon',
    title: 'Trouve qui joue aux mêmes heures',
    text: 'Chaque fiche dit où et quand on croise le personnage. Le panneau te montre qui traîne ce soir.',
  },
  {
    wax: 'mousse',
    title: 'Croise-les, puis raconte',
    text: 'Une rencontre en jeu, une histoire ici, signée de ton sceau. Le panneau garde la mémoire de vos scènes.',
  },
]

function Steps() {
  return (
    <ol className={styles.steps} aria-label="Comment ça marche">
      {STEPS.map((step, index) => (
        <li key={step.title}>
          <Sheet seed={`etape-${index}`} contentClassName={styles.step}>
            <span className={styles.number}>
              <Seal character={{ name: String(index + 1), seal_wax: step.wax, seal_form: 'ronde', seal_emblem: null }} size="md" />
            </span>
            <h2 className={styles.stepTitle}>{step.title}</h2>
            <p className={styles.stepText}>{step.text}</p>
          </Sheet>
        </li>
      ))}
    </ol>
  )
}

/** La vitrine, pour qui n'est pas encore membre : ce qu'est le site, et le liège des nouveaux venus. */
function Showcase({ pinned }: { pinned: CharacterSummary[] }) {
  return (
    <section className={`${styles.hero} ${pinned.length ? '' : styles.alone}`}>
      <div className={styles.intro}>
        <p className={styles.kicker}>Bienvenue à la taverne</p>
        <h1 className={styles.title}>Le panneau des rôlistes de Dofus.</h1>
        <p className={styles.lead}>
          Présente ton personnage et raconte son histoire au fil du temps.
        </p>
        <div className={styles.actions}>
          <Link to="/personnages/nouveau" className={`${buttons.button} ${buttons.primary}`}>
            Épingler mon personnage
          </Link>
          <Link to="/communaute" className={`${buttons.button} ${buttons.secondary} ${buttons.onWood}`}>
            Voir le panneau
          </Link>
        </div>
      </div>
      {pinned.length > 0 && (
        <>
          <h2 id="punaises" className="visually-hidden">
            Fraîchement punaisés
          </h2>
          <ul className={styles.board} aria-labelledby="punaises">
            {pinned.map((c) => (
              <li key={c.id} className={styles.pinned}>
                <CharacterCard character={c} pinned />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function HomePage() {
  const me = useMe()
  const member = useMember()
  const [serverId, setServerId] = useState(savedServer)
  // Gardé quelques minutes : sinon la réplique du comptoir changerait à chaque retour sur l'onglet.
  const home = useQuery({ queryKey: ['home', serverId], queryFn: () => fetchHome(serverId), staleTime: 5 * 60_000 })

  // Le panneau de liège : trois fiches récentes qui ont une réplique à faire entendre.
  const recent = home.data?.recent ?? []
  const pinned = recent.filter((c) => c.hook).slice(0, 3)
  // Les autres viennent dessous ; celles du panneau n'y reviennent pas une seconde fois. Un membre
  // n'a pas le liège : il les voit toutes ici.
  const others = member ? recent : recent.filter((c) => !pinned.includes(c))

  function chooseServer(id: number) {
    setServerId(id)
    store(HOME_SERVER_KEY, String(id))
  }

  return (
    <Place back="à l’accueil">
    <main className={styles.page}>
      <PageTitle />
      {/* Un membre n'a pas besoin de la vitrine (#229) : son nom, ses gestes, puis ceux qu'il suit. */}
      {member ? (
        <>
          <Welcome />
          <FollowedFeed />
        </>
      ) : (
        <Showcase pinned={pinned} />
      )}

      {me.data === null && <Steps />}

      {home.isError && (
        <Notice tone="error">
          <p>Le panneau est inaccessible pour l'instant. Réessaie dans un moment.</p>
        </Notice>
      )}

      {home.data && (
        <>
          {/* Les dernières traces de scène (#198), pour les membres : elles se lisent entre membres. */}
          {member && (
            <section className={styles.recent} aria-labelledby="traces">
              <div className={styles.bandRow}>
                <h2 id="traces" className="band">
                  Croisés en jeu
                </h2>
                <MoreLink to="/communaute/tous/histoires">Toutes les traces</MoreLink>
              </div>
              <TraceList filters={{}} first={3} empty="Pas encore de trace : note la première depuis la fiche de ton personnage." showServer />
            </section>
          )}
          <div className={styles.pair}>
            {home.data.right_now && <RightNowSheet data={home.data.right_now} onServer={chooseServer} />}
            {home.data.overheard && <OverheardSheet first={home.data.overheard} />}
          </div>

          {others.length > 0 && (
            <section className={styles.recent} aria-labelledby="recents">
              <h2 id="recents" className="band">
                Fraîchement épinglés
              </h2>
              <div className={styles.grid}>
                {others.map((character) => (
                  <CharacterCard key={character.id} character={character} />
                ))}
              </div>
            </section>
          )}

        </>
      )}
    </main>
    </Place>
  )
}

export default HomePage
