import { create } from "zustand";
import { onOfficeHydrated, persistOffice } from "./office-sync";

// How "Tú" gets around the office. Each way has its speed; the car is Gather's wooden car (front and left views,
// mirrored for right). New sprites (a skateboard, a motorbike) slot in here.
export type VehicleId = "walk" | "skates" | "car";

export interface Vehicle {
  id: VehicleId;
  name: string;
  speedPxS: number;
}

export const VEHICLES: readonly Vehicle[] = [
  { id: "walk", name: "A pie", speedPxS: 210 },
  { id: "skates", name: "Patines", speedPxS: 340 },
  { id: "car", name: "Auto", speedPxS: 460 },
];

// Holding Shift runs (or speeds up whatever you ride).
export const RUN_MULTIPLIER = 1.6;

export const CAR_SPRITES = { front: "objects/car_woody.png", side: "objects/car_woody_left.png" } as const;
export const CAR_WIDTH_PX = 160;
export const CAR_HEIGHT_PX = 96;

export const speedOf = (vehicle: VehicleId) => VEHICLES.find((candidate) => candidate.id === vehicle)?.speedPxS ?? VEHICLES[0]?.speedPxS ?? 0;

const STORAGE_KEY = "lens-office-vehicle";
const isVehicleId = (value: string | null): value is VehicleId => VEHICLES.some((vehicle) => vehicle.id === value);

const readVehicle = (): VehicleId => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isVehicleId(stored) ? stored : "walk";
  } catch {
    return "walk";
  }
};

interface VehicleState {
  vehicle: VehicleId;
  setVehicle: (vehicle: VehicleId) => void;
}

export const useVehicleStore = create<VehicleState>((set) => ({
  vehicle: readVehicle(),
  setVehicle: (vehicle) => {
    persistOffice(STORAGE_KEY, vehicle);
    set({ vehicle });
  },
}));

onOfficeHydrated(() => useVehicleStore.setState({ vehicle: readVehicle() }));
