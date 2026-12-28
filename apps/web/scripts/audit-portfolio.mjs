import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../portfolio/dist/", import.meta.url));
const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter(file => !file.isDirectory());
const paintings = new Set(["dry-basin", "first-water", "new-growth", "superbloom"]);
const links = [
  "https://ollama.com/download/windows",
  "https://github.com/ivangris/task-garden/blob/main/README.md#choosing-a-local-model",
  "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.2/Task-Garden-Windows-x64.zip",
  "https://github.com/ivangris/task-garden/blob/main/README.md",
];
const checks = {
  "local or private address": /localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|192\.168\.|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.|\.local\b|\[::1\]/i,
  "private client": /VITE_|TASK_GARDEN_|\/settings\/|\/api\/chat|\/entries\/|\/data-safety|task-garden-device-id|\.sqlite|\.db\b/i,
  "machine path": /[a-z]:\\\\|\/(Users|home)\/|whisper-cli\.exe|\.env\b/i,
  "possible credential": /\bBearer\s|authorization|api[_-]?key|password\s*[:=]\s*["']|\bsk-[\w-]{18,}|gh[pousr]_[\w]{20,}|AKIA[A-Z0-9]{16}|BEGIN [A-Z ]*PRIVATE KEY/i,
  "network or persistence code": /\b(fetch|WebSocket|EventSource|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|serviceWorker)\b/,
  "debug content": /console\.(log|debug|info|trace)\(|debugger;|sourceMappingURL|raw_response|provider_metadata|transcript_metadata/,
};
for (const file of files) {
  const name = relative(dist, join(file.parentPath, file.name)).replaceAll("\\", "/");
  const art = name.match(/^assets\/([\w-]+)-[\w-]{8}\.webp$/);
  if (file.isFile() && art && paintings.delete(art[1])) {
    const original = new URL("../public/assets/sunstone/" + art[1] + ".webp", import.meta.url);
    if (!(await readFile(original)).equals(await readFile(dist + name))) throw new Error("Unexpected painting: " + name);
    continue;
  }
  if (!file.isFile() || !/^(index\.html|assets\/[\w-]+\.(css|js|svg))$/.test(name)) {
    throw new Error(`Unexpected file in portfolio: ${name}`);
  }
  const text = await readFile(dist + name, "utf8");
  for (const [issue, pattern] of Object.entries(checks)) {
    if (pattern.test(text)) throw new Error(`${name}: ${issue}`);
  }
  // React's XML namespaces and error decoder strings are identifiers, not requests.
  const external = links.reduce((body, link) => body.replaceAll(JSON.stringify(link), '""'), text).replace(/https?:\/\/(www\.w3\.org\/|reactjs\.org\/docs\/error-decoder\.html|react\.dev\/errors\/)/g, "");
  if (/\b(https?|wss?):\/\//i.test(external)) throw new Error(`${name}: unreviewed URL`);
  if (name === "index.html" && !text.includes("connect-src 'none'")) throw new Error("Missing connection policy");
}
if (paintings.size) throw new Error("Missing garden art: " + [...paintings]);
console.log(`Portfolio audit passed: ${files.length} static files checked.`);
