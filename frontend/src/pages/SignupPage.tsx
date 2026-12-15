import { Link, useNavigate } from 'react-router'
import AuthLayout, { type Welcome } from '../components/AuthLayout'
import SignupForm from '../components/SignupForm'
import { RESUME_SHEET } from '../lib/next'
import { useToast } from '../lib/toast'
import { hasPendingDraft } from './characterForm'
import styles from './AuthPages.module.css'

/** À côté du formulaire : ce qu'un compte permet. */
const WELCOME: Welcome = {
  kicker: 'Bienvenue à la taverne',
  line: 'Un compte, et tous tes personnages derrière.',
  points: [
    { icon: 'mask', text: 'Une fiche en deux minutes, sans compte pour commencer.' },
    { icon: 'quill', text: 'Écris tes scènes, même en trois lignes.' },
    { icon: 'eye', text: 'Vois qui joue quand tu joues.' },
    { icon: 'bubbles', text: 'Un panneau bienveillant, avec une charte claire.' },
  ],
}

function SignupPage() {
  const navigate = useNavigate()
  const toast = useToast()

  // Connecté tout de suite (#200) : on va épingler la fiche commencée, ou présenter la première.
  function signedUp() {
    toast.show('Bienvenue sur le panneau ! Confirme ton adresse quand tu peux : le lien est dans ta boîte mail.', 'success')
    navigate(hasPendingDraft() ? RESUME_SHEET : '/personnages/nouveau')
  }

  return (
    <AuthLayout title="Créer un compte" seed="inscription" welcome={WELCOME}>
      <SignupForm
        className={styles.form}
        onSignedUp={signedUp}
        before={<h1 className={styles.title}>Épingler ses personnages</h1>}
        after={
          <div className={styles.links}>
            <Link to={hasPendingDraft() ? `/connexion?suite=${encodeURIComponent(RESUME_SHEET)}` : '/connexion'}>
              Déjà un compte ? Se connecter
            </Link>
          </div>
        }
      />
    </AuthLayout>
  )
}

export default SignupPage
