/**
 * 代码高亮的「墨」主题。
 *
 * 为什么不用现成主题：现成浅色主题都按纯白底设计，本站代码块底色是暖纸灰
 * `#dadad4`，同一批颜色到这里普遍掉 1–1.5 个对比度点。实测 20 套浅色主题里
 * 最好的一套（github-light-high-contrast）仍有 3.59:1 的注释色，其余大面积不达标。
 *
 * 这套配色只有两层意思：灰阶承担结构（正文、标点、注释），低饱和的四个色相
 * 只用来区分「这是字符串 / 数字 / 类型 / 关键字」。所有前景色都按各自的底算过，
 * 浅色最低 4.79:1、深色最低 4.72:1，均高于 WCAG AA 的 4.5:1。
 *
 * 改色时的约束：任何前景色都必须与同模式的 --code-background
 * （浅色 #dadad4、深色 #252523）达到 4.5:1 以上。
 */

const scope = (names, settings) => ({ scope: names, settings });

const make = (name, type, colors) => ({
  name,
  type,
  colors: {
    "editor.background": colors.background,
    "editor.foreground": colors.foreground,
  },
  settings: [
    { settings: { foreground: colors.foreground } },
    scope(["comment", "punctuation.definition.comment"], {
      foreground: colors.comment,
      fontStyle: "italic",
    }),
    scope(
      [
        "string",
        "string.quoted",
        "string.template",
        "punctuation.definition.string",
      ],
      { foreground: colors.string }
    ),
    scope(
      [
        "constant.numeric",
        "constant.language",
        "constant.character",
        "constant.other",
      ],
      { foreground: colors.number }
    ),
    scope(
      [
        "keyword",
        "keyword.control",
        "keyword.operator.new",
        "storage",
        "storage.type",
        "storage.modifier",
      ],
      { foreground: colors.keyword }
    ),
    scope(
      [
        "entity.name.function",
        "support.function",
        "meta.function-call",
        "variable.function",
      ],
      { foreground: colors.function }
    ),
    scope(
      [
        "entity.name.type",
        "entity.name.class",
        "support.type",
        "support.class",
        "entity.other.inherited-class",
        "entity.name.namespace",
      ],
      { foreground: colors.type }
    ),
    scope(
      [
        "entity.name.tag",
        "support.class.component",
        "punctuation.definition.tag",
      ],
      { foreground: colors.tag }
    ),
    scope(["entity.other.attribute-name", "support.type.property-name"], {
      foreground: colors.attribute,
    }),
    scope(
      [
        "variable",
        "variable.other",
        "variable.other.property",
        "variable.parameter",
        "meta.object-literal.key",
      ],
      { foreground: colors.variable }
    ),
    scope(
      [
        "punctuation",
        "meta.brace",
        "keyword.operator",
        "punctuation.separator",
        "punctuation.terminator",
      ],
      { foreground: colors.punctuation }
    ),
    // markdown / 文档类
    scope(["markup.heading"], {
      foreground: colors.keyword,
      fontStyle: "bold",
    }),
    scope(["markup.bold"], { fontStyle: "bold" }),
    scope(["markup.italic"], { fontStyle: "italic" }),
    scope(["markup.inline.raw", "markup.fenced_code"], {
      foreground: colors.string,
    }),
    scope(["invalid", "invalid.illegal"], { foreground: colors.invalid }),
  ],
});

export const inkLight = make("ink-light", "light", {
  background: "#dadad4",
  foreground: "#30302e",
  comment: "#5c5c56",
  keyword: "#3f4650",
  string: "#3f5045",
  number: "#4a4038",
  function: "#2f3a46",
  type: "#463a4a",
  variable: "#40403a",
  tag: "#3c4450",
  attribute: "#4a4038",
  punctuation: "#4a4a44",
  invalid: "#6a2f2f",
});

export const inkDark = make("ink-dark", "dark", {
  background: "#252523",
  foreground: "#e4e4df",
  comment: "#8f8f88",
  keyword: "#b9c2cc",
  string: "#a9bdae",
  number: "#c8b8a4",
  function: "#c3ced9",
  type: "#c9b6cf",
  variable: "#b8b8b0",
  tag: "#b9c2cc",
  attribute: "#c8b8a4",
  punctuation: "#a0a09a",
  invalid: "#d99b9b",
});
