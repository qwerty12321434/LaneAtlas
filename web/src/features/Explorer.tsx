import { Analysis } from "./Analysis";
import { Preview } from "@/renderers/Preview";
import { Layers3, Download, PanelRight } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/store/session";
import { connect } from "@/data/legacy";
function Source() {
  const camera = useSession((s) => s.camera);
  return (
    <span id="source" title={camera}>
      Tái dựng từ nhãn lịch sử
    </span>
  );
}
function Dataset() {
  return (
    <section className="bar">
      <b>
        <i></i> OpenLane‑V2
      </b>
      <span>Subset B　/　val</span>
      <hr />
      <label>
        Chuỗi / tuyến <select id="scene"></select>
      </label>
      <span id="trip"></span>
      <div className="grow"></div>
      <Source />
      <select defaultValue="5" id="history" aria-label="Số khung lịch sử">
        <option value="1">1 khung trước</option>
        <option value="5">5 khung trước</option>
        <option value="10">10 khung trước</option>
        <option value="40">Toàn bộ trước đó</option>
      </select>
    </section>
  );
}
function MapPanel() {
  const frameKey = useSession((s) => s.scene + "/" + s.index + "/" + s.type);
  return (
    <article id="map">
      <canvas id="bev"></canvas>
      <canvas id="inspectCanvas"></canvas>
      <div id="objectTip" hidden></div>
      <div className="top">
        <div>
          <small>HD MAP　/　EGO</small>
          <h2>Bản đồ cục bộ</h2>
        </div>
        <div className="grow"></div>
        <div className="switch">
          <button id="world">Toàn tuyến</button>
          <button id="flat">2D</button>
          <button className="active" id="tilt">
            3D
          </button>
        </div>
        <button id="full" title="Phóng to bản đồ">
          ⛶
        </button>
      </div>
      <div id="types">
        <div className="switch">
          <button id="base">Base Map</button>
          <button id="hd" className="active">
            HD Map
          </button>
          <button id="mix">Chồng lớp</button>
        </div>
        <div id="pointControls" hidden>
          <select aria-label="Nguồn nền" id="surface">
            <option value="dense">RGB dày · AI</option>
            <option value="height">Độ cao · Đa khung</option>
            <option value="rgb">RGB cũ · Đa khung</option>
            <option value="ipm">IPM · Ảnh phẳng</option>
          </select>
          <select defaultValue="2" id="size" aria-label="Cỡ điểm">
            <option value="1">1 px</option>
            <option value="2">2 px</option>
            <option value="3">3 px</option>
            <option value="4">4 px</option>
          </select>
          <button id="street">Góc phố</button>
          <button id="fit" title="Thu vừa đám mây điểm">
            Vừa khung
          </button>
        </div>
        <label id="roadControl" hidden>
          <input id="prior" type="checkbox" defaultChecked /> Nền đường tích lũy
        </label>
        <div id="spectrum" hidden>
          0 m <span></span> 11 m+
        </div>
        <span id="status" hidden></span>
      </div>
      <div id="tools">
        <Preview key={frameKey} />
        <button id="plus" title="Phóng to">
          +
        </button>
        <button id="minus" title="Thu nhỏ">
          −
        </button>
        <button id="reset" title="Đặt lại góc nhìn">
          ◎
        </button>
      </div>
      <div id="layers">
        <button id="toggle">☷　Lớp bản đồ　⌄</button>
        <div id="checks"></div>
      </div>
      <div id="picked" hidden></div>
      <div id="scale"></div>
      <div id="hint">
        Kéo để di chuyển　·　Shift + kéo để xoay　·　Chọn tim làn
      </div>
    </article>
  );
}
function Inspector({ side }: { side: boolean }) {
  return (
    <aside hidden={!side}>
      <article id="camera">
        <div className="row">
          <b>Camera</b>
          <span id="camname"></span>
          <div className="grow"></div>
          <label>
            <input type="checkbox" defaultChecked id="overlay" /> Chiếu làn
          </label>
          <button id="bigcam" title="Phóng to ảnh">
            ⛶
          </button>
        </div>
        <div id="photo">
          <img id="shot" />
          <canvas id="projection" width="1600" height="900"></canvas>
        </div>
        <div id="thumbs"></div>
      </article>
      <article id="summary">
        <div className="row">
          <b>Kết quả dựng bản đồ</b>
          <div className="grow"></div>
          <button id="detail">Đánh giá ↗</button>
        </div>
        <div id="cloudStats" hidden></div>
        <div id="counts"></div>
        <div id="quality"></div>
      </article>
    </aside>
  );
}
function Timeline() {
  return (
    <footer>
      <button id="prev" title="Khung trước">
        ❮
      </button>
      <button id="play" className="mint" title="Phát / Dừng (Space)">
        ▶
      </button>
      <button id="next" title="Khung sau">
        ❯
      </button>
      <b id="counter"></b>
      <input id="seek" type="range" min="1" aria-label="Khung hình" />
      <select defaultValue="500" id="speed" aria-label="Tốc độ">
        <option value="1000">0.5×</option>
        <option value="500">1×</option>
        <option value="250">2×</option>
      </select>
      <hr />
      <div>
        <small>TIMESTAMP · µs</small>
        <div id="time"></div>
      </div>
    </footer>
  );
}
export function Explorer() {
  const [side, setSide] = useState(true);
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    connect(setError);
  }, []);
  return (
    <>
      <header>
        <strong>
          <Layers3 color="#50eace" size={32} />
          LaneAtlas
        </strong>
        <nav>
          <button className="active" id="studio">
            02　Dựng bản đồ
          </button>
          <button id="evaluation">03　Đánh giá</button>
        </nav>
        <Analysis />
        <div className="grow"></div>
        <button
          title="Bật/tắt camera và thống kê"
          aria-label="Panel camera"
          onClick={() => setSide(!side)}
        >
          <PanelRight size={17} />
        </button>
        <button id="help" title="Hướng dẫn">
          ⓘ　Hướng dẫn
        </button>
        <Button id="save" className="mint">
          <Download size={15} /> Xuất dữ liệu
        </Button>
      </header>
      {error && <div role="alert">{error}</div>}
      <Dataset />
      <div id="parts" hidden></div>
      <main id="workspace" className={side ? "" : "wide"}>
        <MapPanel />
        <Inspector side={side} />
      </main>
      <article id="report" hidden></article>
      <Timeline />
      <dialog id="modal">
        <button id="close">✕</button>
        <div id="body"></div>
      </dialog>
    </>
  );
}
