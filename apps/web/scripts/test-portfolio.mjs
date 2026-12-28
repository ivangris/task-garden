import { chromium, expect } from "@playwright/test";
import { mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Default to offline checks. The opt-in release check uses fresh browser contexts
// against the public URL without credentials, saved sessions or a local API.
const live = process.argv.includes("--live");
const root = new URL("../portfolio/dist/", import.meta.url);
const output = new URL("../../../output/portfolio/", import.meta.url);
const base = live ? "https://task-garden-sunstone.glovedyarrow8.chatgpt.site/" : "https://portfolio.invalid/task-garden/";
const assets = new Map([[base, fileURLToPath(new URL("index.html", root))]]);
for (const asset of await readdir(new URL("assets/", root))) {
  assets.set(base + "assets/" + asset, fileURLToPath(new URL("assets/" + asset, root)));
}
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const width of (live ? [1440, 390] : [1440, 390, 320, 910])) {
    const mobile = width < 600;
    const context = await browser.newContext({
      offline: !live, serviceWorkers: "block", viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile, hasTouch: mobile, reducedMotion: mobile ? "reduce" : "no-preference",
    });
    const errors = [];
    expect(await context.cookies()).toHaveLength(0);
    await context.route("**/*", route => {
      const request = route.request();
      if (live) {
        if (new URL(request.url()).origin === new URL(base).origin && request.method() === "GET") return route.continue();
        errors.push("Unexpected external URL: " + new URL(request.url()).origin);
        return route.abort();
      }
      const path = assets.get(request.url());
      if (path && request.method() === "GET" && ["document", "script", "stylesheet", "image"].includes(request.resourceType())) {
        return route.fulfill({ path });
      }
      errors.push("Blocked request: " + request.url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(live ? 20000 : 4000);
    const blockedInline = [];
    page.on("console", msg => {
      if (live && msg.text().includes("Executing inline script violates") && msg.text().includes("script-src 'self'")) {
        blockedInline.push(msg.text());
      } else {
        errors.push(msg.text());
      }
    });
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
    const response = await page.goto(base);
    expect(response.status()).toBe(200);
    expect(page.url()).toBe(base);
    const painting = page.locator(".spring-painting[data-visible=true]");
    const current = page.locator('[aria-current="step"]');
    const title = page.getByLabel("Task title 1");
    const stats = page.locator(".garden-stats");
    await expect(page.getByText(/recorded the AI responses/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Download for Windows" })).toHaveAttribute("href",
      "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip");
    expect(await page.locator(".brand img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    const paintings = page.locator(".spring-painting");
    await expect(paintings).toHaveCount(4);
    await paintings.evaluateAll(imgs => Promise.all(imgs.map(img => img.decode())));
    if (!mobile) {
      await button("Pause garden").click();
      await button("Play garden").click();
    }
    await screen("start");
    await button("Walk through the demo").click();
    await expect(current).toHaveText("Capture");
    await expect(button("View garden")).toHaveCount(0);
    await screen("capture");
    await button("How it works").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(button("How it works")).toBeFocused();
    await expect(page.getByText(/make that 15, not 50/)).toBeVisible();
    await button("Extract tasks").click();
    await expect(current).toHaveText("Review");
    await expect(title).toHaveValue("Order paper bags");
    await expect(button("Use 15 bags")).toHaveCount(0);
    await screen("review");
    await title.fill("   ");
    await expect(button("Add Tasks")).toBeDisabled();
    await title.fill("Order 15 paper bags");
    await button("How to connect Ollama").click();
    await expect(page.getByRole("dialog")).toContainText("ollama pull gemma3:4b");
    await button("Close setup").click();
    await button("Back to note").click();
    await expect(boxes).toHaveCount(0);
    await button("Return to review").click();
    await expect(title).toHaveValue("Order 15 paper bags");
    await button("Add Tasks").click();
    await expect(current).toHaveText("Inbox");
    await expect(page.getByText("Order 15 paper bags")).toBeVisible();
    await expect(button("View garden")).toBeDisabled();
    await expect(painting).toHaveAttribute("src", /dry-basin/);
    await boxes.first().check();
    await expect(painting).toHaveAttribute("src", /first-water/);
    await expect(page.getByRole("status")).toContainText("27 XP");
    await boxes.last().check();
    await expect(painting).toHaveAttribute("src", /first-water/);
    await expect(page.getByRole("status")).toContainText("37 XP");
    await button("View garden").click();
    await expect(current).toHaveText("Garden");
    await expect(stats).toContainText("8%");
    await expect(stats).toContainText("1 of 12");
    await expect(button(/New growth|Superbloom|Preview growth/)).toHaveCount(0);
    await screen("garden");
    await button("Set up my own garden").click();
    await expect(current).toHaveText("Setup");
    await expect(page.getByRole("link", { name: "Install Ollama for Windows" })).toHaveAttribute("href", "https://ollama.com/download/windows");
    await screen("setup");
    await button("Back to garden").click();
    await button("Explore a weekly recap").click();
    await button("Read the reflection").click();
    await expect(page.getByText(/8 tasks were completed/)).toBeVisible();
    await page.getByText("See the model input").click();
    await expect(page.locator("pre")).toContainText("total_tasks_completed");
    await screen("week");
    await button("Back to garden").click();
    await expect(stats).toContainText("8%");
    await button("Try a typed note").click();
    await button("Back to garden").click();
    await button("Try a typed note").click();
    await button("Extract tasks").click();
    await button("Reject").last().click();
    await page.getByText(/high priority, small effort/).click();
    await page.getByRole("combobox", { name: "Priority" }).selectOption("low");
    await screen("edit");
    await button("Add Tasks").click();
    await expect(page.getByText("Schedule launch email")).toHaveCount(0);
    await expect(boxes).toHaveCount(4);
    await button("View garden").click();
    await expect(button("Try a typed note")).toHaveCount(0);
    await button("Back to Inbox").click();
    await expect(page.getByRole("status")).toContainText("37 XP");
    await boxes.nth(2).check();
    await expect(page.getByRole("status")).toContainText("47 XP");
    await boxes.nth(2).uncheck();
    await boxes.first().uncheck();
    await boxes.nth(1).uncheck();
    await expect(painting).toHaveAttribute("src", /dry-basin/);
    await expect(button("View garden")).toBeDisabled();
    await button("Restart demo").click();
    await button("Walk through the demo").click();
    await button("Extract tasks").click();
    await expect(title).toHaveValue("Order paper bags");
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
    if (blockedInline.length) {
      // Sites can append a per-request Cloudflare challenge. Keep CSP strict, and
      // tolerate a single blocked script only when the served HTML identifies it.
      expect(blockedInline).toHaveLength(1);
      const inline = await page.locator("script:not([src])").allTextContents();
      expect(inline).toHaveLength(1);
      expect(inline[0]).toContain("__CF$cv$params");
      expect(inline[0]).toContain("/cdn-cgi/challenge-platform/");
      console.warn("The demo blocked the host's inline Cloudflare challenge.");
    }
    expect(errors).toEqual([]);
    console.log(`${width}px: all three examples, correction, rejection, growth, reset and ${live ? "signed-out access" : "offline isolation"} passed.`);
    await context.close();
  }
} finally {
  await browser.close();
}
