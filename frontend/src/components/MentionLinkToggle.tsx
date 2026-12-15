import { useMutation, useQueryClient } from '@tanstack/react-query'
import { setMentionLink, type StorySummary } from '../api/stories'
import { quoted } from '../lib/text'
import { useToast } from '../lib/toast'

/**
 * Sur la fiche d'un de mes personnages, dans « Cité dans » : retirer le lien vers lui, ou le
 * rétablir. Le nom reste dans l'histoire ; seul ce personnage-là est concerné.
 */
function MentionLinkToggle({ story, character }: { story: StorySummary; character: { id: number; name: string } }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const linked = !story.link_removed
  const toggle = useMutation({
    mutationFn: () => setMentionLink(story.id, character.id, !linked),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['stories'] })
      await queryClient.invalidateQueries({ queryKey: ['story', story.id] })
      toast.show(
        linked ? 'Lien retiré : le nom reste dans le texte, sans lien. Tu peux le rétablir ici.' : 'Lien rétabli.',
        'success',
      )
    },
    onError: (error) => toast.show(`Pas changé : ${error.message}`, 'error'),
  })

  return (
    <>
      {!linked && <span className="hint">Lien retiré : ton personnage n'y est plus qu'un nom.</span>}
      <button type="button" className="action-link" disabled={toggle.isPending} onClick={() => toggle.mutate()}>
        {linked ? 'Retirer le lien' : 'Rétablir le lien'}
        {/* Plusieurs cartes, un même bouton : le lecteur d'écran sait lequel. */}
        <span className="visually-hidden">
          {' '}
          vers {character.name} dans {quoted(story.title)}
        </span>
      </button>
    </>
  )
}

export default MentionLinkToggle
