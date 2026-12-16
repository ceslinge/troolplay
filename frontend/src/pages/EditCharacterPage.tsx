import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { type Character, deleteCharacter, fetchCharacter, replaceHangouts, updateCharacter } from '../api/characters'
import { ApiError } from '../api/client'
import { fetchPlaces, fetchServers } from '../api/servers'
import Button from '../components/Button'
import buttons from '../components/Button.module.css'
import Field from '../components/Field'
import HangoutsEditor, { type HangoutDraft } from '../components/HangoutsEditor'
import Notice from '../components/Notice'
import Sheet from '../components/Sheet'
import { focusFirstError, useToast } from '../lib/toast'
import { useMe } from '../lib/useMe'
import { type Draft, formParts, fromCharacter, sealOfDraft, toUpdateRequest, withChange, FORM_GROUPS } from './characterForm'
import WithPreview from './WithPreview'
import PageTitle from '../components/PageTitle'
import styles from './CreateCharacterPage.module.css'
import { useNamesakes } from '../lib/useNamesakes'
import { ofName } from '../lib/text'

function toHangoutDrafts(character: Character): HangoutDraft[] {
  return character.hangouts.map((h) => ({
    area: h.area,
    x: String(h.x),
    y: String(h.y),
    label: h.label ?? '',
    habits: h.habits ?? '',
  }))
}

