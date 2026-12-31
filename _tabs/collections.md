---
layout: page-full
title: Collections
description: Hand-curated printables, cheatsheets, guides, and useful links across the web.
icon: fas fa-book-open
order: 5
---

<style>
  /* Minimal Bootstrap 5 polish specific to Collections */
  .collections-marquee-wrap {
    background: #eef1f8;
    border: 1px solid #d5dceb;
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.12), inset 0 -1px 2px rgba(0, 0, 0, 0.05);
  }
  .collections-marquee-wrap marquee {
    display: block;
    color: #2c3545;
    font-size: 0.92rem;
    font-weight: 500;
    -webkit-mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
    mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
  }
  .collections-marquee-wrap .star-edge {
    color: #d99100;
  }
  .collections-section-icon {
    font-size: 1.25rem;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .shake-new {
    display: inline-block;
  }
  .shake-new:hover {
    animation: new-shake 0.4s ease-in-out;
  }
  @keyframes new-shake {
    0%, 100% { transform: rotate(0deg); }
    20% { transform: rotate(-12deg) scale(1.1); }
    40% { transform: rotate(10deg) scale(1.1); }
    60% { transform: rotate(-6deg); }
    80% { transform: rotate(4deg); }
  }

  .collection-icon-box {
    width: 2.65rem;
    height: 2.65rem;
    font-size: 1.25rem;
    line-height: 1;
  }
  .collection-featured-icon {
    width: 3.5rem;
    height: 3.5rem;
    padding: 0.35rem;
  }
  .collection-mini-icon {
    width: 2.6rem;
    height: 2.6rem;
    padding: 0.3rem;
  }
  .collection-featured-icon svg,
  .collection-mini-icon svg {
    display: block;
    width: 100%;
    height: auto;
  }

  .collection-card h3 {
    margin: 0 !important;
  }
  .collections-section-heading {
    margin: 0 !important;
    padding: 0 !important;
    border: none !important;
  }
  .collection-card.is-linked {
    border-bottom: 3px solid #cfd6e4 !important;
    transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  }
  .collection-card.is-linked:hover {
    transform: translateY(-2px);
    border-color: #4d6dad !important;
    box-shadow: 0 0.45rem 1rem rgba(31, 35, 40, 0.12) !important;
  }
  .collection-card.is-linked:active {
    transform: translateY(1px);
  }
  .collection-card.is-locked {
    opacity: 0.78;
  }

  /* Bootstrap 5 segmented pill tabs styling */
  .collections-nav-pills {
    background-color: #eef0f6;
    border: 1px solid #d6dae4;
    padding: 0.25rem;
  }
  .collections-nav-pills .nav-link {
    color: #4f596b;
    font-weight: 600;
    font-size: 0.92rem;
    padding: 0.45rem 1.15rem;
    white-space: nowrap;
    transition: background-color 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
  }
  @media (max-width: 575.98px) {
    .collections-nav-pills {
      width: 100%;
    }
    .collections-nav-pills .nav-item {
      flex: 1 1 0;
    }
    .collections-nav-pills .nav-link {
      width: 100%;
      padding: 0.45rem 0.65rem;
      font-size: 0.82rem;
      text-align: center;
    }
  }
  .collections-nav-pills .nav-link:hover {
    color: #1f2329;
  }
  .collections-nav-pills .nav-link.active {
    background-color: #3d5d9c;
    color: #ffffff;
    box-shadow: 0 2px 6px rgba(61, 93, 156, 0.25);
  }

  /* Allow the post-submit runaway Close button to flee outside the modal card */
  #guestbook-modal .modal-content {
    overflow: visible;
  }
  .guestbook-dodge-btn {
    max-width: 200px;
  }
  .guestbook-dodge-btn[data-caught='true'] {
    background-color: #212529;
    border-color: #212529;
    color: #fff;
  }

  @media (prefers-reduced-motion: reduce) {
    .shake-new:hover { animation: none; }
    .collection-card.is-linked { transition: none; }
  }
</style>

