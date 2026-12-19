import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useFromHere } from '../lib/place'

/** Un lien vers une histoire, qui emporte la page d'où il part pour pouvoir y revenir (#229). */
function StoryLink({ id, className, children }: { id: number; className?: string; children: ReactNode }) {
  return (
    <Link to={`/histoires/${id}`} state={useFromHere()} className={className}>
      {children}
    </Link>
  )
}

export default StoryLink
