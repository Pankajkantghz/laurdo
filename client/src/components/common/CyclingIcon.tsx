import type { SVGProps } from "react";

export const CyclingIcon = ({ size = 20, strokeWidth = 2, ...props }: SVGProps<SVGSVGElement> & { size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M12 17.5v-2.672a2 2 0 0 0-.586-1.414l-2.006-2.006a.5.5 0 0 1 .053-.754l3.116-2.337a1 1 0 0 1 .716.123l1.113 1.67a2 2 0 0 0 1.664.89H17" />
    <circle cx="16" cy="5" r="1" fill="currentColor" />
    <circle cx="18.5" cy="17.5" r="3.5" />
    <circle cx="5.5" cy="17.5" r="3.5" />
  </svg>;