<!-- Intro card & scrolling banner -->
<div class="card bg-body-tertiary border rounded-3 p-3 mb-4 text-center">
  <div class="collections-marquee-wrap rounded-pill px-3 py-1 mb-3 overflow-hidden">
    <marquee behavior="scroll" direction="left" scrollamount="6">
      <span class="star-edge">&#9733;</span> Welcome to my Collections page
      <span class="star-edge">&#9733;</span> Cheatsheets, tutorials and curated collections
      <span class="star-edge">&#9733;</span> New links added regularly
      <span class="star-edge">&#9733;</span> Don't forget to sign the guestbook
      <span class="star-edge">&#9733;</span>
    </marquee>
  </div>

  <div class="d-flex flex-wrap justify-content-center gap-2 mb-2">
    <span class="badge rounded-pill text-bg-light border text-secondary"><i class="fa-solid fa-print fa-xs me-1" aria-hidden="true"></i>printer-friendly</span>
    <span class="badge rounded-pill text-bg-light border text-secondary"><i class="fa-solid fa-hand-sparkles fa-xs me-1" aria-hidden="true"></i>hand-curated</span>
    <span class="badge rounded-pill text-bg-light border text-secondary"><i class="fa-solid fa-bookmark fa-xs me-1" aria-hidden="true"></i>bookmark-worthy</span>
  </div>

  <p class="text-muted small mb-0">
    Page updated <em>{{ 'now' | date: '%B %d, %Y' }}</em> &middot;
    You've visited this page <strong id="collections-visits-count"><span id="collections-visits">1</span> time</strong> from this browser.
  </p>
</div>

<script>
  /* Counts only this browser's visits in localStorage. */
  (function () {
    var el = document.getElementById('collections-visits');
    var countEl = document.getElementById('collections-visits-count');
    if (!el) return;
    try {
      var n = parseInt(localStorage.getItem('collections-visits') || '0', 10) + 1;
      localStorage.setItem('collections-visits', String(n));
      el.textContent = n;
      if (countEl) {
        countEl.innerHTML = '<span id="collections-visits">' + n + '</span> ' + (n === 1 ? 'time' : 'times');
      }
    } catch (e) {
      el.textContent = '1';
    }
  })();
</script>

