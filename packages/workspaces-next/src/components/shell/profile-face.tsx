import type { Profile } from "@/api/types";
import { profileInitial } from "@/utils/profile-initial";

// What an avatar shows: the profile's photo when it has one, else its initial (on its color, set by the parent).
export const ProfileFace = ({ profile }: { profile: Profile | undefined }) => {
  if (!profile) return null;
  if (profile.photo) return <img className="profile-photo" src={`/api/profiles/${profile.id}/photo?v=${encodeURIComponent(profile.photo)}`} alt="" draggable={false} />;
  return <span>{profileInitial(profile)}</span>;
};
