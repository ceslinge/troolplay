import { useMutation } from '@tanstack/react-query'
import { resendVerification } from '../api/accounts'
import { useToast } from '../lib/toast'
import { useMe } from '../lib/useMe'
import Button from './Button'
import Notice from './Notice'
import styles from './ConfirmAddress.module.css'

/**
 * Tant que l'adresse n'est pas confirmée (#200), en haut de chaque page : ce qui attend, et le lien
 * à renvoyer. Rien pour un visiteur, un membre confirmé ou un compte suspendu.
 */
function ConfirmAddress() {
  const me = useMe()
  const toast = useToast()
  const resend = useMutation({
    mutationFn: () => resendVerification(me.data!.email),
    onSuccess: () => toast.show('Un nouveau lien vient de partir. Pense à regarder dans les indésirables.', 'success'),
    onError: (failure) => toast.show(failure.message, 'error'),
  })
  if (!me.data || me.data.verified || me.data.suspended) return null

  return (
    <div className={styles.banner}>
      <Notice>
        <p>
          <strong>Confirme ton adresse</strong> avec le lien envoyé à {me.data.email} : tes fiches apparaîtront alors sur le
          panneau, et les histoires s'ouvriront. Sans confirmation, le compte s'efface au bout de 7 jours.
        </p>
        <div>
          <Button variant="secondary" busy={resend.isPending} onClick={() => resend.mutate()}>
            Renvoyer le lien
          </Button>
        </div>
      </Notice>
    </div>
  )
}

export default ConfirmAddress
