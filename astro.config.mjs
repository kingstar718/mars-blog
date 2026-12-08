import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import tailwindcss from "@tailwindcss/vite";
import rehypeMedia from "./scripts/rehype-media.mjs";
import rehypeTypography from "./scripts/rehype-typography.mjs";
import remarkNoteBreaks from "./scripts/remark-note-breaks.mjs";
import { inkDark, inkLight } from "./scripts/shiki-ink-theme.mjs";

// 静态化（v3）：构建期生成纯 HTML，部署到 Cloudflare Pages。
// 动态能力（编辑、评论、浏览数、图片代理）全部走 Pages Functions
//（functions/ 目录），内容真相源是 R2 里的 markdown。
//
// 用 .mjs 而不是 .ts：Astro 加载 .ts 配置会走 Vite module runner，
// 在 Vite 8.1.x 上会把 @tailwindcss/vite 链上的 CJS 依赖（source-map-js）
// 原样内联导致 `require is not defined`；.mjs 走 Node 原生 import，无此问题。
// 当前已降级到 Astro 6 + Vite 7（无此缺陷），.mjs 形式继续保留，无副作用。

// 构建起点：scripts/build.mjs 设进来；本地裸跑 astro build 时兜底取当下。
const BUILD_STARTED = process.env.BUILD_STARTED ?? new Date().toISOString();

export default defineConfig({
  // 构建起点静态注入页脚（渲染期可读）
  vite: {
    define: {
      "import.meta.env.BUILD_STARTED": JSON.stringify(BUILD_STARTED),
    },
  },
  output: "static",
  markdown: {
    // 双主题语法高亮：Astro 输出 --shiki-light/--shiki-dark 变量，
    // typography.css 的 .astro-code 再按 data-theme 选边；背景统一走 --code-background。
    shikiConfig: {
      // 「墨」主题：自建，不跟现成主题。现成浅色主题都按纯白底设计，
      // 落到本站的暖纸灰代码底色上普遍跌破 4.5:1。实测数据与改色约束见
      // scripts/shiki-ink-theme.mjs 的说明。
      themes: {
        light: inkLight,
        dark: inkDark,
      },
      // 颜色全部走 --shiki-* 变量，由 CSS 按 data-theme 选边，
      // 避免 Astro 把 light 色值内联写死、dark 下盖不回去。
      defaultColor: false,
    },
    // 短引用图片重写为响应式 <img>，见 scripts/rehype-media.mjs
    processor: unified({
      remarkPlugins: [remarkNoteBreaks],
      rehypePlugins: [rehypeMedia, rehypeTypography],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
