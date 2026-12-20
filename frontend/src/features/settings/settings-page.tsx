import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Camera, Check, LockKeyhole, Palette, Save, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { ApiError } from "@/lib/api-client";
import type { User } from "@/features/auth/types";
import { settingsApi } from "./api";
import { useProfileImage } from "./use-profile-image";

type SettingsPageProps = { token: string; user: User; onUserUpdated: (user: User) => void; onSessionExpired: () => void };

export function SettingsPage({ token, user, onUserUpdated, onSessionExpired }: SettingsPageProps) {
  const [displayName, setDisplayName] = useState(user.display_name ?? "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const imagePreview = useMemo(() => selectedImage ? URL.createObjectURL(selectedImage) : null, [selectedImage]);
  const savedImageUrl = useProfileImage(token, user.avatar_url);

  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview); }, [imagePreview]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingProfile(true);
    try {
      const updatedUser = await settingsApi.updateProfile(token, displayName.trim());
      onUserUpdated(updatedUser);
      setDisplayName(updatedUser.display_name ?? "");
      toast.success("Profile details saved.");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { onSessionExpired(); return; }
      toast.error(error instanceof Error ? error.message : "Couldn't save profile details.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function uploadImage() {
    if (!selectedImage) return;
    setIsUploadingImage(true);
    try {
      const updatedUser = await settingsApi.uploadAvatar(token, selectedImage);
      onUserUpdated(updatedUser);
      setSelectedImage(null);
      if (imageInputRef.current) imageInputRef.current.value = "";
      toast.success("Profile photo updated.");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { onSessionExpired(); return; }
      toast.error(error instanceof Error ? error.message : "Couldn't upload your photo.");
    } finally {
      setIsUploadingImage(false);
    }
  }

  function chooseImage(file: File | undefined) {
    if (!file) return;
    if (!("image/jpeg" === file.type || "image/png" === file.type || "image/webp" === file.type)) {
      toast.error("Choose a JPEG, PNG, or WebP image.");
      if (imageInputRef.current) imageInputRef.current.value = "";
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Profile images must be 3 MB or smaller.");
      if (imageInputRef.current) imageInputRef.current.value = "";
      return;
    }
    setSelectedImage(file);
  }

  function cancelImageSelection() {
    setSelectedImage(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("The new passwords don't match.");
      return;
    }
    setIsChangingPassword(true);
    try {
      await settingsApi.changePassword(token, currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed.");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { onSessionExpired(); return; }
      toast.error(error instanceof Error ? error.message : "Couldn't change your password.");
    } finally {
      setIsChangingPassword(false);
    }
  }

  return (
    <div className="settings-page" id="settings">
      <header className="settings-heading">
        <div><p className="eyebrow">YOUR ACCOUNT</p><h1>Settings</h1><p>Manage your profile, sign-in security, and app appearance.</p></div>
        <span className="settings-heading-mark" aria-hidden="true"><UserRound /></span>
      </header>

      <div className="settings-grid">
        <Card className="settings-card settings-profile-card">
          <CardHeader className="settings-card-heading"><span className="settings-section-icon"><UserRound aria-hidden="true" /></span><div><CardTitle>Profile</CardTitle><CardDescription>Update the details shown in your account.</CardDescription></div></CardHeader>
          <CardContent>
            <div className="settings-avatar-row">
              <Avatar className="settings-avatar"><AvatarImage src={imagePreview ?? savedImageUrl ?? undefined} alt="Profile photo" /><AvatarFallback>{(user.display_name || user.email).slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
              <div className="settings-avatar-copy"><strong>Your profile photo</strong><span>JPEG, PNG, or WebP. Up to 3 MB.</span></div>
              <input ref={imageInputRef} className="settings-file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose a profile photo" onChange={(event) => chooseImage(event.target.files?.[0])} />
              <Button type="button" variant="outline" className="settings-photo-button" onClick={() => imageInputRef.current?.click()}><Camera data-icon="inline-start" />Choose photo</Button>
            </div>
            {selectedImage && <div className="settings-upload-row"><span>{selectedImage.name}</span><div><Button type="button" variant="ghost" onClick={cancelImageSelection} disabled={isUploadingImage}>Cancel</Button><Button type="button" onClick={() => void uploadImage()} disabled={isUploadingImage}>{isUploadingImage ? "Uploading…" : "Upload photo"}</Button></div></div>}

            <form className="settings-form" onSubmit={saveProfile}>
              <Field><FieldLabel htmlFor="settings-name">Display name</FieldLabel><Input id="settings-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} placeholder="How should we address you?" autoComplete="name" /><FieldDescription>This name appears in your dashboard greeting.</FieldDescription></Field>
              <Field><FieldLabel htmlFor="settings-email">Email address</FieldLabel><Input id="settings-email" value={user.email} readOnly aria-readonly="true" /><FieldDescription>Your email is used to sign in and can't be changed here.</FieldDescription></Field>
              <div className="settings-actions"><Button type="submit" disabled={isSavingProfile || displayName.trim() === (user.display_name ?? "")}>{isSavingProfile ? "Saving…" : <><Save data-icon="inline-start" />Save profile</>}</Button></div>
            </form>
          </CardContent>
        </Card>

        <div className="settings-side-column">
          <Card className="settings-card">
            <CardHeader className="settings-card-heading"><span className="settings-section-icon"><LockKeyhole aria-hidden="true" /></span><div><CardTitle>Sign-in security</CardTitle><CardDescription>Choose a new password for your account.</CardDescription></div></CardHeader>
            <CardContent>
              <form className="settings-form" onSubmit={changePassword}>
                <Field><FieldLabel htmlFor="settings-current-password">Current password</FieldLabel><Input id="settings-current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required /></Field>
                <Field><FieldLabel htmlFor="settings-new-password">New password</FieldLabel><Input id="settings-new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /><FieldDescription>Use at least 8 characters.</FieldDescription></Field>
                <Field><FieldLabel htmlFor="settings-confirm-password">Confirm new password</FieldLabel><Input id="settings-confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></Field>
                <div className="settings-actions"><Button type="submit" variant="outline" disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}>{isChangingPassword ? "Updating…" : <><ShieldCheck data-icon="inline-start" />Update password</>}</Button></div>
              </form>
            </CardContent>
          </Card>

          <Card className="settings-card settings-appearance-card">
            <CardHeader className="settings-card-heading"><span className="settings-section-icon"><Palette aria-hidden="true" /></span><div><CardTitle>Appearance</CardTitle><CardDescription>Set the look that feels right to you.</CardDescription></div></CardHeader>
            <CardContent className="settings-appearance-content"><div><strong>Color theme</strong><span>Switch between light and dark mode.</span></div><ThemeToggle /></CardContent>
          </Card>
        </div>
      </div>
      <p className="settings-privacy-note"><Check aria-hidden="true" />Your profile and expenses are private to your account.</p>
    </div>
  );
}
