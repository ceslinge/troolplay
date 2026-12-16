import { type RefObject, useEffect } from 'react'

/**
 * La hauteur de l'en-tête collé en haut (#214), publiée en --entete : ce qui se colle aussi en
 * haut se place dessous, et un lien vers une section s'arrête juste sous lui. Elle change quand
 * le menu passe sur deux lignes, ou qu'on se connecte : on la suit.
 */
export function useHeaderHeight(header: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = header.current
    if (!el) return
    const root = document.documentElement
    const publish = () => root.style.setProperty('--entete', `${el.offsetHeight}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => observer.disconnect()
  }, [header])
}
