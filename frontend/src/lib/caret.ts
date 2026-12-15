// Ce qui décide où tombe une lettre dans un champ de texte : on le recopie sur un double invisible.
const COPIED = [
  'boxSizing', 'width', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'fontFamily', 'fontSize', 'fontWeight',
  'fontStyle', 'fontSizeAdjust', 'letterSpacing', 'lineHeight', 'textTransform', 'wordSpacing', 'tabSize',
] as const

/**
 * Où se trouve une position du texte dans un champ, en pixels depuis son coin haut gauche,
 * défilement compris : de quoi poser une liste juste sous le curseur. Un double invisible du
 * champ reçoit le texte jusque-là, puis une marque dont on lit la place.
 */
export function caretPosition(field: HTMLTextAreaElement, index: number): { top: number; left: number; height: number } {
  const mirror = document.createElement('div')
  const style = getComputedStyle(field)
  for (const property of COPIED) mirror.style[property] = style[property]
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    top: '0',
    left: '-9999px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    overflow: 'hidden',
  })
  mirror.textContent = field.value.slice(0, index)
  const mark = document.createElement('span')
  mark.textContent = '​'
  mirror.append(mark)
  document.body.append(mirror)
  const position = {
    top: mark.offsetTop - field.scrollTop,
    left: mark.offsetLeft - field.scrollLeft,
    height: parseFloat(style.lineHeight) || mark.offsetHeight,
  }
  mirror.remove()
  return position
}
