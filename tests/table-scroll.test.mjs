import assert from "node:assert/strict";
import test from "node:test";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import rehypeTableScroll from "../scripts/rehype-table-scroll.mjs";

test("Markdown tables are wrapped in focusable scroll regions", async () => {
  const processor = await createMarkdownProcessor({
    rehypePlugins: [rehypeTableScroll],
  });
  const { code } = await processor.render(
    "| 决定 | 做法 | 代价 |\n| --- | --- | --- |\n| 独立后台 | 一套新界面 | 长期不一致 |"
  );
  assert.match(code, /<div[^>]*class="table-scroll"[^>]*>/);
  assert.match(code, /<div[^>]*tabindex="0"[^>]*>/);
  assert.match(code, /<div[^>]*role="region"[^>]*>/);
  assert.match(code, /<div[^>]*aria-label="表格"[^>]*>/);
  assert.match(code, /<div[^>]*>\s*<table>/);
});

test("rehypeTableScroll does not double-wrap tables", () => {
  const tree = {
    type: "root",
    children: [
      {
        type: "element",
        tagName: "table",
        properties: {},
        children: [],
      },
    ],
  };
  rehypeTableScroll()(tree);
  rehypeTableScroll()(tree);
  assert.equal(tree.children.length, 1);
  assert.equal(tree.children[0].tagName, "div");
  assert.equal(tree.children[0].children.length, 1);
  assert.equal(tree.children[0].children[0].tagName, "table");
});
