import { ignoreCharacter, ignorePlayer, unignoreCharacter, unignorePlayer } from '../api/ignores'
import { useToggle } from './useToggle'

/** Ignorer ou ne plus ignorer : ensuite, toutes les listes se rechargent sans lui, ou avec. */
export function useIgnore(id: number, name: string) {
  const { on, off } = useToggle(
    { run: () => ignoreCharacter(id), done: `${name} n'apparaît plus dans tes listes.` },
    { run: () => unignoreCharacter(id), done: `${name} revient dans tes listes.` },
  )
  return { ignore: on, unignore: off }
}

/** Un joueur entier (#241) : tous les personnages qu'il montre ensemble, et ceux à venir. */
export function useIgnorePlayer(pseudo: string) {
  const { on, off } = useToggle(
    { run: () => ignorePlayer(pseudo), done: `Les personnages de ${pseudo} n'apparaissent plus dans tes listes.` },
    { run: () => unignorePlayer(pseudo), done: `Les personnages de ${pseudo} reviennent dans tes listes.` },
  )
  return { ignore: on, unignore: off }
}
