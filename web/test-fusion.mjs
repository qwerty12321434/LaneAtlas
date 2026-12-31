import { chromium } from "playwright";
import assert from "node:assert/strict";
const refined = process.argv.includes("--refined");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e);
  });
  await p.goto(
    new URL(
      refined ? "../demo-fusion-v3.html" : "../demo-fusion.html",
      import.meta.url,
    ).href,
  );
  await p.waitForSelector("[data-map=new]");
  assert.equal(
    await p.locator("[data-map=new] [data-id]").count(),
    refined ? 67 : 79,
  );
  assert.equal(
    await p.locator("[data-map=old] [data-id]").count(),
    refined ? 79 : 153,
  );
  await p.screenshot({ path: refined ? "fusion-v3.png" : "fusion.png" });
  await p.getByText("Xem nút giao").click();
  const boxes = await p
    .locator("[data-map]")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("viewBox")));
  assert.equal(boxes[0], boxes[1]);
  const hit = await p.locator("[data-map=new]").evaluate((svg) => {
    for (const lane of svg.querySelectorAll("[data-id]")) {
      const point = lane
        .getPointAtLength(lane.getTotalLength() / 2)
        .matrixTransform(lane.getScreenCTM());
      if (
        document.elementFromPoint(point.x, point.y) === lane &&
        lane.dataset.id !== "L016"
      )
        return { x: point.x, y: point.y, id: lane.dataset.id };
    }
  });
  assert.ok(hit);
  await p.mouse.move(hit.x, hit.y);
  await p.waitForFunction(
    (id) => document.querySelector(".info b")?.innerText === id,
    hit.id,
  );
  await p.mouse.click(hit.x, hit.y);
  await p.mouse.move(0, 0);
  assert.equal(await p.locator(".info b").innerText(), hit.id);
  await p.getByText("Xem nút giao").click();
  await p.screenshot({
    path: refined ? "intersection-v3.png" : "intersection.png",
  });
  await p.getByLabel("Nhãn GT").click();
  assert.ok(
    (await p.locator("[data-map=new] polyline[stroke-dasharray]").count()) > 0,
  );
  await p.locator(".out").first().click();
  await p.screenshot({ path: refined ? "junction-v3.png" : "junction.png" });
  await p.getByText("Chỉ xem bản mới").click();
  assert.equal(await p.locator("[data-map]").count(), 1);
  await p.getByText("Cách đọc kết quả").click();
  await p.locator("aside").waitFor();
  if (refined) {
    const seen = new Set();
    for (let i = 0; i < 5; i++) {
      await p.getByText("Khớp thêm").click();
      assert.equal(await p.locator("[data-target]").count(), 2);
      seen.add(await p.locator(".info b").innerText());
    }
    assert.equal(seen.size, 5);
    await p.getByText("Mất khớp").click();
    assert.match(await p.locator(".info").innerText(), /V2/);
    await p.screenshot({ path: "review-v3.png" });
    await p.getByLabel("Cạnh lệch GT").click();
    assert.equal(await p.locator("[data-map=new] .mismatch").count(), 21);
    assert.equal(await p.locator("[data-map=old] .mismatch").count(), 44);
  }
  await p.setViewportSize({ width: 390, height: 840 });
  assert.equal(
    await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    true,
  );
  assert.deepEqual(errors, []);
  console.log("Demo OK");
} finally {
  await browser.close();
}
