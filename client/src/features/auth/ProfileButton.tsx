import { Link } from "react-router-dom";
import { notify } from "../../lib/notifications";
import { Pencil, Save, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { twMerge } from "tailwind-merge";
import { useApi } from "../../lib/api-context";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Field, SelectField } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";

import { Avatar, avatarColorClasses, avatarOptions, avatarId, getAvatarIndex } from "./Avatar";

export const ProfileButton = ({ onNavigate, showLabel = false, className = "" }: { onNavigate?: () => void; showLabel?: boolean; className?: string }) => {
  const { api, user, setSession, logout } = useApi();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("AVATAR_01");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [weeks, setWeeks] = useState("13");
  const [targetWeight, setTargetWeight] = useState("");
  const [age, setAge] = useState("");
  const [goal, setGoal] = useState("MAINTAIN");
  const [sex, setSex] = useState("");
  const [activity, setActivity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (targetWeight && !weight) { setError("Add your current weight to start a weight goal."); return; }
    setSaving(true); setError(null);
    try {
      const result = await api.request<{ data: { id: string; name: string; email: string; avatarId: string; heightCm: number | null; weightKg: number | null; targetWeightKg: number | null; goalStartWeightKg: number | null; weightGoalDate: string | null; goalDurationDays: number; goalStartedAt: string | null; age: number | null; nutritionGoal: string | null; nutritionSex: string | null; activityLevel: string | null } }>("/auth/me", { method: "PATCH", body: JSON.stringify({ name: name.trim(), goalDurationDays: !user?.targetWeightKg || Number(weeks) !== Math.round((user?.goalDurationDays ?? 90) / 7) ? Number(weeks) * 7 : undefined, targetWeightKg: targetWeight ? Number(targetWeight) : null, avatarId: avatar, age: age ? Number(age) : null, nutritionGoal: goal, nutritionSex: sex || null, activityLevel: activity || null, heightCm: height ? Number(height) : null, weightKg: weight ? Number(weight) : null }) });
      setSession(result.data);
      setOpen(false);
      notify.success("Profile updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save profile"); }
    finally { setSaving(false); }
  };
  return <><button type="button" className={showLabel ? twMerge("profile-edit-button inline-flex min-h-11 items-center justify-center gap-1.75 rounded-lg border border-line bg-transparent px-3 py-2 text-xs text-muted hover:bg-soft hover:text-ink [&>svg]:size-4 max-md:size-10 max-md:min-h-10 max-md:justify-center max-md:gap-0 max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:text-[0px] max-md:[&>svg]:size-4.5", className) : twMerge(`inline-grid size-11 shrink-0 place-items-center rounded-full border border-line bg-accent-soft p-0 text-[15px] font-[750] tracking-[-.03em] text-[#28303a] ${avatarColorClasses[getAvatarIndex(user?.avatarId)]}`, className)} aria-label={onNavigate ? "Open your profile" : "Edit your profile"} onClick={() => { if (onNavigate) { onNavigate(); return; } setWeeks(String(Math.round((user?.goalDurationDays ?? 91) / 7))); setTargetWeight(user?.targetWeightKg?.toString() ?? ""); setAge(user?.age?.toString() ?? ""); setGoal(user?.nutritionGoal ?? (user?.targetWeightKg && user.weightKg ? user.targetWeightKg > user.weightKg ? "GAIN" : user.targetWeightKg < user.weightKg ? "LOSE" : "MAINTAIN" : "MAINTAIN")); setSex(user?.nutritionSex ?? ""); setActivity(user?.activityLevel ?? ""); setHeight(user?.heightCm?.toString() ?? ""); setWeight(user?.weightKg?.toString() ?? ""); setName(user?.name ?? ""); setAvatar(user?.avatarId ?? "AVATAR_01"); setError(null); setOpen(true); }}>{showLabel ? <><Pencil size={16} aria-hidden="true" />Edit profile</> : <Avatar id={user?.avatarId} />}</button>
    <Dialog open={open} onOpenChange={setOpen} title="Edit profile" description="Update your details and goals." className="w-[min(100%,680px)] rounded-[18px] p-7 max-md:max-h-[calc(100dvh-24px)] max-md:p-5">
      <Link to="/welcome" onClick={() => setOpen(false)} className="mb-4 flex min-h-11 items-center justify-between rounded-xl border border-line px-3 text-sm text-accent">Training preferences<span aria-hidden="true">→</span></Link>
      <form className="[&_.themed-select_.label]:mb-2 [&_.themed-select_.label]:block" onSubmit={save}>
        <fieldset disabled={saving} className="flex min-w-0 flex-col gap-6 border-0 p-0 max-md:gap-5">
          <div className="sticky -top-5 z-10 -mx-5 flex items-center gap-3 border-b border-line bg-surface px-5 py-3 md:static md:mx-0 md:gap-4 md:bg-transparent md:p-0 md:pb-6"><span className="block size-16 shrink-0 max-md:size-12"><Avatar id={avatar} /></span><div className="min-w-0"><strong className="block text-base wrap-anywhere">{name.trim() || "Your profile"}</strong><p className="mt-1.25 text-xs text-muted wrap-anywhere">{user?.email}</p></div></div>
          <section className="profile-avatar-section"><h3 className="mb-3 text-[13px] font-[650]">Choose an avatar</h3><div className="grid grid-cols-5 gap-2 max-md:gap-1.25" role="group" aria-label="Choose an avatar">{avatarOptions.map(({ label }, index) => <button type="button" key={label} aria-label={label} aria-pressed={avatar === avatarId(index)} className="relative grid aspect-square min-h-0 w-full place-items-center rounded-xl border-2 border-transparent bg-transparent p-1.25 text-[27px] text-[#293340] aria-pressed:border-moss aria-pressed:bg-accent-soft aria-pressed:outline-2 aria-pressed:outline-surface aria-pressed:outline-offset-[-5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss" onClick={() => setAvatar(avatarId(index))}><Avatar id={avatarId(index)} /></button>)}</div></section>
          <section><h3 className="mb-3 text-[13px] font-[650]">Personal details</h3><Field label="Full name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="name" /></section>
          <section><h3 className="mb-3 text-[13px] font-[650]">Body measurements</h3><p className="my-[-4px_0_16px] text-xs leading-[1.6] text-muted">Optional. Used with the details below to estimate daily nutrition targets.</p><div className="grid grid-cols-2 gap-4 max-md:gap-2.5"><Field label="Height (cm)" type="number" inputMode="decimal" min="50" max="260" step="0.1" value={height} onChange={(event) => setHeight(event.target.value)} placeholder="e.g. 175" /><Field label="Weight (kg)" type="number" inputMode="decimal" min="20" max="400" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="e.g. 70" /></div></section>
          <section><h3 className="mb-3 text-[13px] font-[650]">Personal weight goal</h3><div className="grid grid-cols-2 gap-4 max-md:gap-2.5"><Field label="Target weight (kg)" type="number" inputMode="decimal" min="20" max="400" step="0.1" value={targetWeight} onChange={event => { setTargetWeight(event.target.value); if (event.target.value && weight) setGoal(Number(event.target.value) > Number(weight) ? "GAIN" : Number(event.target.value) < Number(weight) ? "LOSE" : "MAINTAIN"); }} placeholder="e.g. 80" /><Field label="Timeline (weeks)" type="number" min="1" max="104" step="1" value={weeks} onChange={event => setWeeks(event.target.value)} required={Boolean(targetWeight)} /></div>{targetWeight && weight && Number(weeks) > 0 && <p className="mt-3 text-xs leading-[1.6] text-muted">{weight} → {targetWeight} kg in {weeks} weeks · {Math.abs((Number(targetWeight) - Number(weight)) / Number(weeks)).toFixed(2)} kg/week planned.</p>}{targetWeight && weight && Number(weeks) > 0 && ((Number(targetWeight) - Number(weight)) / Number(weeks) > .5 || (Number(targetWeight) - Number(weight)) / Number(weeks) < -.9) && <p role="status" className="mt-3 text-xs leading-[1.6] text-muted">This is a fast planned change. Consider a longer timeline; automatic calorie adjustments will stay off until the goal is reviewed.</p>}<p className="mt-3 text-xs leading-[1.6] text-muted">Changing the target or timeline starts a new goal from your current weight. Updating only your current weight keeps your existing timeline. Leave target weight blank to remove the goal. Review nutrition suggestions separately before applying them.</p></section>
          <section><h3 className="mb-3 text-[13px] font-[650]">Nutrition preferences</h3><SelectField label="Nutrition goal" value={goal} onChange={setGoal} options={[{ value: "LOSE", label: "Lose weight" }, { value: "MAINTAIN", label: "Maintain weight" }, { value: "GAIN", label: "Gain weight" }]} /><div className="mt-4 grid grid-cols-2 gap-4 max-md:gap-2.5"><Field label="Age (years)" type="number" min="1" max="120" step="1" value={age} onChange={(event) => setAge(event.target.value)} placeholder="Your age" /><SelectField label="Sex used for calculation" value={sex} onChange={setSex} options={[{ value: "", label: "Prefer not to specify" }, { value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }]} /></div><SelectField className="mt-4" label="Typical daily activity" value={activity} onChange={setActivity} options={[{ value: "", label: "Choose activity level" }, { value: "INACTIVE", label: "Sedentary — mostly sitting" }, { value: "LOW_ACTIVE", label: "Lightly active — some walking and light activity" }, { value: "ACTIVE", label: "Moderately active — regular exercise and movement" }, { value: "VERY_ACTIVE", label: "Very active — strenuous daily activity" }, { value: "EXTREMELY_ACTIVE", label: "Extremely active — demanding work and training" }]} /><p className="mt-3 text-xs leading-[1.6] text-muted">Suggestions use your measurements and weight goal for adults 19+. You can set your own targets instead. Not designed for pregnancy or breastfeeding.</p></section>
        </fieldset>
        <Feedback error={error} />
        <div className="mt-6 flex justify-end gap-3 border-t border-line pt-5 max-md:mt-5 max-md:gap-2 max-md:pt-4"><Button className="min-w-28 max-md:min-w-0 max-md:flex-1" variant="outline" disabled={saving} type="button" onClick={() => setOpen(false)}>Cancel</Button><Button className="min-w-28 max-md:min-w-0 max-md:flex-1" disabled={saving} type="submit"><Save size={15} aria-hidden="true" />{saving ? "Saving…" : "Save changes"}</Button></div>
        <button className="mx-auto mt-4 inline-flex min-h-11 items-center justify-center gap-1.75 text-xs text-muted" disabled={saving} type="button" onClick={() => void logout()}><LogOut size={15} aria-hidden="true" />Sign out of your account</button>
      </form>
    </Dialog>
  </>;
};
