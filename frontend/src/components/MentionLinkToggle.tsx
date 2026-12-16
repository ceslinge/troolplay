import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setAuthorBlocked, setMentionLink } from '../api/stories'
import { quoted } from '../lib/text'
import { useToast } from '../lib/toast'

/** Une histoire ou une trace qui cite un de mes personnages. */
type Citing = {
  id: number
  title?: string | null
  link_removed: boolean
  author_blocked: boolean
  character: { id: number; name: string } | null
}

/**
 * Sur la fiche d'un de mes personnages, là où on le cite : retirer le lien de cette histoire ou
 * de cette trace, ou d'office tous ceux de son auteur, présents et à venir. Tout se rétablit ;
 * l'auteur n'en sait rien. Seul ce personnage-là est concerné.
 */
function MentionLinkToggle({ citing, character }: { citing: Citing; character: { id: number; name: string } }) {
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
  // Plusieurs cartes, les mêmes boutons : le lecteur d'écran sait lesquels.
  const where = citing.title ? ` dans ${quoted(citing.title)}` : ''

  if (citing.author_blocked && author) {
    return (
      <>
        <span className="hint">Liens de {author.name} retirés d'office.</span>
        <button type="button" className="action-link" disabled={busy} onClick={() => all.mutate()}>
          Rétablir ses liens
          <span className="visually-hidden"> vers {character.name}</span>
        </button>
      </>
    )
  }
  return (
    <>
      {citing.link_removed && <span className="hint">Lien retiré : ton personnage n'y est plus qu'un nom.</span>}
      <button type="button" className="action-link" disabled={busy} onClick={() => link.mutate()}>
        {citing.link_removed ? 'Rétablir le lien' : 'Retirer le lien'}
        <span className="visually-hidden">
          {' '}
          vers {character.name}
          {where}
        </span>
      </button>
      {author && author.id !== character.id && (
        <button type="button" className="action-link" disabled={busy} onClick={() => all.mutate()}>
          Retirer tous les liens de {author.name}
        </button>
      )}
    </>
  )
}

export default MentionLinkToggle
