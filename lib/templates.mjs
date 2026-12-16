/**
 * 页面模板。所有页面最终都会输出为纯 HTML，不需要浏览器端框架。
 */

import {
  escapeHtml,
  escapeAttr,
  escapeXml,
  formatDateCN,
  formatDateDot,
  formatYearMonthDot
} from "./utils.mjs";
import { absolutizeRootUrls } from "./markdown.mjs";

const ICONS = {
  arrowRight:
    '<svg class="icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowDown:
    '<svg class="icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false"><path d="M10 4v12M5 11l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrowUpRight:
    '<svg class="icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 14 14 6M8 6h6v6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search:
    '<svg class="search-icon" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="m12.5 12.5 4 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  star:
    '<svg viewBox="0 0 100 100" width="100" height="100" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="50" cy="50" r="38" opacity=".28"/><path d="M50 10v80M10 50h80M22 22l56 56M78 22 22 78"/></g></svg>'
};

/**
 * 给中文标题插入可控的换行点：优先在标点后换行，
 * 没有标点的长句则每 8 个汉字留一个机会，避免出现“孤零零一个字”的末行。
 */
function titleMarkup(value) {
  let html = "";
  let sinceBreak = 0;
  for (const char of String(value ?? "")) {
    html += escapeHtml(char);
    const isCjkChar = /[\u3400-\u9fff]/.test(char);
    const isPunctuation = /[，。！？；：、,.!?;:]/.test(char);
    sinceBreak += 1;

    if (/\s/.test(char) || isPunctuation) {
      if (isPunctuation) html += "<wbr>";
      sinceBreak = 0;
      continue;
    }

    if (isCjkChar && sinceBreak >= 8) {
      html += "<wbr>";
      sinceBreak = 0;
    }
  }
  return html;
}

