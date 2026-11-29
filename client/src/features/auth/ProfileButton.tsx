import { notify } from "../../lib/notifications";
import { Pencil, Save, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useApi } from "../../lib/api-context";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { Field, SelectField } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";

import { Avatar, avatarOptions, avatarId, getAvatar } from "./Avatar";

export const ProfileButton = ({ onNavigate, showLabel = false }: { onNavigate?: () => void; showLabel?: boolean }) => {
  const { api, user, setSession, logout } = useApi();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("AVATAR_01");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState("");
  const [activity, setActivity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(null);
    try {
      const result = await api.request<{ data: { id: string; name: string; email: string; avatarId: string; heightCm: number | null; weightKg: number | null; targetWeightKg: number | null; goalStartWeightKg: number | null; weightGoalDate: string | null; age: number | null; nutritionSex: string | null; activityLevel: string | null } }>("/auth/me", { method: "PATCH", body: JSON.stringify({ name: name.trim(), targetWeightKg: targetWeight ? Number(targetWeight) : null, avatarId: avatar, age: age ? Number(age) : null, nutritionSex: sex || null, activityLevel: activity || null, heightCm: height ? Number(height) : null, weightKg: weight ? Number(weight) : null }) });
      setSession(result.data);
      setOpen(false);
      notify.success("Profile updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save profile"); }
    finally { setSaving(false); }
  };
  return <><button type="button" className={showLabel ? "button button-outline profile-edit-button" : "profile-avatar profile-initials"} style={showLabel ? undefined : { background: getAvatar(user?.avatarId).colour }} aria-label={onNavigate ? "Open your profile" : "Edit your profile"} onClick={() => { if (onNavigate) { onNavigate(); return; } setTargetWeight(user?.targetWeightKg?.toString() ?? ""); setAge(user?.age?.toString() ?? ""); setSex(user?.nutritionSex ?? ""); setActivity(user?.activityLevel ?? ""); setHeight(user?.heightCm?.toString() ?? ""); setWeight(user?.weightKg?.toString() ?? ""); setName(user?.name ?? ""); setAvatar(user?.avatarId ?? "AVATAR_01"); setError(null); setOpen(true); }}>{showLabel ? <><Pencil size={16} aria-hidden="true" />Edit profile</> : <Avatar id={user?.avatarId} />}</button>
    <Dialog open={open} onOpenChange={setOpen} title="Edit profile" description="Update your details and goals." className="profile-editor-dialog">
      <form className="profile-editor" onSubmit={save}>
        <fieldset disabled={saving} className="profile-editor-fields">
          <div className="profile-editor-preview"><Avatar id={avatar} /><div><strong>{name.trim() || "Your profile"}</strong><p>{user?.email}</p></div></div>
          <section className="profile-avatar-section"><h3>Choose an avatar</h3><div className="anime-avatar-picker" role="group" aria-label="Choose an avatar">{avatarOptions.map(({ label }, index) => <button type="button" key={label} aria-label={label} aria-pressed={avatar === avatarId(index)} className="profile-avatar-choice" onClick={() => setAvatar(avatarId(index))}><Avatar id={avatarId(index)} /></button>)}</div></section>
          <section><h3>Personal details</h3><Field label="Full name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="name" /></section>
          <section><h3>Body measurements</h3><p className="profile-editor-hint">Optional. Used with the details below to estimate daily nutrition targets.</p><div className="profile-measurement-fields"><Field label="Height (cm)" type="number" inputMode="decimal" min="50" max="260" step="0.1" value={height} onChange={(event) => setHeight(event.target.value)} placeholder="e.g. 175" /><Field label="Weight (kg)" type="number" inputMode="decimal" min="20" max="400" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="e.g. 70" /></div></section>
          <section><h3>90-day weight goal</h3><Field label="Target weight (kg)" type="number" inputMode="decimal" min="20" max="400" step="0.1" value={targetWeight} onChange={(event) => setTargetWeight(event.target.value)} placeholder="e.g. 68" /><p className="profile-editor-hint mt-3">Your goal date is set 90 days from saving a new target. Updating your current weight keeps that date. Leave blank to remove the goal. Nutrition suggestions remain maintenance estimates.</p></section>
          <section><h3>Nutrition preferences</h3><div className="profile-measurement-fields"><Field label="Age (years)" type="number" min="1" max="120" step="1" value={age} onChange={(event) => setAge(event.target.value)} placeholder="Your age" /><SelectField label="Sex used for calculation" value={sex} onChange={setSex} options={[{ value: "", label: "Prefer not to specify" }, { value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }]} /></div><SelectField className="mt-4" label="Typical daily activity" value={activity} onChange={setActivity} options={[{ value: "", label: "Choose activity level" }, { value: "INACTIVE", label: "Inactive — mostly sitting" }, { value: "LOW_ACTIVE", label: "Low active — some walking and light activity" }, { value: "ACTIVE", label: "Active — regular exercise and movement" }, { value: "VERY_ACTIVE", label: "Very active — strenuous daily activity" }]} /><p className="profile-editor-hint mt-3">Suggestions are maintenance estimates for adults 19+. You can set your own targets instead. Not designed for pregnancy or breastfeeding.</p></section>
        </fieldset>
        <Feedback error={error} />
        <div className="profile-editor-actions"><Button variant="outline" disabled={saving} type="button" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} type="submit"><Save size={15} aria-hidden="true" />{saving ? "Saving…" : "Save changes"}</Button></div>
        <button className="profile-signout" disabled={saving} type="button" onClick={() => void logout()}><LogOut size={15} aria-hidden="true" />Sign out of your account</button>
      </form>
    </Dialog>
  </>;
};
