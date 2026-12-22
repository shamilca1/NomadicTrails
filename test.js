const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const sharp = require("sharp");
const url = "http://127.0.0.1:39122";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: "39122",
    HOST: "127.0.0.1",
    TEST_DB: "memory",
    ADMIN_PASSWORD: "test",
  },
});
server.stderr.pipe(process.stderr);
let browser;
async function test() {
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", reject);
  });
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", console.error);
  for (const [width, height] of [
    [1920, 1319],
    [1435, 1115],
    [729, 1319],
    [390, 844],
    [320, 568],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height });
    for (const route of ["/", "/treks", "/booking"]) {
      await p.goto(url + route);
      await p.waitForSelector("main > *");
      await p.evaluate(() => document.fonts.ready);
      assert(
        await p.evaluate(
          () =>
            [...document.fonts].some(
              (face) =>
                face.family.includes("Proxima Nova") &&
                face.status === "loaded",
            ) && [...document.fonts].every((face) => face.status !== "error"),
        ),
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        route + width,
      );
      if (route === "/") {
        assert.equal(await p.locator(".find").getAttribute("href"), "/treks");
        assert(
          await p.evaluate(
            () =>
              document.querySelector("header img").naturalWidth === 577 &&
              document.querySelector(".find").getBoundingClientRect().bottom <
                document.querySelector("footer").getBoundingClientRect().top,
          ),
        );
      }
      if (process.env.SHOTS && route === "/")
        await sharp(await p.screenshot())
          .resize(Math.min(width, 960))
          .png()
          .toFile("test" + width + (route.slice(1) || "home") + ".png");
    }
  }
  await p.goto(url + "/treks");
  await p.locator(".dates a").nth(1).click();
  assert.equal(await p.inputValue("[name=slot]"), "2");
  const person = {
    name: "Test",
    age: "28",
    gender: "Female",
    email: "test@example.com",
    address: "Town",
    phone: "9876543210",
    payment: "12345",
  };
  for (const [key, value] of Object.entries(person))
    await p.fill("[name=" + key + "]", value);
  await p.click("form button");
  await p.waitForSelector("h2");
  await p.goto(url + "/admin");
  await p.fill("[name=password]", "test");
  await p.click("form button");
  await p.waitForSelector(".person");
  await p.locator("summary").first().click();
  await p.fill("[name=name]", "New trek");
  await p.fill("textarea", "Description");
  await p.setInputFiles("[name=image]", "public/1.webp");
  await p.click("[data-action=trek] button");
  await p.fill("[name=start]", "2099-01-01");
  await p.fill("[name=end]", "2099-01-02");
  await p.fill("[name=capacity]", "1");
  await p.click("[data-action=slot] button");
  await p.waitForSelector('[data-slot="6"]');
  const book = (payment) =>
    fetch(url + "/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...person, payment, slot: 6 }),
    }).then((r) => r.status);
  await p.click('[data-slot="6"]');
  await p.waitForSelector('button:text("Reopen slot")');
  assert.equal(await book("close"), 409);
  await p.click('[data-slot="6"]');
  await p.waitForSelector('button:text("Close slot")');
  assert.deepEqual(
    (await Promise.all([book("A"), book("B")])).sort(),
    [200, 409],
  );
  await p.click("#pause");
  await p.waitForSelector('button:text("Reopen all")');
  assert((await (await fetch(url + "/api/treks")).json()).closed);
  assert((await p.pdf()).length > 1000);
  console.log("Passed");
}
test()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    server.kill();
    await browser?.close();
  });
