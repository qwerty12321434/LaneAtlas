import { createServer } from "./server.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const server = createServer().listen(0, "127.0.0.1");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:" + server.address().port + "/");
  await p.waitForSelector("#thumbs img");
  await p.waitForFunction(() => window.atlasFrame);
  await p.click("#analysis");
  await p.getByLabel("Nguồn so sánh").selectOption("history");
  assert.equal(
    await p.locator(".compare g").nth(1).locator("polyline").count(),
    34,
  );
  await p.getByLabel("Nguồn so sánh").selectOption("run");
  await p.getByLabel("Run", { exact: true }).fill("absent");
  await p.getByText("Chưa có dự đoán cho khung này.").waitFor();
  assert.equal(
    await p.locator(".compare g").nth(1).locator("polyline").count(),
    0,
  );
  if (process.argv[2]) {
    await p.getByLabel("Run", { exact: true }).fill(process.argv[2]);
    await p.getByText("Xuất JSON", { exact: true }).waitFor();
    console.log(
      "local geometry",
      await p.locator(".compare g").nth(1).locator("polyline").count(),
    );
    await p.screenshot({ path: "analysis.png" });
    for (const cam of await p
      .locator(".project option")
      .evaluateAll((nodes) => nodes.map((n) => n.value))) {
      await p.getByLabel("Camera đối chiếu").selectOption(cam);
      assert.ok(
        (await p.locator(".project image").getAttribute("href")).includes(
          "/" + cam + "/",
        ),
      );
    }
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.getByText("Xuất JSON", { exact: true }).click(),
    ]);
    assert.equal(dl.suggestedFilename(), "1531885618912467.json");
  }
  const dialog = p.locator("dialog.analysis");
  if (process.argv[2] === "toponet") {
    await dialog.getByText("Bản đồ ghép", { exact: true }).click();
    await p.waitForSelector('svg[aria-label="Đồ thị toàn chuỗi"] polyline');
    await p.screenshot({ path: "global.png" });
    const segments = dialog.locator(
      'svg[aria-label="Đồ thị toàn chuỗi"] polyline',
    );
    assert.equal(await segments.count(), 79);
    await dialog.getByText("Nút giao V3").click();
    await segments.first().waitFor();
    assert.equal(await segments.count(), 67);
    const [v3] = await Promise.all([
      p.waitForEvent("popup"),
      dialog.getByText("So sánh V2 ↔ V3").click(),
    ]);
    await v3.waitForSelector("[data-map=new]");
    assert.equal(await v3.locator("[data-map=new] [data-id]").count(), 67);
    await v3.close();
    await dialog.getByText("Bản ban đầu", { exact: true }).click();
    await segments.first().waitFor();
    assert.equal(await segments.count(), 153);
    const [tab] = await Promise.all([
      p.waitForEvent("popup"),
      dialog.getByText("So sánh song song", { exact: false }).click(),
    ]);
    await tab.waitForSelector("[data-map=new]");
    await tab.close();
    await dialog.getByText("Đánh giá", { exact: true }).click();
    await p.getByLabel("Nguồn báo cáo").selectOption("run");
    await p.getByText("Tải báo cáo JSON").waitFor();
    await p.waitForSelector(".recharts-bar-rectangle");
    await dialog.getByText("Lỗi", { exact: true }).click();
    await p.locator(".errors button").first().click();
    await p.getByText("Xuất JSON", { exact: true }).waitFor();
    await dialog.getByText("Đánh giá", { exact: true }).click();
    await p.getByLabel("Nguồn báo cáo").selectOption("history");
  }
  await dialog.getByText("Đánh giá", { exact: true }).click();
  await p.getByLabel("Nguồn báo cáo").selectOption("history");
  await p.waitForSelector(".recharts-bar-rectangle");
  await dialog.getByText("Lỗi", { exact: true }).click();
  await p.locator(".errors button").first().click();
  const time = (await dialog.locator("small").innerText()).match(/\d{16}/)[0];
  await dialog.getByText("Mở khung trên bản đồ", { exact: false }).click();
  assert.equal(await p.locator("#time").innerText(), time);
  assert.deepEqual(errors, []);
  console.log(
    "Comparison, missing prediction, chart and error navigation OK",
    time,
  );
} finally {
  await browser.close();
  server.close();
}
