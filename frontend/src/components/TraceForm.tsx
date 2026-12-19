import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { ApiError } from '../api/client'
import { TRACE_MAX, type Trace } from '../api/traces'
import { ofName } from '../lib/text'
import Button from './Button'
import { useMentionPicker } from './MentionPicker'
import styles from './TraceForm.module.css'

type Props = {
  /** Celui qui signe : on cite ceux de son serveur, pas lui-même. */
  signer: { id: number; name: string; server: { id: number } | null }
  initial?: string
  submitLabel: string
  onSubmit: (body: string) => Promise<Trace>
  onDone: (trace: Trace) => void
  onCancel?: () => void
  /** Venu exprès pour écrire (« Noter une trace », #229) : le curseur attend dans le champ. */
  focused?: boolean
}

/** Noter une trace, ou la corriger : quelques lignes, @ pour citer ceux qu'on a croisés (#198). */
function TraceForm({ signer, initial = '', submitLabel, onSubmit, onDone, onCancel, focused = false }: Props) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const [body, setBody] = useState(initial)
  // Le curseur y attend ; l'ancre de la section se charge du défilement.
  useEffect(() => {
    if (focused) field.current?.focus({ preventScroll: true })
  }, [focused])
  const save = useMutation({
    mutationFn: () => onSubmit(body),
    onSuccess: (trace) => {
      setBody('')
      onDone(trace)
    },
  })
  const error = save.error instanceof ApiError ? save.error : null
  const mentions = useMentionPicker({
    field,
    serverId: signer.server?.id,
    exclude: signer.id,
    onInsert: (text, caret) => {
      setBody(text)
      requestAnimationFrame(() => field.current?.setSelectionRange(caret, caret))
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    if (body.trim()) save.mutate()
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <label htmlFor={id} className={styles.label}>
        Une trace {ofName(signer.name)}
      </label>
      <div className={styles.editor}>
        <textarea
          id={id}
          ref={field}
          className={styles.body}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => void mentions.onKeyDown(event)}
          {...mentions.fieldProps}
          maxLength={TRACE_MAX}
          rows={3}
          placeholder="Croisé @… à la bibliothèque. Elle m'a menti."
          aria-invalid={error?.fields.body ? true : undefined}
          aria-describedby={`${id}-aide`}
        />
        {mentions.list}
      </div>
      <p id={`${id}-aide`} className="hint">
        Un mot après une scène, @ pour citer ceux que tu as croisés. {body.length} / {TRACE_MAX}
      </p>
      {error && <p className={styles.error}>{error.fields.body ?? error.message}</p>}
      <div className={styles.actions}>
        {onCancel && (
          <button type="button" className="action-link" onClick={onCancel}>
            Annuler
          </button>
        )}
        <Button type="submit" busy={save.isPending} disabled={!body.trim()}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

export default TraceForm
