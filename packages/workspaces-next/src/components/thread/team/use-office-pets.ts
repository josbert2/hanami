import { useEffect, useRef, useState } from "react";
import type { StudioItem } from "./team-studio";

// Michis: Gather's office pets. A pet you place with the Estudio waits at its spot; press X next to it to pet it and
// it follows you (a step behind) until you pet it again, then it stays where it is.
export const PET_PATTERN = /kitty|(^|\/)pet_|puppy|doggo/i;
const PET_SIZE_PX = 64;
const PET_REACH_PX = 88;
const PET_SPEED_PX_S = 260;
const PET_FOLLOW_GAP_PX = 56;
const HEART_MS = 1400;
const MAX_STEP_S = 0.05;

export interface PetState {
  id: string;
  file: string;
  x: number;
  y: number;
  facesLeft: boolean;
  isFollowing: boolean;
  isMoving: boolean;
  heartAt: number | null;
}

export const isPet = (item: Pick<StudioItem, "file">) => PET_PATTERN.test(item.file);

export const useOfficePets = (items: readonly StudioItem[], me: { x: number; y: number }, isPaused: boolean) => {
  const [pets, setPets] = useState<PetState[]>([]);
  const meRef = useRef(me);
  meRef.current = me;

  // Placed or removed pets (or moved in the Estudio): their spot is where they wait.
  const petItems = items.filter(isPet);
  const signature = petItems.map((item) => `${item.id}:${item.file}:${item.left}:${item.top}`).join("|");
  useEffect(() => {
    setPets((current) =>
      petItems.map((item) => {
        const existing = current.find((pet) => pet.id === item.id);
        if (existing && existing.isFollowing) return { ...existing, file: item.file };
        return { id: item.id, file: item.file, x: item.left, y: item.top, facesLeft: existing?.facesLeft ?? false, isFollowing: false, isMoving: false, heartAt: existing?.heartAt ?? null };
      }),
    );
  }, [signature]);

  useEffect(() => {
    if (isPaused || !pets.some((pet) => pet.isFollowing)) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const seconds = Math.min(MAX_STEP_S, (now - last) / 1000);
      last = now;
      setPets((current) =>
        current.map((pet) => {
          if (!pet.isFollowing) return pet;
          const target = meRef.current;
          const deltaX = target.x - pet.x;
          const deltaY = target.y + PET_SIZE_PX / 4 - pet.y;
          const distance = Math.hypot(deltaX, deltaY);
          if (distance <= PET_FOLLOW_GAP_PX) return pet.isMoving ? { ...pet, isMoving: false } : pet;
          const travel = Math.min(distance - PET_FOLLOW_GAP_PX, PET_SPEED_PX_S * seconds);
          return { ...pet, x: pet.x + (deltaX / distance) * travel, y: pet.y + (deltaY / distance) * travel, facesLeft: deltaX < -1 ? true : deltaX > 1 ? false : pet.facesLeft, isMoving: true };
        }),
      );
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isPaused, pets.some((pet) => pet.isFollowing)]);

  const nearbyPet = pets
    .map((pet) => ({ pet, distance: Math.hypot(pet.x - me.x, pet.y - me.y) }))
    .filter((entry) => entry.distance < PET_REACH_PX)
    .sort((first, second) => first.distance - second.distance)[0]?.pet ?? null;

  const petIt = (id: string) =>
    setPets((current) => current.map((pet) => (pet.id === id ? { ...pet, isFollowing: !pet.isFollowing, isMoving: false, heartAt: Date.now() } : pet)));

  // Hearts fade on their own: drop them once they're done so the bubble can show again.
  useEffect(() => {
    if (!pets.some((pet) => pet.heartAt)) return;
    const timer = window.setTimeout(() => setPets((current) => current.map((pet) => (pet.heartAt && Date.now() - pet.heartAt >= HEART_MS ? { ...pet, heartAt: null } : pet))), HEART_MS);
    return () => window.clearTimeout(timer);
  }, [pets]);

  return { pets, nearbyPet, petIt };
};
