// Mark: a table split into a solid half (raw, stays home) and a hatched half
// (synthetic, what buyers see).
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <rect x="1.5" y="1.5" width="21" height="21" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <rect x="1.5" y="1.5" width="10.5" height="21" rx="1" fill="currentColor" />
      <path d="M14.5 6h5M14.5 10h5M14.5 14h5M14.5 18h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
