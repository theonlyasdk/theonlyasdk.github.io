/**
 * Bootstrap 5 Projects showcase loader with search, demo/tag filters,
 * grid/list layout toggle, and shared BSPagination.
 */
(function () {
  'use strict';

  var DATA_URL = '/assets/data/projects.json';
  var PAGE_SIZE = 9;

  var listEl = document.getElementById('projects-list');
  var loadingEl = document.getElementById('projects-loading');
  var noResultsEl = document.getElementById('projects-no-results');
  var paginationEl = document.getElementById('projects-pagination');
  var searchInput = document.getElementById('projects-search-box');
  var clearSearchBtn = document.getElementById('projects-search-clear');
  var demoFilterGroup = document.getElementById('projects-demo-filter');
  var activeTagBadge = document.getElementById('projects-active-tag');
  var activeTagLabel = document.getElementById('projects-active-tag-label');
  var clearTagBtn = document.getElementById('projects-clear-tag');
  var viewToggle = document.getElementById('projects-view-toggle');
  var filterCollapseEl = document.getElementById('projectsFilterCollapse');

  if (!listEl) return;

  var allProjects = [];
  var currentPage = 1;
  var filterMode = 'all'; /* 'all' | 'demo' */
  var activeTag = '';
  var currentView = 'grid';

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildCard(project) {
    var col = document.createElement('div');
    col.className = 'col';

    var tags = (project.tags || '')
      .split(',')
      .map(function (t) { return t.trim(); })
      .filter(Boolean);
    var hasDemo = Boolean(project.demo_url);

    var tagHtml = tags.map(function (tag) {
      return '<button type="button" class="badge rounded-pill text-bg-light border text-secondary fw-normal project-tag-badge" data-tag="' + escapeHtml(tag) + '">' + escapeHtml(tag) + '</button>';
    }).join(' ');

    var demoBtn = hasDemo
      ? '<a href="' + escapeHtml(project.demo_url) + '" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary py-0 px-2"><i class="fa-solid fa-play fa-xs me-1" aria-hidden="true"></i>Demo</a>'
      : '';

    col.innerHTML =
      '<div class="card h-100 border-primary-subtle shadow-sm project-card">' +
        '<div class="card-body d-flex flex-column">' +
          '<h3 class="h6 fw-semibold mb-2">' +
            '<a href="' + escapeHtml(project.url) + '" target="_blank" rel="noopener" class="text-dark text-decoration-none stretched-link-title">' + escapeHtml(project.name) + '</a>' +
          '</h3>' +
          '<p class="text-secondary small mb-3">' + escapeHtml(project.description) + '</p>' +
          '<div class="d-flex flex-wrap gap-1 mt-auto">' + tagHtml + '</div>' +
        '</div>' +
        '<div class="card-footer bg-transparent border-top d-flex align-items-center justify-content-between gap-2 py-2 px-3">' +
          '<a href="' + escapeHtml(project.url) + '" target="_blank" rel="noopener" class="small fw-semibold text-primary text-decoration-none">' +
            'View repo<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i>' +
          '</a>' +
          demoBtn +
        '</div>' +
      '</div>';

    return col;
  }

  function applyViewClasses() {
    if (currentView === 'list') {
      listEl.className = 'row row-cols-1 g-3';
    } else {
      listEl.className = 'row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3';
    }
    if (viewToggle) {
      var btns = viewToggle.querySelectorAll('button[data-view]');
      for (var i = 0; i < btns.length; i++) {
        var active = btns[i].getAttribute('data-view') === currentView;
        btns[i].classList.toggle('active', active);
        btns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }
  }

  function updateFilterUI() {
    if (demoFilterGroup) {
      var btns = demoFilterGroup.querySelectorAll('button[data-filter]');
      for (var i = 0; i < btns.length; i++) {
        var isActive = btns[i].getAttribute('data-filter') === filterMode;
        btns[i].classList.toggle('btn-primary', isActive);
        btns[i].classList.toggle('btn-outline-secondary', !isActive);
        btns[i].setAttribute('aria-pressed', isActive ? 'true' : 'false');
      }
    }
    if (activeTagBadge && activeTagLabel) {
      if (activeTag) {
        activeTagLabel.textContent = activeTag;
        activeTagBadge.classList.remove('d-none');
        activeTagBadge.classList.add('d-inline-flex');
      } else {
        activeTagLabel.textContent = '';
        activeTagBadge.classList.add('d-none');
        activeTagBadge.classList.remove('d-inline-flex');
      }
    }
  }

  function getFiltered() {
    var query = (searchInput ? searchInput.value : '').trim().toLowerCase();
    var terms = query ? query.split(/\s+/) : [];

    return allProjects.filter(function (project) {
      if (filterMode === 'demo' && !project.demo_url) return false;
      if (activeTag) {
        var tags = (project.tags || '').toLowerCase().split(',').map(function (t) { return t.trim(); });
        if (tags.indexOf(activeTag.toLowerCase()) === -1) return false;
      }
      if (terms.length > 0) {
        var haystack = ((project.name || '') + ' ' + (project.description || '') + ' ' + (project.tags || '')).toLowerCase();
        for (var i = 0; i < terms.length; i++) {
          if (haystack.indexOf(terms[i]) === -1) return false;
        }
      }
      return true;
    });
  }

  function render(resetPage) {
    if (loadingEl && loadingEl.parentNode) loadingEl.remove();

    var filtered = getFiltered();
    if (resetPage) currentPage = 1;

    var totalPages = Math.ceil(filtered.length / PAGE_SIZE);
    if (currentPage > totalPages) currentPage = Math.max(1, totalPages);

    var start = (currentPage - 1) * PAGE_SIZE;
    var end = start + PAGE_SIZE;
    var pageItems = filtered.slice(start, end);

    listEl.replaceChildren();
    for (var i = 0; i < pageItems.length; i++) {
      listEl.appendChild(buildCard(pageItems[i]));
    }

    if (noResultsEl) {
      noResultsEl.classList.toggle('d-none', filtered.length > 0);
    }

    if (paginationEl && window.BSPagination) {
      var shownStart = filtered.length ? start + 1 : 0;
      var shownEnd = Math.min(end, filtered.length);
      window.BSPagination.render(paginationEl, {
        page: currentPage,
        totalPages: totalPages,
        ariaLabel: 'Projects pagination',
        summaryText: totalPages > 1 ? 'Showing ' + shownStart + '–' + shownEnd + ' of ' + filtered.length + ' projects' : '',
        onPageChange: function (nextPage) {
          currentPage = nextPage;
          render(false);
          listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }

  function showLoadError(msg) {
    listEl.innerHTML =
      '<div class="col-12">' +
        '<div class="alert alert-danger d-flex align-items-start gap-2" role="alert">' +
          '<i class="fa-solid fa-circle-exclamation mt-1" aria-hidden="true"></i>' +
          '<div><strong>Couldn\'t load projects.</strong> Please refresh the page or try again later. <span class="small text-muted">(' + escapeHtml(msg) + ')</span></div>' +
        '</div>' +
      '</div>';
  }

  /* Wire events */
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      if (clearSearchBtn) clearSearchBtn.classList.toggle('d-none', !searchInput.value);
      render(true);
    });
  }
  if (clearSearchBtn && searchInput) {
    clearSearchBtn.addEventListener('click', function () {
      searchInput.value = '';
      clearSearchBtn.classList.add('d-none');
      render(true);
      searchInput.focus();
    });
  }
  if (demoFilterGroup) {
    demoFilterGroup.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      filterMode = btn.getAttribute('data-filter');
      updateFilterUI();
      render(true);
    });
  }
  if (clearTagBtn) {
    clearTagBtn.addEventListener('click', function () {
      activeTag = '';
      updateFilterUI();
      render(true);
    });
  }
  listEl.addEventListener('click', function (e) {
    var tagBtn = e.target.closest('button[data-tag]');
    if (!tagBtn) return;
    activeTag = tagBtn.getAttribute('data-tag');
    updateFilterUI();
    if (filterCollapseEl && window.bootstrap) {
      window.bootstrap.Collapse.getOrCreateInstance(filterCollapseEl, { toggle: false }).show();
    }
    render(true);
  });
  if (viewToggle) {
    viewToggle.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-view]');
      if (!btn) return;
      currentView = btn.getAttribute('data-view');
      try { localStorage.setItem('projects-view', currentView); } catch (err) {}
      applyViewClasses();
    });
  }

  /* Restore saved view */
  try {
    var saved = localStorage.getItem('projects-view');
    if (saved === 'list' || saved === 'grid') currentView = saved;
  } catch (err) {}
  applyViewClasses();
  updateFilterUI();

  fetch(DATA_URL)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      if (!Array.isArray(data)) throw new Error('Invalid project data');
      allProjects = data.slice().reverse();
      render(true);
    })
    .catch(function (err) {
      showLoadError(err.message || err);
    });
}());
