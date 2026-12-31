/**
 * Core vanilla JavaScript for the unified Bootstrap 5 theme.
 * Zero jQuery dependencies.
 */

(function () {
  'use strict';

  /* Back-to-top button visibility & smooth scroll */
  function initBackToTop() {
    var btn = document.getElementById('backToTop');
    if (!btn) return;

    function toggle() {
      if (window.scrollY > 220) {
        btn.classList.add('back-to-top-show');
      } else {
        btn.classList.remove('back-to-top-show');
      }
    }

    window.addEventListener('scroll', toggle, { passive: true });
    toggle();

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* Open external links inside article bodies in a new tab */
  function initExternalLinks() {
    var links = document.querySelectorAll('article a[href^="http"]:not([target])');
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute('target', '_blank');
      links[i].setAttribute('rel', 'noopener');
    }
  }

  /* Populate Table of Contents (desktop sidebar & mobile Bootstrap offcanvas) */
  function initTOC() {
    var desktopToc = document.getElementById('content-side');
    var mobileToc = document.getElementById('content-side-mobile');
    if (!desktopToc && !mobileToc) return;

    var article = document.querySelector('.post-area article');
    var markdownToc = document.getElementById('markdown-toc');

    var builtItems = null;
    if (markdownToc) {
      builtItems = markdownToc.innerHTML;
    } else if (article && !document.querySelector('.archive-list')) {
      var headings = article.querySelectorAll('h2[id], h3[id]');
      if (headings.length > 0) {
        var html = '';
        for (var i = 0; i < headings.length; i++) {
          var h = headings[i];
          var cls = h.tagName === 'H3' ? ' class="ps-3"' : '';
          var safeText = h.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          html += '<li' + cls + '><a href="#' + encodeURIComponent(h.id) + '">' + safeText + '</a></li>';
        }
        builtItems = html;
      }
    }

    if (builtItems) {
      if (desktopToc) desktopToc.insertAdjacentHTML('afterbegin', builtItems);
      if (mobileToc) mobileToc.innerHTML = desktopToc ? desktopToc.innerHTML : builtItems;
    } else if (mobileToc && desktopToc) {
      mobileToc.innerHTML = desktopToc.innerHTML;
    }

    /* Highlight active section link in desktop TOC while scrolling */
    if (desktopToc && 'IntersectionObserver' in window) {
      var tocLinks = desktopToc.querySelectorAll('a[href^="#"]');
      var targets = [];
      for (var j = 0; j < tocLinks.length; j++) {
        var id = decodeURIComponent(tocLinks[j].getAttribute('href').slice(1));
        var el = document.getElementById(id);
        if (el) targets.push({ id: id, el: el, link: tocLinks[j] });
      }
      if (targets.length > 0) {
        var observer = new IntersectionObserver(function (entries) {
          for (var k = 0; k < entries.length; k++) {
            if (entries[k].isIntersecting) {
              var activeId = entries[k].target.id;
              for (var m = 0; m < targets.length; m++) {
                targets[m].link.classList.toggle('active', targets[m].id === activeId);
              }
            }
          }
        }, { rootMargin: '-72px 0px -70% 0px', threshold: 0 });

        for (var n = 0; n < targets.length; n++) {
          observer.observe(targets[n].el);
        }
      }
    }

    /* Close mobile offcanvas drawer automatically after clicking a TOC link */
    var mobileOffcanvasEl = document.getElementById('mobileToc');
    if (mobileToc && mobileOffcanvasEl && window.bootstrap) {
      mobileToc.addEventListener('click', function (e) {
        if (e.target.closest('a[href^="#"]')) {
          var inst = window.bootstrap.Offcanvas.getInstance(mobileOffcanvasEl);
          if (inst) inst.hide();
        }
      });
    }
  }

  /* Interactive homepage category filter (inspired by LiXizhi's theme) */
  function initCategoryFilter() {
    var list = document.getElementById('categoryFilterList');
    var feed = document.getElementById('postFeed');
    var allFeed = document.getElementById('postFeedAll');
    var pagination = document.getElementById('feedPagination');
    var banner = document.getElementById('filterBanner');
    var bannerName = document.getElementById('filterBannerName');
    var resetBtn = document.getElementById('filterResetBtn');
    if (!list || !feed || !allFeed) return;

    var initialHtml = feed.innerHTML;

    function applyFilter(cate, label) {
      var buttons = list.querySelectorAll('.categories-list-item');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('active', buttons[i].getAttribute('data-cate') === cate);
      }

      if (cate === 'all') {
        feed.innerHTML = initialHtml;
        if (pagination) pagination.classList.remove('d-none');
        if (banner) banner.classList.add('d-none');
        return;
      }

      var matches = '';
      var allItems = allFeed.querySelectorAll('.post-feed-item');
      for (var j = 0; j < allItems.length; j++) {
        var cats = (allItems[j].getAttribute('data-categories') || '').split(/\s+/);
        if (cats.indexOf(cate) !== -1) {
          matches += allItems[j].outerHTML;
        }
      }

      feed.innerHTML = matches || '<p class="text-muted py-3 mb-0">No posts in this category yet.</p>';
      if (pagination) pagination.classList.add('d-none');
      if (banner && bannerName) {
        bannerName.textContent = label || cate;
        banner.classList.remove('d-none');
      }
    }

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('.categories-list-item');
      if (!btn) return;
      applyFilter(btn.getAttribute('data-cate'), btn.getAttribute('data-cate-label'));
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        applyFilter('all', 'All');
      });
    }
  }

  /* Footer "New post" helper (inspired by LiXizhi's theme) */
  function initNewPostLink() {
    var link = document.getElementById('newPostLink');
    if (!link) return;
    var root = link.getAttribute('data-new-root');
    if (!root) return;

    link.addEventListener('click', function (e) {
      e.preventDefault();
      var rawTitle = window.prompt('Enter the title for your new post:');
      if (!rawTitle) return;
      var slug = rawTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new-post';
      var now = new Date();
      var yyyy = now.getFullYear();
      var mm = String(now.getMonth() + 1).padStart(2, '0');
      var dd = String(now.getDate()).padStart(2, '0');
      var frontMatter = [
        '---',
        'title: "' + rawTitle.trim().replace(/"/g, '\\"') + '"',
        'date: ' + yyyy + '-' + mm + '-' + dd,
        'categories: ["General"]',
        'tags: []',
        'description: ""',
        '---',
        '',
        'Write your post here.'
      ].join('\n');
      var url = root + '?filename=_posts/' + yyyy + '-' + mm + '-' + dd + '-' + slug + '.md&value=' + encodeURIComponent(frontMatter);
      window.open(url, '_blank', 'noopener');
    });
  }

  /* Client-side Bootstrap 5 pagination for Archives, Categories, and Tags pages */
  function initListPagination() {
    var root = document.querySelector('[data-paginate-mode]');
    if (!root || !window.BSPagination) return;

    var mode = root.getAttribute('data-paginate-mode');
    var pageSize = Math.max(1, parseInt(root.getAttribute('data-page-size'), 10) || 6);
    var nav = document.getElementById(root.getAttribute('data-pagination-id'));
    if (!nav) return;

    var entries = mode === 'groups'
      ? Array.prototype.slice.call(root.querySelectorAll('.paginated-group'))
      : Array.prototype.slice.call(root.querySelectorAll('.paginated-item'));
    var yearHeadings = mode === 'items'
      ? Array.prototype.slice.call(root.querySelectorAll('.archive-year-heading'))
      : [];

    var totalPages = Math.ceil(entries.length / pageSize);
    var currentPage = 1;

    function pageForId(targetId) {
      if (!targetId) return null;
      if (mode === 'groups') {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].getAttribute('data-group-id') === targetId) {
            return Math.floor(i / pageSize) + 1;
          }
        }
      } else {
        var year = targetId.replace(/^y/, '');
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].getAttribute('data-year') === year) {
            return Math.floor(j / pageSize) + 1;
          }
        }
      }
      return null;
    }

    function updateUrlPage(p) {
      if (!window.history || !window.history.replaceState) return;
      var url = new URL(window.location.href);
      if (p <= 1) {
        url.searchParams.delete('page');
      } else {
        url.searchParams.set('page', String(p));
      }
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }

    function showPage(p, scrollTop) {
      currentPage = Math.min(Math.max(1, p), Math.max(1, totalPages));
      var start = (currentPage - 1) * pageSize;
      var end = start + pageSize;
      var visibleYears = {};

      for (var i = 0; i < entries.length; i++) {
        var show = i >= start && i < end;
        entries[i].classList.toggle('d-none', !show);
        if (show && mode === 'items') {
          visibleYears[entries[i].getAttribute('data-year')] = true;
        }
      }

      if (mode === 'items') {
        for (var j = 0; j < yearHeadings.length; j++) {
          var yr = yearHeadings[j].getAttribute('data-year');
          yearHeadings[j].classList.toggle('d-none', !visibleYears[yr]);
        }
      }

      var labelBase = mode === 'groups'
        ? (root.id === 'categoryPaginated' ? 'categories' : 'tags')
        : 'posts';
      var shownStart = entries.length ? start + 1 : 0;
      var shownEnd = Math.min(end, entries.length);

      window.BSPagination.render(nav, {
        page: currentPage,
        totalPages: totalPages,
        ariaLabel: nav.getAttribute('aria-label') || 'Pagination',
        summaryText: 'Showing ' + shownStart + '–' + shownEnd + ' of ' + entries.length + ' ' + labelBase,
        onPageChange: function (nextPage) {
          showPage(nextPage, true);
          updateUrlPage(nextPage);
        }
      });

      if (scrollTop) {
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    /* Jump directly to the right page when clicking a sidebar TOC link */
    function handleAnchorJump(targetId) {
      var targetPage = pageForId(targetId);
      if (targetPage === null) return false;
      showPage(targetPage, false);
      updateUrlPage(targetPage);
      var targetEl = document.getElementById(targetId);
      if (targetEl) {
        requestAnimationFrame(function () {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
      return true;
    }

    var sideTocs = document.querySelectorAll('#content-side, #content-side-mobile');
    for (var t = 0; t < sideTocs.length; t++) {
      sideTocs[t].addEventListener('click', function (e) {
        var link = e.target.closest('a[href^="#"]');
        if (!link) return;
        var targetId = decodeURIComponent(link.getAttribute('href').slice(1));
        if (handleAnchorJump(targetId)) {
          e.preventDefault();
        }
      });
    }

    var hashId = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
    var hashPage = pageForId(hashId);
    var urlParams = new URLSearchParams(window.location.search);
    var queryPage = parseInt(urlParams.get('page'), 10);

    if (hashPage !== null) {
      showPage(hashPage, false);
      var el = document.getElementById(hashId);
      if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 50);
    } else if (!isNaN(queryPage) && queryPage >= 1) {
      showPage(queryPage, false);
    } else {
      showPage(1, false);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initBackToTop();
    initExternalLinks();
    initTOC();
    initListPagination();
    initCategoryFilter();
    initNewPostLink();
  });
}());
