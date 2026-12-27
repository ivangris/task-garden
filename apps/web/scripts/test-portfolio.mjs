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
      await page.screenshot({ path: fileURLToPath(new URL(`${width}-${name}.png`, output)), fullPage: true, animations: "disabled" });
    };
    await page.goto(base);
    await expect(page.getByText(/Prerecorded AI/i)).toBeVisible();
    await expect(boxes).toHaveCount(3);
    await expect(page.getByRole("heading", { name: "Approved tasks" })).toHaveCount(0);
    expect(await page.locator(".brand img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await screen("start");
    await button("How it works").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button("How it works")).toBeFocused();
    await boxes.last().uncheck();
    await button("Add 2 tasks").click();
    await expect(page.getByText("Schedule launch email")).toHaveCount(0);
    await boxes.first().check();
    await expect(page.getByText("1 of 2 approved tasks completed")).toBeVisible();
    await boxes.last().check();
    await expect(page.getByText("In full bloom")).toBeVisible();
    await screen("bloom");
    await boxes.last().uncheck();
    await button("Voice memo").click();
    await button(/Edit Order paper bags/).click();
    await expect(page.getByText(/Source:.*50 paper bags/)).toBeVisible();
    await page.getByLabel("Task title").fill("   ");
    await expect(button("Add 2 tasks")).toBeDisabled();
    await page.getByLabel("Task title").fill("Order 15 paper bags");
    await page.getByRole("combobox", { name: "Priority" }).selectOption("high");
    await screen("edit");
    await button("Add 2 tasks").click();
    await expect(page.getByText("Order 15 paper bags", { exact: true })).toBeVisible();
    await expect(page.locator("li").first().getByText("high")).toBeVisible();
    await page.getByText("Original transcript").click();
    await expect(page.getByText(/make that 15, not 50/)).toBeVisible();
    await button("Weekly recap").click();
    await button("Reveal reflection").click();
    await expect(page.getByText(/8 tasks were completed/)).toBeVisible();
    await page.getByText("See the model input").click();
    await expect(page.locator("pre")).toContainText("total_tasks_completed");
    await screen("week");
    await button("Launch note").click();
    await expect(page.getByText("1 of 2 approved tasks completed")).toBeVisible();
    await button(/Reset/).click();
    await expect(button("Add 3 tasks")).toBeEnabled();
    await button("Voice memo").click();
    await expect(button("Edit Order paper bags")).toBeVisible();
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
    expect(errors).toEqual([]);
    console.log(`${width}px: all three examples, correction, rejection, growth, reset and offline isolation passed.`);
    await context.close();
  }
} finally {
  await browser.close();
}
