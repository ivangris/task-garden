// Smoke-test the unpacked ZIP, never the user's profile or a pre-existing server.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { once } from "node:events";
import { chromium, expect } from "@playwright/test";

const executable = resolve(process.argv[2]);
const live = process.argv.includes("--ollama");
const screenshots = process.argv.includes("--screenshots");
const standalone = process.argv.includes("--standalone");
const voice = process.argv.includes("--voice");
let url;
const folder = resolve("output/desktop-checks");
mkdirSync(folder, { recursive: true });
const profile = resolve(mkdtempSync(folder + "/trial-"));
let child;
async function stop() {
  if (child?.exitCode === null && child.kill()) await once(child, "exit");
}
async function start(trial) {
  url = trial ? "http://127.0.0.1:8766" : "http://127.0.0.1:8765";
  const env = { ...process.env, LOCALAPPDATA: profile, TASK_GARDEN_DATABASE_URL: "invalid://must-not-be-used" };
  if (standalone) {
    for (const key of Object.keys(env)) {
      if (/^(path$|python|node|virtual_env|ollama)/i.test(key)) delete env[key];
    }
    env.PATH = [resolve(env.SystemRoot, "System32"), env.SystemRoot].join(";");
  }
  child = spawn(executable, trial ? ["--no-browser", "--try-new"] : ["--no-browser"], {
    windowsHide: true,
    cwd: profile,
    env,
  });
  child.stderr.on("data", (data) => process.stderr.write(data));
  let output = "";
  for await (const chunk of child.stdout) {
    output += chunk;
    if (output.includes("Ctrl+C")) break;
  }
  assert(output.toLowerCase().includes(profile.toLowerCase()) && output.includes(url), "Launch failed: " + output);
}
async function get(route) {
  const r = await fetch(url + "/api/" + route, { signal: AbortSignal.timeout(12000) });
  assert.equal(r.status, 200);
  return r.json();
}

