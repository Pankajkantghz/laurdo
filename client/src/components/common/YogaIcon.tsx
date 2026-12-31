import type { SVGProps } from "react";

export const YogaIcon = ({ size = 20, strokeWidth = 1.7, ...props }: SVGProps<SVGSVGElement> & { size?: number }) =>
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M12 18.5C8.8 15 8.2 8.8 12 3.5c3.8 5.3 3.2 11.5 0 15Z" />
    <path d="M12 18.5C7.5 18 4.5 14.5 4 9.8c4.6 1 7.3 4.4 8 8.7Z" />
    <path d="M12 18.5c4.5-.5 7.5-4 8-8.7-4.6 1-7.3 4.4-8 8.7Z" />
    <path d="M12 18.5c-3.8-2.6-7.4-2.7-11-.2 3.6 2.8 7.6 3 11 .2Z" />
    <path d="M12 18.5c3.8-2.6 7.4-2.7 11-.2-3.6 2.8-7.6 3-11 .2Z" />
    <path d="M7.3 11.3c-.2-1.6 0-3 .4-4.3.8.5 1.6 1.2 2.2 2M16.7 11.3c.2-1.6 0-3-.4-4.3-.8.5-1.6 1.2-2.2 2" />
    <path d="M6.3 16.3c-1.3-.7-2.6-1.8-3.6-3.2 1.2-.3 2.3-.3 3.4-.1M17.7 16.3c1.3-.7 2.6-1.8 3.6-3.2-1.2-.3-2.3-.3-3.4-.1" />
  </svg>;
