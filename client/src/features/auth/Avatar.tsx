export const avatarOptions = Array.from({ length: 10 }, (_, index) => ({
  label: `${index < 5 ? "Male" : "Female"} ${index % 5 + 1}`,
  colour: ["#f5c9b7", "#c9d8f7", "#c5e1d4", "#ddcef0", "#f2daac"][index % 5],
}));
export const avatarId = (index: number) => `AVATAR_${String(index + 1).padStart(2, "0")}`;
export const getAvatarIndex = (id?: string) => {
  const index = Number(id?.slice(-2) ?? 1) - 1;
  return Number.isInteger(index) && index >= 0 && index < avatarOptions.length ? index : 0;
};
export const getAvatar = (id?: string) => avatarOptions[getAvatarIndex(id)];

export const Avatar = ({ id, className = "" }: { id?: string; className?: string }) => {
  const index = getAvatarIndex(id);
  return <span role="img" aria-label={`${avatarOptions[index].label} anime avatar`} className={`user-icon-avatar anime-avatar ${className}`} style={{ backgroundImage: "url(/images/anime-avatars.png)", backgroundPosition: `${index % 5 * 25}% ${index < 5 ? 0 : 100}%` }} />;
};
