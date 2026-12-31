import { useLocation, useNavigate } from "react-router-dom";
import { pathOf } from "./routes";

export const activityDetailPath = (kind: "workout" | "run", id: string, edit = false) =>
  `/activities/${kind}/${encodeURIComponent(id)}${edit ? "?edit=1" : ""}`;

export function useOpenActivity() {
  const navigate = useNavigate();
  const location = useLocation();
  return (kind: "workout" | "run", id: string, edit = false) =>
    navigate(activityDetailPath(kind, id, edit), { state: { returnTo: pathOf(location) } });
}
