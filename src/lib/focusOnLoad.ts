/**
 * For `autoFocus` on a button, so Enter or Space presses it straight away. Only with a mouse or trackpad: a phone has no
 * use for it, and Safari there draws the focus ring round the button as if it had been tapped.
 */
export function focusOnLoad(): boolean {
  return typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
}
