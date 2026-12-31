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

  document.addEventListener('DOMContentLoaded', function () {
    initBackToTop();
    initExternalLinks();
    initTOC();
    initCategoryFilter();
    initNewPostLink();
  });
}());
