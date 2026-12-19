import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setAuthorBlocked, setMentionLink } from '../api/stories'
import { quoted } from '../lib/text'
import { useToast } from '../lib/toast'
import MoreMenu, { type MoreItem } from './MoreMenu'

/** Une histoire ou une trace qui cite un de mes personnages. */
type Citing = {
  id: number
  title?: string | null
  link_removed: boolean
  author_blocked: boolean
  character: { id: number; name: string } | null
}

type Props = {
  citing: Citing
  character: { id: number; name: string }
  /** D'autres gestes rares à mettre dans le même menu, comme signaler. */
  extra?: (MoreItem | false | null)[]
}

/**
 * Sur la fiche d'un de mes personnages, là où on le cite : retirer le lien de cette histoire ou
 * de cette trace, ou d'office tous ceux de son auteur, présents et à venir. Tout se rétablit ;
 * l'auteur n'en sait rien. Seul ce personnage-là est concerné.
 */
function MentionActions({ citing, character, extra = [] }: Props) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const author = citing.character
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['stories'] })
    await queryClient.invalidateQueries({ queryKey: ['traces'] })
    await queryClient.invalidateQueries({ queryKey: ['story', citing.id] })
  }
  const link = useMutation({
    mutationFn: () => setMentionLink(citing.id, character.id, citing.link_removed),
    onSuccess: async () => {
      await refresh()
      toast.show(citing.link_removed ? 'Lien rétabli.' : 'Lien retiré : le nom reste dans le texte, sans lien. Tu peux le rétablir ici.', 'success')
    },
    onError: (error) => toast.show(`Pas changé : ${error.message}`, 'error'),
  })
  const all = useMutation({
    mutationFn: () => setAuthorBlocked(character.id, author!.id, !citing.author_blocked),
    onSuccess: async () => {
      await refresh()
      toast.show(
        citing.author_blocked
          ? `Les liens de ${author!.name} sont rétablis.`
          : `Plus aucun lien de ${author!.name} vers ${character.name}, maintenant comme plus tard. Tu peux tout rétablir ici.`,
        'success',
      )
    },
    onError: (error) => toast.show(`Pas changé : ${error.message}`, 'error'),
  })
  const busy = link.isPending || all.isPending
  // Plusieurs cartes, les mêmes gestes : le lecteur d'écran sait lesquels.
  const where = `vers ${character.name}${citing.title ? ` dans ${quoted(citing.title)}` : ''}`
  const blocked = citing.author_blocked && author

  const items: (MoreItem | false | null)[] = blocked
      ? [{ label: 'Rétablir ses liens', detail: `vers ${character.name}`, onSelect: () => busy || all.mutate() }]
      : [
          { label: citing.link_removed ? 'Rétablir le lien' : 'Retirer le lien', detail: where, onSelect: () => busy || link.mutate() },
          author && author.id !== character.id && { label: `Retirer tous les liens de ${author.name}`, onSelect: () => busy || all.mutate() },
        ]
  return (
    <>
      {/* L'état reste écrit sur la carte ; les gestes passent derrière « ⋯ » (#229). */}
      {blocked ? (
        <span className="hint">Liens de {author.name} retirés d'office.</span>
      ) : (
        citing.link_removed && <span className="hint">Lien retiré : ton personnage n'y est plus qu'un nom.</span>
      )}
      <MoreMenu label={`Plus d'actions ${where}`} items={[...items, ...extra]} />
    </>
  )
}

export default MentionActions
