import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import { registerCondition } from "./quartz/plugins/loader/conditions"
import { componentRegistry } from "./quartz/components/registry"
import { write } from "./quartz/plugins/emitters/helpers"
import type { FullSlug } from "./quartz/util/path"
import * as ExternalPlugin from "./.quartz/plugins"

// index.md と 404 ページに表示する条件
registerCondition(
  "index-or-404",
  (props) =>
    props.fileData.slug === "index" ||
    props.fileData.slug === "404",
)

// index.md と 404 ページ以外に表示する条件
registerCondition(
  "not-index-or-404",
  (props) =>
    props.fileData.slug !== "index" &&
    props.fileData.slug !== "404",
)

// Explorerの表示順を変更
type ExplorerNode = {
  isFolder: boolean
  displayName?: string
  slugSegment?: string
}

componentRegistry.setOptionOverrides("@quartz-community/explorer", {
  // canvas / excalidraw をExplorerから非表示
  filterFn: (node: ExplorerNode) => {
    const hiddenFolders = new Set(["canvas", "excalidraw", "tags"])
    return !hiddenFolders.has((node.slugSegment ?? "").toLowerCase())
  },

  sortFn: (a: ExplorerNode, b: ExplorerNode) => {
    const pinned = new Map<string, number>([
      ["おすすめのノート", 0],
      ["無聊写記について", 1],
      ["プロフィール", 2],
    ])

    const aName = a.displayName ?? ""
    const bName = b.displayName ?? ""

    const aPinned = !a.isFolder
      ? pinned.get(aName)
      : undefined

    const bPinned = !b.isFolder
      ? pinned.get(bName)
      : undefined

    // 固定ノートを最上部にする
    if (aPinned !== undefined || bPinned !== undefined) {
      if (aPinned === undefined) return 1
      if (bPinned === undefined) return -1
      return aPinned - bPinned
    }

    // それ以外はフォルダをファイルより先にする
    if (a.isFolder !== b.isFolder) {
      return a.isFolder ? -1 : 1
    }

    // フォルダ同士・ファイル同士は名前順
    return aName.localeCompare(bName, "ja", {
      numeric: true,
      sensitivity: "base",
    })
  },
})

// 最近のノートから「プロフィール」を除外
ExternalPlugin.RecentNotes({
  filter: (f) =>
    !["プロフィール", "無聊写記について", "おすすめのノート"].includes(
      f.frontmatter?.title ?? "",
    ),
})

const config = await loadQuartzConfig()
// Preserve old bookmarks for /tags.html. The actual list now lives at /tags/.
config.plugins.emitters.push({
  name: "LegacyTagIndex",
  async *emit(ctx) {
    const target = ctx.argv.offline ? "./tags/index.html" : "./tags/"
    yield write({
      ctx,
      slug: "tags" as FullSlug,
      ext: ".html",
      content: `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>タグ一覧</title><link rel="canonical" href="${target}"><meta http-equiv="refresh" content="0; url=${target}"></head><body><a href="${target}">タグ一覧</a></body></html>`,
    })
  },
})
export default config
export const layout = await loadQuartzLayout()