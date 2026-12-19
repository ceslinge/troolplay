import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router'
import { changePassword, deleteAccount } from '../api/accounts'
import { fetchMyCharacters, MAX_CHARACTERS } from '../api/characters'
import { fetchIgnored } from '../api/ignores'
import { fetchFollowed, fetchKept } from '../api/follows'
import CharacterCard from '../components/CharacterCard'
import CharacterOrder from '../components/CharacterOrder'
import IgnoredList from '../components/IgnoredList'
import { FollowedList, KeptList } from '../components/FollowedList'
import MyConversations from '../components/MyConversations'
import MyData from '../components/MyData'
import MyDecisions from '../components/MyDecisions'
import MyStories from '../components/MyStories'
import { ApiError } from '../api/client'
import AccountSection from '../components/AccountSection'
import Button from '../components/Button'
import Disclosure from '../components/Disclosure'
import Field from '../components/Field'
import Notice from '../components/Notice'
import Sheet from '../components/Sheet'
import { RESUME_SHEET } from '../lib/next'
import { useMe } from '../lib/useMe'
import { pendingDraftName } from './characterForm'
import PageTitle from '../components/PageTitle'
import Place from '../components/Place'
import PlayerSettings from '../components/PlayerSettings'
import TabBar, { type Tab } from '../components/TabBar'
import Unreachable from '../components/Unreachable'
import { useLeave, useLogOut } from '../lib/useLeave'
import styles from './AccountPage.module.css'
import { quoted } from '../lib/text'

function MyCharacters() {
  const mine = useQuery({ queryKey: ['characters', 'mine'], queryFn: fetchMyCharacters })
  const [ordering, setOrdering] = useState(false)
  const count = mine.data?.length ?? 0

  return (
    <AccountSection
      title="Mes personnages"
      seed="compte-personnages"
      bare
      actions={
        <>
          {count > 1 && (
            <button type="button" className="action-link" aria-pressed={ordering} onClick={() => setOrdering(!ordering)}>
              {ordering ? 'Terminer' : 'Changer l’ordre'}
            </button>
          )}
          {count >= MAX_CHARACTERS ? (
            <span className={styles.note}>Pas de nouveau personnage possible ({MAX_CHARACTERS} au plus).</span>
          ) : (
            <Link to="/personnages/nouveau">Présenter un nouveau personnage</Link>
          )}
        </>
      }
    >
      {mine.isPending ? null : mine.isError ? (
        <Notice tone="error">
          <p>Impossible de charger tes personnages pour l'instant.</p>
        </Notice>
      ) : mine.data.length === 0 ? (
        <Notice>
          <p>Pas encore de personnage sur le panneau. Le premier t'attend.</p>
        </Notice>
      ) : ordering && count > 1 ? (
        <CharacterOrder characters={mine.data} />
      ) : (
        <div className={styles.grid}>
          {mine.data.map((character) => (
            <CharacterCard key={character.id} character={character} />
          ))}
        </div>
      )}
    </AccountSection>
  )
}

function ChangePasswordForm() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setCurrent('')
      setNext('')
    },
  })
  const error = change.error instanceof ApiError ? change.error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    change.mutate({ current_password: current, new_password: next })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {change.isSuccess && (
        <Notice tone="success">
          <p>Mot de passe changé. Tes autres appareils ont été déconnectés.</p>
        </Notice>
      )}
      {error && error.status !== 422 && (
        <Notice tone="error">
          <p>{error.message}</p>
        </Notice>
      )}
      <Field label="Mot de passe actuel" name="current_password" type="password" value={current} onChange={setCurrent} autoComplete="current-password" required />
      <Field
        label="Nouveau mot de passe"
        name="new_password"
        type="password"
        value={next}
        onChange={setNext}
        autoComplete="new-password"
        required
        hint="10 caractères au moins."
        error={error?.fields.new_password}
      />
      <Button type="submit" busy={change.isPending}>
        Changer
      </Button>
    </form>
  )
}

function DeleteAccountForm({ onDeleted }: { onDeleted: () => void }) {
  const [password, setPassword] = useState('')
  const remove = useMutation({ mutationFn: deleteAccount, onSuccess: onDeleted })
  const error = remove.error instanceof ApiError ? remove.error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    remove.mutate(password)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p className={styles.note}>
        Ton compte, tous tes personnages et tes histoires disparaîtront pour de bon. On ne pourra pas les récupérer.
      </p>
      {error && (
        <Notice tone="error">
          <p>{error.message}</p>
        </Notice>
      )}
      <Field label="Ton mot de passe, pour confirmer" name="password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />
      <Button type="submit" variant="danger" busy={remove.isPending}>
        Supprimer définitivement
      </Button>
    </form>
  )
}

// Les onglets de Mon espace (#227), chacun son adresse.
const TABS: Tab[] = [
  { to: '/compte', icon: 'eye', label: 'Mes personnages' },
  { to: '/compte/histoires', icon: 'quill', label: 'Mes histoires' },
  { to: '/compte/bibliotheque', icon: 'bookmark', label: 'Bibliothèque' },
  { to: '/compte/reglages', icon: 'mask', label: 'Réglages' },
]
const SLUGS = ['histoires', 'bibliotheque', 'reglages']
// Les rubriques passées dans Réglages : les liens des mails déjà envoyés (#decisions…) y mènent.
const SETTINGS_ANCHORS = ['#decisions', '#demandes', '#donnees', '#joueur']

