import { LaurdoMark } from "./LaurdoMark";
import { Link } from "react-router-dom";

export const Footer = ({ className = "" }: { className?: string }) => (
  <footer className={`shrink-0 border-t border-line bg-surface py-7 text-xs text-muted max-md:hidden max-lg:py-6 ${className}`}>
    <div className="mx-auto flex w-full min-w-0 max-w-full min-[1400px]:max-w-7xl items-end justify-between gap-6 px-6 min-[1400px]:px-7 lg:max-[1279px]:px-5 max-lg:flex-col max-lg:items-start max-lg:gap-3">
      <div><span className="inline-flex items-center gap-2 text-2xl font-extrabold tracking-[-.075em] text-accent"><LaurdoMark /> laurdo</span><p className="mt-2 leading-[1.7]">Workouts, running, and nutrition.<br />Together in one place.</p></div>
      <div className="text-right max-lg:text-left"><Link className="mb-2 inline-block hover:text-ink hover:underline" to="/media-credits">Exercise media credits</Link><p>© {new Date().getFullYear()} Laurdo. All rights reserved.</p></div>
    </div>
  </footer>
);
