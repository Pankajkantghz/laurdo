import { RunningIcon } from "./RunningIcon";
import { Activity, Layers3, Bike, Dumbbell, PersonStanding, Waves, Mountain, Sailboat } from "lucide-react";
export const ActivityTypeIcon = ({ type, size = 20, className }: { type?: string; size?: number; className?: string }) => {
  const Icon = type === "ALL" ? Layers3 : type === "RUN" ? RunningIcon : type === "CYCLING" ? Bike : type === "WALK" ? PersonStanding : type === "SWIMMING" ? Waves : type === "HIKING" ? Mountain : type === "ROWING" ? Sailboat : type === "YOGA" ? PersonStanding : type === "OTHER" ? Activity : Dumbbell;
  return <Icon className={className} size={size} strokeWidth={1.75} aria-hidden="true" />;
};
