import { ImageUp } from 'lucide-react';
import { useId, useRef, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Notice } from '@/components/ui/notice';
import { SettingsGroup } from '@/features/settings/settings-sections';
import { PROFILE_NAME_MAX, PROFILE_PHOTO_MAX_FILE_BYTES, ProfilePhotoError, profilePhotoFileToDataUrl, useProfile } from './profile';
import { ProfileAvatar } from './profile-avatar';

const MAX_PHOTO_MB = Math.round(PROFILE_PHOTO_MAX_FILE_BYTES / 1024 / 1024);
const STORAGE_ERROR = 'This browser could not save the change. Check that storage is allowed for this site and try again.';

/** Settings → Profile: local display name and photo, shown at the bottom of the navigation. */
export function ProfileSettings() {
  const { profile, setName, setPhoto } = useProfile();
  const fileRef = useRef<HTMLInputElement>(null);
  const nameId = useId();
  const photoHintId = useId();
  const [working, setWorking] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  function onNameChange(event: ChangeEvent<HTMLInputElement>) {
    const saved = setName(event.target.value);
    setNameError(saved ? null : STORAGE_ERROR);
  }

  async function onPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Clear the input so choosing the same file again still fires onChange.
    event.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setWorking(true);
    try {
      const dataUrl = await profilePhotoFileToDataUrl(file);
      if (!setPhoto(dataUrl)) setPhotoError(STORAGE_ERROR);
    } catch (error) {
      setPhotoError(error instanceof ProfilePhotoError ? error.message : 'This image could not be used. Try another file.');
    } finally {
      setWorking(false);
    }
  }

  function removePhoto() {
    setPhotoError(null);
    if (!setPhoto(null)) setPhotoError(STORAGE_ERROR);
  }

  return (
    <SettingsGroup
      title="Your profile"
      description="Shown at the bottom of the navigation. It is not an account: it is saved only in this browser and never sent to the server."
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start gap-4">
          <ProfileAvatar profile={profile} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={working} onClick={() => fileRef.current?.click()}>
                <ImageUp aria-hidden="true" />
                {working ? 'Saving…' : profile.photo ? 'Change photo' : 'Choose photo'}
              </Button>
              {profile.photo ? (
                <Button variant="ghost" disabled={working} onClick={removePhoto}>
                  Remove photo
                </Button>
              ) : null}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => void onPhotoChange(event)}
            />
            <p id={photoHintId} className="text-xs leading-relaxed text-muted-foreground">
              JPEG, PNG or WebP, up to {MAX_PHOTO_MB} MB. The photo is cropped to a square and kept in this browser only.
            </p>
            {photoError ? (
              <Notice tone="error" role="alert">
                {photoError}
              </Notice>
            ) : null}
          </div>
        </div>

        <div className="flex max-w-sm flex-col gap-1.5">
          <Label htmlFor={nameId}>Display name</Label>
          <Input
            id={nameId}
            value={profile.name}
            maxLength={PROFILE_NAME_MAX}
            autoComplete="nickname"
            placeholder="Your name"
            aria-describedby={`${nameId}-hint`}
            aria-invalid={nameError ? true : undefined}
            onChange={onNameChange}
          />
          <p id={`${nameId}-hint`} className="text-xs leading-relaxed text-muted-foreground">
            Up to {PROFILE_NAME_MAX} characters. Leave it empty to show “Your profile”.
          </p>
          {nameError ? (
            <Notice tone="error" role="alert">
              {nameError}
            </Notice>
          ) : null}
        </div>
      </div>
    </SettingsGroup>
  );
}
