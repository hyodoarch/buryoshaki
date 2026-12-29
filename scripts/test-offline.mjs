import assert from "node:assert/strict"
import { readdir } from "node:fs/promises"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright"
)
const root = resolve("offline-site")
const files = (await readdir(root, { recursive: true })).filter((f) => f.endsWith(".html"))
const find = (name) => files.find((f) => f.includes(name))
const url = (name) => pathToFileURL(resolve(root, name)).href
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
})
try {
  const context = await browser.newContext({
    offline: true,
    viewport: { width: 1440, height: 920 },
  })
  const page = await context.newPage()
  const errors = [],
    remote = new Set()
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) remote.add(new URL(r.url()).hostname)
  })
  page.setDefaultTimeout(8000)
  await page.goto(url("index.html"))
  await page.waitForSelector(".explorer-ul a", { state: "attached" })
  const link = page.locator(".recent-notes a.internal").first()
  console.log(
    "Home",
    await page.title(),
    await link.getAttribute("href"),
    await page.locator(".explorer-ul a").count(),
  )
  await link.click()
  await page.waitForLoadState()
  assert.match(page.url(), /\.html$/)
  await page.goto(url(find("obsidian-image-captions-を表示")))
  console.log("Captions", await page.locator("figcaption.image-captions-caption").count())
  assert.ok((await page.locator("figcaption.image-captions-caption").count()) > 0)
  assert.equal(await page.locator(".article-end-ad").count(), 0)
  await page.locator(".search-button:visible").first().click()
  await page.locator("input.search-bar:visible").first().fill("Vectorworks")
  const result = page.locator(".search-container a[href]:visible").first()
  await result.waitFor()
  console.log("Search", await result.getAttribute("href"))
  await result.click()
  await page.waitForLoadState()
  assert.ok(page.url().startsWith(url("vectorscript/")), page.url())
  await page.goto(url(find("parrの作品の構造.canvas")))
  await page.locator(".canvas-container").first().waitFor()
  console.log("Canvas", await page.title())
  await page.goto(url("tags.html"))
  await page.waitForURL("**/tags/index.html")
  console.log("Tags", await page.title())
  await page.locator('a[href$="/tags/excalidraw.html"]').first().click()
  await page.waitForURL("**/tags/excalidraw.html")
  await page.locator('a[href$="/about.html"]').first().click()
  await page.waitForURL("**/about.html")
  await page.goto(url("index.html"))
  await page.waitForFunction(() => window.quartzOffline && window.d3 && window.PIXI)
  await page.locator(".graph-container canvas").first().waitFor({ state: "attached" })
  console.log("Graph libraries ready", await page.locator(".graph-container canvas").count())
  await page.evaluate(() => window.spaNavigate(new URL("./about", location.href)))
  await page.waitForURL("**/about.html")
  assert.ok(![...remote].some((h) => /googletagmanager|googlesyndication|google-analytics/.test(h)))
  console.log("Remote references", [...remote], "errors", errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
