/**
 * Citer un personnage dans une histoire (#130). Dans le texte, une mention s'écrit
 * @[Nérée](42) : le nom écrit, et le numéro de la fiche. Le même format que le serveur
 * (backend/stories/mentions.py).
 */
export const MENTION = /@\[([^[\]\n]{1,60})\]\((\d{1,9})\)/

/** Ce qu'on insère dans le texte en choisissant un personnage. */
export const mentionOf = (character: { id: number; name: string }) =>
  `@[${character.name.replace(/[[\]\n]/g, '').slice(0, 60)}](${character.id})`
