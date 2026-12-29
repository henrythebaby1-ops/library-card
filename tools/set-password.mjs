// Encrypts private/card.json into vault.json with a password.
//   node tools/set-password.mjs             ask for a password, update vault.json
//   node tools/set-password.mjs --publish   same, then commit and push it
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { webcrypto as crypto } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const ITERATIONS = 600000;

function askHidden(label) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130);
        value = ch === "\u007f" ? value.slice(0, -1) : value + ch;
      }
    };
    stdin.on("data", onData);
  });
}

let password;
if (process.stdin.isTTY) {
  password = await askHidden("New password: ");
  if ((await askHidden("Same password again: ")) !== password) {
    console.error("Those didn't match. Nothing was changed.");
    process.exit(1);
  }
} else {
  password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
}
if (password.length < 8) {
  console.error("Use at least 8 characters. Nothing was changed.");
  process.exit(1);
}

const plain = readFileSync(root + "private/card.json");
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey(
  { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
  base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
const b64 = (b) => Buffer.from(b).toString("base64");
writeFileSync(root + "vault.json", JSON.stringify({ iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(data) }) + "\n");
console.log("vault.json updated.");

if (process.argv.includes("--publish")) {
  const git = (...a) => execFileSync("git", a, { cwd: root, stdio: "inherit" });
  git("commit", "-m", "Change card password", "--", "vault.json");
  git("push");
  console.log("Published. The live site updates in a minute or two.");
}
