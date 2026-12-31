import { create } from "zustand";
export type Session = {
  scene: string;
  index: number;
  camera: string;
  view: "world" | "flat" | "tilt";
  type: "hd" | "base" | "mix";
  layers: boolean[];
  playing: boolean;
  selected: string | null;
};
export const useSession = create<Session>(() => ({
  scene: "11005",
  index: 12,
  camera: "CAM_FRONT",
  view: "tilt",
  type: "hd",
  layers: [true, true, true, true, false, false, false],
  playing: false,
  selected: null,
}));
