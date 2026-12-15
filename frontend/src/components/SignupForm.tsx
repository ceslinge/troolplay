import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { signUp } from '../api/accounts'
import { ApiError } from '../api/client'
import Button from './Button'
import Field from './Field'
import Notice from './Notice'
import styles from './SignupForm.module.css'

type Props = {
  /** Une fois le compte créé, et connecté (#200). */
  onSignedUp: () => void
  className?: string
  /** Avant les champs : le titre de la page, ou de l'étape. */
  before?: ReactNode
  /** Après le bouton : « Déjà un compte ? ». */
  after?: ReactNode
  submitLabel?: string
}

/**
 * S'inscrire : une adresse, un mot de passe, les règles, 18 ans. On est connecté tout de suite,
 * l'adresse se confirme ensuite. Sert à la page d'inscription et à la dernière étape d'une fiche.
 */
function SignupForm({ onSignedUp, className, before, after, submitLabel = 'Créer mon compte' }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [acceptRules, setAcceptRules] = useState(false)
  const [ageConfirmed, setAgeConfirmed] = useState(false)
  const queryClient = useQueryClient()

  const signup = useMutation({
    mutationFn: signUp,
    onSuccess: async () => {
      // Connecté : tout ce qui a été chargé en visiteur peut changer.
      await queryClient.invalidateQueries()
      onSignedUp()
    },
  })
  const error = signup.error instanceof ApiError ? signup.error : null

  function submit(event: FormEvent) {
    event.preventDefault()
    signup.mutate({ email, password, accept_rules: acceptRules, age_confirmed: ageConfirmed })
  }

  return (
    <form className={`${styles.form} ${className ?? ''}`} onSubmit={submit} noValidate>
      {before}
      {error && error.status !== 422 && (
        <Notice tone="error">
          <p>{error.message}</p>
        </Notice>
      )}
      <Field label="Adresse email" name="email" type="email" value={email} onChange={setEmail} autoComplete="email" required error={error?.fields.email} />
      <Field
        label="Mot de passe"
        name="password"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        required
        hint="10 caractères au moins. Une phrase fait très bien l'affaire."
        error={error?.fields.password}
      />
      <div>
        <label className={styles.check}>
          <input type="checkbox" checked={acceptRules} onChange={(event) => setAcceptRules(event.target.checked)} />
          <span>
            J'ai lu et j'accepte les <Link to="/regles">règles d'usage</Link>. Ce qu'on garde de toi est expliqué dans la
            page <Link to="/confidentialite">confidentialité</Link>.
          </span>
        </label>
        {error?.fields.accept_rules && <span className={styles.error}>{error.fields.accept_rules}</span>}
      </div>
      <div>
        <label className={styles.check}>
          <input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} />
          <span>J'ai au moins 18 ans.</span>
        </label>
        {error?.fields.age_confirmed && <span className={styles.error}>{error.fields.age_confirmed}</span>}
      </div>
      <Button type="submit" busy={signup.isPending}>
        {submitLabel}
      </Button>
      {after}
    </form>
  )
}

export default SignupForm
