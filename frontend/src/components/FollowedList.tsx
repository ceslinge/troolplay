import { useQuery } from '@tanstack/react-query'
import type { CharacterSummary } from '../api/characters'
import { type FollowedPlayer, fetchFollowed, fetchKept } from '../api/follows'
import { playerPath } from '../api/players'
import type { StorySummary } from '../api/stories'
import { useFollowCharacter, useFollowPlayer, useKeep } from '../lib/useFollow'
import AccountSection from './AccountSection'
import { AccountRow, AccountRows, CharacterRow } from './AccountRows'
import Icon from './Icon'
import { plural } from '../lib/text'
import Seal from './Seal'

function PlayerRow({ player }: { player: FollowedPlayer }) {
  const { unfollow } = useFollowPlayer(player.pseudo)
  return (
    <AccountRow
      lead={<Icon name="follow" />}
      to={playerPath(player.pseudo)}
      name={player.pseudo}
      detail={`joueur · ${plural(player.characters, 'personnage')}`}
      action="Ne plus suivre"
      busy={unfollow.isPending}
      onAction={() => unfollow.mutate()}
    />
  )
}

function FollowedCharacterRow({ character }: { character: CharacterSummary }) {
  const { unfollow } = useFollowCharacter(character.id, character.name)
  return (
    <CharacterRow character={character} action="Ne plus suivre" busy={unfollow.isPending} onAction={() => unfollow.mutate()} />
  )
}

/** Dans Mon compte (#136) : ceux que je suis, joueurs d'abord. Rien tant que je ne suis personne. */
export function FollowedList() {
  const followed = useQuery({ queryKey: ['followed'], queryFn: fetchFollowed })
  const { players = [], characters = [] } = followed.data ?? {}
  if (!players.length && !characters.length) return null
  return (
    <AccountSection title="Ceux que tu suis" seed="compte-suivis">
      <p className="hint">Leurs histoires passent en premier à l'accueil. Personne ne sait que tu les suis, pas même eux.</p>
      <AccountRows>
        {players.map((p) => (
          <PlayerRow key={p.pseudo} player={p} />
        ))}
        {characters.map((c) => (
          <FollowedCharacterRow key={c.id} character={c} />
        ))}
      </AccountRows>
    </AccountSection>
  )
}

function KeptRow({ story }: { story: StorySummary }) {
  const { unkeep } = useKeep(story.id)
  return (
    <AccountRow
      lead={story.character ? <Seal character={story.character} /> : <Icon name="bookmark" />}
      to={`/histoires/${story.id}`}
      name={story.title}
      detail={story.character && `de ${story.character.name}`}
      action="Retirer"
      busy={unkeep.isPending}
      onAction={() => unkeep.mutate()}
    />
  )
}

/** Dans Mon compte (#136) : les histoires gardées, pour les relire. Rien tant qu'il n'y en a pas. */
export function KeptList() {
  const kept = useQuery({ queryKey: ['kept'], queryFn: fetchKept })
  if (!kept.data?.length) return null
  return (
    <AccountSection title="Histoires gardées" seed="compte-gardees">
      <p className="hint">Tes marque-pages. Toi seul les vois.</p>
      <AccountRows>
        {kept.data.map((s) => (
          <KeptRow key={s.id} story={s} />
        ))}
      </AccountRows>
    </AccountSection>
  )
}
