import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useId, useState } from 'react'
import { ApiError } from '../api/client'
import { DETAILS_MAX, type ReportIn, type ReportReason, sendReport } from '../api/reports'
import { useMember } from '../lib/useMe'
import FormActions from './FormActions'
import Notice from './Notice'
import styles from './ReportButton.module.css'
import Field from './Field'

// Dans l'ordre de la charte de modération : du hors-sujet au plus grave.
const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'off_topic', label: 'Hors sujet : monde réel, politique, religion réelle' },
  { value: 'disrespect', label: 'Manque de respect, attaque contre un joueur' },
  { value: 'impersonation', label: "Se fait passer pour quelqu'un, ou recopie un texte" },
  { value: 'spam', label: 'Publicité, spam, vente de kamas ou de comptes' },
  { value: 'hate', label: 'Propos haineux ou discriminatoires' },
  { value: 'personal_info', label: "Informations personnelles sur quelqu'un" },
  { value: 'explicit', label: 'Contenu sexuel explicite' },
  { value: 'illegal', label: 'Menaces, contenu illégal' },
  { value: 'other', label: 'Autre chose' },
]

// Ce qu'on signale, dans le titre du formulaire.
const WHAT: Record<ReportIn['target'], string> = { character: 'ce personnage', story: 'cette histoire', player: 'ce pseudo' }

type Props = {
  target: ReportIn['target']
  /** Une fiche ou une histoire, par son numéro ; un joueur, par son pseudo (#201). */
  targetId?: number
  pseudo?: string
  /** Le contenu est-il le mien ? On ne signale pas le sien. */
  mine: boolean
}

/** Un lien discret qui ouvre un petit formulaire : choisir un motif, préciser si besoin, envoyer. */
function ReportButton({ target, targetId, pseudo, mine }: Props) {
  const member = useMember()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')
  const send = useMutation({ mutationFn: sendReport })
  const error = send.error instanceof ApiError ? send.error : null

  if (!member || mine) return null

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!reason) return
    send.mutate({ target, target_id: targetId, target_pseudo: pseudo, reason, details: details.trim() || undefined })
  }

  if (send.isSuccess) {
    return (
      <Notice tone="success">
        <p>{send.data.detail}</p>
      </Notice>
    )
  }

  if (!open) {
    return (
      <button type="button" className={`action-link ${styles.open}`} onClick={() => setOpen(true)}>
        Signaler
      </button>
    )
  }

  const needsDetails = reason === 'other' && !details.trim()

  return (
    <form className={styles.panel} onSubmit={submit} aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} className={styles.title}>
        Signaler {WHAT[target]}
      </h2>
      <p className="hint">
        L'équipe regarde chaque signalement, d'après la{' '}
        <a href="/moderation" target="_blank" rel="noreferrer">
          charte de modération
        </a>
        . La personne signalée ne saura pas que c'est toi : seule l'équipe le voit.
      </p>
      {error && (
        <Notice tone="error">
          <p>{error.status === 422 ? (Object.values(error.fields)[0] ?? error.message) : error.message}</p>
        </Notice>
      )}
      <fieldset className={styles.reasons}>
        <legend className={styles.legend}>Ce qui pose problème</legend>
        {REASONS.map((r) => (
          <label key={r.value} className={styles.reason}>
            <input type="radio" name={`${id}-motif`} value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} />
            <span>{r.label}</span>
          </label>
        ))}
      </fieldset>
      <Field
        label={reason === 'other' ? 'En quelques mots' : 'Préciser, si tu veux'}
        name="details"
        value={details}
        onChange={setDetails}
        rows={3}
        maxLength={DETAILS_MAX}
      />
      <FormActions confirm="Envoyer le signalement" onCancel={() => setOpen(false)} busy={send.isPending} disabled={!reason || needsDetails} />
    </form>
  )
}

export default ReportButton
