import { YogaIcon } from "./YogaIcon";
import { SwimmingIcon } from "./SwimmingIcon";
import { WalkIcon } from "./WalkIcon";
import { CyclingIcon } from "./CyclingIcon";
import { RunningIcon } from "./RunningIcon";
import { SkatingIcon } from "./SkatingIcon";
import { Activity, Layers3, Dumbbell, Mountain, Sailboat } from "lucide-react";
export const ActivityTypeIcon = ({ type, size = 20, className }: { type?: string; size?: number; className?: string }) => {
  const Icon = type === "ALL" ? Layers3 : type === "RUN" ? RunningIcon : type === "CYCLING" ? CyclingIcon : type === "WALK" ? WalkIcon : type === "SWIMMING" ? SwimmingIcon : type === "HIKING" ? Mountain : type === "SKATING" ? SkatingIcon : type === "ROWING" ? Sailboat : type === "YOGA" ? YogaIcon : type === "OTHER" ? Activity : Dumbbell;
  return <Icon className={className} size={size} strokeWidth={1.75} aria-hidden="true" />;
};
