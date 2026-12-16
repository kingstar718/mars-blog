/**
 * 构建期给 Markdown 表格套横向滚动容器。
 *
 * 窄屏下 fixed 表格会把中文列挤成碎行；让阅读列内的表格保留可读最小宽度，
 * 由外层容器承担横向滚动。桌面端仍铺满正文列，表本身继续沿用 heti 的
 * fixed 布局与全边框。
 */
const WRAPPER_CLASS = "table-scroll";

const hasClass = (node, name) => {
  const value = node?.properties?.className;
  if (Array.isArray(value)) return value.includes(name);
  return typeof value === "string" && value.split(/\s+/).includes(name);
};

export default function rehypeTableScroll() {
  return tree => {
    const visit = node => {
      if (!Array.isArray(node?.children)) return;
      for (let index = 0; index < node.children.length; index += 1) {
        const child = node.children[index];
        if (child.type === "element" && child.tagName === "table") {
          node.children[index] = {
            type: "element",
            tagName: "div",
            properties: {
              className: [WRAPPER_CLASS],
              tabIndex: 0,
              role: "region",
              ariaLabel: "表格",
            },
            children: [child],
          };
          continue;
        }
        if (child.type === "element" && hasClass(child, WRAPPER_CLASS)) {
          continue;
        }
        visit(child);
      }
    };
    visit(tree);
  };
}
