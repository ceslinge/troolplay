import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { checkVerification, refuseVerification, resendVerification, verifyEmail } from '../api/accounts'
import { ApiError } from '../api/client'
import AuthLayout from '../components/AuthLayout'
import Button from '../components/Button'
import Field from '../components/Field'
import Notice from '../components/Notice'
import { RESUME_SHEET } from '../lib/next'
import { hasPendingDraft } from './characterForm'
import styles from './AuthPages.module.css'
import { useMe } from '../lib/useMe'
import { useMyCharacters } from '../lib/activeCharacter'

/** Demande un nouveau lien de vérification. */
function ResendForm() {
  const [email, setEmail] = useState('')
  const resend = useMutation({ mutationFn: resendVerification })
  const error = resend.error instanceof ApiError ? resend.error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    resend.mutate(email)
  }

  if (resend.isSuccess) {
    return (
      <Notice tone="success">
        <p>{resend.data.detail}</p>
      </Notice>
    )
  }
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h1 className={styles.title}>Recevoir un nouveau lien</h1>
      {error && error.status !== 422 && (
        <Notice tone="error">
          <p>{error.message}</p>
        </Notice>
      )}
      <Field label="Adresse email" name="email" type="email" value={email} onChange={setEmail} autoComplete="email" required error={error?.fields.email} />
      <Button type="submit" busy={resend.isPending}>
        Envoyer le lien
      </Button>
    </form>
  )
}

/**
 * La vérification se fait d'un clic, pas à l'ouverture de la page :
 * certaines messageries ouvrent les liens toutes seules pour les inspecter,
 * et consommeraient le lien à la place de la personne.
 */
function VerifyPage() {
  const [params] = useSearchParams()
  const token = params.get('jeton')
  const me = useMe()
  const mine = useMyCharacters()
  const queryClient = useQueryClient()
  const verify = useMutation({
    mutationFn: verifyEmail,
    // Le bandeau « Confirme ton adresse » disparaît, les fiches apparaissent sur le panneau.
    onSuccess: () => queryClient.invalidateQueries(),
  })
  // Ce que le lien confirme, avant de confirmer : quelqu'un a pu s'inscrire avec cette adresse.
  const preview = useQuery({
    queryKey: ['verification', token],
    queryFn: () => checkVerification(token!),
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  })
  const refuse = useMutation({
    mutationFn: refuseVerification,
    onSuccess: () => queryClient.invalidateQueries(),
  })
  const shown = preview.data
  // Connecté à ce compte-là : c'est bien le sien, inutile de proposer « Ce n'est pas moi ».
  const theirs = Boolean(shown && me.data && me.data.email.toLowerCase() === shown.email.toLowerCase())

  return (
    <AuthLayout title="Confirmer ton adresse" seed="verification">
      {refuse.isSuccess ? (
        <div className={styles.form}>
          <h1 className={styles.title}>Ce n'était pas toi</h1>
          <Notice tone="success">
            <p>C'est noté : ce compte et ses fiches sont effacés. Personne n'utilise plus ton adresse ici.</p>
          </Notice>
          <Link to="/">Retour à l'accueil</Link>
        </div>
      ) : token && !verify.isError && !preview.isError && !refuse.isError ? (
        <div className={styles.form}>
          <h1 className={styles.title}>Confirmer ton adresse</h1>
          {verify.isSuccess ? (
            <>
              <Notice tone="success">
                <p>C'est fait, ton adresse est confirmée. Bienvenue sur le panneau !</p>
              </Notice>
              {me.data && mine?.length ? (
                // Déjà connecté depuis l'inscription (#200) : ses fiches sont maintenant visibles de tous.
                <Link to="/compte">Voir mes fiches, maintenant sur le panneau</Link>
              ) : me.data ? (
                <Link to="/personnages/nouveau">Présenter mon premier personnage</Link>
              ) : hasPendingDraft() ? (
                <>
                  <p className={styles.lead}>Ta fiche t'attend : connecte-toi pour l'épingler.</p>
                  <Link to={`/connexion?suite=${encodeURIComponent(RESUME_SHEET)}`}>Se connecter et épingler ma fiche</Link>
                </>
              ) : (
                <Link to="/connexion">Se connecter</Link>
              )}
            </>
          ) : (
            <>
              {shown && (
                <div className={styles.lead}>
                  <p>
                    Ce lien confirme l'adresse <strong>{shown.email}</strong>, pour un compte créé le{' '}
                    {new Date(shown.created_at).toLocaleDateString('fr-FR', { dateStyle: 'long' })} à{' '}
                    {new Date(shown.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    {shown.characters.length > 0 ? `, avec ${shown.characters.length > 1 ? 'les fiches' : 'la fiche'} ${shown.characters.join(', ')}.` : '.'}
                  </p>
                </div>
              )}
              <p className={styles.lead}>Un dernier clic, et ton compte est prêt.</p>
              <Button busy={verify.isPending} disabled={refuse.isPending} onClick={() => verify.mutate(token)}>
                Confirmer mon adresse
              </Button>
              {shown && !theirs && (
                <>
                  <p className={styles.lead}>Tu n'as pas créé ce compte ? Quelqu'un a utilisé ton adresse.</p>
                  <Button variant="secondary" busy={refuse.isPending} disabled={verify.isPending} onClick={() => refuse.mutate(token)}>
                    Ce n'est pas moi : effacer ce compte
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {(verify.isError || preview.isError || refuse.isError) && (
            <div className={styles.form}>
              <Notice tone="error">
                <p>
                  {refuse.error instanceof ApiError && refuse.error.status === 409
                    ? refuse.error.message
                    : "Ce lien n'est plus valable : il a déjà servi, ou il a expiré. Demande-en un nouveau."}
                </p>
              </Notice>
            </div>
          )}
          <ResendForm />
        </>
      )}
    </AuthLayout>
  )
}

export default VerifyPage
