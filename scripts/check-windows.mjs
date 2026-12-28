// Smoke-test the unpacked ZIP, never the user's profile or a pre-existing server.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { once } from "node:events";
import { chromium, expect } from "@playwright/test";

const executable = resolve(process.argv[2]);
const live = process.argv.includes("--ollama");
const screenshots = process.argv.includes("--screenshots");
const standalone = process.argv.includes("--standalone");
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
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => { if (!r.url().startsWith(url + "/")) errors.push(r.url()); });
  const click = (name) => page.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  const shot = async (name) => {
    if (screenshots) await page.screenshot({ path: "docs/images/" + name + ".jpg", quality: 89, fullPage: true });
  };
  await page.goto(url);
  await expect(page.getByRole("heading", { name: /Small tasks/ })).toBeVisible();
  await page.locator(".first-run img").evaluate((img) => img.decode());
  await shot("welcome");
  await click("Connect Ollama");
  if (screenshots) {
    // Never put a user's installed model names or paths into public screenshots.
    await page.route("**/api/settings/local-models", (route) => route.fulfill({json:{
      preferred_chat_model:"gemma3:4b", models:[{name:"gemma3:4b", usable_for_chat:true}],
    }}));
    await click("Refresh models");
    await page.getByLabel("Choose your model").selectOption("gemma3:4b");
    await expect(page.getByRole("button", { name: "Test model" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Refresh models" })).toBeEnabled();
    await expect(page.getByLabel("Choose your model")).toHaveValue("gemma3:4b");
    await shot("ollama-setup");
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
  if (standalone) {
    await click("Complete");
    await expect(page.getByText("Water the mint")).toHaveCount(0);
    assert.equal((await get("tasks")).items[0].status, "completed");
  }
  await click("Capture");
  await page.getByLabel("Note or transcript").fill("Pick up seeds");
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
    await click("Extract tasks");
    await expect(page.getByRole("heading", { name:"Suggested tasks" })).toBeVisible({ timeout: 95000 });
    assert.equal((await get("tasks")).items.length, 1);
    await click("Add Tasks");
    await expect(page).toHaveURL(/#inbox$/);
    assert((await get("tasks")).items.length > 1);
  }
  await click("Garden");
  await expect(page.locator(".garden-renderer")).toBeVisible();
  await page.locator(".spring-painting[data-visible=true]").evaluate(img => img.decode());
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