<!-- Featured Collection Spotlight (Bootstrap 5 grid + cards) -->
<section class="mb-4" aria-labelledby="featured-heading">
  <div class="d-flex align-items-center gap-2 border-bottom pb-2 mb-3">
    <i class="fa-solid fa-star text-warning collections-section-icon" aria-hidden="true"></i>
    <h2 class="h5 fw-bold collections-section-heading" id="featured-heading">Featured Collection</h2>
  </div>

  {% comment %} Twemoji graphics via Iconify, © Twitter, Inc. and contributors, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). {% endcomment %}
  <div class="row g-3 align-items-stretch">
    <div class="col-lg-7">
      <a class="card h-100 text-decoration-none text-reset shadow-sm collection-card is-linked" href="/collections/page-designs/">
        <div class="card-body d-flex align-items-start gap-3 p-4">
          <span class="collection-featured-icon rounded-3 bg-primary-subtle flex-shrink-0 d-flex align-items-center justify-content-center" aria-hidden="true">
            <svg viewBox="0 0 36 36">
              <path fill="#67757f" d="M30 12H6V5c0-1.105.826-2 1.846-2h20.309C29.173 3 30 3.895 30 5zm0 19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-3h24z"/>
              <path fill="#e1e8ed" d="M27 12H9V2a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              <path fill="#5dadec" d="M34 25c0 1-1 3-3 3H5c-2 0-3-2-3-3v-9a4 4 0 0 1 4-4h24a4 4 0 0 1 4 4z"/>
              <path fill="#292f33" d="M30 25c0-1.104-.978-2-2.182-2H8.182C6.977 23 6 23.896 6 25v4h24z"/>
              <path fill="#4289c1" d="M30 15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-4h24z"/>
              <path fill="#e1e8ed" d="M27 34a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2v-8h18z"/>
              <path fill="#9aaab4" d="M25 29a1 1 0 0 1-1 1H12a1 1 0 1 1 0-2h12a1 1 0 0 1 1 1"/>
              <circle cx="30.5" cy="19.5" r="1.5" fill="#f5f8fa"/>
              <path fill="#9aaab4" d="M25 32a1 1 0 0 1-1 1H12a1 1 0 1 1 0-2h12a1 1 0 0 1 1 1M9 25h18v2H9z"/>
            </svg>
          </span>
          <div class="d-flex flex-column flex-grow-1">
            <h3 class="h5 fw-semibold mb-1 text-dark">Printable Page Templates</h3>
            <p class="text-secondary small mb-2">Solid fills, borders, assignment sheets, brainstorm and goal planners, habit trackers, password logs, graph paper, and PAL test charts — all A4 and print-ready.</p>
            <div class="text-muted small mb-3">23 templates &middot; 6 categories &middot; A4 PDF</div>
            <span class="fw-semibold small text-primary mt-auto">Browse printables <i class="fa-solid fa-chevron-right fa-xs ms-1"></i></span>
          </div>
        </div>
      </a>
    </div>

    <div class="col-lg-5 d-flex flex-column gap-3">
      <a class="card flex-grow-1 text-decoration-none text-reset shadow-sm collection-card is-linked" href="https://github.com/awesome-selfhosted/awesome-selfhosted" target="_blank" rel="noopener">
        <div class="card-body d-flex align-items-center gap-3 py-3">
          <span class="collection-mini-icon rounded-3 bg-warning-subtle flex-shrink-0 d-flex align-items-center justify-content-center" aria-hidden="true">
            <svg viewBox="0 0 36 36">
              <path fill="#a0041e" d="M9.344 14.702h-2a.5.5 0 0 1-.5-.5v-7a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5"/>
              <path fill="#ffe8b6" d="M5 16L18 3l13 13v17H5z"/>
              <path fill="#ffcc4d" d="M18 16h1v16h-1z"/>
              <path fill="#66757f" d="M31 17a1 1 0 0 1-.707-.293L18 4.414L5.707 16.707a.999.999 0 1 1-1.414-1.414l13-13a1 1 0 0 1 1.414 0l13 13A.999.999 0 0 1 31 17"/>
              <path fill="#66757f" d="M18 17a.999.999 0 0 1-.707-1.707l6.5-6.5a.999.999 0 1 1 1.414 1.414l-6.5 6.5A1 1 0 0 1 18 17"/>
              <path fill="#c1694f" d="M10 26h4v6h-4z"/>
              <path fill="#55acee" d="M10 17h4v4h-4zm12.5 0h4v4h-4zm0 9h4v4h-4z"/>
              <path fill="#5c913b" d="M33.5 33.5A1.5 1.5 0 0 1 32 35H4a1.5 1.5 0 0 1 0-3h28a1.5 1.5 0 0 1 1.5 1.5"/>
            </svg>
          </span>
          <div>
            <div class="fw-semibold text-dark">Awesome Self-Hosted</div>
            <div class="text-secondary small">Free software for your own home server.</div>
          </div>
        </div>
      </a>

      <a class="card flex-grow-1 text-decoration-none text-reset shadow-sm collection-card is-linked" href="https://www.privacyguides.org/" target="_blank" rel="noopener">
        <div class="card-body d-flex align-items-center gap-3 py-3">
          <span class="collection-mini-icon rounded-3 bg-info-subtle flex-shrink-0 d-flex align-items-center justify-content-center" aria-hidden="true">
            <svg viewBox="0 0 36 36">
              <path fill="#ccd6dd" d="M33 3c-7-3-15-3-15-3S10 0 3 3C0 18 3 31 18 36c15-5 18-18 15-33"/>
              <path fill="#55acee" d="M18 33.884C6.412 29.729 1.961 19.831 4.76 4.444C11.063 2.029 17.928 2 18 2c.071 0 6.958.04 13.24 2.444c2.799 15.387-1.652 25.285-13.24 29.44"/>
              <path fill="#269" d="M31.24 4.444C24.958 2.04 18.071 2 18 2v31.884c11.588-4.155 16.039-14.053 13.24-29.44"/>
            </svg>
          </span>
          <div>
            <div class="fw-semibold text-dark">Privacy Guides</div>
            <div class="text-secondary small">Safer browsers, apps, and operating systems.</div>
          </div>
        </div>
      </a>
    </div>
  </div>
