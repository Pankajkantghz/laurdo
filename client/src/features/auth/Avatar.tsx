import { twMerge } from "tailwind-merge";

export const avatarOptions = Array.from({ length: 10 }, (_, index) => ({
  label: `${index < 5 ? "Male" : "Female"} ${index % 5 + 1}`,
  colour: ["#f5c9b7", "#c9d8f7", "#c5e1d4", "#ddcef0", "#f2daac"][index % 5],
}));
export const avatarColorClasses = [
  "!bg-[#f5c9b7]", "!bg-[#c9d8f7]", "!bg-[#c5e1d4]", "!bg-[#ddcef0]", "!bg-[#f2daac]",
  "!bg-[#f5c9b7]", "!bg-[#c9d8f7]", "!bg-[#c5e1d4]", "!bg-[#ddcef0]", "!bg-[#f2daac]",
];
export const avatarId = (index: number) => `AVATAR_${String(index + 1).padStart(2, "0")}`;
export const getAvatarIndex = (id?: string) => {
  const index = Number(id?.slice(-2) ?? 1) - 1;
  return Number.isInteger(index) && index >= 0 && index < avatarOptions.length ? index : 0;
};
export const getAvatar = (id?: string) => avatarOptions[getAvatarIndex(id)];

const avatarPositions = [
  "bg-[position:0%_0%]", "bg-[position:25%_0%]", "bg-[position:50%_0%]", "bg-[position:75%_0%]", "bg-[position:100%_0%]",
  "bg-[position:0%_100%]", "bg-[position:25%_100%]", "bg-[position:50%_100%]", "bg-[position:75%_100%]", "bg-[position:100%_100%]",
];

export const Avatar = ({ id, className = "" }: { id?: string; className?: string }) => {
  const index = getAvatarIndex(id);
  return <span role="img" aria-label={`${avatarOptions[index].label} anime avatar`} className={twMerge(`inline-flex h-full w-full shrink-0 items-center justify-center rounded-full bg-soft bg-[url('/images/anime-avatars.png')] bg-no-repeat bg-size-[500%_200%] text-[#293340] [&>svg]:h-[52%] [&>svg]:w-[52%] [&>svg]:stroke-[1.9px] ${avatarPositions[index]}`, className)} />;
};
