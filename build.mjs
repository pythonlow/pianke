/**
 * 博客构建脚本：读取 content/ 里的 Markdown 和图片，生成可直接托管的 dist/。
 *
 * 本地运行：
 *   node build.mjs
 *
 * GitHub Actions 里会自动注入 BASE_PATH / SITE_ORIGIN，用来适配
 * 「用户名.github.io/仓库名/」这类项目站点路径。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import config from "./site.config.mjs";
import { renderMarkdown, rewriteRootUrls } from "./lib/markdown.mjs";
import {
  parseFrontMatter,
  normalizeDate,
  makeExcerpt,
  readingMinutes as estimateReadingMinutes
} from "./lib/utils.mjs";
import { createTemplates } from "./lib/templates.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.join(ROOT, "content");
const POSTS_DIR = path.join(CONTENT_DIR, "posts");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");

function trimTrailingSlash(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function normalizeBase(value) {
  let base = String(value || "").trim();
  if (!base || base === "/") return "";
  if (!base.startsWith("/")) base = `/${base}`;
  return base.replace(/\/+$/, "");
}

function resolveContext() {
  const repository =
    process.env.GITHUB_REPOSITORY &&
    process.env.GITHUB_REPOSITORY.includes("/")
      ? process.env.GITHUB_REPOSITORY
      : "";
  let owner = "";
  let repoName = "";

  if (repository) {
    const [repoOwner, name] = repository.split("/");
    owner = repoOwner;
    repoName = name;
  }

  const isUserSite =
    Boolean(owner && repoName) &&
    repoName.toLowerCase() === `${owner.toLowerCase()}.github.io`;
  const repoBase = owner && repoName && !isUserSite ? `/${repoName}` : "";
  const baseProvided =
    process.env.BASE_PATH !== undefined &&
    String(process.env.BASE_PATH).trim() !== "";
  const base = baseProvided ? normalizeBase(process.env.BASE_PATH) : repoBase;

  const origin = trimTrailingSlash(process.env.SITE_ORIGIN);
  const envUrl = trimTrailingSlash(process.env.SITE_URL);

  let siteUrl;
  if (origin) {
    siteUrl = `${origin}${base}`;
  } else if (envUrl) {
    siteUrl = envUrl;
  } else if (owner) {
    siteUrl = `https://${owner}.github.io${base || repoBase}`;
  } else {
    siteUrl = `http://localhost:4173${base}`;
  }

  return { base, siteUrl, owner, repoName };
}

function normalizeLocalUrl(value) {
  let result = String(value || "").trim();
  if (!result) return "";
  if (/^(?:https?:)?\/\//i.test(result) || result.startsWith("/")) return result;
  result = `/${result}`;
  return result;
}

function readMarkdownFile(filePath, displayName) {
  const source = fs.readFileSync(filePath, "utf8");
  return parseFrontMatter(source, displayName);
}

/**
 * 让图片路径更宽容：`photo.jpg`、`images/photo.jpg` 都会指向 /images/photo.jpg。
 * 这样不需要记住前面有没有斜杠，也不容易写错相对路径。
 */
function normalizeMarkdownImagePaths(markdown) {
  const rewrite = (part) =>
    part.replace(
      /(!\[[^\]]*\]\()([^)\s]+)(?=\s|\))/g,
      (match, prefix, rawUrl) => {
        if (
          /^(?:https?:)?\/\//i.test(rawUrl) ||
          /^(?:data|mailto|tel):/i.test(rawUrl) ||
          rawUrl.startsWith("/")
        ) {
          return match;
        }
        const clean = rawUrl.replace(/^\.\//, "");
        const normalized = clean.startsWith("images/")
          ? `/${clean}`
          : `/images/${clean}`;
        return `${prefix}${normalized}`;
      }
    );

  // 代码块里的示例保持原样，不要改写。
  return String(markdown)
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g)
    .map((part) =>
      part.startsWith("```") || part.startsWith("~~~") ? part : rewrite(part)
    )
    .join("");
}