/** La bibliothèque (#227) : ce que je suis, garde ou ignore. Toi seul la vois. */
function Library() {
  const followed = useQuery({ queryKey: ['followed'], queryFn: fetchFollowed })
  const kept = useQuery({ queryKey: ['kept'], queryFn: fetchKept })
  const ignored = useQuery({ queryKey: ['ignored'], queryFn: fetchIgnored })
  const empty =
    followed.isSuccess &&
    kept.isSuccess &&
    ignored.isSuccess &&
    !followed.data.characters.length &&
    !followed.data.players.length &&
    !kept.data.length &&
    !ignored.data.characters.length &&
    !ignored.data.players.length
  return (
    <>
      {empty && (
        <p className={`paper-tag ${styles.intro}`}>
          Rien pour l'instant. Depuis une fiche, suis un personnage ; depuis une histoire, garde-la : tu les retrouveras ici. Toi
          seul les vois.
        </p>
      )}
      <FollowedList />
      <KeptList />
      <IgnoredList />
    </>
  )
}

/** Réglages : le compte lui-même, ce que les autres voient de toi, l'équipe, tes données. */
function Settings() {
  const me = useMe()
  const leave = useLeave()
  const logout = useLogOut()
  // Une fiche pas encore épinglée disparaîtrait avec la déconnexion : on prévient d'abord.
  const [unpinned, setUnpinned] = useState<string | null>(null)
  if (!me.data) return null

  function askToLeave() {
    const name = pendingDraftName()
    if (name) setUnpinned(name)
    else logout.mutate()
  }

  return (
    <>
      <Sheet seed="compte" contentClassName={styles.account}>
        <dl className={styles.facts}>
          <dt>Adresse</dt>
          <dd>{me.data.email}</dd>
          <dt>Membre depuis</dt>
          <dd>{new Date(me.data.created_at).toLocaleDateString('fr-FR', { dateStyle: 'long' })}</dd>
        </dl>
        {unpinned ? (
          <div className={styles.confirm}>
            <Notice>
              <p>
                Ta fiche {quoted(unpinned)} n'est pas épinglée : elle sera effacée de cet appareil.{' '}
                <Link to={RESUME_SHEET}>L'épingler d'abord</Link>
              </p>
            </Notice>
            <div className={styles.confirmActions}>
              <Button variant="secondary" busy={logout.isPending} onClick={() => logout.mutate()}>
                Se déconnecter quand même
              </Button>
              <button type="button" className="action-link" onClick={() => setUnpinned(null)}>
                Rester connecté
              </button>
            </div>
          </div>
        ) : (
          <div>
            <Button variant="secondary" busy={logout.isPending} onClick={askToLeave}>
              Se déconnecter
            </Button>
          </div>
        )}
      </Sheet>
      {/* Le lien entre le compte et ses personnages : caché, sauf si on le choisit (#201). */}
      {me.data.verified && <PlayerSettings me={me.data} />}
      {me.data.verified && <MyConversations />}
      <MyDecisions />
      <MyData />
      {/* Repliés : on y vient rarement. */}
      <AccountSection title="Sécurité" seed="compte-securite">
        <Disclosure label="Changer de mot de passe">
          <ChangePasswordForm />
        </Disclosure>
        <Disclosure label="Supprimer mon compte">
          <DeleteAccountForm onDeleted={leave} />
        </Disclosure>
      </AccountSection>
    </>
  )
}

/** Avant la confirmation de l'adresse (#200), les histoires et la bibliothèque attendent. */
function Unconfirmed() {
  return (
    <Notice>
      <p>Confirme ton adresse : tes histoires et ta bibliothèque t'attendent ici ensuite.</p>
    </Notice>
  )
}

/** /compte, /compte/histoires, /compte/bibliotheque, /compte/reglages : Mon espace (#227). */
function AccountPage() {
  const me = useMe()
  const { tab = '' } = useParams()
  const { hash, pathname } = useLocation()

  if (me.isPending) {
    return null
  }
  if (me.isError) {
    return <Unreachable />
  }
  if (!me.data) {
    return <Navigate to={`/connexion?suite=${encodeURIComponent(`/compte${tab ? `/${tab}` : ''}`)}`} replace />
  }
  // /compte/ tapé à la main : l'adresse de l'onglet, pour qu'il s'allume.
  if (pathname.endsWith('/')) return <Navigate to={pathname.replace(/\/+$/, '') + hash} replace />
  if (tab && !SLUGS.includes(tab)) return <Navigate to="/compte" replace />
  if (!tab && SETTINGS_ANCHORS.includes(hash)) return <Navigate to={`/compte/reglages${hash}`} replace />

  const verified = me.data.verified
  const current = TABS.find((t) => t.to === (tab ? `/compte/${tab}` : '/compte'))!
  return (
    <Place back="à ton espace">
      <main className={styles.page}>
        <PageTitle>{tab ? `${current.label} · Mon espace` : 'Mon espace'}</PageTitle>
        <h1 className="paper-tag page-heading">Mon espace</h1>
        <TabBar label="Mon espace" tabs={TABS} />
        <div className={tab === '' ? styles.wide : styles.column}>
          {tab === '' && <MyCharacters />}
          {tab === 'histoires' && (verified ? <MyStories /> : <Unconfirmed />)}
          {tab === 'bibliotheque' && (verified ? <Library /> : <Unconfirmed />)}
          {tab === 'reglages' && <Settings />}
        </div>
      </main>
    </Place>
  )
}

export default AccountPage
