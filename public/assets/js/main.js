/* 片刻 · 站点交互：滚动进度、代码复制、图片预览、归档筛选。 */
(function () {
  "use strict";

  var header = document.querySelector("[data-site-header]");
  var progressBar = document.querySelector(".reading-progress");
  var post = document.querySelector(".post");
  var ticking = false;

  function updateScrollUi() {
    if (header) {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    }

    if (progressBar && post) {
      var rect = post.getBoundingClientRect();
      var total = Math.max(rect.height - window.innerHeight, 1);
      var read = Math.min(Math.max(-rect.top, 0), total);
      progressBar.style.transform = "scaleX(" + (read / total).toFixed(4) + ")";
    }
  }

  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      updateScrollUi();
    });
  }

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", requestScrollUpdate);
  updateScrollUi();

  /* ---------- 复制代码 ---------- */

  function legacyCopy(text) {
    var textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-1000px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    var copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
  }

  document.querySelectorAll("[data-copy-code]").forEach(function (button) {
    button.addEventListener("click", function () {
      var block = button.closest(".code-block");
      var code = block ? block.querySelector("code") : null;
      if (!code) return;

      var text = code.innerText;
      var original = "复制";

      function finish(success) {
        button.textContent = success ? "已复制" : "复制失败";
        window.setTimeout(function () {
          button.textContent = original;
        }, 1600);
      }

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard
          .writeText(text)
          .then(function () {
            finish(true);
          })
          .catch(function () {
            finish(legacyCopy(text));
          });
      } else {
        finish(legacyCopy(text));
      }
    });
  });

  /* ---------- 图片点击放大 ---------- */

  (function setupLightbox() {
    var dialog = document.getElementById("lightbox");
    if (!dialog || typeof dialog.showModal !== "function") return;

    var image = dialog.querySelector(".lightbox-image");
    var caption = dialog.querySelector(".lightbox-caption");
    var closeButton = dialog.querySelector("[data-lightbox-close]");
    var lastTrigger = null;

    if (!image || !closeButton) return;

    function closeDialog() {
      if (dialog.open) dialog.close();
    }

    closeButton.addEventListener("click", closeDialog);
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeDialog();
    });
    dialog.addEventListener("close", function () {
      if (lastTrigger) {
        lastTrigger.focus({ preventScroll: true });
        lastTrigger = null;
      }
    });

    document.querySelectorAll(".prose img, .post-cover img").forEach(function (img) {
      if (img.closest("a")) return;

      var figure = img.closest("figure");
      var captionNode = figure ? figure.querySelector("figcaption") : null;
      var captionText =
        (captionNode && captionNode.textContent.trim()) || img.alt || "";

      img.setAttribute("tabindex", "0");
      img.setAttribute("role", "button");
      img.setAttribute("aria-haspopup", "dialog");
      img.setAttribute("aria-label", "放大查看：" + (captionText || "图片"));

      function openDialog() {
        lastTrigger = img;
        image.src = img.currentSrc || img.src;
        image.alt = img.alt || "";
        if (caption) {
          if (captionText) {
            caption.textContent = captionText;
            caption.hidden = false;
          } else {
            caption.textContent = "";
            caption.hidden = true;
          }
        }
        dialog.showModal();
      }

      img.addEventListener("click", openDialog);
      img.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDialog();
        }
      });
    });
  })();

  /* ---------- 归档搜索与标签筛选 ---------- */

  (function setupArchive() {
    var root = document.querySelector("[data-archive]");
    if (!root) return;

    var items = Array.prototype.slice.call(
      root.querySelectorAll("[data-archive-item]")
    );
    var years = Array.prototype.slice.call(
      root.querySelectorAll("[data-archive-year]")
    );
    var chips = Array.prototype.slice.call(
      root.querySelectorAll("[data-filter-tag]")
    );
    var search = root.querySelector("#archive-search");
    var countEl = root.querySelector("#archive-count");
    var emptyEl = root.querySelector("#archive-empty");

    var params = new URLSearchParams(window.location.search);
    var activeTag = (params.get("tag") || "").trim();
    var initialQuery = (params.get("q") || "").trim();

    var knownTags = chips.map(function (chip) {
      return chip.getAttribute("data-filter-tag") || "";
    });
    if (activeTag && knownTags.indexOf(activeTag) === -1) {
      activeTag = "";
    }
    if (search && initialQuery) {
      search.value = initialQuery;
    }

    function syncChips() {
      chips.forEach(function (chip) {
        var isActive = (chip.getAttribute("data-filter-tag") || "") === activeTag;
        chip.classList.toggle("is-active", isActive);
        chip.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
    }

    function applyFilters(updateUrl) {
      var query = search ? search.value.trim() : "";
      var normalizedQuery = query.toLowerCase();
      var visibleCount = 0;

      items.forEach(function (item) {
        var tags = (item.getAttribute("data-tags") || "")
          .split("|")
          .filter(Boolean);
        var haystack = (item.getAttribute("data-search") || "").toLowerCase();
        var matchesTag = !activeTag || tags.indexOf(activeTag) !== -1;
        var matchesQuery = !normalizedQuery || haystack.indexOf(normalizedQuery) !== -1;
        var matches = matchesTag && matchesQuery;
        item.hidden = !matches;
        if (matches) visibleCount += 1;
      });

      years.forEach(function (year) {
        var hasVisible = Boolean(
          year.querySelector("[data-archive-item]:not([hidden])")
        );
        year.hidden = !hasVisible;
      });

      if (countEl) {
        countEl.textContent =
          activeTag || normalizedQuery
            ? "找到 " + visibleCount + " 篇文章"
            : "显示全部 " + items.length + " 篇";
      }

      if (emptyEl) {
        emptyEl.hidden = visibleCount !== 0;
      }

      syncChips();

      if (updateUrl) {
        var next = new URLSearchParams(window.location.search);
        if (activeTag) {
          next.set("tag", activeTag);
        } else {
          next.delete("tag");
        }
        if (query) {
          next.set("q", query);
        } else {
          next.delete("q");
        }
        var queryString = next.toString();
        window.history.replaceState(
          null,
          "",
          window.location.pathname + (queryString ? "?" + queryString : "") + window.location.hash
        );
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeTag = chip.getAttribute("data-filter-tag") || "";
        applyFilters(true);
      });
    });

    if (search) {
      search.addEventListener("input", function () {
        applyFilters(true);
      });
      search.addEventListener("search", function () {
        applyFilters(true);
      });
    }

    applyFilters(false);
  })();
})();
