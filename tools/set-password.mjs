// Encrypts private/card.json into vault.json with a password.
//   node tools/set-password.mjs             ask for a password, update vault.json
//   node tools/set-password.mjs --update    keep the password, save changes made to card.json
//   add --publish to either one to commit and push the result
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

const update = process.argv.includes("--update");
let password;
if (process.stdin.isTTY) {
  password = await askHidden(update ? "Current password: " : "New password: ");
  if (!update && (await askHidden("Same password again: ")) !== password) {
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
const bytes = (s) => Buffer.from(s, "base64");
// The same password and salt give the same key, so devices that are signed in stay signed in.
const old = update ? JSON.parse(readFileSync(root + "vault.json")) : null;
const rounds = old ? old.iterations : ITERATIONS;
const salt = old ? bytes(old.salt) : crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey(
  { name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds },
  base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
if (old) {
  try { await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(old.iv) }, key, bytes(old.data)); }
  catch { console.error("That isn't the current password. Nothing was changed."); process.exit(1); }
}
const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
const b64 = (b) => Buffer.from(b).toString("base64");
writeFileSync(root + "vault.json", JSON.stringify({ iterations: rounds, salt: b64(salt), iv: b64(iv), data: b64(data) }) + "\n");
console.log("vault.json updated.");

if (process.argv.includes("--publish")) {
  const git = (...a) => execFileSync("git", a, { cwd: root, stdio: "inherit" });
  git("commit", "-m", update ? "Update card" : "Change card password", "--", "vault.json");
  git("push");
  console.log("Published. The live site updates in a minute or two.");
}