let browser;
try {
  await start(false);
  assert.equal((await get("settings")).start_mode, null);
  for (const route of ["tasks", "entries", "projects"]) assert.deepEqual((await get(route)).items, []);
  assert.equal((await fetch(url + "/api/settings", {
    method: "PATCH", headers: { Origin: "https://example.org", "Content-Type": "application/json" }, body: "{}",
  })).status, 403);
  const args = [];
  if (voice) {
    const wav = resolve(profile, "synthetic.wav");
    execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `
      $ErrorActionPreference = "Stop"
      Add-Type -AssemblyName System.Speech
      $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
      $speaker.SetOutputToWaveFile($env:DEMO_WAV)
      $speaker.Speak("Water the garden tomorrow.")
      $speaker.Dispose()
    `], { env: { ...process.env, DEMO_WAV: wav } });
    args.push("--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
      "--use-file-for-fake-audio-capture=" + wav);
  }
  browser = await chromium.launch({ args });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    // The recorder previews its own in-memory audio before transcription.
    if (voice && r.resourceType() === "media" && r.url().startsWith("blob:" + url + "/")) return;
    if (!r.url().startsWith(url + "/")) errors.push(r.url());
  });
  const click = (name) => page.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  // Use versioned filenames so GitHub's image cache can't mix releases.
  const shot = async (name, clip) => {
    await page.screenshot({
      path: "docs/images/beta2-" + name + ".jpg", quality: 94, clip, animations: "disabled",
    });
  };
  await page.goto(url);
  await expect(page.getByRole("heading", { name: /Your garden grows/ })).toBeVisible();
  await page.locator(".first-run img").evaluate((img) => img.decode());
  if (screenshots) {
    const title = await page.locator(".first-run h1").boundingBox();
    await shot("start", { x: 0, y: title.y - 32, width: 1280, height: 800 - title.y + 32 });
  }
  await click("Connect Ollama");
  const example = page.getByLabel("Example download");
  await example.selectOption("llama3.2:3b");
  await expect(page.locator(".guide-command code")).toHaveText("ollama pull llama3.2:3b");
  await example.selectOption("gemma3:4b");
  if (screenshots) {
    // Never put a user's installed model names or paths into public screenshots.
    await page.route("**/api/settings/local-models", (route) => route.fulfill({json:{
      preferred_chat_model:"gemma3:4b", models:[{name:"gemma3:4b", usable_for_chat:true}, {name:"llama3.2:3b", usable_for_chat:true}],
    }}));
    await click("Refresh models");
    await page.getByLabel("Choose your model").selectOption("gemma3:4b");
    await expect(page.getByRole("button", { name: "Test model" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Refresh models" })).toBeEnabled();
    await expect(page.getByLabel("Choose your model")).toHaveValue("gemma3:4b");
    const guide = await page.locator(".ollama-guide").boundingBox();
    await shot("models", { x: 0, y: guide.y - 20, width: 820, height: guide.height + 48 });
    await page.unroute("**/api/settings/local-models");
  }
  await page.setViewportSize({width:375,height:812});
  await page.route("**/api/settings/local-models", (route) => route.fulfill({json:{ models:[] }}));
  await click("Refresh models");
  await expect(page.getByRole("button", { name:"Test model" })).toBeDisabled();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.unroute("**/api/settings/local-models");
  await click("Back");
  await click("Start manually");
  await expect(page).toHaveURL(/#inbox$/);
  await page.goto(url);
  await expect(page).toHaveURL(/#inbox$/);
  await click("Add manually");
  await page.getByLabel("Title").fill("Water the mint");
  await click("Create Task");
  await expect(page.getByText("Water the mint")).toBeVisible();
  if (standalone || screenshots) {
    await click("Complete");
    await expect(page.getByText("Water the mint")).toHaveCount(0);
    assert.equal((await get("tasks")).items[0].status, "completed");
  }
  await click("Capture");
  await click("Show me around");
  await expect(page.locator("[data-coached]")).toHaveAttribute("aria-label", "Note or transcript");
  await page.getByLabel("Note or transcript").fill("Pick up seeds");
  await expect(page.locator("[data-coached]")).toHaveText("Set up Ollama");
  await click("Close tour");
  await click("Save note");
  await expect(page.getByText("Note saved", { exact:false })).toBeVisible();
  assert.equal((await get("entries")).items.length, 1);
  await page.setViewportSize({width:1280,height:800});
  await click("Settings");
  await click("Ollama setup");
  if (live) {
    await page.getByLabel("Choose your model").selectOption("gemma3:4b");
    await click("Test model");
    await expect(page.getByText(/The test wasn't saved/)).toBeVisible({ timeout: 95000 });
    assert.equal((await get("entries")).items.length, 1);
    assert.equal((await get("tasks")).items.length, 1);
    await click("Save and open Capture");
    await expect(page).toHaveURL(/#capture$/);
    assert.equal((await get("settings")).extraction_model, "gemma3:4b");
    await page.getByLabel("Note or transcript").fill("Return the library books tomorrow. Pick up six bananas.");
    await click("Show me around");
    await expect(page.locator("[data-coached]")).toHaveText("Extract tasks");
    await click("Extract tasks");
    await expect(page.getByRole("heading", { name:"Suggested tasks" })).toBeVisible({ timeout: 95000 });
    assert.equal((await get("tasks")).items.length, 1);
    await expect(page.locator(".review-card__header input").first()).toHaveAttribute("data-coached", "");
    await expect(page.locator(".tg-guide a")).toHaveAttribute("href", /#choosing-a-local-model$/);
    if (screenshots) {
      await page.setViewportSize({ width: 1120, height: 1080 });
      await page.evaluate(() => window.scrollTo(0, 0));
      const review = await page.locator(".review-surface").boundingBox();
      await shot("guided-review", { x: 0, y: 0, width: 1120, height: review.y + review.height + 22 });
    }
    await click("Next");
    await expect(page.locator("[data-coached]")).toHaveText("Add Tasks");
    await click("Add Tasks");
    await expect(page).toHaveURL(/#inbox$/);
    assert((await get("tasks")).items.length > 1);
  }
  if (voice) {
    await click("Settings");
    await page.getByLabel("STT provider").selectOption("whisper_cpp");
    await page.getByLabel("STT model").fill("ggml-base.en.bin");
    await page.getByLabel("whisper.cpp executable").fill(resolve(
      process.env.TASK_GARDEN_QA_WHISPER ?? "tools/whisper.cpp/bin/Release/whisper-cli.exe"));
    await page.getByLabel("Whisper model path").fill(resolve("data/models/whisper/ggml-base.en.bin"));
    const saved = page.waitForResponse(r => r.request().method() === "PATCH" && r.url().endsWith("/settings"));
    await click("Save Settings");
    assert.equal((await saved).status(), 200);
    assert.equal((await get("settings")).stt_ready, true);
    await page.reload();
    await click("Capture");
    const before = (await get("tasks")).items.length;
    await click("Start recording");
    await expect(page.getByRole("button", { name: "Stop recording" })).toBeVisible();
    await page.waitForTimeout(4300); // Let the synthetic phrase play through the real recorder.
    await click("Stop recording");
    await expect(page.getByLabel("Note or transcript")).toHaveValue(/garden/i, { timeout: 45000 });
    if (live) await expect(page.getByRole("heading", { name: "Suggested tasks" })).toBeVisible({ timeout: 95000 });
    assert.equal((await get("tasks")).items.length, before);
    assert((await get("entries")).items.some(entry => entry.source_type === "audio_transcript" && /garden/i.test(entry.raw_text)));
    console.log("Synthetic voice through browser recording, FFmpeg and whisper.cpp passed.");
  }
  await click("Garden");
  await expect(page.locator(".garden-renderer")).toBeVisible();
  await page.locator(".spring-painting[data-visible=true]").evaluate(img => img.decode());
  if (screenshots) {
    await page.setViewportSize({width:1120, height:760});
    const garden = page.locator(".garden-renderer");
    const gardenShot = async (name, stage) => {
      await expect(garden).toHaveClass(new RegExp("garden-renderer--" + stage));
      await garden.locator(".spring-painting[data-visible=true]").evaluate(img => img.decode());
      await page.mouse.move(0, 0);
      const box = await garden.boundingBox();
      await shot(name, { x: 0, y: 0, width: box.width, height: box.y + box.height });
    };
    await gardenShot("first-water", "recovering");
    await click("Preview growth");
    await click("Superbloom");
    await gardenShot("sunstone", "lush");
    await click("Back to my garden");
  }
  assert.deepEqual(errors, []);
  await page.close();
  await stop();
  await start(false);
  assert.equal((await get("settings")).start_mode, live ? "ollama" : "manual");
  assert.equal((await get("tasks")).items.some((task) => task.title === "Water the mint"), true);
  await stop();
  await start(true);
  assert.equal((await get("settings")).start_mode, null);
  for (const route of ["tasks", "entries", "projects"]) assert.deepEqual((await get(route)).items, []);
  const newUser = await browser.newPage();
  await newUser.goto(url);
  await expect(newUser.getByRole("button", {name: "Connect Ollama"})).toBeVisible();
  if (live) {
    await newUser.getByRole("button", {name: "Connect Ollama"}).click();
    await newUser.getByLabel("Choose your model").selectOption("gemma3:4b");
    await newUser.getByRole("button", {name: "Test model"}).click();
    await newUser.getByRole("button", {name: "Save and open Capture"}).click({timeout: 90000});
    await expect(newUser).toHaveURL(/#capture$/);
    for (const route of ["tasks", "entries", "projects"]) assert.deepEqual((await get(route)).items, []);
  }
  console.log("Clean launch, manual use, setup, local requests and garden passed." + (live ? " Live Ollama extraction and review passed." : ""));
} finally {
  await browser?.close();
  await stop();
}