</section>

<!-- Bootstrap 5 Nav Pills Tabs -->
<div class="d-flex justify-content-center my-4">
  <ul class="nav nav-pills flex-nowrap rounded-pill collections-nav-pills" id="collectionsTabs" role="tablist">
    <li class="nav-item" role="presentation">
      <button class="nav-link rounded-pill active" id="tab-my-collections" data-bs-toggle="pill" data-bs-target="#tabpanel-my-collections" type="button" role="tab" aria-controls="tabpanel-my-collections" aria-selected="true" data-tab="my-collections">
        <i class="fa-solid fa-folder-open me-1" aria-hidden="true"></i>My Collections
      </button>
    </li>
    <li class="nav-item" role="presentation">
      <button class="nav-link rounded-pill" id="tab-other-collections" data-bs-toggle="pill" data-bs-target="#tabpanel-other-collections" type="button" role="tab" aria-controls="tabpanel-other-collections" aria-selected="false" data-tab="other-collections">
        <i class="fa-solid fa-compass me-1" aria-hidden="true"></i>Other Cool Collections
      </button>
    </li>
  </ul>
</div>

<div class="tab-content" id="collectionsTabContent">

  <!-- My Collections Tab -->
  <div class="tab-pane fade show active" id="tabpanel-my-collections" role="tabpanel" aria-labelledby="tab-my-collections" tabindex="0">

    <div class="alert alert-warning d-flex align-items-center gap-2" role="alert">
      <i class="fa-solid fa-triangle-exclamation flex-shrink-0" aria-hidden="true"></i>
      <span>Pardon our dust &mdash; the Tutorials wing is still under construction!</span>
    </div>

    <div class="d-flex align-items-center gap-2 border-bottom pb-2 mb-1 mt-4">
      <i class="fa-solid fa-print text-primary collections-section-icon" aria-hidden="true"></i>
      <h2 class="h5 fw-bold collections-section-heading">Printables</h2>
      <span class="badge rounded-pill text-bg-primary-subtle text-primary-emphasis border border-primary-subtle ms-auto">4 items</span>
    </div>
    <p class="text-secondary small mb-3">Short, print-friendly references for the desk or the workshop wall.</p>

    <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-4">
      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="/collections/page-designs/">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-print" aria-hidden="true"></i>Printables
            </span>
            <span class="badge rounded-pill text-bg-success shake-new">NEW!</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Printable Page Templates</h3>
            <p class="text-secondary small mb-3">Solid fills, borders, assignment sheets, brainstorm planner, goal planner, habit tracker, password logs, millimeter graph paper, PAL test chart, all print-ready PDF downloads!</p>
            <span class="small fw-semibold text-primary mt-auto">Open templates<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-print" aria-hidden="true"></i>Printables
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">Linux Command Cheatsheet</h3>
            <p class="text-secondary small mb-0">The 20% of commands that cover 80% of terminal work.</p>
          </div>
        </div>
      </div>

      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-print" aria-hidden="true"></i>Printables
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">Git Survival Sheet</h3>
            <p class="text-secondary small mb-0">Init to rebase, plus how to undo almost anything.</p>
          </div>
        </div>
      </div>

      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-print" aria-hidden="true"></i>Printables
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">Regex Quick Reference</h3>
            <p class="text-secondary small mb-0">Character classes, quantifiers and lookarounds on one page.</p>
          </div>
        </div>
      </div>
    </div>

    <div class="d-flex align-items-center gap-2 border-bottom pb-2 mb-1 mt-4">
      <i class="fa-solid fa-graduation-cap text-primary collections-section-icon" aria-hidden="true"></i>
      <h2 class="h5 fw-bold collections-section-heading">Tutorials</h2>
      <span class="badge rounded-pill text-bg-primary-subtle text-primary-emphasis border border-primary-subtle ms-auto">3 items</span>
    </div>
    <p class="text-secondary small mb-3">Longer guides worth working through end to end.</p>

    <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-4">
      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>Tutorials
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">Terminal Basics</h3>
            <p class="text-secondary small mb-0">From zero to comfortable on the command line.</p>
          </div>
        </div>
      </div>

      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>Tutorials
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">Dotfiles From Scratch</h3>
            <p class="text-secondary small mb-0">Version-control your setup like a grown-up.</p>
          </div>
        </div>
      </div>

      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>Tutorials
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">Self-Hosting 101</h3>
            <p class="text-secondary small mb-0">Put your own services on your own hardware.</p>
          </div>
        </div>
      </div>
    </div>

    <div class="d-flex align-items-center gap-2 border-bottom pb-2 mb-3 mt-4">
      <i class="fa-solid fa-book text-primary collections-section-icon" aria-hidden="true"></i>
      <h2 class="h5 fw-bold collections-section-heading">Reading Shelf</h2>
      <span class="badge rounded-pill text-bg-primary-subtle text-primary-emphasis border border-primary-subtle ms-auto">1 item</span>
    </div>
    <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-2">
      <div class="col">
        <div class="card h-100 bg-body-tertiary collection-card is-locked">
          <div class="card-header bg-secondary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-secondary small">
              <i class="fa-solid fa-book" aria-hidden="true"></i>Reading Shelf
            </span>
            <span class="badge rounded-pill text-bg-secondary">Coming Soon</span>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-muted">My Reading Shelf</h3>
            <p class="text-secondary small mb-0">Essays and docs I re-read every year.</p>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Other Cool Collections Tab -->
  <div class="tab-pane fade" id="tabpanel-other-collections" role="tabpanel" aria-labelledby="tab-other-collections" tabindex="0">

    <div class="d-flex align-items-center gap-2 border-bottom pb-2 mb-1 mt-2">
      <i class="fa-solid fa-layer-group text-primary collections-section-icon" aria-hidden="true"></i>
      <h2 class="h5 fw-bold collections-section-heading">Curated Collections</h2>
      <span class="badge rounded-pill text-bg-primary-subtle text-primary-emphasis border border-primary-subtle ms-auto">6 items</span>
    </div>
    <p class="text-secondary small mb-3">Curated lists of links and tools for curious rabbit-hole days.</p>

    <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-4">
      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://github.com/awesome-selfhosted/awesome-selfhosted" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-server" aria-hidden="true"></i>Curated
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Awesome Self-Hosted</h3>
            <p class="text-secondary small mb-3">Community list of free software you can easily run on your own home server.</p>
            <span class="small fw-semibold text-primary mt-auto">Visit site<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://free-for.dev/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-cloud" aria-hidden="true"></i>Curated
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Free for Developers</h3>
            <p class="text-secondary small mb-3">Huge list of cloud software and web services with completely free plans for personal projects.</p>
            <span class="small fw-semibold text-primary mt-auto">Visit site<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://github.com/trimstray/the-book-of-secret-knowledge" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-book-open" aria-hidden="true"></i>Curated
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">The Book of Secret Knowledge</h3>
            <p class="text-secondary small mb-3">Collection of awesome one-line commands, cheat sheets, and handy tools for computer systems.</p>
            <span class="small fw-semibold text-primary mt-auto">Visit site<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://github.com/alebcizr/awesome-cli" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-terminal" aria-hidden="true"></i>Curated
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Awesome Command Line</h3>
            <p class="text-secondary small mb-3">Modern tools, helpful setup guides, and tips for working in the terminal.</p>
            <span class="small fw-semibold text-primary mt-auto">Visit site<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://www.privacyguides.org/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>Curated
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Privacy Guides</h3>
            <p class="text-secondary small mb-3">Simple guides and safe recommendations for privacy-friendly browsers, apps, and operating systems.</p>
            <span class="small fw-semibold text-primary mt-auto">Visit site<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://tiny-helpers.dev/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-toolbox" aria-hidden="true"></i>Curated
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Tiny Helpers</h3>
            <p class="text-secondary small mb-3">A handy directory of free, single-purpose web tools to make icons, colors, and code snippets.</p>
            <span class="small fw-semibold text-primary mt-auto">Visit site<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>
    </div>

    <div class="d-flex align-items-center gap-2 border-bottom pb-2 mb-1 mt-4">
      <i class="fa-solid fa-toolbox text-primary collections-section-icon" aria-hidden="true"></i>
      <h2 class="h5 fw-bold collections-section-heading">Tools &amp; References</h2>
      <span class="badge rounded-pill text-bg-primary-subtle text-primary-emphasis border border-primary-subtle ms-auto">9 items</span>
    </div>
    <p class="text-secondary small mb-3">Bookmark-grade interactive utilities and quick lookup pages.</p>

    <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3 mb-2">
      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://learnxinyminutes.com/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-stopwatch" aria-hidden="true"></i>Reference
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Learn X in Y Minutes</h3>
            <p class="text-secondary small mb-3">Quick guided tours of almost any programming language with code examples and plain explanations.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://explainshell.com/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-terminal" aria-hidden="true"></i>Tool
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Explainshell</h3>
            <p class="text-secondary small mb-3">Paste any Linux terminal command to see a plain English breakdown of what each flag does.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://www.shellcheck.net/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>Tool
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">ShellCheck</h3>
            <p class="text-secondary small mb-3">Paste your shell scripts here to find mistakes, bad habits, and instant beginner-friendly fixes.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://gchq.github.io/CyberChef/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>Tool
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">CyberChef</h3>
            <p class="text-secondary small mb-3">The Swiss Army knife of data to decode, convert, format, and inspect tricky text or binary files.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://crontab.guru/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-regular fa-clock" aria-hidden="true"></i>Tool
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Crontab Guru</h3>
            <p class="text-secondary small mb-3">Interactive schedule editor that translates confusing timer numbers into simple human sentences.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://regex101.com/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-flask" aria-hidden="true"></i>Tool
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Regex101</h3>
            <p class="text-secondary small mb-3">Interactive search pattern tester with color highlights and step-by-step explanations of what matches.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://excalidraw.com/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-pencil" aria-hidden="true"></i>Tool
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Excalidraw</h3>
            <p class="text-secondary small mb-3">Sketch quick diagrams and whiteboard ideas with a clean hand-drawn look right in your browser.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://devdocs.io/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-book" aria-hidden="true"></i>Reference
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">DevDocs</h3>
            <p class="text-secondary small mb-3">Clean and fast documentation library that works offline for hundreds of programming languages.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>

      <div class="col">
        <a class="card h-100 text-decoration-none text-reset border-primary-subtle shadow-sm collection-card is-linked" href="https://caniuse.com/" target="_blank" rel="noopener">
          <div class="card-header bg-primary-subtle border-primary-subtle d-flex align-items-center justify-content-between gap-2 py-2 px-3">
            <span class="d-inline-flex align-items-center gap-2 fw-semibold text-primary-emphasis small">
              <i class="fa-solid fa-globe" aria-hidden="true"></i>Reference
            </span>
            <i class="fa-solid fa-arrow-up-right-from-square fa-xs text-primary-emphasis" aria-hidden="true"></i>
          </div>
          <div class="card-body d-flex flex-column">
            <h3 class="h6 fw-semibold mb-2 text-dark">Can I Use</h3>
            <p class="text-secondary small mb-3">Check which modern web features and styles work across mobile and desktop browsers.</p>
            <span class="small fw-semibold text-primary mt-auto">Open tool<i class="fa-solid fa-arrow-right fa-xs ms-1" aria-hidden="true"></i></span>
          </div>
        </a>
      </div>
    </div>
  </div>
