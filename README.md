# 片刻 · 个人博客

一个不需要服务器、不需要数据库，也不需要注册域名的个人博客。

- 用 **Markdown** 写文字，把图片放进 `content/images/`
- `node build.mjs` 生成纯静态网站
- 推送到 GitHub 后，**GitHub Actions 自动构建并发布到 GitHub Pages**
- 网址由 GitHub 免费提供：`https://你的用户名.github.io/`，或者 `https://你的用户名.github.io/仓库名/`

> **当前线上地址：** <https://pythonlow.github.io/pianke/>  
> **当前仓库：** <https://github.com/pythonlow/pianke>
>
> 本文下面的发布步骤是通用说明；这个项目已经完成发布。以后修改文章、图片或配置后，提交并推送到 `main`，GitHub Actions 会自动更新网站。

当前主题是「清爽留白」：白色纸感背景、宋体大标题、大量留白，适合文字和摄影图片。站内已经准备好了首页、文章页、归档页、关于页、RSS、站点地图和 404 页面。

---

## 先看效果

在 `D:\My Website` 打开终端（PowerShell），运行：

```powershell
node build.mjs
node serve.mjs
```

然后打开 <http://localhost:4173/>。

- 需要 Node.js 20 或更高版本（这台电脑已经装好了）。
- 不需要运行 `npm install`，这个博客没有任何第三方依赖。
- 本地预览时修改内容后，重新执行 `node build.mjs`，刷新浏览器即可看到新的 `dist/`。
- 按 `Ctrl + C` 结束本地预览。

也可以使用简短命令：

```powershell
npm run build
npm run preview
```

---

## 发布到 GitHub Pages

下面按「第一次发布」的顺序写。整个过程只在第一次比较长，以后写完文章只需要 `push`。

### 1. 把项目变成 GitHub 仓库

#### 推荐：用 GitHub Desktop（更省心）

