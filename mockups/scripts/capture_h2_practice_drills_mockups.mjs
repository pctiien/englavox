import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Captures every H2 artboard from the static HTML into PNG files using Chrome DevTools Protocol.
// Requires a running Chrome with a page target (default http://localhost:9222/json/list) and Node 22+.
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, "..", "..");
const htmlFile = path.join(root, "mockups", "englavox_h2_practice_drills_mockups.html");
const outputDir = path.join(root, "mockups");
const cdpListUrl = process.env.CDP_URL ?? "http://localhost:9222/json/list";

const targets = await (await fetch(cdpListUrl)).json();
const page = targets.find((target) => target.type === "page");
if (!page) throw new Error("No Chrome page target found. Start Chrome with --remote-debugging-port=9222.");
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const exceptions = [];
const send = (method, params) => new Promise((resolve) => {
  const messageId = ++id;
  pending.set(messageId, resolve);
  ws.send(JSON.stringify({ id: messageId, method, params }));
});
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    pending.get(message.id)(message.result);
    pending.delete(message.id);
  } else if (message.method === "Runtime.exceptionThrown") {
    exceptions.push(message.params.exceptionDetails.text ?? "exception");
  }
};
await new Promise((resolve) => (ws.onopen = resolve));
await send("Page.enable", {});
await send("Runtime.enable", {});
await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 1200, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: pathToFileURL(htmlFile).href });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await wait(2500);

const evaluate = async (expression) => {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result?.value;
};

await evaluate(`Promise.all([...document.images].map((img) => img.complete ? true : new Promise((resolve) => { img.onload = img.onerror = resolve; })))`);
await wait(400);
const boards = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('section.artboard[data-artboard]')].map((el) => {
  const rect = el.getBoundingClientRect();
  return { id: el.getAttribute('data-artboard'), x: rect.x + window.scrollX, y: rect.y + window.scrollY, w: rect.width, h: rect.height };
}))`));
for (const board of boards) {
  const shot = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: board.x, y: board.y, width: board.w, height: board.h, scale: 1 },
  });
  const output = path.join(outputDir, `englavox_h2drill_${board.id}.png`);
  writeFileSync(output, Buffer.from(shot.data, "base64"));
  console.log(`captured ${board.id} ${Math.round(board.w)}x${Math.round(board.h)}`);
}

const checks = JSON.parse(await evaluate(`JSON.stringify({
  boardCount: document.querySelectorAll('section.artboard[data-artboard]').length,
  desktopShells: document.querySelectorAll('.app .sidebar').length,
  mobileShells: document.querySelectorAll('.m-app .m-rail').length,
  emptyDesktopApps: [...document.querySelectorAll('.app')].filter((el) => el.children.length === 0).length,
  emptyMobileApps: [...document.querySelectorAll('.m-app')].filter((el) => el.children.length === 0).length,
  emptyStaticContent: [...document.querySelectorAll('[data-static-content-key]')].filter((el) => el.children.length === 0).length,
  brokenImages: [...document.images].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src')),
  placeholderText: [...document.querySelectorAll('section.artboard')].filter((el) => /\bundefined\b|\bNaN\b/.test(el.innerText)).map((el) => el.getAttribute('data-artboard')),
  horizontalOverflow: [...document.querySelectorAll('section.artboard')].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.getAttribute('data-artboard'))
})`));
console.log("checks", JSON.stringify(checks));
console.log("exceptions", exceptions.length);
if (checks.boardCount !== 13 || checks.desktopShells !== 8 || checks.mobileShells !== 4 || checks.emptyDesktopApps || checks.emptyMobileApps || checks.emptyStaticContent || checks.brokenImages.length || checks.placeholderText.length || checks.horizontalOverflow.length || exceptions.length) {
  process.exitCode = 1;
}
ws.close();
