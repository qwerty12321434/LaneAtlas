import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import type { Row } from "@/data/run";
export default function Chart({
  rows,
  select,
}: {
  rows: Row[];
  select: (i: number) => void;
}) {
  return (
    <ResponsiveContainer width="100%" height={270}>
      <BarChart
        data={rows.map((r) => ({
          ...r,
          value: r.coverage == null ? null : +(100 * r.coverage).toFixed(1),
        }))}
      >
        <XAxis dataKey="frame" stroke="#a9bcd0" />
        <YAxis domain={[0, 100]} stroke="#a9bcd0" />
        <Tooltip contentStyle={{ background: "#101b27" }} />
        <Bar
          name="Độ phủ"
          unit="%"
          dataKey="value"
          fill="#55e4c4"
          isAnimationActive={false}
          onClick={(_, i) => select(rows[i].frame - 1)}
          cursor="pointer"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
