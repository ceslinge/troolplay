import { useQuery } from '@tanstack/react-query'
import { type CharacterSummary, fetchIgnored } from '../api/characters'
import { useIgnore } from '../lib/useIgnore'
import AccountSection from './AccountSection'
import { AccountRows, CharacterRow } from './AccountRows'

function Row({ character }: { character: CharacterSummary }) {
  const { unignore } = useIgnore(character.id, character.name)
  return (
    <CharacterRow character={character} action="Ne plus ignorer" busy={unignore.isPending} onAction={() => unignore.mutate()} />
  )
}

/** Dans Mon compte : les personnages que j'ignore, pour revenir en arrière. Rien s'il n'y en a pas. */
function IgnoredList() {
  const ignored = useQuery({ queryKey: ['ignored'], queryFn: fetchIgnored })
  if (!ignored.data?.length) return null
  return (
    <AccountSection title="Personnages ignorés" seed="compte-ignores">
      <p className="hint">Ils n'apparaissent plus dans tes listes. Personne d'autre ne le sait.</p>
      <AccountRows>
        {ignored.data.map((c) => (
          <Row key={c.id} character={c} />
        ))}
      </AccountRows>
    </AccountSection>
  )
}

export default IgnoredList
