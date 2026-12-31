---
layout: page-full
title: Collections
icon: fas fa-book-open
order: 5
---

<style>
  /* Show "Collections" heading in mobile view for collections page: big font, centered */
  @media (max-width: 849px) {
    h1.dynamic-title {
      display: block !important;
      text-align: center;
      font-size: calc(2.25rem + 8px);
      font-weight: 700;
      margin-top: 3.25rem;
      margin-bottom: 1.5rem;
    }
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
  @media (prefers-reduced-motion: reduce) {
    .shake-new:hover { animation: none; }
  }
  .fading-marquee {
    -webkit-mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
    mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
  }
  .star-edge {
    color: #ffd60a;
  }
  .guestbook-trigger {
    cursor: pointer;
    color: var(--link-color);
    text-decoration: underline;
    text-underline-offset: 3px;
    background: none;
    border: none;
    padding: 0;
    font: inherit;
  }
  .guestbook-trigger:hover {
    color: var(--link-color);
    opacity: 0.85;
  }
  .guestbook-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(5px);
    -webkit-backdrop-filter: blur(5px);
    z-index: 9999;
    display: none;
    opacity: 0;
    transition: opacity 0.25s ease-out;
    justify-content: center;
    align-items: center;
    padding: 1rem;
    box-sizing: border-box;
  }
  .guestbook-overlay.active {
    display: flex;
    opacity: 1;
  }
  .guestbook-overlay.closing {
    opacity: 0;
    pointer-events: none;
  }
  .guestbook-dialog {
    background: var(--card-bg, var(--main-bg));
    width: 100%;
    max-width: 480px;
    border-radius: 16px;
    border: 1px solid var(--main-border-color);
    box-shadow: var(--card-shadow, 0 16px 36px rgba(0, 0, 0, 0.25));
    display: flex;
    flex-direction: column;
    /* Visible, not hidden: the DodgeField close button flees outside this box.
       The overlay is position:fixed and the body is scroll-locked while the
       dialog is open, so escaping never produces a scrollbar. */
    overflow: visible;
    animation: gbZoomIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
    transition: height 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    will-change: height;
  }
  /* overflow is visible now, so round the header itself to keep the corner
     border from overshooting the dialog's radius. */
  .guestbook-header {
    border-radius: 15px 15px 0 0;
  }
  .guestbook-overlay.closing .guestbook-dialog {
    animation: gbFadeOut 0.2s ease-out both;
  }
  @keyframes gbZoomIn {
    from { opacity: 0; transform: scale(0.92); }
    to { opacity: 1; transform: scale(1); }
  }
  @keyframes gbFadeOut {
    from { opacity: 1; transform: scale(1); }
    to { opacity: 0; transform: scale(0.92); }
  }
  .guestbook-content-pane {
    transition: opacity 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.22s cubic-bezier(0.22, 1, 0.36, 1);
    will-change: opacity, filter;
  }
  .guestbook-content-pane.is-crossfading-out {
    opacity: 0;
    filter: blur(8px);
    pointer-events: none;
  }
  .guestbook-content-pane.is-crossfading-in {
    opacity: 0;
    filter: blur(8px);
  }
  .guestbook-header {
    padding: 1.1rem 1.25rem 0.9rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--main-border-color);
  }
  .guestbook-header h4 {
    margin: 0;
    font-size: 1.2rem;
    font-weight: 600;
    font-family: Lato, 'Microsoft Yahei', sans-serif;
    color: var(--heading-color, var(--text-color));
  }
  .guestbook-close-btn {
    background: none;
    border: none;
    font-size: 1.4rem;
    line-height: 1;
    color: var(--text-muted-color);
    cursor: pointer;
    padding: 0.2rem 0.4rem;
    border-radius: 6px;
    transition: color 0.15s ease, background-color 0.15s ease;
  }
  .guestbook-close-btn:hover {
    color: var(--text-color);
    background-color: var(--sidebar-hover-bg, rgba(128, 128, 128, 0.12));
  }
  .guestbook-body {
    padding: 1.25rem;
    color: var(--text-color);
  }
  .guestbook-options {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    margin: 1rem 0 1.25rem;
  }
  .guestbook-opt-label {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.55rem 0.85rem;
    border-radius: 8px;
    border: 1px solid var(--btn-border-color);
    background: var(--button-bg);
    cursor: pointer;
    font-size: 0.95rem;
    color: var(--text-color);
    transition: background 0.15s, border-color 0.15s;
    user-select: none;
  }
  .guestbook-opt-label:hover {
    background: var(--card-bg-active, var(--sidebar-hover-bg));
    border-color: var(--link-color);
  }
  .guestbook-opt-label input[type="radio"] {
    accent-color: var(--link-color);
    margin: 0;
  }
  .guestbook-other-wrap {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .guestbook-other-wrap.is-visible {
    grid-template-rows: 1fr;
  }
  .guestbook-other-inner {
    overflow: hidden;
    padding: 0;
  }
  .guestbook-other-field {
    margin-top: 0.5rem;
    padding-left: 0.25rem;
    padding-right: 0.25rem;
    opacity: 0;
    filter: blur(4px);
    transform: translateY(-4px);
    transition: opacity 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.22s cubic-bezier(0.22, 1, 0.36, 1), transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .guestbook-other-wrap.is-visible .guestbook-other-field {
    opacity: 1;
    filter: blur(0);
    transform: translateY(0);
  }
  .guestbook-other-input {
    width: 100%;
    border-radius: 8px;
    border: 1px solid var(--btn-border-color);
    background: var(--main-bg, var(--card-bg));
    color: var(--text-color);
    padding: 0.5rem 0.75rem;
    font-size: 0.9rem;
    font-family: inherit;
    box-sizing: border-box;
    outline: none;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .guestbook-other-input:focus {
    border-color: var(--link-color);
    box-shadow: 0 0 0 2px var(--input-focus-border-color, rgba(138, 180, 248, 0.25));
  }
  .guestbook-msg-input {
    width: 100%;
    border-radius: 8px;
    border: 1px solid var(--btn-border-color);
    background: var(--main-bg, var(--card-bg));
    color: var(--text-color);
    padding: 0.6rem 0.8rem;
    font-size: 0.95rem;
    font-family: inherit;
    resize: none;
    box-sizing: border-box;
    outline: none;
    margin-bottom: 1.25rem;
    transition: border-color 0.2s, box-shadow 0.2s;
  }
  .guestbook-msg-input:focus {
    border-color: var(--link-color);
    box-shadow: 0 0 0 2px var(--input-focus-border-color, rgba(138, 180, 248, 0.25));
  }
  .guestbook-submit-btn {
    width: 100%;
    padding: 0.65rem 1rem;
    border-radius: 8px;
    background: var(--link-color);
    color: #ffffff !important;
    border: none;
    font-weight: 600;
    font-size: 0.95rem;
    cursor: pointer;
    transition: filter 0.15s, transform 0.1s;
  }
  .guestbook-submit-btn:hover {
    filter: brightness(1.1);
  }
  .guestbook-submit-btn:active {
    transform: scale(0.98);
  }
  /* The post-submit Close button wears the same primary look as Submit.
     Capped short of full width so it has somewhere to run - a full-width
     button has no room to dodge inside a dialog-sized field.
     Only `filter` transitions here on purpose: the DodgeField owns `transform`,
     and a transform transition would fight the dodge glide. */
  .guestbook-dodge-btn {
    display: block;
    width: 100%;
    max-width: 200px;
    margin: 0 auto;
    padding: 0.65rem 1rem;
    border-radius: 8px;
    background: var(--link-color);
    color: #ffffff !important;
    border: none;
    font-family: inherit;
    font-weight: 600;
    font-size: 0.95rem;
    line-height: 1.25rem;
    cursor: pointer;
    transition: filter 0.15s;
  }
  .guestbook-dodge-btn:hover {
    filter: brightness(1.1);
  }
  .guestbook-dodge-btn[data-caught='true'] {
    background: var(--text-color);
    color: var(--main-bg, #18181b) !important;
  }
  .guestbook-success-state {
    padding: 1.5rem 1rem;
    text-align: center;
  }
  .guestbook-success-icon {
    width: 3.5rem;
    height: 3.5rem;
    color: var(--prompt-tip-icon-color, #28a745);
    margin-bottom: 0.75rem;
  }
  .guestbook-success-msg {
    font-size: 1.25rem;
    font-weight: 600;
    font-family: Lato, 'Microsoft Yahei', sans-serif;
    color: var(--heading-color, var(--text-color));
    margin-bottom: 0.35rem;
  }
  .guestbook-success-sub {
    font-size: 0.95rem;
    color: var(--text-muted-color);
    margin-bottom: 1.5rem;
  }
  /* Segmented Collection Tabs */
  .collection-tabs-wrapper {
    display: flex;
    justify-content: center;
    width: 100%;
    margin: 1.75rem auto 1.5rem auto;
  }
  .collection-tab-bar {
    position: relative;
    display: inline-flex;
    align-items: center;
    background: var(--card-header-bg, rgba(120, 120, 120, 0.1));
    border: 1px solid var(--btn-border-color, rgba(120, 120, 120, 0.18));
    border-radius: 9999px;
    padding: 3px;
    gap: 3px;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.04), 0 1px 3px rgba(0, 0, 0, 0.04);
    max-width: 100%;
    user-select: none;
    touch-action: pan-y;
  }
  .collection-tab-pill {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 0;
    right: 0;
    height: auto;
    background: var(--card-bg, #ffffff);
    border: 1px solid var(--btn-border-color, rgba(120, 120, 120, 0.15));
    border-radius: 9999px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06);
    z-index: 0;
    pointer-events: none;
    will-change: left, right;
  }
  .collection-tab-btn {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.45rem 1.35rem;
    min-height: 38px;
    border: none;
    background: transparent;
    border-radius: 9999px;
    color: var(--text-muted-color);
    font-size: 0.92rem;
    font-weight: 600; /* Identical font-weight across both states so text never shifts */
    font-family: inherit;
    cursor: pointer;
    outline: none;
    white-space: nowrap;
    opacity: 0.75;
    transition: color 0.22s ease, opacity 0.22s ease;
    -webkit-tap-highlight-color: transparent;
    transform: none !important; /* Strictly no scale animation on text */
  }
  .collection-tab-btn i {
    font-size: 0.9rem;
    color: inherit;
    opacity: 0.8;
    transition: color 0.22s ease, opacity 0.22s ease;
    transform: none !important; /* Strictly no scale animation on icons */
  }
  .collection-tab-btn:hover {
    color: var(--text-color);
    opacity: 0.95;
  }
  .collection-tab-btn:hover i {
    opacity: 1;
  }
  .collection-tab-btn[aria-selected="true"] {
    color: var(--heading-color, var(--text-color));
    opacity: 1;
    font-weight: 600;
  }
  .collection-tab-btn[aria-selected="true"] i {
    opacity: 1;
    color: var(--link-color);
    transform: none !important;
  }
  .collection-tab-btn:focus-visible {
    outline: 2px solid var(--link-color);
    outline-offset: 2px;
  }
  @media all and (max-width: 560px) {
    .collection-tabs-wrapper {
      margin: 1.25rem 0 1.25rem 0;
    }
    .collection-tab-bar {
      width: 100%;
    }
    .collection-tab-btn {
      flex: 1 1 0;
      padding: 0.5rem 0.6rem;
      font-size: 0.85rem;
      gap: 0.35rem;
    }
  }

  /* Collection Tab Panels - CSS Grid Overlay (Zero layout jump) */
  .collection-tab-panels {
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
    width: 100%;
    position: relative;
  }
  .collection-tab-panel {
    grid-area: 1 / 1 / 2 / 2;
    display: none;
    opacity: 0;
    transform: translateX(0);
    filter: blur(0);
    transition:
      opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      filter 0.28s cubic-bezier(0.22, 1, 0.36, 1);
    will-change: opacity, transform, filter;
  }
  .collection-tab-panel.is-active {
    display: block;
    opacity: 1;
    transform: translateX(0);
    filter: blur(0);
  }
  .collection-tab-panel.is-entering-right {
    display: block;
    opacity: 0;
    transform: translateX(6px);
    filter: blur(2px);
  }
  .collection-tab-panel.is-entering-left {
    display: block;
    opacity: 0;
    transform: translateX(-6px);
    filter: blur(2px);
  }
  .collection-tab-panel.is-exiting-left {
    display: block;
    opacity: 0;
    transform: translateX(-6px);
    filter: blur(2px);
  }
  .collection-tab-panel.is-exiting-right {
    display: block;
    opacity: 0;
    transform: translateX(6px);
    filter: blur(2px);
  }
  /* Card list shared by the My Collections and Other Collections panels.
     The inner block (anchor for linked cards, div for locked ones) carries
     the padding, so there is no tiny inline link to aim for on touch
     screens and disabled cards keep the exact same geometry. */
  .mc-card-list {
    list-style: none;
    padding: 0;
    margin: 0 0 2rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
    gap: 0.75rem;
  }
  .mc-card {
    margin: 0;
    background: var(--card-bg);
    border: 1px solid var(--main-border-color);
    border-radius: 0.9rem;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    transition:
      transform 0.14s cubic-bezier(0.22, 1, 0.36, 1),
      background-color 0.14s ease,
      border-color 0.14s ease,
      box-shadow 0.14s cubic-bezier(0.22, 1, 0.36, 1);
  }
  /* Extruded physical 3D button appearance for linked cards */
  .mc-card.is-linked {
    position: relative;
    --mc-extrusion-border: color-mix(in srgb, var(--sidebar-border-color) 80%, black);
    --mc-extrusion-slab: color-mix(in srgb, var(--card-bg) 60%, black);
    --mc-extrusion-shadow: rgba(0, 0, 0, 0.18);
    --mc-extrusion-hover-shadow: rgba(0, 0, 0, 0.24);
    border-bottom: 4px solid var(--mc-extrusion-border);
    box-shadow:
      0 4px 0 var(--mc-extrusion-slab),
      0 6px 14px var(--mc-extrusion-shadow);
    cursor: pointer;
  }

  /* Refined, softer extrusion specifically tailored for light mode aesthetics */
  :root[data-bs-theme="light"] .mc-card.is-linked {
    --mc-extrusion-border: #d0d7de;
    --mc-extrusion-slab: #e2e7ec;
    --mc-extrusion-shadow: rgba(31, 35, 40, 0.08);
    --mc-extrusion-hover-shadow: rgba(31, 35, 40, 0.12);
    border-color: #e1e4e8;
    border-bottom: 4px solid var(--mc-extrusion-border);
    box-shadow:
      0 3px 0 var(--mc-extrusion-slab),
      0 6px 12px var(--mc-extrusion-shadow);
  }
  .mc-card-inner,
  a.mc-card-inner {
    display: flex;
    align-items: flex-start;
    gap: 0.85rem;
    height: 100%;
    padding: 1rem 1.1rem;
    color: inherit !important;
    text-decoration: none !important;
    border-bottom: none !important;
    border-radius: inherit;
  }
  a.mc-card-inner:hover,
  a.mc-card-inner:focus,
  a.mc-card-inner:active {
    color: inherit !important;
    text-decoration: none !important;
    border-bottom: none !important;
  }
  a.mc-card-inner:focus-visible {
    outline: 2px solid var(--heading-color);
    outline-offset: 2px;
  }
  .mc-card.is-locked {
    cursor: default;
  }
  .mc-icon {
    flex: 0 0 auto;
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    font-size: 1.15rem;
    line-height: 1;
    border-radius: 0.7rem;
    background: color-mix(in srgb, var(--text-muted-color) 14%, transparent);
    transition: background-color 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .mc-body {
    flex: 1 1 auto;
    min-width: 0;
  }
  .mc-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .mc-title {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.3;
    color: var(--text-color);
  }
  .mc-desc {
    margin: 0.35rem 0 0;
    font-size: 0.88rem;
    line-height: 1.55;
    color: var(--text-muted-color);
  }
  .mc-card.is-locked .mc-title {
    color: var(--text-muted-color);
  }
  @media (hover: hover) {
    .mc-card.is-linked:hover {
      transform: translateY(-2px);
      background: color-mix(in srgb, var(--text-muted-color) 6%, var(--card-bg));
      border-color: color-mix(in srgb, var(--link-color) 45%, var(--main-border-color));
      border-bottom-color: color-mix(in srgb, var(--link-color) 60%, black);
      box-shadow:
        0 6px 0 var(--mc-extrusion-slab),
        0 10px 20px var(--mc-extrusion-hover-shadow);
    }
    :root[data-bs-theme="light"] .mc-card.is-linked:hover {
      border-color: color-mix(in srgb, var(--link-color) 50%, #d0d7de);
      border-bottom-color: color-mix(in srgb, var(--link-color) 60%, #b0b8c0);
      box-shadow:
        0 5px 0 var(--mc-extrusion-slab),
        0 8px 16px var(--mc-extrusion-hover-shadow);
    }
    .mc-card.is-linked:hover .mc-icon {
      background: color-mix(in srgb, var(--link-color) 20%, transparent);
      color: var(--link-color);
    }
  }
  /* Push-down press state: physically depresses into the surface */
  .mc-card.is-linked:active {
    transform: translateY(4px);
    box-shadow:
      0 0 0 var(--mc-extrusion-slab),
      0 1px 3px rgba(0, 0, 0, 0.2);
    background: color-mix(in srgb, var(--link-color) 8%, var(--card-bg));
    transition-duration: 0.05s;
  }
  :root[data-bs-theme="light"] .mc-card.is-linked:active {
    transform: translateY(3px);
    box-shadow:
      0 0 0 var(--mc-extrusion-slab),
      0 1px 2px rgba(31, 35, 40, 0.12);
    background: color-mix(in srgb, var(--link-color) 6%, white);
  }
  @media (prefers-reduced-motion: reduce) {
    .collection-tab-pill,
    .collection-tab-panel,
    .collection-tab-btn,
    .collection-tab-btn i,
    .mc-card {
      transition: none !important;
      transform: none !important;
      filter: none !important;
    }
  }

  /* Featured Collection Spotlight */
  .collections-featured {
    --featured-extrusion: color-mix(in srgb, var(--card-bg) 68%, black);
    margin: 2.25rem auto 0.25rem auto;
    max-width: 100%;
  }
  :root[data-bs-theme="light"] .collections-featured {
    --featured-extrusion: color-mix(in srgb, var(--card-bg) 80%, #9ba8b6);
  }
  .collections-featured .featured-heading {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    margin: 0 0 0.85rem 0;
    font-size: 0.95rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--heading-color);
  }
  .featured-heading::before {
    content: '';
    flex: 0 0 auto;
    width: 0.9rem;
    height: 0.9rem;
    clip-path: polygon(50% 0, 66% 34%, 100% 50%, 66% 66%, 50% 100%, 34% 66%, 0 50%, 34% 34%);
    background: var(--link-color);
  }
  .featured-heading::after {
    content: '';
    flex: 1;
    height: 1px;
    background: linear-gradient(to right, var(--main-border-color), transparent);
  }
  .featured-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    gap: 0.75rem;
    align-items: stretch;
  }
  .featured-hero {
    --featured-accent: var(--link-color);
    position: relative;
    isolation: isolate;
    overflow: hidden;
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    padding: 1.35rem 1.4rem;
    border-radius: 1rem;
    border: 1px solid var(--main-border-color) !important;
    background: var(--card-bg);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    color: inherit !important;
    text-decoration: none !important;
    transition:
      transform 0.18s cubic-bezier(0.22, 1, 0.36, 1),
      border-radius 0.18s ease,
      border-color 0.18s ease,
      box-shadow 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .featured-hero::before,
  .featured-mini::before {
    content: '';
    position: absolute;
    inset: -25%;
    z-index: -1;
    pointer-events: none;
    background:
      radial-gradient(circle clamp(5rem, 24vw, 12rem) at 34% 44%, color-mix(in srgb, var(--featured-accent) 24%, transparent), transparent),
      radial-gradient(circle clamp(4rem, 18vw, 9rem) at 52% 60%, color-mix(in srgb, var(--featured-accent) 19%, transparent), transparent),
      radial-gradient(circle clamp(3rem, 13vw, 7rem) at 64% 38%, color-mix(in srgb, var(--featured-accent) 15%, transparent), transparent);
  }
  .featured-hero::before {
    animation: featured-gradient 6s ease-in-out 2 alternate;
  }
  @keyframes featured-gradient {
    to { transform: translate(9%, -6%); }
  }
  @keyframes featured-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  .featured-hero {
    animation: featured-fade 420ms ease-out backwards;
  }
  .featured-mini {
    animation: featured-fade 350ms ease-out 100ms backwards;
  }
  .featured-mini + .featured-mini {
    animation-delay: 175ms;
  }
  .featured-hero-icon {
    flex: 0 0 auto;
    width: 3.5rem;
    height: 3.5rem;
    display: grid;
    place-items: center;
    font-size: 1.6rem;
    line-height: 1;
    border-radius: 0.9rem;
  }
  .featured-hero-icon,
  .featured-mini-icon {
    padding: 0.375rem;
  }
  .featured-hero-icon svg,
  .featured-mini-icon svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .featured-hero-body {
    flex: 1 1 auto;
    min-width: 0;
  }
  .featured-hero-title {
    display: block;
    margin: 0 0 0.3rem 0;
    font-size: 1.3rem;
    font-weight: 600;
    line-height: 1.3;
    color: var(--text-color);
  }
  .featured-hero-desc {
    display: block;
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--text-muted-color);
  }
  .featured-hero-meta {
    display: block;
    margin-top: 0.55rem;
    font-size: 0.78rem;
    letter-spacing: 0.02em;
    color: var(--text-muted-color);
  }
  .featured-hero-cta {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.9rem;
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--link-color);
  }
  .featured-hero-cta svg {
    display: block;
    flex: none;
    transition: translate 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .featured-side {
    display: grid;
    grid-template-columns: 1fr;
    grid-auto-rows: 1fr;
    gap: 0.75rem;
  }
  .featured-mini {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 0.8rem;
    padding: 0.85rem 1rem;
    border-radius: 1rem;
    border: 1px solid var(--main-border-color) !important;
    background: var(--card-bg);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    color: inherit !important;
    text-decoration: none !important;
    transition:
      transform 0.18s cubic-bezier(0.22, 1, 0.36, 1),
      border-radius 0.18s ease,
      border-color 0.18s ease,
      box-shadow 0.18s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .featured-mini--self-hosted {
    --featured-accent: #e9a252;
  }
  .featured-mini--privacy {
    --featured-accent: #48b9a6;
  }
  .featured-mini::before {
    opacity: 0;
  }
  .featured-mini:focus-visible::before {
    opacity: 1;
  }
  .featured-mini-icon {
    flex: 0 0 auto;
    width: 2.5rem;
    height: 2.5rem;
    display: grid;
    place-items: center;
    font-size: 1.15rem;
    line-height: 1;
    border-radius: 0.7rem;
  }
  .featured-mini-body {
    flex: 1 1 auto;
    min-width: 0;
  }
  .featured-mini-title {
    display: block;
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
    line-height: 1.35;
    color: var(--text-color);
  }
  .featured-mini-desc {
    display: block;
    margin: 0.15rem 0 0 0;
    font-size: 0.8rem;
    line-height: 1.45;
    color: var(--text-muted-color);
  }
  .featured-hero:focus-visible,
  .featured-mini:focus-visible {
    outline: 2px solid var(--link-color);
    outline-offset: 3px;
  }
  @media (hover: hover) {
    .featured-mini:hover::before {
      opacity: 1;
    }
    .featured-hero:hover,
    .featured-mini:hover {
      transform: translateY(-2px);
      border-radius: 999px;
      border-color: color-mix(in srgb, var(--featured-accent) 40%, var(--main-border-color)) !important;
      box-shadow: 0 5px 0 var(--featured-extrusion), 0 9px 16px rgba(0, 0, 0, 0.16);
    }
    .featured-hero:hover .featured-hero-cta svg {
      translate: 3px;
    }
  }
  .featured-hero:active,
  .featured-mini:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--featured-extrusion), 0 2px 4px rgba(0, 0, 0, 0.12);
    transition-duration: 0.05s;
  }
  @media (max-width: 849px) {
    .featured-grid {
      grid-template-columns: 1fr;
    }
    .featured-side {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (max-width: 560px) {
    .collections-featured {
      margin-top: 1.5rem;
    }
    .featured-hero {
      padding: 1.1rem;
      gap: 0.8rem;
    }
    .featured-side {
      grid-template-columns: 1fr;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .featured-hero,
    .featured-mini,
    .featured-hero-cta svg {
      transition: none !important;
    }
    .featured-hero,
    .featured-mini,
    .featured-hero::before {
      animation: none !important;
    }
    .featured-hero:hover .featured-hero-cta svg {
      translate: none;
    }
    .featured-hero:hover,
    .featured-mini:hover,
    .featured-hero:active,
    .featured-mini:active {
      transform: none !important;
    }
  }
</style>

<marquee class="fading-marquee" behavior="scroll" direction="left" scrollamount="6"><span class="star-edge">★</span> Welcome to my Collections page ★ Cheatsheets, tutorials and curated collections ★ New links added regularly ★ Don't forget to sign the guestbook <span class="star-edge">★</span></marquee>

<p class="text-center">
  <span class="post-tag">printer-friendly</span>
  <span class="post-tag">hand-curated</span>
  <span class="post-tag">bookmark-worthy</span>
</p>

<p class="text-center">Page updated <em>{{ 'now' | date: '%B %d, %Y' }}</em>. You've visited this page <strong id="collections-visits-count"><span id="collections-visits">1</span> time</strong> from this browser.</p>

<script>
  /* Not a global hit counter. Counts only this browser's visits to the
     Collections page, kept in localStorage so the number stays honest. */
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

<section class="collections-featured" aria-labelledby="featured-heading">
  <h2 class="featured-heading" id="featured-heading">Featured collection</h2>
  {% comment %} Twemoji graphics via Iconify, © Twitter, Inc. and contributors, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). {% endcomment %}
  <div class="featured-grid">
    <a class="featured-hero" href="/collections/page-designs/">
      <span class="featured-hero-icon" aria-hidden="true">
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
      <span class="featured-hero-body">
        <span class="featured-hero-title" role="heading" aria-level="3">Printable Page Templates</span>
        <span class="featured-hero-desc">Solid fills, borders, assignment sheets, brainstorm and goal planners, habit trackers, password logs, graph paper, and PAL test charts — all A4 and print-ready.</span>
        <span class="featured-hero-meta">23 templates · 6 categories · A4 PDF</span>
        <span class="featured-hero-cta">Browse printables <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m4 2 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
      </span>
    </a>
    <div class="featured-side">
      <a class="featured-mini featured-mini--self-hosted" href="https://github.com/awesome-selfhosted/awesome-selfhosted" target="_blank" rel="noopener">
        <span class="featured-mini-icon" aria-hidden="true">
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
        <span class="featured-mini-body">
          <span class="featured-mini-title">Awesome Self-Hosted</span>
          <span class="featured-mini-desc">Free software for your own home server.</span>
        </span>
      </a>
      <a class="featured-mini featured-mini--privacy" href="https://www.privacyguides.org/" target="_blank" rel="noopener">
        <span class="featured-mini-icon" aria-hidden="true">
          <svg viewBox="0 0 36 36">
            <path fill="#ccd6dd" d="M33 3c-7-3-15-3-15-3S10 0 3 3C0 18 3 31 18 36c15-5 18-18 15-33"/>
            <path fill="#55acee" d="M18 33.884C6.412 29.729 1.961 19.831 4.76 4.444C11.063 2.029 17.928 2 18 2c.071 0 6.958.04 13.24 2.444c2.799 15.387-1.652 25.285-13.24 29.44"/>
            <path fill="#269" d="M31.24 4.444C24.958 2.04 18.071 2 18 2v31.884c11.588-4.155 16.039-14.053 13.24-29.44"/>
          </svg>
        </span>
        <span class="featured-mini-body">
          <span class="featured-mini-title">Privacy Guides</span>
          <span class="featured-mini-desc">Safer browsers, apps, and operating systems.</span>
        </span>
      </a>
    </div>
  </div>
</section>

<div class="collection-tabs-wrapper">
  <div class="collection-tab-bar" role="tablist" aria-label="Collection categories">
    <span class="collection-tab-pill" aria-hidden="true"></span>
    <button type="button" class="collection-tab-btn" role="tab" id="tab-my-collections" aria-selected="true" aria-controls="tabpanel-my-collections" data-tab="my-collections" tabindex="0">
      <i class="fa-solid fa-folder-open"></i>
      <span>My Collections</span>
    </button>
    <button type="button" class="collection-tab-btn" role="tab" id="tab-other-collections" aria-selected="false" aria-controls="tabpanel-other-collections" data-tab="other-collections" tabindex="-1">
      <i class="fa-solid fa-compass"></i>
      <span>Other Cool Collections</span>
    </button>
  </div>
</div>

<div class="collection-tab-panels">

<div id="tabpanel-my-collections" class="collection-tab-panel is-active" role="tabpanel" aria-labelledby="tab-my-collections" markdown="1">

> Pardon our dust — the Tutorials wing is still under construction!
{: .prompt-warning }

## ✦ Printables

Short, print-friendly references for the desk or the workshop wall.

<ul class="mc-card-list">
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="/collections/page-designs/">
      <span class="mc-icon" aria-hidden="true">🖨</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Printable Page Templates</h3>
          <span class="post-tag shake-new">NEW!</span>
        </div>
        <p class="mc-desc">Solid fills, borders, assignment sheets, brainstorm planner, goal planner, habit tracker, password logs, millimeter graph paper, PAL test chart, all print-ready PDF downloads!</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Linux Command Cheatsheet</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">The 20% of commands that cover 80% of terminal work.</p>
      </div>
    </div>
  </li>
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Git Survival Sheet</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">Init to rebase, plus how to undo almost anything.</p>
      </div>
    </div>
  </li>
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Regex Quick Reference</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">Character classes, quantifiers and lookarounds on one page.</p>
      </div>
    </div>
  </li>
</ul>

## ✦ Tutorials

Longer guides worth working through end to end.

<ul class="mc-card-list">
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Terminal Basics</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">From zero to comfortable on the command line.</p>
      </div>
    </div>
  </li>
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Dotfiles From Scratch</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">Version-control your setup like a grown-up.</p>
      </div>
    </div>
  </li>
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Self-Hosting 101</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">Put your own services on your own hardware.</p>
      </div>
    </div>
  </li>
</ul>

## ✦ Reading Shelf

<ul class="mc-card-list">
  <li class="mc-card is-locked">
    <div class="mc-card-inner">
      <span class="mc-icon" aria-hidden="true">★</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">My Reading Shelf</h3>
          <span class="post-tag">Coming Soon</span>
        </div>
        <p class="mc-desc">Essays and docs I re-read every year.</p>
      </div>
    </div>
  </li>
</ul>

</div>

<div id="tabpanel-other-collections" class="collection-tab-panel" role="tabpanel" aria-labelledby="tab-other-collections" hidden markdown="1">

## ✦ Curated Collections

Curated lists of links and tools for curious rabbit-hole days.

<ul class="mc-card-list">
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://github.com/awesome-selfhosted/awesome-selfhosted" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🏠</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Awesome Self-Hosted</h3>
        </div>
        <p class="mc-desc">Community list of free software you can easily run on your own home server.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://free-for.dev/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">☁️</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Free for Developers</h3>
        </div>
        <p class="mc-desc">Huge list of cloud software and web services with completely free plans for personal projects.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://github.com/trimstray/the-book-of-secret-knowledge" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">📖</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">The Book of Secret Knowledge</h3>
        </div>
        <p class="mc-desc">Collection of awesome one-line commands, cheat sheets, and handy tools for computer systems.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://github.com/alebcizr/awesome-cli" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">💻</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Awesome Command Line</h3>
        </div>
        <p class="mc-desc">Modern tools, helpful setup guides, and tips for working in the terminal.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://www.privacyguides.org/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🛡️</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Privacy Guides</h3>
        </div>
        <p class="mc-desc">Simple guides and safe recommendations for privacy-friendly browsers, apps, and operating systems.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://tiny-helpers.dev/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🧰</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Tiny Helpers</h3>
        </div>
        <p class="mc-desc">A handy directory of free, single-purpose web tools to make icons, colors, and code snippets.</p>
      </div>
    </a>
  </li>
</ul>

## ✦ Tools & References

Bookmark-grade interactive utilities and quick lookup pages.

<ul class="mc-card-list">
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://learnxinyminutes.com/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">⏱️</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Learn X in Y Minutes</h3>
        </div>
        <p class="mc-desc">Quick guided tours of almost any programming language with code examples and plain explanations.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://explainshell.com/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🐚</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Explainshell</h3>
        </div>
        <p class="mc-desc">Paste any Linux terminal command to see a plain English breakdown of what each flag does.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://www.shellcheck.net/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🔎</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">ShellCheck</h3>
        </div>
        <p class="mc-desc">Paste your shell scripts here to find mistakes, bad habits, and instant beginner-friendly fixes.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://gchq.github.io/CyberChef/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🍳</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">CyberChef</h3>
        </div>
        <p class="mc-desc">The Swiss Army knife of data to decode, convert, format, and inspect tricky text or binary files.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://crontab.guru/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">⏰</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Crontab Guru</h3>
        </div>
        <p class="mc-desc">Interactive schedule editor that translates confusing timer numbers into simple human sentences.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://regex101.com/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🧪</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Regex101</h3>
        </div>
        <p class="mc-desc">Interactive search pattern tester with color highlights and step-by-step explanations of what matches.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://excalidraw.com/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">✏️</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Excalidraw</h3>
        </div>
        <p class="mc-desc">Sketch quick diagrams and whiteboard ideas with a clean hand-drawn look right in your browser.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://devdocs.io/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">📚</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">DevDocs</h3>
        </div>
        <p class="mc-desc">Clean and fast documentation library that works offline for hundreds of programming languages.</p>
      </div>
    </a>
  </li>
  <li class="mc-card is-linked">
    <a class="mc-card-inner" href="https://caniuse.com/" target="_blank" rel="noopener">
      <span class="mc-icon" aria-hidden="true">🌐</span>
      <div class="mc-body">
        <div class="mc-head">
          <h3 class="mc-title">Can I Use</h3>
        </div>
        <p class="mc-desc">Check which modern web features and styles work across mobile and desktop browsers.</p>
      </div>
    </a>
  </li>
</ul>

</div>

</div>

{% comment %} Loaded synchronously: the inline orchestration below runs immediately
   and must find window.RubberSegment already defined. {% endcomment %}
<script src="{{ '/assets/js/rubber-segment.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>
<script>
  /* Collection Tabs Orchestration */
  (function () {
    var bar = document.querySelector('.collection-tab-bar');
    if (!bar) return;
    var pill = bar.querySelector('.collection-tab-pill');
    var tabs = Array.prototype.slice.call(bar.querySelectorAll('.collection-tab-btn'));
    var panels = {
      'my-collections': document.getElementById('tabpanel-my-collections'),
      'other-collections': document.getElementById('tabpanel-other-collections')
    };

    var currentTabId = 'my-collections';
    var switchTimer = null;

    /* Pill motion is delegated to the shared RubberSegment engine (dilate ->
       land handoff, trailing-edge squash, rubber drag, flick momentum). Only
       the panel switching below is still orchestrated here. */
    var segment = null;
    if (window.RubberSegment) {
      segment = window.RubberSegment.create({
        track: bar,
        pill: pill,
        items: tabs,
        inset: 3,
        stretch: 100,
        squash: 3,
        speed: 1,
        glide: 75,
        draggable: true,
        onChange: function (index) {
          var el = tabs[index];
          if (!el) return;
          var id = el.getAttribute('data-tab');
          switchTab(id, true, true);
          if (history.replaceState) {
            history.replaceState(null, '', '#' + id);
          }
        }
      });
    }

    /* `fromSegment` marks changes the pill engine initiated, so the pill is not
       driven a second time from here (it is already animating). */
    function switchTab(newTabId, animate, fromSegment) {
      if (newTabId === currentTabId && animate) return;
      var newTab = bar.querySelector('[data-tab="' + newTabId + '"]');
      if (!newTab) return;

      if (switchTimer) {
        clearTimeout(switchTimer);
        switchTimer = null;
      }

      var oldTabId = currentTabId;
      var oldPanel = panels[oldTabId];
      var newPanel = panels[newTabId];

      var oldIndex = tabs.indexOf(bar.querySelector('[data-tab="' + oldTabId + '"]'));
      var newIndex = tabs.indexOf(newTab);
      var movingRight = newIndex >= oldIndex;

      currentTabId = newTabId;

      tabs.forEach(function (t) {
        var isSelected = t.getAttribute('data-tab') === newTabId;
        t.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        t.setAttribute('tabindex', isSelected ? '0' : '-1');
      });

      if (!fromSegment && segment) segment.animateTo(newIndex);

      try {
        localStorage.setItem('collections-active-tab', newTabId);
      } catch (e) {}

      if (!animate || !oldPanel || !newPanel) {
        if (oldPanel) {
          oldPanel.className = 'collection-tab-panel';
          oldPanel.hidden = true;
          oldPanel.style.display = 'none';
        }
        if (newPanel) {
          newPanel.className = 'collection-tab-panel is-active';
          newPanel.hidden = false;
          newPanel.style.display = 'block';
        }
        return;
      }

      /* Both panels occupy grid-area: 1/1 during transition — ZERO vertical pushing or layout jumping */
      oldPanel.className = 'collection-tab-panel ' + (movingRight ? 'is-exiting-left' : 'is-exiting-right');

      newPanel.hidden = false;
      newPanel.style.display = 'block';
      newPanel.className = 'collection-tab-panel ' + (movingRight ? 'is-entering-right' : 'is-entering-left');
      void newPanel.offsetWidth; /* Force reflow before transition */

      requestAnimationFrame(function () {
        newPanel.className = 'collection-tab-panel is-active';
      });

      switchTimer = setTimeout(function () {
        if (oldPanel && currentTabId !== oldTabId) {
          oldPanel.className = 'collection-tab-panel';
          oldPanel.hidden = true;
          oldPanel.style.display = 'none';
        }
        switchTimer = null;
      }, 300);
    }

    /* Keyboard, click and drag are all owned by the pill engine now (it calls
       switchTab through onChange). Keeping parallel handlers here would drive
       the pill twice and fire switchTab twice per interaction. */

    /* Read initial tab from URL hash or localStorage */
    var initialTab = 'my-collections';
    var hash = window.location.hash.replace('#', '');
    if (hash === 'other-collections') {
      initialTab = 'other-collections';
    } else if (hash === 'my-collections') {
      initialTab = 'my-collections';
    } else {
      try {
        var saved = localStorage.getItem('collections-active-tab');
        if (saved && panels[saved]) initialTab = saved;
      } catch (e) {}
    }

    switchTab(initialTab, false);
    var activeBtn = bar.querySelector('[data-tab="' + initialTab + '"]');
    if (segment) segment.setValue(tabs.indexOf(activeBtn));
  })();
</script>

---

<p class="text-center">.:*~*:._.:*~*:<strong>THANKS FOR THE VISIT</strong>:*~*:._.:*~*:.</p>

<!-- The webring nav is decorative: this site is not in a ring (yet). The toast
     library turns each link into an honest note. See assets/js/toast.js. -->
<p class="text-center"><a href="#" data-toast-title="There is no previous site" data-toast-description="This is the first, last and only entry in the ring.">&larr; prev</a> | <a href="#" data-toast-title="Random did not help" data-toast-description="A ring of one means &quot;random&quot; always lands you right back here.">random</a> | <a href="#" data-toast-title="Ring index: 1 site" data-toast-description="This one. That is the entire list.">ring index</a> | <a href="#" data-toast-title="There is no next site" data-toast-description="The ring is a closed loop of exactly one, so you have seen all of it.">next &rarr;</a></p>

<p class="text-center"><button type="button" class="guestbook-trigger" onclick="openGuestbook()">&#9998; Sign my guestbook</button> — tell me where you came from!</p>

<div id="guestbook-modal" class="guestbook-overlay" onclick="closeGuestbook(event)">
  <div class="guestbook-dialog" role="dialog" aria-modal="true" aria-labelledby="guestbook-title" onclick="event.stopPropagation()">
    <div class="guestbook-header">
      <h4 id="guestbook-title">Sign the Guestbook</h4>
      <button type="button" class="guestbook-close-btn" aria-label="Close" onclick="closeGuestbook(event, true)">&times;</button>
    </div>
    <div class="guestbook-body" id="guestbook-body">
      <div class="guestbook-content-pane">
        <form id="guestbook-form" onsubmit="submitGuestbook(event)">
          <p style="margin: 0; font-size: 0.95rem;">Where did you drop in from?</p>
          <div class="guestbook-options">
            <label class="guestbook-opt-label">
              <input type="radio" name="source" value="GitHub / Repositories" checked>
              <span>GitHub / Repositories</span>
            </label>
            <label class="guestbook-opt-label">
              <input type="radio" name="source" value="Search Engine (Google/DuckDuckGo)">
              <span>Search Engine (Google/DuckDuckGo)</span>
            </label>
            <label class="guestbook-opt-label">
              <input type="radio" name="source" value="Friend / Shared Link">
              <span>Friend / Shared Link</span>
            </label>
            <label class="guestbook-opt-label">
              <input type="radio" name="source" value="Other" onchange="toggleGuestbookOther(this)">
              <span>Somewhere else</span>
            </label>
          </div>
          <div id="guestbook-other-wrap" class="guestbook-other-wrap" aria-hidden="true">
            <div class="guestbook-other-inner">
              <div class="guestbook-other-field">
                <label for="guestbook-other-input" style="display: block; font-size: 0.85rem; margin-bottom: 0.25rem; color: var(--text-muted-color);">Please specify where you came from:</label>
                <input id="guestbook-other-input" name="other_source" class="guestbook-other-input" type="text" placeholder="e.g. Mastodon, Substack, LinkedIn, blog mention...">
              </div>
            </div>
          </div>
          <label for="guestbook-msg" style="display: block; font-size: 0.9rem; margin-top: 1rem; margin-bottom: 0.35rem; color: var(--text-muted-color);">Leave a quick hello or note (optional):</label>
          <textarea id="guestbook-msg" class="guestbook-msg-input" rows="3" placeholder="What brought you here or what did you like?"></textarea>
          <button type="submit" class="guestbook-submit-btn">Submit</button>
        </form>
      </div>
    </div>
  </div>
</div>

<script>
  function toggleGuestbookOther(radio) {
    var wrap = document.getElementById('guestbook-other-wrap');
    var input = document.getElementById('guestbook-other-input');
    if (!wrap) return;
    if (radio && radio.value === 'Other' && radio.checked) {
      wrap.classList.add('is-visible');
      wrap.setAttribute('aria-hidden', 'false');
      if (input) {
        setTimeout(function () { input.focus(); }, 120);
      }
    } else {
      wrap.classList.remove('is-visible');
      wrap.setAttribute('aria-hidden', 'true');
    }
  }

  function setupGuestbookSourceListeners() {
    var form = document.getElementById('guestbook-form');
    if (!form) return;
    var radios = form.querySelectorAll('input[name="source"]');
    radios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        toggleGuestbookOther(this);
      });
    });
  }

  function openGuestbook() {
    var modal = document.getElementById('guestbook-modal');
    if (!modal) return;
    var dialog = modal.querySelector('.guestbook-dialog');
    if (dialog) {
      dialog.style.height = '';
    }
    modal.classList.remove('closing');
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    setupGuestbookSourceListeners();
  }

  function closeGuestbook(e, force) {
    var modal = document.getElementById('guestbook-modal');
    if (!modal) return;
    if (force || e.target === modal) {
      modal.classList.add('closing');
      setTimeout(function () {
        modal.classList.remove('active', 'closing');
        document.body.style.overflow = '';
        var dialog = modal.querySelector('.guestbook-dialog');
        if (dialog) dialog.style.height = '';
      }, 200);
    }
  }

  function submitGuestbook(e) {
    e.preventDefault();
    var modal = document.getElementById('guestbook-modal');
    if (!modal) return;
    var dialog = modal.querySelector('.guestbook-dialog');
    var body = document.getElementById('guestbook-body');
    if (!dialog || !body) return;

    var startHeight = dialog.getBoundingClientRect().height;
    dialog.style.height = startHeight + 'px';

    var currentPane = body.querySelector('.guestbook-content-pane') || body;
    currentPane.classList.add('is-crossfading-out');

    setTimeout(function () {
      body.innerHTML = `
        <div class="guestbook-content-pane is-crossfading-in">
          <div class="guestbook-success-state">
            <svg class="guestbook-success-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <div class="guestbook-success-msg">Thank you for your feedback!</div>
            <div class="guestbook-success-sub">Your note has been received with thanks.</div>
            <button type="button" class="guestbook-dodge-btn" id="guestbook-dodge-btn">Close</button>
          </div>
        </div>
      `;

      var newPane = body.querySelector('.guestbook-content-pane');
      dialog.style.height = 'auto';
      /* The Close button only exists from here on, so the dodge field can only
         be attached once the success state is in the DOM. */
      attachGuestbookDodge();
      var targetHeight = dialog.getBoundingClientRect().height;
      dialog.style.height = startHeight + 'px';

      /* Force layout reflow before tweening height and crossfading in */
      dialog.offsetHeight;

      dialog.style.height = targetHeight + 'px';

      requestAnimationFrame(function () {
        if (newPane) {
          newPane.classList.remove('is-crossfading-in');
        }
      });
    }, 220);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var modal = document.getElementById('guestbook-modal');
      if (modal && modal.classList.contains('active')) {
        closeGuestbook(e, true);
      }
    }
  });

  /* The post-submit Close button runs away from the pointer. The dialog itself
     is the field, and `escape` lets it travel past the dialog edges without ever
     producing a scrollbar. See assets/js/dodge-field.js. The button only exists
     after submit, so the field is attached when the success state renders. */
  function attachGuestbookDodge() {
    var dialog = document.querySelector('#guestbook-modal .guestbook-dialog');
    var btn = document.getElementById('guestbook-dodge-btn');
    if (!dialog || !btn) return;

    if (window.guestbookDodge) {
      window.guestbookDodge.destroy();
      window.guestbookDodge = null;
    }

    if (!window.DodgeField) {
      btn.addEventListener('click', function (e) { closeGuestbook(e, true); });
      return;
    }

    window.guestbookDodge = DodgeField.create(dialog, btn, {
      escape: 56,
      /* Softer than the demo's 2: on a wide button the default curve is so flat
         at mid distances that the button shifts only a few px and the cursor
         stays on it. */
      falloff: 1.2,
      inkColor: 'var(--text-color)',
      contrastColor: 'var(--main-bg, #18181b)',
      onCatch: function () { closeGuestbook(null, true); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachGuestbookDodge);
  } else {
    attachGuestbookDodge();
  }
</script>

<script src="{{ '/assets/js/toast.js' | relative_url }}" defer></script>
<script src="{{ '/assets/js/dodge-field.js' | relative_url }}" defer></script>
