/**
 * 博客的基本信息都在这里改。
 * 改完后重新运行 node build.mjs 即可。
 */
export default {
  // 显示在页头、页脚、浏览器标题和 RSS 里
  title: "片刻",
  author: "阿明",
  tagline: "把片刻，写成永恒。",
  description:
    "片刻，是阿明的个人博客。记录读过的书、走过的路、看见的光，以及那些值得慢下来的人间日常。",
  since: 2026,

  // 首页第一屏
  hero: {
    line1: "把片刻，",
    line2: "写成永恒。",
    lead: "这里是阿明的个人博客。记录读过的书、走过的路、看见的光，以及那些值得慢下来的人间日常。",
    meta: "文字 · 影像 · 日常"
  },

  // 首页展示多少篇「最近写下的」文章（不含置顶文章）
  home: {
    latestCount: 3,
    aboutQuote: "不急着抵达，先把沿途记下来。",
    aboutText:
      "我是阿明，一个喜欢写字、拍照，也喜欢慢慢生活的人。这里没有宏大的计划，只有一些被认真记下的日常。如果这些文字刚好让你停下来片刻，那就太好了。"
  },

  // 选填：填入后，页脚会自动出现对应链接
  github: "https://github.com/pythonlow",
  email: "" // 例如 "hello@example.com"
};
