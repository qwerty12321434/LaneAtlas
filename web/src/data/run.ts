export type Lane = { id: string; points: number[][]; score?: number };
export type Row = {
  time: string;
  scene: string;
  frame: number;
  coverage: number | null;
  missing: string[];
};
export type Snapshot = {
  position: number[];
  camera: string;
  sensor: Record<
    string,
    {
      image_path: string;
      intrinsic: { K: number[][] };
      extrinsic: { rotation: number[][]; translation: number[] };
    }
  >;
  time: string;
  scene: string;
  index: number;
  local: number;
  min: number;
  gt: Lane[];
  history: Lane[];
  frames: Row[];
};
declare global {
  interface Window {
    atlasFrame?: (i?: number) => Snapshot;
    atlasSeek: (i: number) => void;
  }
}
export type Local = {
  scene: string;
  timestamp: string;
  lanes: Lane[];
  source: string;
  axes: string;
};
export async function readLocal(run: string, f: Snapshot, signal: AbortSignal) {
  if (!/^[\w-]+$/.test(run)) throw Error("Tên lần chạy không hợp lệ");
  const r = await fetch(
    "/runs/" + run + "/" + f.scene + "/local/" + f.time + ".json",
    { signal },
  );
  if (!r.ok) throw Error("Chưa có dự đoán cho khung này.");
  const d: Local = await r.json();
  if (
    d.scene !== f.scene ||
    d.timestamp !== f.time ||
    d.axes !== "ego_xyz_m" ||
    !["toponet", "opencv"].includes(d.source) ||
    !Array.isArray(d.lanes) ||
    !d.lanes.every(
      (l) =>
        typeof l.id === "string" &&
        (d.source === "opencv" || Number.isFinite(l.score)) &&
        Array.isArray(l.points) &&
        l.points.length >= 2 &&
        l.points.every(
          (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite),
        ),
    )
  )
    throw Error("Sai chuỗi, timestamp, tọa độ hoặc định dạng JSON.");
  return d;
}
