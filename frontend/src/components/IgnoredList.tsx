import { useQuery } from '@tanstack/react-query'
import type { CharacterSummary } from '../api/characters'
import { fetchIgnored } from '../api/ignores'
import { playerPath } from '../api/players'
import { useIgnore, useIgnorePlayer } from '../lib/useIgnore'
import AccountSection from './AccountSection'
import { AccountRow, AccountRows, CharacterRow } from './AccountRows'
import Icon from './Icon'

function PlayerRow({ pseudo }: { pseudo: string }) {
  const { unignore } = useIgnorePlayer(pseudo)
  return (
    <AccountRow
      lead={<Icon name="eye-off" />}
      to={playerPath(pseudo)}
      name={pseudo}
      detail="joueur · tous ses personnages montrés"
      action="Ne plus ignorer"
      busy={unignore.isPending}
      onAction={() => unignore.mutate()}
    />
  )
}

function CharacterIgnoredRow({ character }: { character: CharacterSummary }) {
  const { unignore } = useIgnore(character.id, character.name)
  return (
    <CharacterRow character={character} action="Ne plus ignorer" busy={unignore.isPending} onAction={() => unignore.mutate()} />
  )
}

/** Dans Mon espace : ceux que j'ignore, joueurs d'abord, pour revenir en arrière. Rien s'il n'y en a pas. */
function IgnoredList() {
  const ignored = useQuery({ queryKey: ['ignored'], queryFn: fetchIgnored })
  const { players = [], characters = [] } = ignored.data ?? {}
  if (!players.length && !characters.length) return null
  return (
    <AccountSection title="Ignorés" seed="compte-ignores">
      <p className="hint">Ils n'apparaissent plus dans tes listes. Personne d'autre ne le sait.</p>
      <AccountRows>
        {players.map((p) => (
          <PlayerRow key={p.pseudo} pseudo={p.pseudo} />
        ))}
        {characters.map((c) => (
          <CharacterIgnoredRow key={c.id} character={c} />
        ))}
      </AccountRows>
    </AccountSection>
  )
}

export default IgnoredList
