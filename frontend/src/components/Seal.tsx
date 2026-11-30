import { type ReactNode, useId, useMemo } from 'react'
import { coulee, emblemUrl, matrix, sealOf, type SealOwner, shade, TEAM_LETTER, WAXES } from '../lib/seal'
import styles from './Seal.module.css'

type Size = 'sm' | 'md' | 'lg' | 'xl'

/** La largeur à l'écran, en pixels : les traits fins et le relief en dépendent. Les mêmes que dans Seal.module.css. */
const PIXELS: Record<Size, number> = { sm: 28, md: 44, lg: 64, xl: 144 }

/**
 * Le sceau de l'équipe (#171) : rond, cerclé de laiton, le « t » du logo rehaussé d'or, dans une cire noire
 * qui n'est pas dans la palette des joueurs. Aucun joueur ne peut l'avoir.
 */
const TEAM: SealOwner = { name: "L'équipe de tRoolPlay", seal_wax: null, seal_form: 'ronde', seal_emblem: null }
const TEAM_WAX = '#2b2826'

type Props = { size?: Size } & ({ character: SealOwner; team?: never } | { team: true; character?: never })

/**
 * Un sceau pressé dans la cire (#93) : la coulée vient du nom, la matrice de la forme, et le motif
 * (l'initiale, un emblème, ou le « t » de l'équipe) est creusé dans la cire. Dessiné en 200 unités, de -100 à 100.
 */
function Seal({ character, team, size = 'sm' }: Props) {
  const id = useId()
  const owner = team ? TEAM : character
  const { wax, form, emblem } = sealOf(owner)
  const edge = useMemo(() => coulee(owner.name, 86), [owner.name])
  const color = team ? TEAM_WAX : WAXES[wax].color
  const small = size === 'sm' || size === 'md'
  // Une unité vaut moins d'un pixel : traits et relief se comptent en pixels pour rester visibles.
  const unit = 200 / PIXELS[size]
  const line = Math.max(1.4, 1.1 * unit)
  const lift = 0.9 * unit
  // En tout petit, le motif prend toute la cire : un cadre lui volerait la place. Ailleurs, la matrice
  // reste assez petite pour ne jamais sortir de la coulée, même là où elle se creuse le plus.
  const framed = size !== 'sm' && !team
  const span = small ? 62 : 66
  const outline = matrix(form, span)
  const side = framed ? span * (form === 'losange' ? 1.05 : 1.25) : 118
  const top = -side / 2 - (framed && form === 'ecu' ? 4 : 0)

  let motif: ReactNode
  if (team) motif = <path d={TEAM_LETTER} fill="#fff" transform={`scale(${small ? 1.15 : 1}) translate(-49 -51)`} />
  else if (emblem) motif = <image href={emblemUrl(emblem)} x={-side / 2} y={top} width={side} height={side} />
  else
    motif = (
      <text className={styles.letter} fill="#fff" fontSize={side * 0.96} y={framed && form === 'ecu' ? -4 : 0}>
        {owner.name.charAt(0)}
      </text>
    )

  return (
    <svg className={`${styles.seal} ${styles[size]}`} viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}cire`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor={shade(color, 0.22)} />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={shade(color, -0.38)} />
        </radialGradient>
        <mask id={`${id}motif`}>{motif}</mask>
      </defs>
      <path d={edge} fill={`url(#${id}cire)`} />
      <path d={edge} fill="none" stroke="rgba(255, 255, 255, 0.18)" strokeWidth={line} transform="scale(0.97)" />
      {framed && (
        // La matrice : un creux, éclairé par en bas, ombré par en haut.
        <>
          <path d={outline} fill="rgba(0, 0, 0, 0.1)" />
          <path d={outline} fill="none" stroke="rgba(255, 235, 200, 0.35)" strokeWidth={line} transform={`translate(0 ${lift})`} />
          <path d={outline} fill="none" stroke="rgba(0, 0, 0, 0.5)" strokeWidth={line} />
        </>
      )}
      {team && (
        // L'anneau de laiton, que seule l'équipe porte.
        <>
          <circle r={small ? 72 : 70} fill="none" stroke="#d9b064" strokeWidth={small ? 9 : 6} />
          <circle r={small ? 72 : 70} fill="none" stroke="rgba(0, 0, 0, 0.35)" strokeWidth={line} transform={`translate(0 ${-0.6 * lift})`} />
        </>
      )}
      {/* Le motif pressé : un reflet clair en bas, une ombre en haut, puis le creux lui-même. Celui de
          l'équipe est rehaussé d'or, comme son anneau : un creux sombre se perdrait dans la cire Encre. */}
      {(team
        ? [
            { dy: lift, fill: 'rgba(0, 0, 0, 0.6)' },
            { dy: 0, fill: '#d9b064' },
          ]
        : [
            { dy: 1.2 * lift, fill: 'rgba(255, 235, 200, 0.5)' },
            { dy: -0.9 * lift, fill: 'rgba(0, 0, 0, 0.6)' },
            { dy: 0, fill: small ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.28)' },
          ]
      ).map((layer) => (
        <rect
          key={layer.fill}
          x={-100}
          y={-100}
          width={200}
          height={200}
          fill={layer.fill}
          mask={`url(#${id}motif)`}
          transform={`translate(0 ${layer.dy})`}
        />
      ))}
    </svg>
  )
}

export default Seal