function EditForm({ character }: { character: Character }) {
  const servers = useQuery({ queryKey: ['servers'], queryFn: fetchServers })
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(() => fromCharacter(character))
  const [hangouts, setHangouts] = useState<HangoutDraft[]>(() => toHangoutDrafts(character))
  // La fiche telle qu'enregistrée : tant qu'on s'en écarte, les boutons restent à l'écran.
  const [initial] = useState(() => JSON.stringify([fromCharacter(character), toHangoutDrafts(character)]))
  const dirty = JSON.stringify([draft, hangouts]) !== initial
  const toast = useToast()

  const save = useMutation({
    // D'abord la fiche, puis ses lieux. Si l'un échoue, le formulaire garde tout : rien n'est perdu.
    mutationFn: async () => {
      // Un lieu sans zone ou sans coordonnées ne partirait pas comme on le croit : on prévient avant d'envoyer.
      const coordinate = /^-?\d+$/
      if (hangouts.some((h) => !h.area.trim() || !coordinate.test(h.x) || !coordinate.test(h.y))) {
        throw new ApiError(422, 'Un lieu est incomplet.', {
          hangouts: 'Chaque lieu a besoin de sa zone et de ses deux coordonnées.',
        })
      }
      const changes = toUpdateRequest(draft)
      // Le serveur ne part que s'il a changé : un serveur actuel fermé ne bloque pas la fiche.
      if (draft.server_id !== String(character.server?.id ?? '')) changes.server_id = Number(draft.server_id)
      await updateCharacter(character.id, changes)
      await replaceHangouts(
        character.id,
        hangouts.map((h) => ({
          area: h.area.trim(),
          x: Number(h.x),
          y: Number(h.y),
          label: h.label.trim() || null,
          habits: h.habits.trim() || null,
        })),
      )
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['character', String(character.id)] })
      await queryClient.invalidateQueries({ queryKey: ['characters'] })
      await queryClient.invalidateQueries({ queryKey: ['home'] })
      toast.show('Fiche enregistrée.', 'success')
      navigate(`/personnages/${character.id}`)
    },
    onError: (failure) => {
      // L'erreur s'affiche sous son champ, souvent loin du bouton : on prévient, puis on y amène.
      const onField = failure instanceof ApiError && Object.keys(failure.fields).length > 0
      toast.show(onField ? 'Pas enregistré : un champ est à corriger.' : `Pas enregistré : ${failure.message}`, 'error')
      if (onField) focusFirstError()
    },
  })
  const error = save.error instanceof ApiError ? save.error : null
  const errors = error?.fields ?? {}
  // Les erreurs des lieux arrivent sans champ du formulaire principal (409, ou un lieu invalide).
  const hangoutError =
    error && (error.status === 409 || 'hangouts' in errors || Object.keys(errors).some((f) => ['area', 'x', 'y', 'label', 'habits'].includes(f)))
      ? error.status === 409
        ? error.message
        : errors.hangouts ?? 'Un lieu est incomplet : il faut au moins sa zone et ses coordonnées.'
      : undefined

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => withChange(current, key, value, usable))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  // Un serveur fermé n'est plus dans la liste, mais la fiche qui y vit le garde.
  const usable = [...(servers.data ?? []), ...(character.server?.closed ? [character.server] : [])]
  const server = usable.find((s) => String(s.id) === draft.server_id)
  // Les lieux déjà épinglés sur le serveur choisi : la même requête que « Qui traîne ici ? », donc souvent déjà en mémoire.
  const places = useQuery({
    queryKey: ['places', Number(draft.server_id), undefined, undefined],
    queryFn: () => fetchPlaces(Number(draft.server_id), {}),
    enabled: draft.server_id !== '',
  })
  const known = (places.data ?? []).map((p) => ({ area: p.area, x: p.x, y: p.y, label: p.label, count: p.regulars.length }))
  // On peut déménager, mais seulement vers un serveur ouvert du même jeu (décision 29).
  const sameGame = usable.filter((s) => s.game === character.server?.game)
  // Sa propre fiche ne compte pas : on l'écarte de la recherche.
  const namesakes = useNamesakes(draft.server_id, draft.name, draft.ingame_name, sealOfDraft(draft), character.id)
  const parts = formParts({ draft, set, errors, servers: sameGame, server, mode: 'free', namesakes })
  const groups = FORM_GROUPS

  return (
    <WithPreview draft={draft} server={server} id={character.id}>
      <form onSubmit={submit} noValidate className={styles.stack}>
        {error && error.status !== 409 && !hangoutError && (
          <Notice tone="error">
            <p>{error.message}</p>
          </Notice>
        )}
        {groups.map((group, index) => (
          <Sheet key={group.title} seed={`edition-${group.title}`} as="section" contentClassName={styles.card}>
            <h2 className={styles.question}>{group.title}</h2>
            {index === 0 && (
              <p className={styles.hint}>
                Un transfert, une fusion, un serveur temporaire qui ferme ? Change de serveur ici : la fiche garde tout.
                On reste dans le même jeu.
              </p>
            )}
            <div className={styles.stack}>
              {group.fields.map((key) => (
                <div key={key}>{parts[key]}</div>
              ))}
            </div>
          </Sheet>
        ))}
        <Sheet seed="edition-lieux" as="section" contentClassName={styles.card}>
          <h2 className={styles.question}>Où le croiser</h2>
          <HangoutsEditor value={hangouts} onChange={setHangouts} error={hangoutError} known={known} />
        </Sheet>
        <div className={`${styles.nav} ${dirty ? 'save-bar' : ''}`}>
          {dirty && <p className={`hint ${styles.unsaved}`}>Modifications pas encore enregistrées</p>}
          <Link to={`/personnages/${character.id}`} className={`${buttons.button} ${buttons.secondary} ${buttons.onWood}`}>
            Annuler
          </Link>
          <Button type="submit" busy={save.isPending}>
            Enregistrer
          </Button>
        </div>
      </form>
    </WithPreview>
  )
}

/**
 * Le garder à part (#201) : quand son joueur montre ses personnages ensemble, celui-ci n'y
 * figure pas. Seulement pour qui a coché la case dans son compte ; ça s'enregistre aussitôt.
 */
