import { chromium, expect } from "@playwright/test";
import { mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// No Vite server, API, local providers, or DNS. Fulfill only the actual static
// files, mounted under a subdirectory as on a portfolio site.
const root = new URL("../portfolio/dist/", import.meta.url);
const output = new URL("../../../output/portfolio/", import.meta.url);
const base = "https://portfolio.invalid/task-garden/";
const assets = new Map([[base, fileURLToPath(new URL("index.html", root))]]);
for (const asset of await readdir(new URL("assets/", root))) {
  assets.set(base + "assets/" + asset, fileURLToPath(new URL("assets/" + asset, root)));
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of [1440, 390, 320, 910]) {
    const mobile = width < 600;
    const context = await browser.newContext({
      offline: true, serviceWorkers: "block", viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile, hasTouch: mobile, reducedMotion: mobile ? "reduce" : "no-preference",
    });
    const errors = [];
    await context.route("**/*", route => {
      const request = route.request();
      const path = assets.get(request.url());
      if (path && request.method() === "GET" && ["document", "script", "stylesheet", "image"].includes(request.resourceType())) {
        return route.fulfill({ path });
      }
      errors.push("Blocked request: " + request.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on("console", msg => errors.push(msg.text()));
    page.on("pageerror", error => errors.push(error.message));
    page.on("websocket", socket => errors.push(socket.url()));
    const button = name => page.getByRole("button", { name });
    const boxes = page.getByRole("checkbox");
    const screen = async name => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const scene = await page.locator(".landscape").boundingBox();
      const canvas = await page.locator(".spring-canvas").boundingBox();
      expect(canvas.width + 1).toBeGreaterThanOrEqual(scene.width);
      expect(canvas.height + 1).toBeGreaterThanOrEqual(scene.height);
      expect(Math.abs(canvas.width - 2 * canvas.height)).toBeLessThan(2);
      await page.screenshot({ path: fileURLToPath(new URL(`${width}-${name}.png`, output)), fullPage: true, animations: "disabled" });
    };
    await page.goto(base);
    const nav = name => page.getByRole("navigation").getByRole("button", { name, exact: true }).click();
    const painting = page.locator(".spring-painting[data-visible=true]");
    await expect(page.getByText(/Prerecorded AI/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Download for Windows" })).toHaveAttribute("href",
      "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip");
    expect(await page.locator(".brand img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    expect(await page.locator(".spring-painting").evaluateAll(imgs => imgs.filter(img => img.naturalWidth).length)).toBe(4);
    if (!mobile) {
      await button("Pause garden").click();
      await button("Play garden").click();
    }
    await screen("start");
    await button("Start walkthrough").click();
    await button("How it works").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button("How it works")).toBeFocused();
    await nav("Inbox");
    await expect(boxes).toHaveCount(0);
    await button("Open Capture").click();
    await expect(page.getByText(/make that 15, not 50/)).toBeVisible();
    await button("Extract tasks").click();
    await screen("review");
    await button("Use 15 bags").click();
    await button("Edit Order 15 paper bags").click();
    await expect(page.getByText(/Source:.*50 paper bags/)).toBeVisible();
    await page.getByLabel("Task title").fill("   ");
    await expect(button("Add 2 tasks")).toBeDisabled();
    await page.getByLabel("Task title").fill("Buy 15 bags");
    await page.getByRole("combobox", { name: "Priority" }).selectOption("high");
    await screen("edit");
    await nav("Inbox");
    await expect(boxes).toHaveCount(0);
    await nav("Capture");
    await button("Add 2 tasks").click();
    await expect(page.getByText("Buy 15 bags")).toBeVisible();
    await expect(painting).toHaveAttribute("src", /dry-basin/);
    await boxes.first().check();
    await expect(painting).toHaveAttribute("src", /first-water/);
    await boxes.last().check();
    await expect(painting).toHaveAttribute("src", /superbloom/);
    await button("View garden").click();
    await screen("bloom");
    await button("New growth").click();
    await expect(painting).toHaveAttribute("src", /new-growth/);
    await button("Back to my garden").click();
    await expect(painting).toHaveAttribute("src", /superbloom/);
    await button("Explore a sample week").click();
    await button("Reveal reflection").click();
    await expect(page.getByText(/8 tasks were completed/)).toBeVisible();
    await page.getByText("See the model input").click();
    await expect(page.locator("pre")).toContainText("total_tasks_completed");
    await screen("week");
    await button("Try the launch note").click();
    await button("Extract tasks").click();
    await boxes.last().uncheck();
    await button("Add 2 tasks").click();
    await expect(page.getByText("Schedule launch email")).toHaveCount(0);
    await expect(boxes).toHaveCount(4);
    await boxes.first().uncheck();
    await expect(page.getByText(/1 of 4 complete/)).toBeVisible();
    await nav("Capture");
    await expect(button("Extract tasks")).toHaveCount(0);
    await button("Reset demo").click();
    await button("Start walkthrough").click();
    await nav("Inbox");
    await expect(boxes).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
    expect(errors).toEqual([]);
    console.log(`${width}px: all three examples, correction, rejection, growth, reset and offline isolation passed.`);
    await context.close();
  }
} finally {
  await browser.close();
}
