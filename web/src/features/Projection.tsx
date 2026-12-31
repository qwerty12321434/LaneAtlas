import { useState } from "react";
import type { Snapshot, Lane } from "@/data/run";
export function Projection({
  f,
  gt,
  lanes,
}: {
  f: Snapshot;
  gt: Lane[];
  lanes: Lane[];
}) {
  const [camera, select] = useState(f.camera);
  const s = f.sensor[camera];
  const { rotation: r, translation: t } = s.extrinsic;
  const { K } = s.intrinsic;
  function path(l: Lane) {
    let move = true,
      d = "";
    for (const point of l.points) {
      const [x, y, z] = t.map((_, j) =>
        r.reduce((sum, row, i) => sum + row[j] * (point[i] - t[i]), 0),
      );
      if (z <= 0.5) {
        move = true;
        continue;
      }
      d +=
        (move ? "M" : "L") +
        ((K[0][0] * x) / z + K[0][2]) +
        " " +
        ((K[1][1] * y) / z + K[1][2]);
      move = false;
    }
    return (
      <path key={l.id} d={d}>
        <title>{l.id}</title>
      </path>
    );
  }
  return (
    <div className="project">
      <select
        aria-label="Camera đối chiếu"
        value={camera}
        onChange={(e) => select(e.target.value)}
      >
        {Object.keys(f.sensor).map((k) => (
          <option key={k} value={k}>
            {k.slice(4)}
          </option>
        ))}
      </select>
      <svg
        key={s.image_path}
        viewBox="0 0 1600 900"
        fill="none"
        strokeWidth={5}
        aria-label="Ảnh chiếu làn"
      >
        <defs>
          <clipPath id="imageFrame">
            <rect width="1600" height="900" />
          </clipPath>
        </defs>
        <image
          href={"/OpenLane-V2/subset_B/" + s.image_path}
          width={1600}
          height={900}
        />
        <g clipPath="url(#imageFrame)" stroke="#ffb339" strokeDasharray="18 10">
          {gt.map(path)}
        </g>
        <g clipPath="url(#imageFrame)" stroke="#28ffd4">
          {lanes.map(path)}
        </g>
      </svg>
    </div>
  );
}
