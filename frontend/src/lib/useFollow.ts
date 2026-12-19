import { useQuery } from '@tanstack/react-query'
import {
  fetchMarks,
  followCharacter,
  followPlayer,
  keepStory,
  unfollowCharacter,
  unfollowPlayer,
  unkeepStory,
} from '../api/follows'
import { useMember } from './useMe'
import { useToggle } from './useToggle'

const NONE = new Set<number>()

/** Les personnages que je suis et les histoires que je garde, pour marquer les cartes. Rien pour un visiteur. */
export function useMarks() {
  const member = useMember()
  const marks = useQuery({ queryKey: ['marks'], queryFn: fetchMarks, enabled: Boolean(member), staleTime: 60_000 })
  return {
    characters: marks.data ? new Set(marks.data.characters) : NONE,
    stories: marks.data ? new Set(marks.data.stories) : NONE,
  }
}

export function useFollowCharacter(id: number, name: string) {
  const { on, off } = useToggle(
    { run: () => followCharacter(id), done: `Tu suis ${name} : ses histoires passent en premier.` },
    { run: () => unfollowCharacter(id), done: `Tu ne suis plus ${name}.` },
  )
  return { follow: on, unfollow: off }
}

export function useFollowPlayer(pseudo: string) {
  const { on, off } = useToggle(
    { run: () => followPlayer(pseudo), done: `Tu suis ${pseudo} : ses personnages passent en premier.` },
    { run: () => unfollowPlayer(pseudo), done: `Tu ne suis plus ${pseudo}.` },
  )
  return { follow: on, unfollow: off }
}

export function useKeep(id: number) {
  const { on, off } = useToggle(
    { run: () => keepStory(id), done: 'Histoire gardée : tu la retrouveras dans ton espace.' },
    { run: () => unkeepStory(id), done: "Tu ne gardes plus cette histoire." },
  )
  return { keep: on, unkeep: off }
}
