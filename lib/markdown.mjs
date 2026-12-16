/**
 * 一个为这个博客准备的轻量 Markdown 渲染器，没有任何第三方依赖。
 *
 * 支持：
 * - 标题、段落、粗体、斜体、删除线、行内代码
 * - 链接、图片（单独一行图片会变成带说明的 figure，连续图片会变成双列图集）
 * - 引用、无序 / 有序列表、分割线、围栏代码块
 *
 * 所有 HTML 都会被转义，所以正文里直接写 <div> 之类的标签不会生效。
 */

import { escapeHtml, escapeAttr } from "./utils.mjs";

function isCjk(char) {
  return /[\u3000-\u9fff\uff00-\uffef]/.test(char);
}

function mergeLines(lines) {
  let result = "";
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!result) {
      result = line;
      continue;
    }
    const previous = result.slice(-1);
    const next = line.charAt(0);
    result += isCjk(previous) || isCjk(next) ? line : ` ${line}`;
  }
  return result;
}

function emphasize(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>")
    .replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, "<em>$1</em>")
    .replace(/(?<![\w])_(?!\s)([^_\n]+?)(?<!\s)_(?![\w])/g, "<em>$1</em>");
}

function renderInline(rawText) {
  const tokens = [];
  let text = String(rawText ?? "");

  const stash = (html) => {
    const token = `\u0000${tokens.length}\u0000`;
    tokens.push(html);
    return token;
  };

  // 1. 行内代码
  text = text.replace(/`([^`\n]+)`/g, (_, code) =>
    stash(`<code>${escapeHtml(code)}</code>`)
  );

  // 2. 图片
  text = text.replace(
    /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, alt, url, title) => {
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";
      return stash(
        `<img src="${escapeAttr(url)}" alt="${escapeAttr(alt)}"${titleAttr} loading="lazy" decoding="async">`
      );
    }
  );

  // 3. 链接（此时图片已经换成占位符，不会误匹配）
  text = text.replace(
    /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
    (_, label, url, title) => {
      const isExternal = /^(?:https?:)?\/\//i.test(url);
      const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";
      const targetAttr = isExternal
        ? ' target="_blank" rel="noopener noreferrer"'
        : "";
      const safeLabel = emphasize(escapeHtml(label));
      return stash(
        `<a href="${escapeAttr(url)}"${titleAttr}${targetAttr}>${safeLabel}</a>`
      );
    }
  );

  // 4. 转义其它 HTML，并处理强调
  text = escapeHtml(text);
  text = emphasize(text);

  // 5. 两个以上空格 + 换行 = 强制换行，其余换行折叠为空格
  text = text.replace(/ {2,}\n/g, "<br>\n").replace(/\n/g, " ");

  // 6. 倒序还原占位符，支持链接 / 代码等简单嵌套
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    text = text.split(`\u0000${i}\u0000`).join(tokens[i]);
  }

  return text;
}

function parseImageLine(line) {
  const match = line.trim().match(
    /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/
  );
  if (!match) return null;
  return { alt: match[1], url: match[2], title: match[3] || "" };
}

function figureMarkup(image) {
  const caption = image.alt
    ? `<figcaption>${escapeHtml(image.alt)}</figcaption>`
    : "";
  return `<figure><img src="${escapeAttr(image.url)}" alt="${escapeAttr(
    image.alt
  )}" loading="lazy" decoding="async">${caption}</figure>`;
}

function codeBlockMarkup(code, language) {
  const languageLabel = language ? escapeHtml(language) : "code";
  const languageClass = language
    ? ` class="language-${escapeAttr(language)}"`
    : "";
  return `<div class="code-block">
  <div class="code-head">
    <span>${languageLabel}</span>
    <button type="button" class="copy-code" data-copy-code>复制</button>
  </div>
  <pre><code${languageClass}>${escapeHtml(code)}</code></pre>
</div>`;
}

function isHorizontalRule(line) {
  return /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line);
}

