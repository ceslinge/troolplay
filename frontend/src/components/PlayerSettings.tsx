import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link } from 'react-router'
import { type Me, updatePlayer } from '../api/accounts'
import { ApiError } from '../api/client'
import { playerPath } from '../api/players'
import AccountSection from './AccountSection'
import Button from './Button'
import Field from './Field'
import styles from './PlayerSettings.module.css'

/**
 * Montrer ses personnages ensemble (#201), au choix : décoché par défaut, le lien entre le
 * compte et ses personnages reste caché. Coché, une page à son pseudo les montre, sauf ceux
 * qu'on garde à part depuis leur fiche.
 */
function PlayerSettings({ me }: { me: Me }) {
  const queryClient = useQueryClient()
  const [together, setTogether] = useState(me.show_together)
  const [pseudo, setPseudo] = useState(me.pseudo ?? '')
  const save = useMutation({
    mutationFn: () => updatePlayer({ show_together: together, ...(pseudo.trim() ? { pseudo: pseudo.trim() } : {}) }),
    onSuccess: () => queryClient.invalidateQueries(),
  })
  const error = save.error instanceof ApiError ? save.error : null
  const changed = together !== me.show_together || pseudo.trim() !== (me.pseudo ?? '')

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <AccountSection title="Mes personnages ensemble" seed="compte-joueur" id="joueur">
      <form className={styles.form} onSubmit={submit} noValidate>
        <p className="hint">
          Par défaut, personne ne sait quels personnages sont à toi. Si tu le veux, une page à ton pseudo les montre
          ensemble, et chaque fiche dit « Du même joueur ». Tu peux en garder un à part depuis sa fiche.
        </p>
        <label className={styles.check}>
          <input type="checkbox" checked={together} onChange={(event) => setTogether(event.target.checked)} />
          Montrer mes personnages ensemble
        </label>
        {(together || me.pseudo) && (
          <Field
            label="Ton pseudo de joueur"
            name="pseudo"
            value={pseudo}
            onChange={setPseudo}
            maxLength={30}
            hint="Unique sur le site. Des lettres, des chiffres, des espaces, et . ' - _"
            error={error?.fields.pseudo}
          />
        )}
        {error && !error.fields.pseudo && <p className={styles.error}>{error.message}</p>}
        <div className={styles.actions}>
          <Button type="submit" variant="secondary" busy={save.isPending} disabled={!changed}>
            Enregistrer
          </Button>
          {me.show_together && me.pseudo && <Link to={playerPath(me.pseudo)}>Voir ma page de joueur</Link>}
        </div>
      </form>
    </AccountSection>
  )
}

export default PlayerSettings
