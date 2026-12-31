import { useEffect, useState, lazy, Suspense } from "react";
import type { Snapshot } from "@/data/run";
const Chart = lazy(() => import("./Chart"));
type Metric = {
  time: string;
  coverage: number | null;
  rmse: number | null;
  chamfer: number | null;
  excess: number | null;
};
type Report = {
  scene: string;
  source: string;
  threshold: number;
  frames: Metric[];
};
type Devkit = { frames: number; metrics: Record<string, number | null> };
export function RunReport({
  f,
  run,
  errors,
  select,
}: {
  f: Snapshot;
  run: string;
  errors: boolean;
  select: (i: number) => void;
}) {
  const [report, set] = useState<Report>();
  const [devkit, load] = useState<Devkit>();
  const [msg, status] = useState("");
  const path = "/runs/" + run + "/evaluation/" + f.scene + "/";
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    set(undefined);
    load(undefined);
    status("");
    if (!/^[\w-]+$/.test(run)) {
      status("Tên lần chạy không hợp lệ.");
      return;
    }
    fetch(path + "report.json", options)
      .then(async (r) => {
        if (!r.ok) throw Error("Chưa có báo cáo tim làn cho lần chạy này.");
        const d: Report = await r.json();
        if (
          d.source !== "toponet" ||
          d.scene !== f.scene ||
          !Array.isArray(d.frames) ||
          !d.frames.every(
            (v) =>
              typeof v.time === "string" &&
              (v.coverage === null || Number.isFinite(v.coverage)),
          )
        )
          throw Error("Sai định dạng báo cáo.");
        if (!controller.signal.aborted) set(d);
      })
      .catch((e) => {
        if (!controller.signal.aborted) status(e.message);
      });
    fetch(path + "devkit.json", options)
      .then(async (r) => {
        if (r.ok) {
          const d = await r.json();
          if (d.scene === f.scene && d.metrics && !controller.signal.aborted)
            load(d);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [path, run, f.scene]);
  if (!report) return <p>{msg || "Đang tải báo cáo…"}</p>;
  const rows = report.frames.flatMap((v) => {
    const frame = f.frames.find(
      (r) => r.time === v.time && r.scene === f.scene,
    );
    return frame ? [{ ...frame, ...v }] : [];
  });
  const failures = rows
    .filter((r) => r.coverage != null && r.coverage < 0.95)
    .sort((a, b) => a.coverage! - b.coverage!);
  return (
    <>
      <p>
        TopoNet · {run} · {f.scene} · {report.frames.length} khung đã chấm ·
        Ngưỡng {report.threshold} · Độ phủ trong 1 m
      </p>
      {devkit && (
        <div className="actions">
          Devkit · {devkit.frames} khung{" "}
          {Object.entries(devkit.metrics).map(([k, v]) => (
            <span key={k}>
              {k}{" "}
              <b style={{ color: "#55e4c4" }}>
                {v == null ? "—" : (100 * v).toFixed(1)}
              </b>
            </span>
          ))}
        </div>
      )}
      {errors ? (
        <div className="errors">
          {failures.length
            ? failures.map((r) => (
                <button key={r.time} onClick={() => select(r.frame - 1)}>
                  Khung {r.frame} · Phủ {(r.coverage! * 100).toFixed(1)}% · RMSE{" "}
                  {r.rmse?.toFixed(2) ?? "—"} m · Chamfer{" "}
                  {r.chamfer?.toFixed(2) ?? "—"} m
                </button>
              ))
            : "Không có khung xem được với độ phủ dưới 95%."}
        </div>
      ) : (
        <Suspense fallback="Đang vẽ…">
          <Chart rows={rows} select={select} />
        </Suspense>
      )}
      <a href={path + "report.json"} download>
        Tải báo cáo JSON
      </a>
    </>
  );
}
