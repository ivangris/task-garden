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
    page.setDefaultTimeout(live ? 20000 : 12000);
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
      await expect.poll(() => page.locator(".landscape").evaluate(element => {
        const scene = element.getBoundingClientRect();
        const canvas = element.querySelector(".spring-canvas").getBoundingClientRect();
        return canvas.width + 1 >= scene.width && canvas.height + 1 >= scene.height &&
          Math.abs(canvas.width - 2 * canvas.height) < 2;
      }), { message: "The 2:1 painting should cover the garden after layout settles" }).toBe(true);
      await page.screenshot({ path: fileURLToPath(new URL(`${width}-${name}.png`, output)), fullPage: true, animations: "disabled" });
    };
    const response = await page.goto(base);
    expect(response.status()).toBe(200);
    expect(page.url()).toBe(base);
    const painting = page.locator(".spring-painting[data-visible=true]");
    const stats = page.locator(".garden-stats");
    const target = page.locator("[data-coached]");
    const hint = async (selector) => {
      await expect(page.locator(selector + "[data-coached]")).toBeVisible();
      const anchor = await target.boundingBox();
      const callout = await page.locator(".tg-guide").boundingBox();
      expect(callout.x).toBeGreaterThanOrEqual(0);
      expect(callout.x + callout.width).toBeLessThanOrEqual(width);
      expect(callout.y >= anchor.y + anchor.height || callout.y + callout.height <= anchor.y ||
        callout.x >= anchor.x + anchor.width).toBeTruthy();
    };
    await expect(page.getByText(/recorded AI suggestions/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "Download for Windows" })).toHaveAttribute("href",
      "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.2/Task-Garden-Windows-x64.zip");
    await screen("start");
    await button("Walk through the demo").click();
    await hint(".source");
    await screen("capture");
    await button("Next").click();
    await hint(".extract");
    await target.click();
    await hint('[aria-label="Task title 2"]');
    await expect(target).toHaveValue("Buy bananas");
    await expect(page.locator(".tg-guide a")).toHaveAttribute("href", "https://github.com/ivangris/task-garden/blob/main/README.md#choosing-a-local-model");
    await screen("review");
    await target.fill(" ");
    await expect(button("Add Tasks")).toBeDisabled();
    await target.fill("Buy six bananas");
    await button("Next").click();
    await hint(".approve");
    await target.click();
    await hint(".select-task");
    await expect(page.getByText("Buy six bananas")).toBeVisible();
    await expect(painting).toHaveAttribute("src", /dry-basin/);
    await boxes.first().check();
    await hint(".view-garden");
    await expect(painting).toHaveAttribute("src", /first-water/);
    await expect(page.locator("article [role=status]")).toContainText("12 XP");
    await boxes.last().check();
    await target.click();
    await hint(".garden-stats");
    await expect(stats).toContainText("6%");
    await expect(stats).toContainText("1 of 12");
    await screen("garden");
    await button("Next").click();
    await hint(".setup-help");
    await target.click();
    await expect(page.getByRole("link", { name: "Install Ollama for Windows" })).toHaveAttribute("href", "https://ollama.com/download/windows");
    await screen("setup");
    await button("Close setup").click();
    await button(/^Recap$/).click();
    await button("Read the reflection").click();
    await expect(page.getByText(/8 tasks were completed/)).toBeVisible();
    await page.getByText("See the model input").click();
    await expect(page.locator("pre")).toContainText("total_tasks_completed");
    await button("Capture").click();
    await button("Book launch").click();
    await button("Extract tasks").click();
    await button("Reject").last().click();
    await page.getByText(/high priority, small effort/).click();
    await page.getByRole("combobox", { name: "Priority" }).selectOption("low");
    await button("Back to note").click();
    await button("Return to review").click();
    await button("Add Tasks").click();
    await expect(page.getByText("Schedule launch email")).toHaveCount(0);
    await expect(boxes).toHaveCount(4);
    await boxes.first().check();
    await expect(page.getByRole("status")).toContainText("34 XP");
    await boxes.first().uncheck();
    await boxes.nth(2).uncheck();
    await boxes.nth(3).uncheck();
    await expect(painting).toHaveAttribute("src", /dry-basin/);
    await button("Restart demo").click();
    await button("Try your own note").click();
    await screen("personal");
    await page.getByLabel("Your note").fill("Walk the dog and buy coffee.\nCall Sam");
    await button("Make checklist").click();
    await expect(page.getByLabel("Task title 3")).toHaveValue("Call Sam");
    await button(/^Inbox/).click();
    await expect(boxes).toHaveCount(0);
    await button("Capture").click();
    await button("Add Tasks").click();
    await expect(boxes).toHaveCount(3);
    await button("Take the tour").click();
    await hint(".source");
    await page.keyboard.press("Escape");
    await expect(target).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
    if (!live && width === 1440) {
      // The browser controls native models and language packs. Exercise both boundaries
      // with test doubles, not a real device download or a microphone permission.
      await context.addInitScript(() => {
        window.SpeechRecognition = class {
          static async available(options) { return options.processLocally ? "available" : "unavailable"; }
          set processLocally(value) { this.local = value; }
          get processLocally() { return this.local; }
          start() {
            if (!this.local) throw Error("Cloud speech is not allowed");
            this.onresult({ results: [{ 0: { transcript: "Buy bread" }, isFinal: true }] });
          }
          stop() { this.onend(); }
          abort() {}
        };
        let attempt = 0;
        Object.defineProperty(window, "LanguageModel", { configurable: true, value: {
          availability: async () => "downloadable",
          create: async () => ({
            prompt: async input => input.includes("Buy bread") && attempt++ ? '{"titles":["Buy two loaves"]}' : '{"titles":[null]}',
            destroy() {},
          }),
        } });
      });
      await page.reload();
      await button("Try your own note").click();
      await button("Check dictation").click();
      await button("Dictate").click();
      await button("Stop dictation").click();
      await expect(page.getByLabel("Your note")).toHaveValue("Buy bread");
      await button(/use browser AI/i).click();
      await expect(page.getByRole("alert")).toContainText("couldn’t");
      await expect(page.getByLabel("Your note")).toHaveValue("Buy bread");
      await page.getByLabel("Your note").fill("Buy bread, two loaves");
      await button(/use browser AI/i).click();
      await expect(page.getByLabel("Task title 1")).toHaveValue("Buy two loaves");
      await button("Add Tasks").click();
      await expect(boxes).toHaveCount(1);
    }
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