</div>

<!-- Footer Webring & Guestbook Card (Bootstrap 5) -->
<div class="card bg-body-tertiary border rounded-3 text-center mt-5">
  <div class="card-body py-4 px-3">
    <p class="fw-semibold text-uppercase small text-secondary mb-1 d-inline-flex align-items-center gap-2" style="letter-spacing: 0.08em;">
      <i class="fa-solid fa-heart text-danger" aria-hidden="true"></i><span>Thanks for the visit</span><i class="fa-solid fa-heart text-danger" aria-hidden="true"></i>
    </p>

    <nav class="mb-3" aria-label="Webring pagination">
      <ul class="pagination pagination-sm justify-content-center flex-wrap site-pagination mt-2 mb-0">
        <li class="page-item">
          <a class="page-link" href="#" data-toast-title="There is no previous site" data-toast-description="This is the first, last and only entry in the ring.">
            <i class="fa-solid fa-chevron-left fa-xs me-1" aria-hidden="true"></i>Prev
          </a>
        </li>
        <li class="page-item">
          <a class="page-link" href="#" data-toast-title="Random did not help" data-toast-description="A ring of one means &quot;random&quot; always lands you right back here.">
            <i class="fa-solid fa-shuffle fa-xs me-1" aria-hidden="true"></i>Random
          </a>
        </li>
        <li class="page-item active" aria-current="page">
          <a class="page-link" href="#" data-toast-title="Ring index: 1 site" data-toast-description="This one. That is the entire list.">
            <i class="fa-solid fa-list fa-xs me-1" aria-hidden="true"></i>Ring index (1)
          </a>
        </li>
        <li class="page-item">
          <a class="page-link" href="#" data-toast-title="There is no next site" data-toast-description="The ring is a closed loop of exactly one, so you have seen all of it.">
            Next<i class="fa-solid fa-chevron-right fa-xs ms-1" aria-hidden="true"></i>
          </a>
        </li>
      </ul>
    </nav>

    <button type="button" class="btn btn-primary btn-sm rounded-pill px-4" data-bs-toggle="modal" data-bs-target="#guestbook-modal">
      <i class="fa-solid fa-pen-nib me-1" aria-hidden="true"></i>Sign my guestbook
    </button>
    <p class="text-muted small mt-2 mb-0">Tell me where you came from!</p>
  </div>
