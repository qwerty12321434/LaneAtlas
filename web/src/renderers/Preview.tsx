import { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import { Box } from "lucide-react";
import { useSession } from "@/store/session";
export type Cloud = {
  xyz: Float32Array;
  colors: Uint32Array;
  count: number;
  size: number;
  id: string;
};
declare global {
  interface Window {
    atlasCloud?: () => Cloud | null;
  }
}
const Points = lazy(() => import("./Points"));
export function Preview() {
  const type = useSession((s) => s.type);
  const [cloud, setCloud] = useState<Cloud | null>(null);
  const [error, setError] = useState("");
  if (type === "hd") return null;
  function open() {
    const value = window.atlasCloud?.();
    if (!value) return setError("Chọn RGB dày · AI và đợi tải xong điểm.");
    const test = document.createElement("canvas").getContext("webgl2");
    if (!test) return setError("WebGL 2 chưa khả dụng trên trình duyệt này.");
    test.getExtension("WEBGL_lose_context")?.loseContext();
    setCloud(value);
  }
  return (
    <>
      <button title="Thử mây điểm WebGL" id="gpu" onClick={open}>
        <Box size={17} />
      </button>
      {(cloud || error) &&
        createPortal(
          <div className="trial" role="dialog" aria-label="WebGL">
            {cloud && (
              <Suspense fallback="Đang tải Three.js…">
                <Points data={cloud} />
              </Suspense>
            )}
            <div className="caption">
              {error || (
                <>
                  WebGL · {cloud!.id} · {cloud!.count.toLocaleString("vi-VN")}{" "}
                  điểm RGB
                  <br />
                  Ảnh chụp một khung · Kéo để xoay, cuộn để zoom
                </>
              )}
            </div>
            <button
              autoFocus
              onClick={() => {
                setCloud(null);
                setError("");
              }}
            >
              Đóng ×
            </button>
          </div>,
          document.getElementById("map")!,
        )}
    </>
  );
}
