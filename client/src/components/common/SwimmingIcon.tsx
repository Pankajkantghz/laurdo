import type { SVGProps } from "react";

export const SwimmingIcon = ({ size = 20, strokeWidth = 2, ...props }: SVGProps<SVGSVGElement> & { size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="m11 10-4 5" />
    <path d="M2 15q2.5 2 5 0t5 0 5 0 5 0" />
    <path d="M2 20q2.5 2 5 0t5 0 5 0 5 0" />
    <path d="M6 4s.17 4.706 5 6c.978.262 2.092.617 2.745 1C16.315 12.507 17 15 17 15" />
    <circle cx="14.914" cy="6.414" r="1" fill="currentColor" />
  </svg>;
