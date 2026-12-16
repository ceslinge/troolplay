import { useQueryClient } from '@tanstack/react-query'
import type { Character } from '../api/characters'
import { createTrace } from '../api/traces'
import { useMember } from '../lib/useMe'
import { useToast } from '../lib/toast'
import Sheet from './Sheet'
import TraceForm from './TraceForm'
import TraceList from './TraceList'
import styles from './CharacterTraces.module.css'

/**
 * « Croisés en jeu » (#198), sur une fiche : les traces que ce personnage signe, et celles qui
 * le citent. Son propriétaire en note une nouvelle juste au-dessus.
 */
function CharacterTraces({ character }: { character: Character }) {
  const member = useMember()
  const queryClient = useQueryClient()
  const toast = useToast()

  if (member === undefined) return null
  // Les boutons pour se connecter sont juste au-dessus, sous « Ses histoires » : une ligne suffit.
  if (!member) return <p className="tally">Les traces se lisent entre membres, comme les histoires.</p>

  return (
    <div className={styles.traces}>
      {character.is_mine && (
        <Sheet seed={`trace-nouvelle-${character.id}`} contentClassName={styles.composer}>
          <TraceForm
            signer={character}
            submitLabel="Noter"
            onSubmit={(body) => createTrace(character.id, body)}
            onDone={() => {
              void queryClient.invalidateQueries({ queryKey: ['traces'] })
              toast.show('Trace notée.', 'success')
            }}
          />
        </Sheet>
      )}
      <TraceList
        filters={{ characterId: character.id }}
        first={5}
        more={10}
        empty="Pas encore de trace."
        citedAs={character.is_mine ? character : undefined}
      />
    </div>
  )
}

export default CharacterTraces