function collectImageUrls(markdown) {
  const urls = [];
  const pattern = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = pattern.exec(markdown))) {
    urls.push(match[1]);
  }
  return urls;
}

function validateLocalAsset(url, context) {
  if (!url) return;
  if (
    /^(?:https?:)?\/\//i.test(url) ||
    /^(?:data|mailto|tel):/i.test(url) ||
    url.startsWith("#") ||
    !url.startsWith("/")
  ) {
    return;
  }

  const cleanPath = url.split(/[?#]/)[0].replace(/^\/+/, "");
  const candidates = [
    path.join(PUBLIC_DIR, cleanPath),
    path.join(CONTENT_DIR, cleanPath)
  ];

  const exists = candidates.some(
    (candidate) =>
      fs.existsSync(candidate) && fs.statSync(candidate).isFile()
  );

  if (!exists) {
    throw new Error(
      `${context} 引用了找不到的本地图片：${url}。请检查图片是否放在 content/images/ 或 public/ 里，路径是否写成了 /images/文件名。`
    );
  }
}

function loadPosts(base) {
  if (!fs.existsSync(POSTS_DIR)) {
    throw new Error("找不到 content/posts 目录，无法读取文章。");
  }

  const files = fs
    .readdirSync(POSTS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();

  const posts = [];

  for (const filename of files) {
    const displayName = `content/posts/${filename}`;
    const { data, body } = readMarkdownFile(
      path.join(POSTS_DIR, filename),
      displayName
    );

    const title = String(data.title ?? "").trim();
    if (!title) {
      throw new Error(`${displayName} 缺少 title，请在文件顶部补上标题。`);
    }
    if (data.date === undefined || data.date === null || data.date === "") {
      throw new Error(`${displayName} 缺少 date，请写成 date: 2026-12-10。`);
    }

    const date = normalizeDate(data.date, displayName);
    const slugSource = data.slug
      ? String(data.slug)
      : filename.replace(/\.md$/i, "").replace(/^\d{4}-\d{2}-\d{2}-/, "");
    const slug = slugSource.trim().toLowerCase();

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(
        `${displayName} 的 slug 只能包含小写英文字母、数字和连字符，例如：${filename
          .replace(/\.md$/i, "")
          .replace(/^\d{4}-\d{2}-\d{2}-/, "")
          .replace(/[^a-zA-Z0-9-]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .toLowerCase() || "first-post"}`
      );
    }

    const rawTags = Array.isArray(data.tags)
      ? data.tags
      : data.tags
        ? [data.tags]
        : [];
    const tags = [
      ...new Set(
        rawTags
          .map((tag) => String(tag).trim())
          .filter(Boolean)
      )
    ];

    const cover = normalizeLocalUrl(data.cover);
    const bodyText = normalizeMarkdownImagePaths(String(body || "").trim());
    const excerpt = data.excerpt
      ? String(data.excerpt).replace(/\s+/g, " ").trim()
      : makeExcerpt(bodyText);
    const coverAlt = String(
      data.coverAlt || `${title}的封面图`
    ).trim();

    validateLocalAsset(cover, displayName);
    for (const imageUrl of collectImageUrls(bodyText)) {
      validateLocalAsset(imageUrl, displayName);
    }

    posts.push({
      filename,
      displayName,
      title,
      slug,
      date,
      tags,
      cover,
      coverAlt,
      excerpt,
      body: bodyText,
      contentHtml: rewriteRootUrls(renderMarkdown(bodyText), base),
      featured: data.featured === true || data.featured === "true",
      draft: data.draft === true || data.draft === "true",
      readingMinutes: estimateReadingMinutes(bodyText)
    });
  }

  const activePosts = posts
    .filter((post) => !post.draft)
    .sort(
      (a, b) =>
        b.date.timestamp - a.date.timestamp ||
        a.filename.localeCompare(b.filename)
    );

  const seenSlugs = new Set();
  for (const post of activePosts) {
    if (seenSlugs.has(post.slug)) {
      throw new Error(`有两篇文章用了同一个 slug：${post.slug}。请改成不同的。`);
    }
    seenSlugs.add(post.slug);
  }

  activePosts.forEach((post, index) => {
    post.number = String(index + 1).padStart(2, "0");
    post.fallbackTone = ["sage", "clay", "mist"][index % 3];
  });

  return { posts: activePosts, skippedDrafts: posts.filter((post) => post.draft).length };
}

function loadAbout(base) {
  const aboutPath = path.join(CONTENT_DIR, "about.md");
  if (!fs.existsSync(aboutPath)) {
    throw new Error("找不到 content/about.md，无法生成「关于」页面。");
  }

  const { data, body } = readMarkdownFile(aboutPath, "content/about.md");
  const bodyText = normalizeMarkdownImagePaths(String(body || "").trim());

  for (const imageUrl of collectImageUrls(bodyText)) {
    validateLocalAsset(imageUrl, "content/about.md");
  }

  return {
    title: String(data.title || "关于").trim(),
    subtitle: String(data.subtitle || "").trim(),
    contentHtml: rewriteRootUrls(renderMarkdown(bodyText), base)
  };
}

function writePage(route, html) {
  const cleanRoute = String(route || "").replace(/^\/+|\/+$/g, "");
  const directory = cleanRoute
    ? path.join(DIST_DIR, cleanRoute)
    : DIST_DIR;
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, "index.html"), html, "utf8");
}

