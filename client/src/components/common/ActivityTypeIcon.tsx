import "./activity-navigation.css";
import { Activity, Layers3, Bike, Dumbbell, Footprints, PersonStanding, Waves, Mountain, Sailboat } from "lucide-react";
export const ActivityTypeIcon = ({ type, size = 20 }: { type?: string; size?: number }) => {
  const Icon = type === "ALL" ? Layers3 : type === "RUN" ? Footprints : type === "CYCLING" ? Bike : type === "WALK" ? PersonStanding : type === "SWIMMING" ? Waves : type === "HIKING" ? Mountain : type === "ROWING" ? Sailboat : type === "YOGA" ? PersonStanding : type === "OTHER" ? Activity : Dumbbell;
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />;
};
