/** A linesman's flag, red and yellow on a pole: Offside's logo. `light` draws the pole white (on the pitch). */
export function Flag({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="14" y="6" width="4" height="54" rx="2" fill={light ? "#ffffff" : "#0f3320"} />
      <path d="M18 9h34v24H18z" fill="#f2b705" />
      <path d="M18 9h34L18 33z" fill="#d42a3c" />
    </svg>
  );
}