1. 安装并登录 [GitHub Desktop](https://desktop.github.com/)。
2. 打开菜单 **File → Add local repository…**，选择 `D:\My Website`。
3. 如果 GitHub Desktop 提示这个文件夹还不是 Git 仓库，按提示在这里创建一个仓库：
   - **Name** 填写 `你的用户名.github.io`（推荐，网址最短），或者任意仓库名，例如 `blog`。
   - **Local Path** 保持 `D:\My Website`。
   - **README / Git ignore / License** 的初始化选项都不要勾选。
4. 在左下角填写提交说明，例如 `Initial commit`，点击 **Commit to main**。
5. 点击顶部的 **Publish repository**：
   - 仓库名应与第 3 步一致。
   - **取消勾选 “Keep this code private”**。GitHub 免费账户要公开仓库才能使用 GitHub Pages。
   - 点击发布。

#### 备选：用 GitHub 网页上传

1. 先在 GitHub 创建一个空仓库，名称同样是 `你的用户名.github.io` 或 `blog`，可见性选择 **Public**。
2. 在仓库页面点击 **uploading an existing file**。
3. 把 `D:\My Website` 里的文件和文件夹拖进去。**不要**拖最外层的 `My Website` 文件夹，也不要上传 `dist`、`.preview`。
4. 务必确认 `.github/workflows/deploy.yml` 也上传成功，否则自动构建不会运行。
5. 点击 **Commit changes**。

> 不管用哪种方式，仓库里都需要包含 `.github/workflows/deploy.yml`。用 GitHub Desktop 时它会作为项目文件一起提交，不需要额外操作。

### 2. 开启 Pages

1. 打开 GitHub 上的仓库，点击 **Settings → Pages**。
2. 在 **Build and deployment → Source** 中选择 **GitHub Actions**。
3. 如果看不到这个选项，先确认仓库是 **Public**；免费账户的私有仓库不能使用 GitHub Pages。

### 3. 运行第一次部署

1. 点击仓库顶部的 **Actions**。
2. 选择左侧的 **Deploy blog to GitHub Pages**。
3. 第一次推送代码时，如果 Pages 还没开启，这个流程可能已经失败过一次。开启 Pages 后，点击右上角的 **Run workflow**，选择 `main` 分支（如果你的默认分支叫 `master`，就选 `master`），然后点击绿色的 **Run workflow**。
4. 等待 `build` 和 `deploy` 两个任务都变成绿色对勾。第一次通常需要 1–3 分钟。
5. 回到 **Settings → Pages**，页面上会出现 **Visit site**；也可以直接访问：
   - 仓库名为 `你的用户名.github.io`：`https://你的用户名.github.io/`
   - 仓库名为 `blog`：`https://你的用户名.github.io/blog/`

以后每次推送，GitHub Actions 都会自动重新构建并发布，不需要再手动运行 workflow，也不需要把 `dist/` 提交到仓库。

### 常见问题

- **Actions 里的 Setup Pages 步骤报错？** 先确认 Settings → Pages → Source 已经选择 **GitHub Actions**，并且仓库是公开的。
- **页面能打开，但样式或图片丢失？** 本项目的构建脚本会根据仓库自动计算 `/仓库名/` 路径，不需要手动修改配置。确认你访问的是 Settings → Pages 里显示的完整网址。
- **我以后想绑定自己的域名？** 以后有需要时，在 GitHub Pages 设置里填写 Custom domain 即可；现在完全不绑定域名也能正常访问。
- **仓库名可以改吗？** 可以。改名后重新推送一次，或者手动运行一次 workflow，构建脚本会自动适应新网址。

---

## 目录结构

```text
D:\My Website
├─ content/
│  ├─ posts/              文章（Markdown，一篇一个 .md 文件）
│  ├─ images/             文章配图和封面图
│  └─ about.md            「关于」页面的内容
├─ public/
│  ├─ assets/css/         样式
│  ├─ assets/js/          交互（搜索、标签筛选、图片放大、复制代码）
│  ├─ favicon.svg         浏览器标签图标
│  ├─ favicon.ico
│  ├─ apple-touch-icon.png
│  └─ og-image.png        社交分享封面图
├─ lib/
│  ├─ markdown.mjs        无依赖的 Markdown 渲染器
│  ├─ templates.mjs       页面模板
│  └─ utils.mjs           Front Matter、日期、摘要等工具
├─ .github/workflows/     GitHub Actions 自动部署
├─ site.config.mjs        博客名称、作者、首页文案、页脚链接
├─ build.mjs              构建入口
├─ serve.mjs              本地预览服务器
└─ 写作指南.md            写文章、放图片、修改配置的说明
```

`dist/` 是构建结果，已经写进 `.gitignore`，不需要提交；GitHub Actions 会在云端重新生成它。

---

## 换成你自己的内容

### 改名字和首页文案

打开 `site.config.mjs`，修改：

- `title`：博客名（当前是「片刻」）
- `author`：作者名（当前是「阿明」）
- `tagline` / `description`：标语和站点简介
- `hero`：首页第一屏的三行文字和引导链接文字
- `home`：首页展示的文章数量、首页「关于」区域的两段文字
- `github` / `email`：可选，填上后页脚会自动出现对应链接

改完重新运行 `node build.mjs`，或者直接提交推送让 GitHub Actions 构建。

### 写第一篇文章

在 `content/posts/` 下新建一个 `.md` 文件，例如：

```text
content/posts/2026-12-20-weekend-market.md
```

文件内容至少包含标题和日期；正文写法和图片用法见 [写作指南.md](写作指南.md)。提交并推送到 GitHub 后，文章会自动出现在首页、归档和 RSS 中。

### 更换关于页

直接编辑 `content/about.md`。它和文章一样使用 Markdown，但不需要 `date` 字段。

### 更换图片

把图片放进 `content/images/`，在文章里用 `/images/文件名.jpg` 引用；封面则在 Front Matter 里写 `cover: /images/文件名.jpg`。

示例文章使用的是几张原创 SVG 插画，只是为了让站点一开始就有完整的样子。你可以随时换成自己的照片：

- 封面图建议比例：`4:3` 或 `16:10`
- 正文图建议宽度至少 1200px
- 压缩到数百 KB 以内，访问会更快
- 使用小写英文、数字和连字符命名，避免空格

### 删除示例文章

可以删除 `content/posts/` 里的示例文章，以及 `content/images/` 中不再使用的插画。删到没有文章时，首页的「最近写下的」和「置顶」区域会自动隐藏，不会报错。

### 改主题颜色

在 `public/assets/css/style.css` 顶部的 `:root` 里修改颜色变量：

- `--paper`：纸感背景
- `--ink`：正文颜色
- `--accent`：强调色（当前是暖陶土色）
- `--serif` / `--sans`：标题和正文字体

修改后重新构建即可。

---

## 功能说明

- **首页**：Hero、置顶文章、最新文章、关于区域
- **文章页**：封面、正文排版、约读时间、上一篇 / 下一篇、阅读进度条
- **图片**：单独的图片会自动带图注；连续两行图片会变成双列图集；点击正文图片或文章封面可放大查看
- **归档**：按年份分组、关键词搜索、标签筛选；支持 `?tag=摄影` 这样的直达链接
- **关于页**：独立内容
- **RSS**：`/feed.xml`
- **SEO**：canonical、Open Graph、Twitter 卡片、文章 JSON-LD、站点地图
- **响应式**：手机和桌面都做了适配；支持系统「减少动态效果」设置
- **无外部依赖**：没有 Google Fonts、统计脚本或第三方 CDN，打开更快，也不容易被墙

---

## 本地构建遇到问题时

构建脚本会给出中文错误提示，常见的有：

- 某篇文章缺少 `title` 或 `date`
- `date` 不是 `YYYY-MM-DD`
- `slug` 包含中文、大写字母或空格
- 引用了 `content/images/` 里不存在的图片
- 两篇文章使用了相同的 `slug`

按提示修改后重新运行 `node build.mjs` 即可。更详细的写作规则见 [写作指南.md](写作指南.md)。
