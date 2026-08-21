import { createReadStream, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright";

const videoUrl = new URL("../../video.mp4", import.meta.url);
const server = createServer((request, response) => {
  if (request.url !== "/video.mp4") {
    response.writeHead(404).end();
    return;
  }
  const size = statSync(videoUrl).size;
  response.writeHead(200, {
    "Content-Type": "video/mp4",
    "Content-Length": size,
    "Accept-Ranges": "bytes",
  });
  createReadStream(videoUrl).pipe(response);
});

await new Promise((resolve) => server.listen(4180, "127.0.0.1", resolve));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<video id="video" muted playsinline src="http://127.0.0.1:4180/video.mp4"></video>');
  const result = await page.evaluate(async () => {
    const video = document.querySelector("#video");
    video.muted = true;
    video.playbackRate = 1;
    await video.play();
    await new Promise((resolve, reject) => {
      video.addEventListener("ended", resolve, { once: true });
      video.addEventListener("error", () => reject(video.error), { once: true });
    });
    return {
      ended: video.ended,
      muted: video.muted,
      playbackRate: video.playbackRate,
      currentTime: video.currentTime,
      duration: video.duration,
    };
  });
  const ok = result.ended && result.muted && result.playbackRate === 1 && result.duration >= 60 && result.duration <= 75;
  const output = { ok, ...result };
  writeFileSync(new URL("mute-watch-result.json", import.meta.url), `${JSON.stringify(output, null, 2)}\n`);
  console.log(JSON.stringify(output, null, 2));
  if (!ok) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
