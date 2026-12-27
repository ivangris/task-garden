// Collect third-party notices from the isolated build environment, not the user's profile.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const packEnv = join(root, "output/pack-env");
const read = path => readFileSync(path, "utf8").trim();
const notices = new Map();

function add(label, path) {
  const license = read(path);
  if (!license || license.includes("\u0000")) throw new Error("Invalid notice: " + label);
  if (!notices.has(license)) notices.set(license, new Set());
  notices.get(license).add(label);
}

const licenseFile = /^(?:licen[cs]e|copying|notice|copyright)(?:[._-].*)?$/i;
const { packages } = JSON.parse(read(join(root, "package-lock.json")));
for (const [folder, pkg] of Object.entries(packages)) {
  if (!folder.startsWith("node_modules/") || pkg.dev || pkg.link) continue;
  const name = folder.slice("node_modules/".length);
  const label = name + " " + pkg.version;
  const files = readdirSync(join(root, folder)).filter(file => licenseFile.test(file));
  for (const file of files) add(label, join(root, folder, file));
  if (files.length) continue;
  // Some sibling MIT packages do not repeat their publisher's license file.
  if (pkg.license === "MIT" && name.startsWith("@radix-ui/")) {
    add(label, join(root, "node_modules/@radix-ui/react-tooltip/LICENSE"));
  } else if (pkg.license === "MIT" && name === "react-remove-scroll-bar") {
    add(label, join(root, "node_modules/react-remove-scroll/LICENSE"));
  } else {
    throw new Error("Review missing notice for " + label);
  }
}

const home = read(join(packEnv, "pyvenv.cfg")).match(/^home = (.+)$/m)[1].trim();
add("Python", join(home, "LICENSE.txt"));
const python = join(packEnv, "Lib/site-packages");
for (const folder of readdirSync(python).filter(d => d.endsWith(".dist-info"))) {
  if (/^(task_garden_api|pip|psycopg|psycopg_binary|watchfiles)-/.test(folder)) continue;
  const dir = join(python, folder);
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(file => file.isFile() && licenseFile.test(file.name));
  if (!files.length) throw new Error("Review missing notice for " + folder);
  for (const file of files) add(folder.replace(/\.dist-info$/, ""), join(file.parentPath, file.name));
}

const sections = ["Task Garden | Third-party notices",
  "Includes runtime and build dependencies. Some may not be included in this distribution."];
for (const [text, names] of notices) sections.push([...names].join(", ") + "\n\n" + text);
writeFileSync(join(resolve(process.argv[2]), "THIRD-PARTY-NOTICES.txt"), sections.join("\n\n----\n\n") + "\n", {flag:"wx"});
