import { useQueryClient } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import type { Character } from '../api/characters'
import { createTrace } from '../api/traces'
import { useMember } from '../lib/useMe'
import { useToast } from '../lib/toast'
import ListHead, { type Heading } from './ListHead'
import Sheet from './Sheet'
import TraceForm from './TraceForm'
import TraceList from './TraceList'
import styles from './CharacterTraces.module.css'

/**
 * « Croisés en jeu » (#198), sur une fiche : les traces que ce personnage signe, et celles qui
 * le citent. Son propriétaire en note une nouvelle juste au-dessus.
 */
function CharacterTraces({ character, heading }: { character: Character; heading: Heading }) {
  const member = useMember()
  // Venu exprès pour écrire, depuis « Noter une trace » de l'accueil (#229).
  const { state } = useLocation()
  const write = (state as { write?: boolean } | null)?.write === true
  const queryClient = useQueryClient()
  const toast = useToast()

  if (member === undefined) return null
  // Les boutons pour se connecter sont juste au-dessus, sous « Ses histoires » : une ligne suffit.
  if (!member)
    return (
      <>
        <ListHead {...heading} />
        <p className={`paper-tag ${styles.note}`}>Les traces se lisent entre membres, comme les histoires.</p>
      </>
    )

  return (
    <TraceList
      heading={heading}
      intro={
        character.is_mine && (
          <Sheet seed={`trace-nouvelle-${character.id}`} contentClassName={styles.composer}>
            <TraceForm
              signer={character}
              focused={write}
              submitLabel="Noter"
              onSubmit={(body) => createTrace(character.id, body)}
              onDone={() => {
                void queryClient.invalidateQueries({ queryKey: ['traces'] })
                toast.show('Trace notée.', 'success')
              }}
            />
          </Sheet>
        )
      }
      filters={{ characterId: character.id }}
      first={5}
      more={10}
      empty="Pas encore de trace."
      citedAs={character.is_mine ? character : undefined}
    />
  )
}

export default CharacterTraces