export function createTemplates({ config, siteUrl, base, buildYear }) {
  const url = (pathname = "/") => {
    const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
    return `${base}${clean}`;
  };
  const assetUrl = (pathname) =>
    /^(?:https?:)?\/\//i.test(pathname) ? pathname : url(pathname);

  const postUrl = (post) => url(`/posts/${post.slug}/`);
  const absolute = (pathname = "/") =>
    `${siteUrl}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
  const absoluteAsset = (pathname) =>
    /^(?:https?:)?\/\//i.test(pathname) ? pathname : absolute(pathname);

  const yearText =
    config.since && Number(config.since) < buildYear
      ? `${config.since}–${buildYear}`
      : String(buildYear);

  const homeSeoTitle = `${config.title} · ${
    config.author ? `${config.author}的个人博客` : config.tagline
  }`;

  function socialLinks() {
    const links = [];
    if (config.github) {
      links.push(
        `<a href="${escapeAttr(config.github)}" target="_blank" rel="noopener noreferrer">GitHub</a>`
      );
    }
    if (config.email) {
      links.push(`<a href="mailto:${escapeAttr(config.email)}">邮件</a>`);
    }
    return links.join("\n        ");
  }

  function renderHeader(active) {
    const navItems = [
      { key: "home", label: "首页", href: url("/") },
      { key: "archive", label: "归档", href: url("/archive/") },
      { key: "about", label: "关于", href: url("/about/") }
    ];

    return `<header class="site-header" data-site-header>
  <div class="container header-inner">
    <a class="brand" href="${url("/")}" aria-label="${escapeAttr(config.title)} 首页">
      <span class="brand-mark" aria-hidden="true"></span>
      <span class="brand-name">${escapeHtml(config.title)}</span>
    </a>
    <nav class="site-nav" aria-label="主导航">
      ${navItems
        .map(
          (item) =>
            `<a class="nav-link${active === item.key ? " is-active" : ""}" href="${item.href}"${
              active === item.key ? ' aria-current="page"' : ""
            }>${item.label}</a>`
        )
        .join("\n      ")}
    </nav>
  </div>
</header>`;
  }

  function renderFooter() {
    return `<footer class="site-footer">
  <div class="container footer-top">
    <div class="footer-brand">
      <a class="brand" href="${url("/")}" aria-label="${escapeAttr(config.title)} 首页">
        <span class="brand-mark" aria-hidden="true"></span>
        <span class="brand-name">${escapeHtml(config.title)}</span>
      </a>
      <p class="footer-tagline">${escapeHtml(config.tagline)}</p>
    </div>
    <nav class="footer-nav" aria-label="页脚导航">
      <a href="${url("/")}">首页</a>
      <a href="${url("/archive/")}">归档</a>
      <a href="${url("/about/")}">关于</a>
      <a href="${url("/feed.xml")}">RSS</a>
      ${socialLinks()}
    </nav>
  </div>
  <div class="container footer-bottom">
    <p>© ${yearText} ${escapeHtml(config.title)}${
      config.author ? ` · ${escapeHtml(config.author)}` : ""
    }</p>
    <p>由 GitHub Pages 托管 · 用文字和图片记录生活</p>
  </div>
</footer>`;
  }

  function renderLightbox() {
    return `<dialog class="lightbox" id="lightbox" aria-label="图片预览">
  <button type="button" class="lightbox-close" data-lightbox-close aria-label="关闭图片预览">×</button>
  <figure class="lightbox-figure">
    <img class="lightbox-image" alt="">
    <figcaption class="lightbox-caption" hidden></figcaption>
  </figure>
</dialog>`;
  }

  function layout({
    pageTitle,
    description,
    content,
    active = "",
    pageClass = "",
    canonicalPath = "/",
    type = "website",
    ogImage = "/og-image.png",
    ogImageAlt = `${config.title}：${config.tagline}`,
    jsonLd = "",
    article = null,
    noindex = false
  }) {
    const canonical = absolute(canonicalPath);
    const ogImageUrl = absoluteAsset(ogImage);
    const robots = noindex ? '<meta name="robots" content="noindex">' : "";
    const canonicalTag = noindex
      ? ""
      : `<link rel="canonical" href="${escapeAttr(canonical)}">`;
    const articleMeta = article
      ? `<meta property="article:published_time" content="${escapeAttr(
          article.date.iso
        )}">
    <meta property="article:author" content="${escapeAttr(
      config.author || config.title
    )}">
    ${article.tags
      .map(
        (tag) =>
          `<meta property="article:tag" content="${escapeAttr(tag)}">`
      )
      .join("\n    ")}`
      : "";
    const jsonLdText =
      typeof jsonLd === "string" ? jsonLd : JSON.stringify(jsonLd);
    const jsonLdTag = jsonLd
      ? `<script type="application/ld+json">${jsonLdText.replace(
          /</g,
          "\\u003c"
        )}</script>`
      : "";

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta name="author" content="${escapeAttr(config.author || config.title)}">
  <meta name="theme-color" content="#fbfaf7">
  ${robots}
  ${canonicalTag}
  <meta property="og:site_name" content="${escapeAttr(config.title)}">
  <meta property="og:locale" content="zh_CN">
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${escapeAttr(pageTitle)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:url" content="${escapeAttr(canonical)}">
  <meta property="og:image" content="${escapeAttr(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeAttr(ogImageAlt)}">
  ${articleMeta}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttr(pageTitle)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${escapeAttr(ogImageUrl)}">
  <link rel="icon" href="${url("/favicon.ico")}" sizes="any">
  <link rel="icon" href="${url("/favicon.svg")}" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${url("/apple-touch-icon.png")}">
  <link rel="alternate" type="application/rss+xml" title="${escapeAttr(
    config.title
  )} RSS" href="${url("/feed.xml")}">
  <link rel="stylesheet" href="${url("/assets/css/style.css")}">
  <script defer src="${url("/assets/js/main.js")}"></script>
  ${jsonLdTag}
</head>
<body class="${escapeAttr(pageClass)}">
  <a class="skip-link" href="#main">跳到正文</a>
  <div class="reading-progress" aria-hidden="true"></div>
  ${renderHeader(active)}
  ${content}
  ${renderFooter()}
  ${renderLightbox()}
</body>
</html>
`;
  }

  function coverFallback(post) {
    return `<div class="cover-fallback cover-fallback--${post.fallbackTone}" aria-hidden="true">
  <span class="cover-fallback-kicker">NOTE ${post.number}</span>
  <span class="cover-fallback-title">${escapeHtml(post.title)}</span>
</div>`;
  }

  function coverImage(post, { eager = false, alt = post.coverAlt } = {}) {
    if (!post.cover) return coverFallback(post);
    return `<img src="${assetUrl(post.cover)}" alt="${escapeAttr(alt)}"${
      eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"'
    } decoding="async">`;
  }

  function tagLinks(post, className = "post-tags") {
    if (!post.tags.length) return "";
    const links = post.tags
      .map(
        (tag) =>
          `<a class="post-tag" href="${url(
            `/archive/?tag=${encodeURIComponent(tag)}`
          )}">#${escapeHtml(tag)}</a>`
      )
      .join("\n  ");
    return `<div class="${className}">\n  ${links}\n</div>`;
  }

  function metaLine(post) {
    return `<div class="post-meta">
  <time datetime="${post.date.iso}">${formatDateDot(post.date)}</time>
  <span class="meta-dot" aria-hidden="true"></span>
  <span>${post.readingMinutes} 分钟阅读</span>
</div>`;
  }

  function postCard(post) {
    return `<article class="post-card">
  <a class="card-cover" href="${postUrl(post)}" aria-label="阅读《${escapeAttr(
      post.title
    )}》">
    ${coverImage(post)}
  </a>
  <div class="card-body">
    ${metaLine(post)}
    <h3 class="card-title"><a href="${postUrl(post)}">${titleMarkup(
      post.title
    )}</a></h3>
    <p class="card-excerpt">${escapeHtml(post.excerpt)}</p>
    ${tagLinks(post, "card-tags")}
  </div>
</article>`;
  }

  function homePage({ posts, featured, latest }) {
    const featuredMarkup = featured
      ? `<section class="featured container" aria-labelledby="featured-title">
  <div class="section-rule">
    <span>置顶阅读</span>
    <span class="section-rule-line" aria-hidden="true"></span>
    <span>FEATURED</span>
  </div>
  <article class="feature">
    <a class="feature-cover" href="${postUrl(
      featured
    )}" aria-label="阅读《${escapeAttr(featured.title)}》">
      ${coverImage(featured, { eager: true })}
    </a>
    <div class="feature-copy">
      <div class="feature-eyebrow">
        <span class="eyebrow">FEATURED · ${formatDateDot(featured.date)}</span>
      </div>
      <h2 class="feature-title" id="featured-title"><a href="${postUrl(
        featured
      )}">${titleMarkup(featured.title)}</a></h2>
      <p class="feature-excerpt">${escapeHtml(featured.excerpt)}</p>
      <div class="feature-bottom">
        ${tagLinks(featured, "feature-tags")}
        <a class="read-more" href="${postUrl(
          featured
        )}">阅读全文 ${ICONS.arrowRight}</a>
      </div>
    </div>
  </article>
</section>`
      : "";

    const latestMarkup = latest.length
      ? `<section class="latest container" id="latest" aria-labelledby="latest-title">
  <div class="section-head">
    <div>
      <span class="eyebrow">RECENT NOTES</span>
      <h2 id="latest-title">最近写下的</h2>
    </div>
    <a class="all-link" href="${url("/archive/")}">全部文章 ${ICONS.arrowRight}</a>
  </div>
  <div class="post-grid">
    ${latest.map(postCard).join("\n    ")}
  </div>
</section>`
      : "";

    const aboutQuote = config.home?.aboutQuote || "";
    const aboutText = config.home?.aboutText || "";
    const aboutMarkup = aboutQuote || aboutText
      ? `<section class="home-about" aria-labelledby="home-about-title">
  <div class="container home-about-grid">
    <div class="home-about-art" aria-hidden="true">
      <div class="about-mark">${ICONS.star}</div>
      <span class="about-art-caption">SLOW DOWN<br>LOOK AROUND</span>
    </div>
    <div class="home-about-copy">
      <span class="eyebrow">ABOUT THIS BLOG</span>
      <h2 id="home-about-title">“${titleMarkup(aboutQuote)}”</h2>
      <p>${escapeHtml(aboutText)}</p>
      <a class="text-link" href="${url("/about/")}">认识我 ${ICONS.arrowRight}</a>
    </div>
  </div>
</section>`
      : "";

    const content = `<main id="main">
  <section class="hero" aria-labelledby="hero-title">
    <div class="container hero-inner">
      <div class="hero-meta">
        <span>PERSONAL NOTES</span>
        <span class="hero-meta-line" aria-hidden="true"></span>
        <span>${escapeHtml(config.hero?.meta || "文字 · 影像 · 日常")}</span>
      </div>
      <h1 class="hero-title" id="hero-title">
        ${escapeHtml(config.hero?.line1 || config.title)}<br>
        <span class="soft">${escapeHtml(config.hero?.line2 || config.tagline)}</span>
      </h1>
      <div class="hero-foot">
        <p class="hero-lead">${escapeHtml(config.hero?.lead || config.description)}</p>
        <a class="scroll-link" href="#latest">开始阅读 ${ICONS.arrowDown}</a>
      </div>
    </div>
  </section>
  ${featuredMarkup}
  ${latestMarkup}
  ${aboutMarkup}
</main>`;

    return layout({
      pageTitle: homeSeoTitle,
      description: config.description,
      content,
      active: "home",
      pageClass: "home-page",
      canonicalPath: "/"
    });
  }

  function archiveItem(post) {
    const searchText = [post.title, post.excerpt, post.tags.join(" ")]
      .join(" ")
      .toLowerCase();
    return `<article class="archive-item" data-archive-item data-tags="${escapeAttr(
      post.tags.join("|")
    )}" data-search="${escapeAttr(searchText)}">
  <div class="archive-date" aria-hidden="true">
    <span class="archive-day">${String(post.date.day).padStart(2, "0")}</span>
    <span class="archive-ym">${formatYearMonthDot(post.date)}</span>
  </div>
  <div class="archive-main">
    <h2><a href="${postUrl(post)}">${titleMarkup(post.title)}</a></h2>
    <p>${escapeHtml(post.excerpt)}</p>
    ${tagLinks(post, "archive-tags")}
  </div>
  <span class="archive-arrow" aria-hidden="true">${ICONS.arrowUpRight}</span>
</article>`;
  }

  function archivePage({ posts }) {
    const tagCounts = new Map();
    for (const post of posts) {
      for (const tag of post.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
    const tags = [...tagCounts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN")
    );

    const years = new Map();
    for (const post of posts) {
      if (!years.has(post.date.year)) years.set(post.date.year, []);
      years.get(post.date.year).push(post);
    }

    const yearSections = [...years.entries()]
      .map(
        ([year, items]) => `<section class="archive-year" data-archive-year>
  <div class="archive-year-head">
    <h2>${year}</h2>
    <span>${items.length} 篇</span>
  </div>
  ${items.map(archiveItem).join("\n  ")}
</section>`
      )
      .join("\n");

    const tagButtons = [
      `<button type="button" class="tag-chip is-active" data-filter-tag="" aria-pressed="true">全部</button>`,
      ...tags.map(
        ([tag, count]) =>
          `<button type="button" class="tag-chip" data-filter-tag="${escapeAttr(
            tag
          )}" aria-pressed="false">${escapeHtml(tag)} <span class="tag-count">${count}</span></button>`
      )
    ].join("\n        ");

    const content = `<main id="main" class="inner-page archive-page">
  <header class="page-head container">
    <span class="eyebrow">ARCHIVE / 归档</span>
    <h1>所有文章</h1>
    <p class="page-desc">共 ${posts.length} 篇文章，按时间倒序排列。可以用搜索框或标签，快速找到想读的内容。</p>
  </header>
  <section class="archive-body container" data-archive aria-label="文章归档">
    <div class="archive-tools">
      <div class="search-box">
        ${ICONS.search}
        <label class="sr-only" for="archive-search">搜索文章</label>
        <input type="search" id="archive-search" placeholder="搜索标题、摘要或标签…" autocomplete="off">
      </div>
      <div class="tag-filter" role="group" aria-label="按标签筛选">
        ${tagButtons}
      </div>
    </div>
    <p class="archive-count" id="archive-count" aria-live="polite">显示全部 ${posts.length} 篇</p>
    ${
      posts.length
        ? `<div class="archive-list">
      ${yearSections}
    </div>`
        : `<div class="archive-empty">
      <p>这里还没有文章。</p>
      <p>在 <code>content/posts/</code> 里写下第一篇吧。</p>
    </div>`
    }
    <div class="archive-empty" id="archive-empty" hidden>
      <p>没有找到匹配的文章。</p>
      <p>换一个关键词，或者点一下「全部」试试看。</p>
    </div>
  </section>
</main>`;

    return layout({
      pageTitle: `归档 · ${config.title}`,
      description: `${config.title}的全部文章归档，共 ${posts.length} 篇，按时间倒序排列。`,
      content,
      active: "archive",
      pageClass: "archive-page",
      canonicalPath: "/archive/"
    });
  }

  function postPage({ post, newer, older }) {
    const canonicalPath = `/posts/${post.slug}/`;
    const metaDescription = post.excerpt;
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt,
      datePublished: post.date.iso,
      dateModified: post.date.iso,
      inLanguage: "zh-CN",
      author: {
        "@type": "Person",
        name: config.author || config.title
      },
      publisher: {
        "@type": "Person",
        name: config.author || config.title
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": absolute(canonicalPath)
      }
    };
    if (post.cover) jsonLd.image = [absoluteAsset(post.cover)];

    const coverMarkup = post.cover
      ? `<figure class="post-cover container">
    ${coverImage(post, { eager: true })}
  </figure>`
      : "";

    const navMarkup =
      newer || older
        ? `<nav class="post-nav container" aria-label="上下篇文章">
  ${
    newer
      ? `<a class="post-nav-link post-nav-prev" href="${postUrl(newer)}">
    <span class="post-nav-label">← 上一篇</span>
    <span class="post-nav-title">${titleMarkup(newer.title)}</span>
  </a>`
      : '<span class="post-nav-link is-empty" aria-hidden="true"></span>'
  }
  ${
    older
      ? `<a class="post-nav-link post-nav-next" href="${postUrl(older)}">
    <span class="post-nav-label">下一篇 →</span>
    <span class="post-nav-title">${titleMarkup(older.title)}</span>
  </a>`
      : '<span class="post-nav-link is-empty" aria-hidden="true"></span>'
  }
</nav>`
        : "";

    const content = `<main id="main" class="post-page">
  <article class="post">
    <header class="post-header container">
      <a class="back-link" href="${url("/archive/")}">← 全部文章</a>
      ${tagLinks(post, "post-tags")}
      <h1>${titleMarkup(post.title)}</h1>
      <p class="post-lead">${escapeHtml(post.excerpt)}</p>
      <div class="post-meta">
        <span>${escapeHtml(config.author || config.title)}</span>
        <span class="meta-dot" aria-hidden="true"></span>
        <time datetime="${post.date.iso}">${formatDateCN(post.date)}</time>
        <span class="meta-dot" aria-hidden="true"></span>
        <span>阅读约 ${post.readingMinutes} 分钟</span>
      </div>
    </header>
    ${coverMarkup}
    <div class="prose">
      ${post.contentHtml}
    </div>
    <div class="post-end" aria-hidden="true">谢谢阅读</div>
  </article>
  ${navMarkup}
</main>`;

    return layout({
      pageTitle: `${post.title} · ${config.title}`,
      description: metaDescription,
      content,
      active: "",
      pageClass: "post-page",
      canonicalPath,
      type: "article",
      ogImageAlt: post.cover ? post.coverAlt : `${post.title} · ${config.title}`,
      jsonLd,
      article: post
    });
  }

  function aboutPage({ about }) {
    const title = about.title || "关于";
    const description = about.subtitle || `关于${config.title}和作者${config.author}。`;
    const content = `<main id="main" class="inner-page about-page">
  <header class="page-head container">
    <span class="eyebrow">ABOUT / 关于</span>
    <h1>${titleMarkup(title)}</h1>
    <p class="page-desc">${escapeHtml(description)}</p>
  </header>
  <article class="prose about-prose">
    ${about.contentHtml}
    ${
      config.author
        ? `<p class="about-signature">—— ${escapeHtml(config.author)}</p>`
        : ""
    }
  </article>
</main>`;

    return layout({
      pageTitle: `${title} · ${config.title}`,
      description,
      content,
      active: "about",
      pageClass: "about-page",
      canonicalPath: "/about/"
    });
  }

  function notFoundPage() {
    const content = `<main id="main" class="inner-page not-found-page">
  <div class="container not-found">
    <span class="eyebrow">404 / NOT FOUND</span>
    <p class="not-found-code" aria-hidden="true">404</p>
    <h1>这一页走丢了。</h1>
    <p class="not-found-text">可能是链接写错了，也可能是文章被移走了。不妨回到首页，或者去归档里翻翻看。</p>
    <div class="not-found-actions">
      <a class="button" href="${url("/")}">回到首页</a>
      <a class="text-link" href="${url("/archive/")}">浏览全部文章 ${ICONS.arrowRight}</a>
    </div>
  </div>
</main>`;

    return layout({
      pageTitle: `页面未找到 · ${config.title}`,
      description: "这一页走丢了。",
      content,
      pageClass: "not-found-page",
      canonicalPath: "/404.html",
      noindex: true
    });
  }

  function feedXml(posts) {
    const items = posts
      .slice(0, 20)
      .map((post) => {
        const link = absolute(`/posts/${post.slug}/`);
        const content = absolutizeRootUrls(post.contentHtml, siteUrl).replace(
          /]]>/g,
          "]]]]><![CDATA[>"
        );
        const categories = post.tags
          .map((tag) => `      <category>${escapeXml(tag)}</category>`)
          .join("\n");
        return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${post.date.date.toUTCString()}</pubDate>
      <description>${escapeXml(post.excerpt)}</description>
${categories}
      <content:encoded><![CDATA[${content}]]></content:encoded>
    </item>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(config.title)}</title>
    <link>${escapeXml(absolute("/"))}</link>
    <description>${escapeXml(config.description)}</description>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(absolute("/feed.xml"))}" rel="self" type="application/rss+xml"/>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
  }

  function sitemapXml(posts) {
    const latest = posts[0];
    const entries = [
      {
        loc: absolute("/"),
        lastmod: latest ? latest.date.iso : undefined
      },
      ...posts.map((post) => ({
        loc: absolute(`/posts/${post.slug}/`),
        lastmod: post.date.iso
      })),
      {
        loc: absolute("/archive/"),
        lastmod: latest ? latest.date.iso : undefined
      },
      { loc: absolute("/about/") }
    ];

    const urls = entries
      .map(
        (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${
          entry.lastmod
            ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`
            : ""
        }
  </url>`
      )
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  }

  function robotsTxt() {
    return `User-agent: *
Allow: /

Sitemap: ${absolute("/sitemap.xml")}
`;
  }

  return {
    layout,
    homePage,
    archivePage,
    postPage,
    aboutPage,
    notFoundPage,
    feedXml,
    sitemapXml,
    robotsTxt,
    url,
    absolute,
    absoluteAsset
  };
}
