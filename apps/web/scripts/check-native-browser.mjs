// Opt-in Windows test. Browser-managed model downloads can be several GB.
// Run only against a local portfolio preview, never a personal browser profile.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const install = process.argv.includes("--install");
const profile = resolve("output/browser-qa/chrome");
const wav = resolve("output/browser-qa/voice.wav");
mkdirSync(profile, { recursive: true });
execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `
  $ErrorActionPreference = "Stop"
  Add-Type -AssemblyName System.Speech
  $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $speaker.SetOutputToWaveFile($env:DEMO_WAV)
  $speaker.Speak("Water the garden tomorrow. Call the dentist on Tuesday.")
  $speaker.Dispose()
`], { env: { ...process.env, DEMO_WAV: wav } });

const context = await chromium.launchPersistentContext(profile, {
  channel: "chrome",
  // Playwright normally disables Chrome's model/component updates. Use a dedicated profile.
  ignoreDefaultArgs: true,
  args: ["--headless=new", "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + profile, "--remote-debugging-pipe", "--use-fake-device-for-media-stream", "--deny-permission-prompts", "about:blank"],
});
try {
  const page = context.pages()[0];
  const url = "http://127.0.0.1:4174/";
  const external = [];
  page.on("request", r => { if (!r.url().startsWith(url)) external.push(new URL(r.url()).origin); });
  page.on("pageerror", error => console.error(error.message));
  const button = name => page.getByRole("button", { name, exact: true });
  const note = page.getByLabel("Your note");
  const status = () => page.evaluate(async () => {
    const speech = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    const english = [{type:"text", languages:["en"]}];
    return {
      version: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0],
      model: await window.LanguageModel?.availability({expectedInputs:english, expectedOutputs:english}),
      speech: await speech?.available?.({langs:["en-US"], processLocally:true}),
    };
  });
  page.on("console", msg => { if (msg.type() === "warning") console.log(msg.text().slice(0, 220)); });
  await context.grantPermissions([], { origin: url });
  await page.goto(url);
  // A file-backed track with silence on both sides keeps real room audio out of the test.
  // Only supply the input; Chrome still performs local recognition and returns real events.
  await page.evaluate(async encoded => {
    const permission = await navigator.permissions.query({name:"microphone"});
    if (permission.state !== "denied") throw Error("Expected microphone permission to be denied");
    const ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!ctor) return;
    const audio = new AudioContext();
    const sample = await audio.decodeAudioData(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
    const output = audio.createMediaStreamDestination();
    const start = ctor.prototype.start;
    ctor.prototype.start = function () {
      if (!this.processLocally) throw Error("Remote speech not allowed");
      const player = audio.createBufferSource();
      player.buffer = sample;
      player.connect(output);
      audio.resume();
      start.call(this, output.stream.getAudioTracks()[0]);
      player.start(audio.currentTime + 1);
    };
  }, readFileSync(wav).toString("base64"));
  await button("Try your own note").click();
  console.log("Initial capabilities:", await status());
  await button("Check dictation").click();
  await expect(button("Check dictation")).toHaveCount(0);
  console.log("Speech option:", await page.locator(".composer button").innerText());
  if (install && await button("Install English dictation").isVisible()) {
    await button("Install English dictation").click();
    await expect(page.getByText("Preparing English dictation…")).toHaveCount(0, {timeout:150000});
  }
  let transcript = "";
  if (await button("Dictate").isVisible() && await button("Dictate").isEnabled()) {
    await button("Dictate").click();
    await page.waitForTimeout(9500);
    if (await button("Stop dictation").count()) await button("Stop dictation").click();
    await expect(note).toBeEditable({ timeout: 15000 });
    transcript = await note.inputValue();
    console.log("Recognized test words:", ["water", "garden", "dentist"].filter(word => transcript.toLowerCase().includes(word)));
  } else console.log("No speech run:", await page.getByRole("alert").allTextContents());

  const state = await status();

  console.log("After speech check:", state);
  if (state.model === "available" || (install && ["downloadable","downloading"].includes(state.model))) {
    if (!transcript) await note.fill("Water the garden tomorrow. Call the dentist on Tuesday.");
    await page.getByRole("button", { name: /use browser AI/i }).click();
    await expect(page.locator('.suggestions, [role="alert"]')).toBeVisible({ timeout: 420000 });
    const titles = await page.locator(".suggestions input").evaluateAll(nodes => nodes.map(n => n.value));
    console.log("Suggested titles:", titles);
    expect(titles.join(" ")).toMatch(/garden/i);
    expect(titles.join(" ")).toMatch(/dentist/i);
    await expect(page.locator(".suggestions")).toContainText("Keep");
    await expect(button("Add Tasks")).toBeEnabled();
  } else console.log("No browser model run.");
  expect(external).toEqual([]);
  if (!/garden/i.test(transcript) || !/dentist/i.test(transcript) || !await button("Add Tasks").count()) {
    process.exitCode = 2;
  } else {
    await button("Inbox").click();
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await button("Capture").click();
    await button("Add Tasks").click();
    await expect(page.getByRole("checkbox")).toHaveCount(2);
    console.log("Speech to local model to explicit review and confirmation passed.");
  }
} finally {
  await context.close();
}
