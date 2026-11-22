import { useState } from "react";
import type { Profile } from "@/api/types";
import { profileInitial } from "@/utils/profile-initial";

// What an avatar shows: the profile's photo when it has one, else its initial (on its color, set by the parent).
// If the photo fails to load, the initial shows instead of a broken image.
export const ProfileFace = ({ profile }: { profile: Profile | undefined }) => {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  if (!profile) return null;
  if (profile.photo && profile.photo !== failedPhoto) {
    const photo = profile.photo;
    return <img className="profile-photo" src={`/api/profiles/${profile.id}/photo?v=${encodeURIComponent(photo)}`} alt="" draggable={false} onError={() => setFailedPhoto(photo)} />;
  }
  return <span>{profileInitial(profile)}</span>;
};
