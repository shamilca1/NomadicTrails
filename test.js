const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const sharp = require("sharp");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");

async function testRenderBinding() {
  const live = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      RENDER: "true",
      HOST: "127.0.0.1",
      PORT: "0",
      TEST_DB: "memory",
      ADMIN_PASSWORD: randomUUID(),
      START_CLOSED: "1",
    },
  });
  live.stderr.pipe(process.stderr);
  try {
    const [line] = await Promise.race([
      once(live.stdout, "data"),
      once(live, "exit").then(() => {
        throw Error("Render startup failed");
      }),
    ]);
    const match = /listening on 0\.0\.0\.0:(\d+)/.exec(line.toString());
    assert(match, line.toString());
    const response = await fetch(`http://127.0.0.1:${match[1]}/healthz`);
    assert.deepEqual(await response.json(), { ok: true });
  } finally {
    live.kill();
  }
}

const url = "http://127.0.0.1:39122";
const server = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: "39122",
    RENDER: "",
    HOST: "127.0.0.1",
    TEST_DB: "memory",
    ADMIN_PASSWORD: "test",
  },
});
server.stderr.pipe(process.stderr);
let browser;
async function test() {
  const startup = await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", reject);
  });
  assert.match(startup.toString(), /listening on 127\.0\.0\.1:39122/);
  await testRenderBinding();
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
  await p.waitForSelector("#today");
  assert.equal(await p.textContent("#today strong"), "1");
  assert.equal(await p.textContent("#this-month strong"), "1");
  for (const width of [320, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: 850 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Admin overflow at " + width,
    );
    if (process.env.ADMIN_SHOTS)
      await p.screenshot({ path: "admin-" + width + ".png", fullPage: true });
  }
  await p.click(".received");
  await p.click("#received");
  await p.waitForSelector(".person");
  await p.keyboard.press("Escape");
  const month = await p.textContent(".month strong");
  await p.click('[data-month="1"]');
  assert.notEqual(await p.textContent(".month strong"), month);
  await p.click('[data-month="0"]');
  assert.equal(await p.textContent(".month strong"), month);
  await p.locator("[data-jump]").first().click();
  await p.waitForSelector(".day.scheduled:focus");
  await p.click('[data-view="2"]');
  await p.waitForSelector(".person");
  await p.selectOption("#slotFilter", "1");
  assert.equal(await p.locator(".person").count(), 0);
  await p.selectOption("#slotFilter", "2");
  await p.evaluate(() => {
    window.print = () => {
      window.printed = document.querySelector("#printout").textContent;
    };
  });
  await p.click("#print");
  await p.waitForFunction(() => window.printed?.includes("test@example.com"));
  await p.emulateMedia({ media: "print" });
  assert(await p.isVisible("#printout .person"));
  assert(!(await p.isVisible("#counts")));
  assert((await p.pdf()).length > 1000);
  await p.emulateMedia({ media: "screen" });
  await p.keyboard.press("Escape");
  await p.click("#add-trek");
  await p.fill("[name=name]", "New trek");
  await p.fill("textarea", "Description");
  await p.setInputFiles("[name=image]", "public/1.webp");
  await p.click("[data-action=trek] button");
  await p.fill("[name=start]", "2099-01-01");
  await p.fill("[name=end]", "2099-01-02");
  await p.fill("[name=capacity]", "1");
  await p.click("[data-action=slot] button");
  await p.waitForSelector('[data-slot="6"]');
  await p.click('[data-day="2099-01-02"].scheduled');
  await p.click('[data-trip="6"]');
  assert.equal(await p.inputValue("#slotFilter"), "6");
  await p.keyboard.press("Escape");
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
  p.once("dialog", (d) => d.accept());
  await p.click("#pause");
  await p.waitForSelector('button:text("Reopen all")');
  assert((await (await fetch(url + "/api/treks")).json()).closed);
  assert((await p.pdf()).length > 1000);
  await p.click("#logout");
  await p.waitForSelector(".login");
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
