import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/client'
import { useToast } from './toast'

/** Ce qui a coincé, en une phrase : l'erreur d'un champ plutôt que « Certains champs sont à corriger ». */
function reason(error: Error): string {
  const field = error instanceof ApiError ? Object.values(error.fields)[0] : undefined
  return field ?? error.message
}

type Side = { run: () => Promise<void>; done: string }

/**
 * Un geste qui se défait : ignorer, suivre, garder… Après chacun, toutes les listes se rechargent
 * (sauf le compte lui-même), et un mot en bas de l'écran dit ce qui a changé.
 */
export function useToggle(on: Side, off: Side) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const side = ({ run, done }: Side) => ({
    mutationFn: run,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
      toast.show(done, 'success')
    },
    onError: (e: Error) => toast.show(`Pas fait : ${reason(e)}`, 'error'),
  })
  return { on: useMutation(side(on)), off: useMutation(side(off)) }
}