</div>

<!-- Bootstrap 5 Guestbook Modal (keeps the runaway Close button easter egg) -->
<div class="modal fade" id="guestbook-modal" tabindex="-1" aria-labelledby="guestbook-title" aria-hidden="true">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content shadow">
      <div class="modal-header">
        <h4 class="modal-title fs-5" id="guestbook-title">Sign the Guestbook</h4>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="modal-body" id="guestbook-body">
        <form id="guestbook-form" onsubmit="submitGuestbook(event)">
          <p class="mb-2">Where did you drop in from?</p>
          <div class="d-flex flex-column gap-2 mb-3">
            <label class="form-check border rounded p-2 px-3 bg-body-tertiary d-flex align-items-center gap-2 mb-0">
              <input class="form-check-input m-0" type="radio" name="source" value="GitHub / Repositories" checked>
              <span class="form-check-label">GitHub / Repositories</span>
            </label>
            <label class="form-check border rounded p-2 px-3 bg-body-tertiary d-flex align-items-center gap-2 mb-0">
              <input class="form-check-input m-0" type="radio" name="source" value="Search Engine (Google/DuckDuckGo)">
              <span class="form-check-label">Search Engine (Google/DuckDuckGo)</span>
            </label>
            <label class="form-check border rounded p-2 px-3 bg-body-tertiary d-flex align-items-center gap-2 mb-0">
              <input class="form-check-input m-0" type="radio" name="source" value="Friend / Shared Link">
              <span class="form-check-label">Friend / Shared Link</span>
            </label>
            <label class="form-check border rounded p-2 px-3 bg-body-tertiary d-flex align-items-center gap-2 mb-0">
              <input class="form-check-input m-0" type="radio" name="source" value="Other">
              <span class="form-check-label">Somewhere else</span>
            </label>
          </div>

          <div id="guestbook-other-wrap" class="d-none mb-3">
            <label for="guestbook-other-input" class="form-label small text-muted mb-1">Please specify where you came from:</label>
            <input id="guestbook-other-input" name="other_source" class="form-control form-control-sm" type="text" placeholder="e.g. Mastodon, Substack, LinkedIn, blog mention...">
          </div>

          <div class="mb-3">
            <label for="guestbook-msg" class="form-label small text-muted mb-1">Leave a quick hello or note (optional):</label>
            <textarea id="guestbook-msg" class="form-control" rows="3" placeholder="What brought you here or what did you like?"></textarea>
          </div>

          <button type="submit" class="btn btn-primary w-100 fw-semibold">Submit</button>
        </form>
      </div>
    </div>
  </div>
