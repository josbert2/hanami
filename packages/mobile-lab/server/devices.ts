import { devices } from "playwright-core";

export interface LabDevice {
  name: string;
  group: string;
  width: number;
  height: number;
  deviceScaleFactor: number;
  userAgent: string;
  isMobile: boolean;
  hasTouch: boolean;
}

const DEVICE_GROUPS: Array<[string, Array<string>]> = [
  ["iPhone", ["iPhone SE (3rd gen)", "iPhone 13 Mini", "iPhone 14", "iPhone 15", "iPhone 15 Pro", "iPhone 15 Pro Max"]],
  ["Android", ["Galaxy S24", "Galaxy A55", "Galaxy S9+", "Pixel 7", "Pixel 5", "Moto G4"]],
  ["Tablet", ["iPad Mini", "iPad (gen 11)", "iPad Pro 11", "Galaxy Tab S9"]],
];

export const LAB_DEVICES: Array<LabDevice> = DEVICE_GROUPS.flatMap(([group, names]) =>
  names
    .filter((name) => name in devices)
    .map((name) => {
      const descriptor = devices[name];
      return {
        name,
        group,
        width: descriptor.viewport.width,
        height: descriptor.viewport.height,
        deviceScaleFactor: descriptor.deviceScaleFactor,
        userAgent: descriptor.userAgent,
        isMobile: descriptor.isMobile,
        hasTouch: descriptor.hasTouch,
      };
    }),
);

export const findDevice = (name: string) =>
  LAB_DEVICES.find((device) => device.name === name) ?? LAB_DEVICES[0];

export const NETWORK_PRESETS: Record<string, { label: string; offline: boolean; latency: number; download: number; upload: number }> = {
  none: { label: "Sin límite", offline: false, latency: 0, download: -1, upload: -1 },
  "4g": { label: "4G", offline: false, latency: 60, download: (9 * 1024 * 1024) / 8, upload: (9 * 1024 * 1024) / 8 },
  "fast-3g": { label: "3G rápido", offline: false, latency: 150, download: (1.6 * 1024 * 1024) / 8, upload: (750 * 1024) / 8 },
  "slow-3g": { label: "3G lento", offline: false, latency: 400, download: (500 * 1024) / 8, upload: (500 * 1024) / 8 },
  offline: { label: "Sin conexión", offline: true, latency: 0, download: 0, upload: 0 },
};
