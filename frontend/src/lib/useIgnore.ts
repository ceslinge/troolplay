import { ignoreCharacter, unignoreCharacter } from '../api/characters'
import { useToggle } from './useToggle'

/** Ignorer ou ne plus ignorer : ensuite, toutes les listes se rechargent sans lui, ou avec. */
export function useIgnore(id: number, name: string) {
  const { on, off } = useToggle(
    { run: () => ignoreCharacter(id), done: `${name} n'apparaît plus dans tes listes.` },
    { run: () => unignoreCharacter(id), done: `${name} revient dans tes listes.` },
  )
  return { ignore: on, unignore: off }
}
