export function LaurdoMark({ className = "size-8", home = false }: { className?: string; home?: boolean }) {
  return <img src={home ? "/laurdo-blue.svg" : "/favicon.svg?v=7"} alt="" aria-hidden="true" className={`inline-block shrink-0 ${className}`} />;
}
