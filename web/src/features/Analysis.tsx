import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { ChartNoAxesCombined } from "lucide-react";
import { Projection } from "./Projection";
import { RunReport } from "./RunReport";
import { Global } from "./Global";
import { readLocal, type Lane, type Local, type Snapshot } from "@/data/run";
const Chart = lazy(() => import("./Chart"));
function View({ gt, lanes }: { gt: Lane[]; lanes: Lane[] }) {
  const line = (l: Lane) => (
    <polyline
      key={l.id}
      points={l.points.map(([x, y]) => [-y, -x].join(",")).join(" ")}
    >
      <title>
        {l.id} {l.score}
      </title>
    </polyline>
  );
  return (
    <svg
      viewBox="-30 -52 60 104"
      aria-label="Bản đồ ego"
      style={{ height: "100%", maxWidth: "100%" }}
      fill="none"
      strokeWidth={0.24}
    >
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d={"M-30 " + (10 * i - 50) + "h60"}
          stroke="#263544"
          strokeWidth={0.1}
        />
      ))}
      <g stroke="#f5b85c" strokeDasharray=".7 .45">
        {gt.map(line)}
      </g>
      <g stroke="#55e4c4">{lanes.map(line)}</g>
      <path d="M0 -2 L.95 1 L0 .5 L-.95 1Z" fill="white" />
    </svg>
  );
}
export function Analysis() {
  const ref = useRef<HTMLDialogElement>(null);
  const [f, set] = useState<Snapshot>();
  const [run, setRun] = useState("toponet");
  const [runs, setRuns] = useState<string[]>([]);
  const [engine, setEngine] = useState("toponet");
  const [threshold, setThreshold] = useState(0.3);
  const [source, change] = useState("run");
  const [data, load] = useState<Local>();
  const [msg, tell] = useState("");
  const [tab, show] = useState("Đối chiếu");
  const [gt, toggle] = useState(true);
  const [reportRun, setReportRun] = useState(true);
  const [visible, draw] = useState(true);
  useEffect(() => {
    load(undefined);
    tell("");
    if (source === "history" || !f) return;
    const ac = new AbortController();
    readLocal(run, f, ac.signal)
      .then((v) => {
        if (!ac.signal.aborted) load(v);
      })
      .catch((e) => {
        if (!ac.signal.aborted) tell(e.message);
      });
    return () => ac.abort();
  }, [run, f, source]);
  function open() {
    const current = window.atlasFrame?.();
    if (current) {
      fetch("/runs/index.json")
        .then((r) => r.json())
        .then(setRuns)
        .catch(() => setRuns([]));
      set(current);
      ref.current?.showModal();
    }
  }
  const current =
    data?.timestamp === f?.time && data?.scene === f?.scene ? data : undefined;
  const history = source === "history";
  const lanes = history
    ? f?.history
    : current?.lanes.filter((l) => l.score == null || l.score >= threshold);
  const command =
    f && /^[\w-]+$/.test(run)
      ? ".\\.venv\\Scripts\\python.exe pipeline/main.py --scene " +
        f.scene +
        " --run " +
        run +
        " --engine " +
        engine
      : "";
  return (
    <>
      <button id="analysis" onClick={open}>
        <ChartNoAxesCombined size={16} /> Phân tích
      </button>
      <dialog
        ref={ref}
        className="analysis"
        onKeyDown={(e) => e.stopPropagation()}
        onClose={() => set(undefined)}
      >
        <button style={{ float: "right" }} onClick={() => ref.current?.close()}>
          Đóng ×
        </button>
        <datalist id="run-list">
          {runs.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {f && (
          <>
            <small>
              OPENLANE-V2　 /　 {f.scene}　 /　 KHUNG {f.local + 1}　 /　{" "}
              {f.time}
            </small>
            <h2>Phân tích bản đồ</h2>
            <div className="actions">
              {["Đối chiếu", "Suy luận", "Bản đồ ghép", "Đánh giá", "Lỗi"].map(
                (t) => (
                  <button
                    key={t}
                    className={tab === t ? "mint" : ""}
                    onClick={() => show(t)}
                  >
                    {t}
                  </button>
                ),
              )}
            </div>
            {tab === "Bản đồ ghép" ? (
              <>
                <label>
                  Run{" "}
                  <input
                    list="run-list"
                    value={run}
                    onChange={(e) => setRun(e.target.value)}
                  />
                </label>
                <Global run={run} scene={f.scene} position={f.position} />
              </>
            ) : ["Đối chiếu", "Suy luận"].includes(tab) ? (
              <>
                <div className="actions">
                  {tab === "Suy luận" ? (
                    <select
                      aria-label="Mô hình"
                      value={engine}
                      onChange={(e) => {
                        setEngine(e.target.value);
                        setRun(e.target.value);
                        change("run");
                      }}
                    >
                      <option value="opencv">OpenCV · Vạch ứng viên</option>
                      <option value="toponet">TopoNet · Tim làn</option>
                    </select>
                  ) : (
                    <select
                      aria-label="Nguồn so sánh"
                      value={source}
                      onChange={(e) => change(e.target.value)}
                    >
                      <option value="history">Tái dựng từ nhãn</option>
                      <option value="run">Kết quả từ ảnh</option>
                    </select>
                  )}
                  {(!history || tab === "Suy luận") && (
                    <label>
                      Run{" "}
                      <input
                        list="run-list"
                        aria-label="Run"
                        value={run}
                        onChange={(e) => {
                          setRun(e.target.value);
                          change("run");
                        }}
                      />
                    </label>
                  )}
                </div>
                {tab === "Suy luận" ? (
                  <>
                    <p>
                      Chạy trong PowerShell tại LaneAtlas. OpenCV tìm vạch ứng
                      viên trên ảnh trước. TopoNet cần worker riêng để dự đoán
                      tim làn từ sáu camera.
                    </p>
                    <code>{command}</code>
                    <div className="actions">
                      <button
                        disabled={!command}
                        onClick={() => navigator.clipboard.writeText(command)}
                      >
                        Sao chép lệnh
                      </button>
                      <button
                        onClick={() => {
                          set({ ...f });
                          change("run");
                          show("Đối chiếu");
                        }}
                      >
                        Đọc lại kết quả
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="actions">
                      <label style={{ color: "#f5b85c" }}>
                        <input
                          type="checkbox"
                          checked={gt}
                          onChange={() => toggle(!gt)}
                        />
                        GT · {f.gt.length}
                      </label>
                      <label style={{ color: "#55e4c4" }}>
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={() => draw(!visible)}
                        />
                        {history ? "Lịch sử" : current?.source || "Dự đoán"} ·{" "}
                        {lanes?.length ?? "—"}
                      </label>
                      {!history && current?.source === "toponet" && (
                        <label>
                          Điểm ≥ {threshold.toFixed(2)}
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step=".05"
                            value={threshold}
                            onChange={(e) => setThreshold(+e.target.value)}
                          />
                        </label>
                      )}
                      {!history && current && (
                        <a
                          href={
                            "data:application/json," +
                            encodeURIComponent(JSON.stringify(current))
                          }
                          download={f.time + ".json"}
                        >
                          Xuất JSON
                        </a>
                      )}
                    </div>
                    {!history && (
                      <p role="status">
                        {msg ||
                          (!current
                            ? "Đang đọc…"
                            : current.source === "opencv"
                              ? "Vạch ứng viên không tương đương tim làn GT."
                              : "Hệ ego · mét")}
                      </p>
                    )}
                    <div className="compare">
                      <View
                        gt={gt ? f.gt : []}
                        lanes={visible && lanes ? lanes : []}
                      />
                      <Projection
                        f={f}
                        gt={gt ? f.gt : []}
                        lanes={visible && lanes ? lanes : []}
                      />
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="actions">
                  <select
                    aria-label="Nguồn báo cáo"
                    value={reportRun ? "run" : "history"}
                    onChange={(e) => setReportRun(e.target.value === "run")}
                  >
                    <option value="history">Tái dựng từ nhãn</option>
                    <option value="run">Báo cáo TopoNet</option>
                  </select>
                  {reportRun && (
                    <label>
                      Run{" "}
                      <input
                        list="run-list"
                        value={run}
                        onChange={(e) => setRun(e.target.value)}
                      />
                    </label>
                  )}
                </div>
                {reportRun ? (
                  <RunReport
                    run={run}
                    f={f}
                    errors={tab === "Lỗi"}
                    select={(i) => {
                      set(window.atlasFrame!(i));
                      change("run");
                      setThreshold(0.3);
                      show("Đối chiếu");
                    }}
                  />
                ) : (
                  <>
                    <p>
                      Đối chứng từ nhãn lịch sử · Độ phủ tim làn trong 1 m. Chọn
                      một khung để đối chiếu.
                    </p>
                    {tab === "Đánh giá" ? (
                      <Suspense fallback="Đang vẽ…">
                        <Chart
                          rows={f.frames.slice(f.min)}
                          select={(i) => {
                            set(window.atlasFrame!(i));
                            show("Đối chiếu");
                            change("history");
                          }}
                        />
                      </Suspense>
                    ) : (
                      <div className="errors">
                        {f.frames
                          .slice(f.min)
                          .filter((r) => r.missing.length)
                          .sort((a, b) => a.coverage! - b.coverage!)
                          .map((r) => (
                            <button
                              key={r.frame}
                              onClick={() => {
                                set(window.atlasFrame!(r.frame - 1));
                                change("history");
                                show("Đối chiếu");
                              }}
                            >
                              Khung {r.frame} ·{" "}
                              {((r.coverage ?? 0) * 100).toFixed(1)}% · Thiếu{" "}
                              {r.missing.length} ID ·{" "}
                              {r.missing.slice(0, 3).join(", ")}
                            </button>
                          ))}
                        {!f.frames.slice(f.min).some((r) => r.missing.length) &&
                          "Không có ID thiếu."}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            <div className="actions">
              <button
                disabled={f.index <= f.min}
                onClick={() => set(window.atlasFrame!(f.index - 1))}
              >
                ←
              </button>{" "}
              {f.index + 1} / {f.frames.length}{" "}
              <button
                disabled={f.index === f.frames.length - 1}
                onClick={() => set(window.atlasFrame!(f.index + 1))}
              >
                →
              </button>
              <button
                disabled={f.index < f.min}
                onClick={() => {
                  window.atlasSeek(f.index);
                  ref.current?.close();
                }}
              >
                {f.index < f.min
                  ? "Khung nguồn · chỉ đối chiếu"
                  : "Mở khung trên bản đồ ↗"}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
