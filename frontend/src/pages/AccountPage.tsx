import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { changePassword, deleteAccount } from '../api/accounts'
import { fetchMyCharacters, MAX_CHARACTERS } from '../api/characters'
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

function AccountPage() {
  const me = useMe()
  const leave = useLeave()
  const logout = useLogOut()
  // Une fiche pas encore épinglée disparaîtrait avec la déconnexion : on prévient d'abord.
  const [unpinned, setUnpinned] = useState<string | null>(null)

  function askToLeave() {
    const name = pendingDraftName()
    if (name) setUnpinned(name)
    else logout.mutate()
  }

  if (me.isPending) {
    return null
  }
  if (me.isError) {
    return <Unreachable />
  }
  if (!me.data) {
    return <Navigate to="/connexion?suite=/compte" replace />
  }

  return (
    <Place back="à ton compte">
    <main className={styles.page}>
      <PageTitle>Mon compte</PageTitle>
      <h1 className="paper-tag page-heading">Mon compte</h1>
      <div className={styles.columns}>
        {/* À gauche, ce qu'on joue ; à droite, le compte lui-même. Sur téléphone, l'un sous l'autre. */}
        <div className={styles.column}>
          <MyCharacters />
          {/* Les histoires, l'équipe, les personnages ignorés : après la confirmation de l'adresse (#200). */}
          {me.data.verified && <MyStories />}
          {/* Ceux que je suis, ce que je garde (#136) : privés, comme les ignorés. */}
          {me.data.verified && <FollowedList />}
          {me.data.verified && <KeptList />}
          <MyDecisions />
        </div>
        <div className={styles.column}>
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
          <MyData />
          {me.data.verified && <IgnoredList />}
          {/* Repliés : on y vient rarement, et la page ne finit plus sur deux grands formulaires. */}
          <AccountSection title="Sécurité" seed="compte-securite">
            <Disclosure label="Changer de mot de passe">
              <ChangePasswordForm />
            </Disclosure>
            <Disclosure label="Supprimer mon compte">
              <DeleteAccountForm onDeleted={leave} />
            </Disclosure>
          </AccountSection>
        </div>
      </div>
    </main>
    </Place>
  )
}

export default AccountPage
