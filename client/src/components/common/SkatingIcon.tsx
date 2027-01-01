export function SkatingIcon({ size = 20, className, strokeWidth = 1.75 }: { size?: number; className?: string; strokeWidth?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M4 14.5h13.5c1.7 0 2.5-1.1 2.5-2.7v-2c-2.7 0-4.4-.8-5.3-2.6L13 3H9v5.2c0 2-1.8 3.3-5 4.3v2Z" />
    <path d="M4 17h16M7 6h5M7 9h5" />
    <circle cx="7" cy="20" r="1.5" /><circle cx="12" cy="20" r="1.5" /><circle cx="17" cy="20" r="1.5" />
  </svg>;
}