</div>

<script>
  /* Restore & persist active Bootstrap 5 pill tab via URL hash or localStorage */
  (function () {
    var tabList = document.getElementById('collectionsTabs');
    if (!tabList) return;

    function activateSavedTab() {
      var hash = window.location.hash.replace('#', '');
      var targetId = null;
      if (hash === 'my-collections' || hash === 'other-collections') {
        targetId = hash;
      } else {
        try {
          var saved = localStorage.getItem('collections-active-tab');
          if (saved === 'my-collections' || saved === 'other-collections') {
            targetId = saved;
          }
        } catch (e) {}
      }
      if (targetId && window.bootstrap) {
        var btn = tabList.querySelector('[data-tab="' + targetId + '"]');
        if (btn) window.bootstrap.Tab.getOrCreateInstance(btn).show();
      }
    }

    tabList.addEventListener('shown.bs.tab', function (event) {
      var id = event.target.getAttribute('data-tab');
      if (!id) return;
      try { localStorage.setItem('collections-active-tab', id); } catch (e) {}
      if (history.replaceState) history.replaceState(null, '', '#' + id);
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', activateSavedTab);
    } else {
      activateSavedTab();
    }
  })();

  /* Guestbook source toggle & runaway Close button */
  (function () {
    var form = document.getElementById('guestbook-form');
    if (!form) return;
    var otherWrap = document.getElementById('guestbook-other-wrap');
    var otherInput = document.getElementById('guestbook-other-input');
    form.addEventListener('change', function (e) {
      if (e.target.name !== 'source' || !otherWrap) return;
      var show = e.target.value === 'Other' && e.target.checked;
      otherWrap.classList.toggle('d-none', !show);
      if (show && otherInput) setTimeout(function () { otherInput.focus(); }, 60);
    });
  })();

  function closeGuestbookModal() {
    var modalEl = document.getElementById('guestbook-modal');
    if (!modalEl || !window.bootstrap) return;
    window.bootstrap.Modal.getOrCreateInstance(modalEl).hide();
  }

  function submitGuestbook(e) {
    e.preventDefault();
    var body = document.getElementById('guestbook-body');
    var content = document.querySelector('#guestbook-modal .modal-content');
    if (!body || !content) return;

    body.innerHTML =
      '<div class="text-center py-4">' +
        '<i class="fa-regular fa-circle-check text-success mb-3" style="font-size: 3rem;" aria-hidden="true"></i>' +
        '<h5 class="fw-semibold mb-1">Thank you for your feedback!</h5>' +
        '<p class="text-muted small mb-4">Your note has been received with thanks.</p>' +
        '<button type="button" class="btn btn-primary d-block mx-auto w-100 guestbook-dodge-btn" id="guestbook-dodge-btn">Close</button>' +
      '</div>';

    var btn = document.getElementById('guestbook-dodge-btn');
    if (!btn) return;
    if (window.guestbookDodge) {
      window.guestbookDodge.destroy();
      window.guestbookDodge = null;
    }
    if (!window.DodgeField) {
      btn.addEventListener('click', closeGuestbookModal);
      return;
    }
    window.guestbookDodge = DodgeField.create(content, btn, {
      escape: 56,
      falloff: 1.2,
      inkColor: '#212529',
      contrastColor: '#ffffff',
      onCatch: closeGuestbookModal
    });
  }
</script>

<script src="{{ '/assets/js/toast.js' | relative_url }}" defer></script>
<script src="{{ '/assets/js/dodge-field.js' | relative_url }}" defer></script>
