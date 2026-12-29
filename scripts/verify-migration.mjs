import { readFileSync as read, readdirSync as list, existsSync } from "node:fs"
import { resolve, join } from "node:path"
import assert from "node:assert/strict"
import { slugifyFilePath } from "@quartz-community/utils"
import { parse } from "yaml"

const base = process.argv[2]
if (!base) throw new Error("Specify the 5.0 reference output directory")
const all = (dir) => list(dir, { recursive: true }).map((s) => s.replaceAll("\\", "/"))
const html = (dir) =>
  all(dir)
    .filter((f) => f.endsWith(".html"))
    .sort()
const get = (dir, file) => read(join(dir, file), "utf8")
const urls = (dir) =>
  [
    ...new Set(
      [...get(dir, "sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) =>
        decodeURI(m[1]).replace(/\/$/, ""),
      ),
    ),
  ].sort()
const expected = html(base)
const caps = (s) => s.match(/<figcaption class="image-captions-caption">.*?<\/figcaption>/gs) ?? []
const drafts = all("content")
  .filter((f) => f.endsWith(".md"))
  .map((f) => {
    const header = get("content", f).match(/^---\r?\n([\s\S]*?)\r?\n---/)
    const data = header && parse(header[1])
    if (data?.draft !== true) return null
    return { slug: slugifyFilePath(f), title: data.title ?? f.split("/").pop().slice(0, -3) }
  })
  .filter(Boolean)
const articles = (s) => s.match(/<article\b.*?<\/article>/gs) ?? []
const grouped = process.argv[3]
if (grouped) assert.deepEqual(html(grouped), expected)
for (const dir of ["public", "offline-site"]) {
  const files = html(dir)
  assert.deepEqual(files, expected)
  assert.equal(
    all(dir).some((f) => f.endsWith(".bak")),
    false,
  )
  const offline = dir !== "public"
  for (const { slug } of drafts) assert.ok(!files.includes(slug + ".html"), slug)
  let ads = 0,
    captions = 0
  for (const name of files) {
    const before = get(base, name),
      after = get(dir, name)
    if (grouped && !offline) assert.deepEqual(articles(get(grouped, name)), articles(before), name)
    assert.deepEqual(caps(after), caps(before), name)
    captions += caps(after).length
    const slots = (after.match(/<ins class="adsbygoogle"/g) ?? []).length
    assert.equal(
      slots,
      offline ? 0 : (before.match(/<ins class="adsbygoogle"/g) ?? []).length,
      name,
    )
    ads += slots
    assert.ok((after.match(/rel="canonical"/g) ?? []).length <= 1, name)
    if (name.startsWith("post/"))
      assert.equal(
        after.match(/<title>(.*?)<\/title>/)?.[1],
        before.match(/<title>(.*?)<\/title>/)?.[1],
      )
    if (offline)
      assert.doesNotMatch(after, /googletagmanager\.com|pagead2\.googlesyndication\.com/, name)
  }
  if (!offline) {
    assert.deepEqual(urls(dir), urls(base))
    const index = JSON.parse(get(dir, "static/contentIndex.json"))
    const titles = new Set(Object.values(index).map((x) => x.title))
    const feed = decodeURI(get(dir, "index.xml"))
    const sitemap = urls(dir)
    for (const { slug, title } of drafts) {
      assert.ok(!Object.hasOwn(index, slug) && !titles.has(title), title)
      assert.ok(
        !feed.includes("/" + slug) && !sitemap.some((url) => url.endsWith("/" + slug)),
        slug,
      )
    }
    assert.equal(get(dir, "CNAME").trim(), "blog.hyodo-arch.com")
    assert.ok(existsSync(resolve(dir, "ads.txt")))
    assert.match(get(dir, "index.xml"), /<rss/)
    console.log("Canonical pages", urls(dir).length, "Drafts excluded", drafts.length)
  }
  console.log(dir, { pages: files.length, ads, captions })
}