function KeepApart({ character }: { character: Character }) {
  const me = useMe()
  const queryClient = useQueryClient()
  const toast = useToast()
  const save = useMutation({
    mutationFn: (apart: boolean) => updateCharacter(character.id, { apart }),
    onSuccess: async (_, apart) => {
      await queryClient.invalidateQueries({ queryKey: ['character'] })
      await queryClient.invalidateQueries({ queryKey: ['player'] })
      toast.show(apart ? `${character.name} reste à part de tes autres personnages.` : `${character.name} se montre avec tes autres personnages.`, 'success')
    },
    onError: (failure) => toast.show(`Pas changé : ${failure.message}`, 'error'),
  })
  if (!me.data?.show_together) return null
  const apart = save.isPending ? Boolean(save.variables) : Boolean(character.apart)

  return (
    <Sheet seed="edition-a-part" as="section" contentClassName={styles.card}>
      <h2 className={styles.question}>Avec tes autres personnages</h2>
      <label className={styles.apart}>
        <input type="checkbox" checked={apart} disabled={save.isPending} onChange={(event) => save.mutate(event.target.checked)} />
        Le garder à part : il ne figure pas sur ta page de joueur, et sa fiche ne dit pas « Du même joueur ».
      </label>
    </Sheet>
  )
}

/** Retirer un personnage du panneau, en deux temps pour éviter l'erreur. */
function DeleteCharacter({ character }: { character: Character }) {
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState('')
  const toast = useToast()
  // Taper le nom : on ne le fait pas par réflexe, et c'est moins pénible qu'un mot de passe.
  const confirmed = typed.trim() === character.name
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const remove = useMutation({
    mutationFn: () => deleteCharacter(character.id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ['character', String(character.id)] })
      await queryClient.invalidateQueries({ queryKey: ['characters'] })
      await queryClient.invalidateQueries({ queryKey: ['home'] })
      toast.show(`${character.name} a quitté le panneau.`, 'success')
      navigate('/compte')
    },
    onError: (failure) => toast.show(`Pas supprimé : ${failure.message}`, 'error'),
  })

  return (
    <Sheet seed="edition-suppression" variant="muted" as="section" contentClassName={styles.card}>
      <h2 className={styles.question}>Retirer {character.name} du panneau</h2>
      <p className={styles.hint}>La fiche et ses lieux disparaîtront pour de bon. Pour une simple pause, mieux vaut la mettre en retrait.</p>
      {remove.isError && (
        <Notice tone="error">
          <p>{remove.error.message}</p>
        </Notice>
      )}
      {confirming ? (
        <>
          <Field
            label={`Pour confirmer, tape son nom : ${character.name}`}
            name="confirm-name"
            value={typed}
            onChange={setTyped}
            autoComplete="off"
          />
          <div className={styles.nav}>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false)
                setTyped('')
              }}
            >
              Non, la garder
            </Button>
            <Button variant="danger" disabled={!confirmed} busy={remove.isPending} onClick={() => remove.mutate()}>
              Supprimer définitivement
            </Button>
          </div>
        </>
      ) : (
        <div>
          <Button variant="danger" onClick={() => setConfirming(true)}>
            Supprimer ce personnage
          </Button>
        </div>
      )}
    </Sheet>
  )
}

function EditCharacterPage() {
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['character', id, 'edition'], queryFn: () => fetchCharacter(id) })

  return (
    <main className={styles.page}>
      <PageTitle>{query.data ? `Modifier la fiche ${ofName(query.data.name)}` : 'Modifier la fiche'}</PageTitle>
      {/* Le nom enregistré, pas celui en cours de saisie : on sait toujours quelle fiche on modifie. */}
      <h1 className="paper-tag page-heading">{query.data ? `Modifier la fiche ${ofName(query.data.name)}` : 'Modifier la fiche'}</h1>
      {query.isPending ? null : query.isError ? (
        <Notice tone="error">
          <p>Le panneau est inaccessible pour l'instant. Réessaie dans un moment.</p>
        </Notice>
      ) : !query.data ? (
        <Notice tone="error">
          <p>Cette fiche n'existe pas, ou plus.</p>
        </Notice>
      ) : !query.data.is_mine ? (
        <Notice tone="error">
          <p>Seul son propriétaire peut modifier cette fiche.</p>
        </Notice>
      ) : (
        <>
          <EditForm character={query.data} />
          <KeepApart character={query.data} />
          <DeleteCharacter character={query.data} />
        </>
      )}
    </main>
  )
}

export default EditCharacterPage
