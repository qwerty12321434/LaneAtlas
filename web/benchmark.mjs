import { createServer } from "./server.mjs";
import { chromium } from "playwright";
const server = createServer().listen(0, "127.0.0.1");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", console.error);
  p.on("response", (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await p.waitForSelector("#thumbs img");
  await p.click("#base");
  await p.waitForFunction(() => denseKey === frameKey());
  await p.uncheck("#prior");
  console.log(
    await p.evaluate(() => [
      frameKey(),
      activeDense.meta.count,
      canvas.clientWidth,
      canvas.clientHeight,
    ]),
  );
  for (const engine of ["#bev", ".trial canvas"]) {
    if (engine !== "#bev") {
      await p.click("#gpu");
      await p.waitForSelector(engine, { timeout: 10000 });
      await p.waitForTimeout(1200);
      await p.screenshot({ path: "webgl.png" });
      console.log(
        await p.evaluate(() => {
          const ctx = document
            .querySelector(".trial canvas")
            .getContext("webgl2");
          return ctx.getParameter(
            ctx.getExtension("WEBGL_debug_renderer_info")
              .UNMASKED_RENDERER_WEBGL,
          );
        }),
      );
    }
    const b = await p.locator(engine).boundingBox();
    await p.mouse.move(b.x + 310, b.y + 310);
    await p.mouse.down();
    await p.evaluate(() => {
      window.stamps = [];
      function tick() {
        window.stamps.push(performance.now());
        window.handle = requestAnimationFrame(tick);
      }
      tick();
    });
    for (let i = 0; i < 40; i++)
      await p.mouse.move(b.x + 310 + 4 * i, b.y + 310);
    await p.mouse.up();
    console.log(
      engine,
      await p.evaluate(() => {
        cancelAnimationFrame(window.handle);
        const dt = stamps
          .slice(1)
          .map((t, i) => t - stamps[i])
          .sort((a, b) => a - b);
        return {
          frames: dt.length,
          fps: (1000 * dt.length) / (stamps.at(-1) - stamps[0]),
          p95: dt[Math.floor(dt.length * 0.95)],
          heap: performance.memory.usedJSHeapSize,
        };
      }),
    );
  }
  await p.click(".trial button");
} finally {
  await browser.close();
  server.close();
}
