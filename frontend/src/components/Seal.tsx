import { useId, useMemo } from 'react'
import { coulee, matrix, sealOf, type SealOwner, shade, WAXES } from '../lib/seal'
import styles from './Seal.module.css'

type Size = 'sm' | 'md' | 'lg' | 'xl'

/** La largeur à l'écran, en pixels : les traits fins et le relief en dépendent. Les mêmes que dans Seal.module.css. */
const PIXELS: Record<Size, number> = { sm: 28, md: 44, lg: 64, xl: 144 }

type Props = {
  character: SealOwner
  size?: Size
}

/**
 * Le sceau d'un personnage, pressé dans la cire (#93) : la coulée vient du nom,
 * la matrice de la forme, l'initiale ressort en clair. Dessiné en 200 unités, de -100 à 100.
 */
function Seal({ character, size = 'sm' }: Props) {
  const id = useId()
  const { wax, form } = sealOf(character)
  const edge = useMemo(() => coulee(character.name, 86), [character.name])
  const color = WAXES[wax].color
  const small = size === 'sm' || size === 'md'
  // Une unité vaut moins d'un pixel : traits et relief se comptent en pixels pour rester visibles.
  const unit = 200 / PIXELS[size]
  const line = Math.max(1.4, 1.1 * unit)
  const lift = 0.9 * unit
  // En petit, la matrice prend plus de place pour que l'initiale reste lisible.
  const outline = matrix(form, small ? (form === 'ecu' ? 76 : 80) : 66)

  return (
    <svg className={`${styles.seal} ${styles[size]}`} viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}cire`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor={shade(color, 0.22)} />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor={shade(color, -0.38)} />
        </radialGradient>
      </defs>
      <path d={edge} fill={`url(#${id}cire)`} />
      <path d={edge} fill="none" stroke="rgba(255, 255, 255, 0.18)" strokeWidth={line} transform="scale(0.97)" />
      {/* La matrice : un creux, éclairé par en bas, ombré par en haut. */}
      <path d={outline} fill="rgba(0, 0, 0, 0.1)" />
      <path d={outline} fill="none" stroke="rgba(255, 235, 200, 0.35)" strokeWidth={line} transform={`translate(0 ${lift})`} />
      <path d={outline} fill="none" stroke="rgba(0, 0, 0, 0.5)" strokeWidth={line} />
      {/* L'initiale en relief clair : pressée, elle ne se lirait plus en petit. */}
      {[
        { y: lift, fill: 'rgba(0, 0, 0, 0.45)' },
        { y: 0, fill: '#f5e6d3' },
      ].map((layer) => (
        <text key={layer.fill} className={styles.letter} {...layer} fontSize={small ? 92 : 78}>
          {character.name.charAt(0)}
        </text>
      ))}
    </svg>
  )
}

export default Seal