function main() {
  const { base, siteUrl } = resolveContext();
  const buildYear = new Date().getFullYear();

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  if (fs.existsSync(PUBLIC_DIR)) {
    fs.cpSync(PUBLIC_DIR, DIST_DIR, { recursive: true });
  }
  const imagesDir = path.join(CONTENT_DIR, "images");
  if (fs.existsSync(imagesDir)) {
    fs.cpSync(imagesDir, path.join(DIST_DIR, "images"), { recursive: true });
  }

  const { posts, skippedDrafts } = loadPosts(base);
  const about = loadAbout(base);
  const featured = posts.find((post) => post.featured) || posts[0] || null;
  const latestCount = Number(config.home?.latestCount ?? 3);
  const latest = featured
    ? posts.filter((post) => post !== featured).slice(0, latestCount)
    : [];

  const templates = createTemplates({
    config,
    siteUrl,
    base,
    buildYear
  });

  writePage("", templates.homePage({ posts, featured, latest }));
  writePage("archive", templates.archivePage({ posts }));
  writePage("about", templates.aboutPage({ about }));

  posts.forEach((post, index) => {
    const newer = index > 0 ? posts[index - 1] : null;
    const older = index < posts.length - 1 ? posts[index + 1] : null;
    writePage(
      `posts/${post.slug}`,
      templates.postPage({ post, newer, older })
    );
  });

  fs.writeFileSync(path.join(DIST_DIR, "404.html"), templates.notFoundPage());
  fs.writeFileSync(path.join(DIST_DIR, "feed.xml"), templates.feedXml(posts));
  fs.writeFileSync(
    path.join(DIST_DIR, "sitemap.xml"),
    templates.sitemapXml(posts)
  );
  fs.writeFileSync(path.join(DIST_DIR, "robots.txt"), templates.robotsTxt());
  fs.writeFileSync(path.join(DIST_DIR, ".nojekyll"), "");

  const featuredLabel = featured ? featured.slug : "无";
  console.log("构建完成。");
  console.log(`  文章数量：${posts.length} 篇（另有 ${skippedDrafts} 篇草稿已跳过）`);
  console.log(`  置顶文章：${featuredLabel}`);
  console.log(`  站点地址：${siteUrl}`);
  console.log(`  部署路径：${base || "/"}`);
  console.log("  输出目录：dist/");
  console.log("  本地预览：node serve.mjs");
}

try {
  main();
} catch (error) {
  console.error(`构建失败：${error.message}`);
  process.exitCode = 1;
}
