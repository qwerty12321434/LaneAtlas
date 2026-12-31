// Expose just the state needed by React. Keep pixel buffers outside the store.
function publishSession() {
  if (!result()) return;
  window.dispatchEvent(
    new CustomEvent("atlas:state", {
      detail: {
        scene,
        index: idx,
        camera: cam,
        view: world ? "world" : oblique ? "tilt" : "flat",
        type: mapType,
        layers: [...(world ? worldFlags : flags)],
        playing: !!timer,
        selected: key,
      },
    }),
  );
}
const changes = new MutationObserver(publishSession);
for (const id of ["counter", "play", "camname", "picked", "status"]) {
  changes.observe($(id), { childList: true, attributes: true });
}
for (const event of ["click", "change", "input"])
  document.addEventListener(event, publishSession);
publishSession();
window.atlasCloud = () => {
  if (!isDense() || denseKey !== frameKey() || !activeDense) return null;
  stop();
  return {
    xyz: activeDense.xyz,
    colors: activeDense.colors,
    count: activeDense.meta.count,
    size: +$("size").value,
    id: frameKey(),
  };
};
window.atlasFrame = (i = idx) => {
  if (!frames[i] || !results[i] || pending) return;
  stop();
  const f = frames[i];
  return {
    time: f.time,
    scene: f.part,
    local: f.local,
    sensor: f.sensor,
    camera: cam,
    position: f.pose.translation,
    gt: f.lanes.map((l) => ({ id: l.id, points: l.p })),
    history: results[i].out.lanes.map((l) => ({ id: l.id, points: l.p })),
    frames: frames.map((v, j) => ({
      time: v.time,
      scene: v.part,
      frame: j + 1,
      coverage: results[j].m.coverage,
      missing: results[j].m.missing,
    })),
    index: i,
    min: journey ? 0 : 1,
  };
};
window.atlasSeek = (i) => {
  stop();
  step(i);
  mode(false);
};