function isBlockStart(line) {
  return (
    /^\s{0,3}(#{1,6}\s|`{3,}|~{3,}|>\s?|[-*+]\s+|\d+[.)]\s+)/.test(line) ||
    isHorizontalRule(line)
  );
}

export function renderMarkdown(markdown = "") {
  const lines = String(markdown).replace(/\r\n?/g, "\n").split("\n");
  const output = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 围栏代码块
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})\s*([\w.+-]*)\s*$/);
    if (fence) {
      const marker = fence[1][0];
      const markerLength = fence[1].length;
      const language = fence[2] || "";
      const closePattern = new RegExp(
        `^\\s{0,3}${marker === "`" ? "`" : "~"}{${markerLength},}\\s*$`
      );
      const buffer = [];
      i += 1;
      while (i < lines.length && !closePattern.test(lines[i])) {
        buffer.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      output.push(codeBlockMarkup(buffer.join("\n"), language));
      continue;
    }

    // 标题
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const level = heading[1].length;
      output.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    // 分割线
    if (isHorizontalRule(line)) {
      output.push("<hr>");
      i += 1;
      continue;
    }

    // 引用
    if (/^\s{0,3}>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s{0,3}>\s?/, ""));
        i += 1;
      }
      output.push(`<blockquote>\n${renderMarkdown(quoteLines.join("\n"))}\n</blockquote>`);
      continue;
    }

    // 无序列表
    if (/^\s{0,3}[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s{0,3}[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s{0,3}[-*+]\s+/, ""));
        i += 1;
      }
      output.push(
        `<ul>\n${items
          .map((item) => `  <li>${renderInline(item)}</li>`)
          .join("\n")}\n</ul>`
      );
      continue;
    }

    // 有序列表
    if (/^\s{0,3}\d+[.)]\s+/.test(line)) {
      const items = [];
      const firstNumber = Number(line.match(/^\s{0,3}(\d+)[.)]/)[1]);
      while (i < lines.length && /^\s{0,3}\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s{0,3}\d+[.)]\s+/, ""));
        i += 1;
      }
      const startAttr = firstNumber !== 1 ? ` start="${firstNumber}"` : "";
      output.push(
        `<ol${startAttr}>\n${items
          .map((item) => `  <li>${renderInline(item)}</li>`)
          .join("\n")}\n</ol>`
      );
      continue;
    }

    // 段落：收集到空行或下一个块级结构为止
    const paragraphLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !isBlockStart(lines[i])
    ) {
      paragraphLines.push(lines[i]);
      i += 1;
    }

    if (!paragraphLines.length) {
      // 理论上不会走到这里，保险起见前进一行，避免死循环。
      i += 1;
      continue;
    }

    const images = paragraphLines.map(parseImageLine);
    if (images.every(Boolean)) {
      if (images.length === 1) {
        output.push(figureMarkup(images[0]));
      } else {
        output.push(
          `<div class="gallery">\n${images
            .map((image) => `  ${figureMarkup(image)}`)
            .join("\n")}\n</div>`
        );
      }
      continue;
    }

    output.push(`<p>${renderInline(mergeLines(paragraphLines))}</p>`);
  }

  return output.join("\n");
}

/**
 * 把正文里以 / 开头的站内地址加上 GitHub Pages 项目路径（例如 /my-blog）。
 */
export function rewriteRootUrls(html, base = "") {
  const prefix = String(base || "").replace(/\/+$/, "");
  if (!prefix) return html;
  return html.replace(
    /\b(href|src)="(\/(?!\/)[^"]*)"/g,
    (_, attribute, path) => `${attribute}="${prefix}${path}"`
  );
}

/**
 * RSS 里的地址必须是绝对地址，这里把已经带有 base 的站内路径补上域名。
 */
export function absolutizeRootUrls(html, siteUrl = "") {
  let origin = "";
  try {
    origin = new URL(siteUrl).origin;
  } catch {
    return html;
  }
  return html.replace(
    /\b(href|src)="(\/(?!\/)[^"]*)"/g,
    (_, attribute, path) => `${attribute}="${origin}${path}"`
  );
}
