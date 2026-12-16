/**
 * 通用小工具：转义、日期、摘要、阅读时间、Front Matter 解析。
 * 这个博客不依赖任何第三方包，所有内容都在构建时生成静态 HTML。
 */

export function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export const escapeAttr = escapeHtml;

export function escapeXml(value = "") {
  return String(value).replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      default:
        return "&quot;";
    }
  });
}

export const pad2 = (value) => String(value).padStart(2, "0");

/**
 * 只接受 YYYY-MM-DD，避免不同时区下日期显示不一致。
 */
export function normalizeDate(value, context = "") {
  const raw = String(value ?? "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    throw new Error(
      `${context} 的 date 需要写成 YYYY-MM-DD，例如 2026-12-10（现在是 "${raw}"）。`
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`${context} 的 date 不是有效日期："${raw}"。`);
  }

  return {
    raw: `${year}-${pad2(month)}-${pad2(day)}`,
    iso: `${year}-${pad2(month)}-${pad2(day)}`,
    year,
    month,
    day,
    timestamp: date.getTime(),
    date,
  };
}

export function formatDateCN(dateInfo) {
  return `${dateInfo.year}年${dateInfo.month}月${dateInfo.day}日`;
}

export function formatDateDot(dateInfo) {
  return `${dateInfo.year}.${pad2(dateInfo.month)}.${pad2(dateInfo.day)}`;
}

export function formatYearMonthDot(dateInfo) {
  return `${dateInfo.year}.${pad2(dateInfo.month)}`;
}

/** 粗略统计中文正文的阅读时间，给读者一个友好的参考。 */
export function readingMinutes(markdown = "") {
  const cjk = (markdown.match(/[\u3400-\u9fff]/g) || []).length;
  const latinWords = (
    markdown
      .replace(/[\u3400-\u9fff]/g, " ")
      .match(/[A-Za-z0-9]+/g) || []
  ).length;
  const imageCount = countImages(markdown);
  const minutes = cjk / 380 + latinWords / 220 + imageCount * 0.12;
  return Math.max(1, Math.round(minutes));
}

export function countImages(markdown = "") {
  return (markdown.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
}

/** 从正文生成摘要，供首页卡片、RSS 和页面描述使用。 */
export function makeExcerpt(markdown = "", limit = 96) {
  const plain = String(markdown)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/[*_~]/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (plain.length <= limit) return plain;

  const cut = plain.slice(0, limit);
  const sentenceEnd = Math.max(
    cut.lastIndexOf("。"),
    cut.lastIndexOf("！"),
    cut.lastIndexOf("？")
  );
  if (sentenceEnd >= Math.floor(limit * 0.55)) {
    return plain.slice(0, sentenceEnd + 1);
  }
  return `${cut.trim()}…`;
}

function parseScalar(raw) {
  const value = String(raw ?? "").trim();
  if (value === "") return "";
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "null" || value === "~") return null;

  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      return value.slice(1, -1);
    }
  }
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  return value;
}

function splitInlineList(raw) {
  const inner = raw.slice(1, -1);
  const items = [];
  let current = "";
  let quote = "";

  for (let i = 0; i < inner.length; i += 1) {
    const char = inner[i];
    if (quote) {
      current += char;
      if (char === quote && inner[i - 1] !== "\\") quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if (char === ",") {
      items.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) items.push(current);

  return items.map((item) => parseScalar(item));
}

/**
 * 解析文章顶部的 YAML Front Matter。
 * 支持：普通键值、行内数组、缩进列表、简单的 | 和 > 多行文本。
 */
export function parseFrontMatter(source, filename = "文件") {
  const text = String(source).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (!text.startsWith("---\n")) {
    throw new Error(`${filename} 顶部需要以 --- 开头，用来写标题、日期等信息。`);
  }

  const rest = text.slice(4);
  const closeMatch = rest.match(/^---\s*$/m);
  if (!closeMatch) {
    throw new Error(`${filename} 的 Front Matter 没有结束标记 ---。`);
  }

  const frontMatter = rest.slice(0, closeMatch.index);
  let body = rest.slice(closeMatch.index + closeMatch[0].length).replace(/^\n/, "");
  const data = {};
  const lines = frontMatter.split("\n");

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    if (/^\s+/.test(line)) {
      throw new Error(`${filename} 的 Front Matter 缩进不正确：${line}`);
    }

    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!match) {
      throw new Error(`${filename} 的 Front Matter 无法解析这一行：${line}`);
    }

    const key = match[1];
    const raw = match[2].trim();

    if (raw === "") {
      const list = [];
      while (i + 1 < lines.length && /^\s+-\s+/.test(lines[i + 1])) {
        i += 1;
        list.push(parseScalar(lines[i].replace(/^\s+-\s+/, "")));
      }
      data[key] = list.length ? list : "";
      continue;
    }

    if (/^[>|][+-]?$/.test(raw)) {
      const style = raw[0];
      const chomp = raw[1];
      const block = [];
      while (i + 1 < lines.length) {
        const next = lines[i + 1];
        if (next.trim() !== "" && !/^\s+/.test(next)) break;
        i += 1;
        block.push(next.trim() === "" ? "" : next.replace(/^\s{1,2}/, ""));
      }
      while (block.length && block[block.length - 1] === "") block.pop();
      let value = block.join("\n");
      if (style === ">") {
        value = block
          .join("\n")
          .split(/\n{2,}/)
          .map((paragraph) =>
            paragraph
              .split("\n")
              .map((lineText) => lineText.trim())
              .join(" ")
          )
          .join("\n");
      }
      if (chomp !== "-" && value) value += "\n";
      data[key] = value;
      continue;
    }

    if (raw.startsWith("[") && raw.endsWith("]")) {
      data[key] = splitInlineList(raw);
      continue;
    }

    data[key] = parseScalar(raw);
  }

  body = body.replace(/^\n+/, "");
  return { data, body };
}
