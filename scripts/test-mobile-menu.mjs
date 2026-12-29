import assert from "node:assert/strict"
import { createServer } from "node:http"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import handler from "serve-handler"

const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright"
)
const server = createServer((req, res) => handler(req, res, { public: resolve("public") }))
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
})
try {
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready))
  const origin = `http://127.0.0.1:${server.address().port}`
  for (const offline of [false, true]) {
    const page = await browser.newPage({
      offline,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    page.setDefaultTimeout(5000)
    await page.route(/^https?:/, (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    )
    const errors = []
    page.on("pageerror", (e) => errors.push(e.message))
    await page.goto(offline ? pathToFileURL(resolve("offline-site/index.html")).href : origin)
    const sidebar = page.locator(".sidebar.left")
    const button = sidebar.locator(".mobile-explorer")
    const menu = sidebar.locator(".explorer-content")
    const about = menu.getByText("無聊写記について", { exact: true }).first()
    const main = page.locator("#quartz-body > .center")
    await about.waitFor({ state: "attached" })

    async function checkMobile(width, height) {
      await page.setViewportSize({ width, height })
      await sidebar.locator('.mobile-explorer[aria-expanded="false"]').waitFor()
      assert.ok(await main.isVisible())
      await button.tap()
      await about.waitFor()
      assert.equal(await button.getAttribute("aria-expanded"), "true")
      // An expanded menu may still be clipped by the 50px header.
      const box = await sidebar.boundingBox()
      assert.ok(box.height >= height - 1 && box.width >= width - 1, JSON.stringify(box))
      assert.ok(await sidebar.locator(".search-button").first().isVisible())
      assert.ok(await main.isHidden())
      await button.tap()
      await menu.waitFor({ state: "hidden" })
      assert.ok(await main.isVisible())
    }

    await checkMobile(390, 844)
    await checkMobile(320, 568)
    await page.setViewportSize({ width: 801, height: 800 })
    await about.waitFor()
    assert.ok(await button.isHidden())
    await checkMobile(800, 600)
    await button.click()
    await about.click()
    await page.waitForURL(/\/about(\.html)?$/)
    await main.waitFor()
    await sidebar.locator('.mobile-explorer[aria-expanded="false"]').waitFor()
    assert.deepEqual(errors, [])
    console.log(offline ? "offline" : "web", "mobile menu passed")
    await page.close()
  }
} finally {
  await browser.close()
  server.close()
}
