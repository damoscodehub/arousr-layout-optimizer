// ==UserScript==
// @name         Arousr Layout Optimizer
// @namespace    https://arousr.com
// @version      1.2.3
// @description  Removes header bar, moves blog/logout to sidebar bottom, fixes independent panel scrolling (chat route only), removes chat heading row, responsive layout down to 700px, floating customer list in narrow mode
// @author       damoscodehub
// @updateURL    https://raw.githubusercontent.com/damoscodehub/arousr-layout-optimizer/main/arousr-layout-optimizer.user.js
// @downloadURL  https://raw.githubusercontent.com/damoscodehub/arousr-layout-optimizer/main/arousr-layout-optimizer.user.js
// @match        https://chat.arousr.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const DEBUG = false;
  const log   = (...a) => DEBUG && console.debug('[alo]', ...a);
  const warn  = (...a) => DEBUG && console.warn('[alo]', ...a);
  const err   = (...a) => DEBUG && console.error('[alo]', ...a);

  /* ── CSS ────────────────────────────────────────────────────────────── */

  const styleEl = document.createElement('style');
  styleEl.textContent = `
    /* ════════════════════════════════════════════════════════════════
       GLOBAL — applies on every route
       ════════════════════════════════════════════════════════════════ */

    /* Hide top header bar everywhere */
    .pageHeaderCls { display: none !important; }

    /* Hide "Chat" heading row (only renders on chat route anyway) */
    .mt-3.row { display: none !important; }

    /* Compact the chat panel header — zero wasted vertical space */
    .conversion-header.card-header {
      padding: 0 !important;
      border-bottom: none !important;
      background: transparent !important;
      min-height: 0 !important;
      min-width: 0 !important;
    }
    /* host-dp is the flex row [title | buttons]; clip horizontal overflow so buttons
       never visually escape the header's right edge while JS threshold is settling */
    html.alo-chat .host-dp {
      min-width: 0 !important;
      overflow-x: clip !important;
    }
    /* Title area can shrink; action buttons stay rigid (JS hides them when needed) */
    html.alo-chat .host-dp > :not(.ar-chat-head-right-action) {
      min-width: 0 !important;
      overflow: hidden !important;
    }
    html.alo-chat .ar-chat-head-right-action {
      flex-shrink: 0 !important;
    }

    /* ── Sidebar extras (Blog / Log out at bottom) ── */
    .alo-sidebar-extras {
      border-top: 1px solid rgba(255, 255, 255, 0.12);
      padding-top: 2px;
    }

    .alo-sidebar-extras a,
    .alo-sidebar-extras button {
      display: block;
      width: 100%;
      text-decoration: none !important;
      color: inherit !important;
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      text-align: left;
    }

    .alo-sidebar-extras a:hover,
    .alo-sidebar-extras button:hover {
      text-decoration: none !important;
    }

    /* ════════════════════════════════════════════════════════════════
       CHAT-ROUTE-ONLY — scoped to html.alo-chat
       Applied only when window.location.hash === '#/chat'
       ════════════════════════════════════════════════════════════════ */

    /* Full-viewport layout without body scroll */
    html.alo-chat,
    html.alo-chat body,
    html.alo-chat #root {
      height: 100% !important;
      overflow: hidden !important;
    }

    /* Main row: sidebar + content, fills the now-headerless viewport */
    html.alo-chat .wrapper {
      height: 100vh !important;
      min-height: 0 !important;
      min-width: 0 !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
    }

    /* Sidebar scrolls independently.
       flex: 0 0 auto + max-width: none override Bootstrap col-md-3 / col-sm-12
       that would otherwise collapse sidebar to 100% width below ~768px. */
    html.alo-chat #sidebar {
      height: 100vh !important;
      overflow-y: auto !important;
      flex-shrink: 0 !important;
      flex-grow: 0 !important;
      flex-basis: auto !important;
      max-width: none !important;
      min-width: 0 !important;
      position: relative !important;
      margin-left: 0 !important;
      transition: width 0.2s ease, min-width 0.2s ease !important;
    }

    /* Content column must never get a Bootstrap-imposed max-width either */
    html.alo-chat #content {
      max-width: none !important;
    }

    /* ── Sidebar fold toggle button ── */
    .alo-sidebar-toggle-wrap {
      position: sticky;
      top: 0;
      height: 0;
      z-index: 20;
      pointer-events: none;
    }
    .alo-sidebar-toggle {
      position: absolute;
      top: 8px;
      right: 6px;
      width: 22px;
      height: 22px;
      border: none;
      background: rgba(255, 255, 255, 0.08);
      border-radius: 4px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
      color: rgba(255, 255, 255, 0.55);
      pointer-events: all;
      transition: background 0.15s, color 0.15s;
    }
    .alo-sidebar-toggle:hover {
      background: rgba(255, 255, 255, 0.18);
      color: white;
    }

    /* Unfolded sidebar: profile area — avatar left, text right */
    html.alo-chat #sidebar:not(.alo-folded) .media {
      display: flex !important;
      flex-direction: row !important;
      align-items: center !important;
      text-align: left !important;
    }
    html.alo-chat #sidebar:not(.alo-folded) .media-left {
      flex-shrink: 0 !important;
      margin-left: 20px !important;
      margin-right: 0 !important;
      margin-bottom: 0 !important;
    }
    html.alo-chat #sidebar:not(.alo-folded) .media-body {
      text-align: left !important;
      min-width: 0 !important;
    }

    /* ── Folded sidebar ── */
    html.alo-chat #sidebar.alo-folded {
      width: 64px !important;
      min-width: 64px !important;
      max-width: 64px !important;
      overflow-x: hidden !important;
    }

    /* Hide media-body (name/status text) completely */
    html.alo-chat #sidebar.alo-folded .media-body,
    html.alo-chat #sidebar.alo-folded .media-body * {
      display: none !important;
      width: 0 !important;
      overflow: hidden !important;
    }

    /* Shrink and center the avatar; push down to clear centered toggle button */
    html.alo-chat #sidebar.alo-folded .media {
      justify-content: center !important;
      padding-left: 0 !important;
      padding-right: 0 !important;
      padding-top: 38px !important;
    }
    html.alo-chat #sidebar.alo-folded .media-left img,
    html.alo-chat #sidebar.alo-folded .media img {
      width: 42px !important;
      height: 42px !important;
      min-width: 0 !important;
      min-height: 0 !important;
      max-height: 42px !important;
      aspect-ratio: 1 / 1 !important;
      object-fit: cover !important;
    }

    /* Center toggle button horizontally when folded */
    html.alo-chat #sidebar.alo-folded .alo-sidebar-toggle {
      right: auto !important;
      left: 50% !important;
      transform: translateX(-50%) !important;
    }

    /* Hide all text columns — targets any Bootstrap col variant (col-9, col-sm-9, etc.)
       using :not(:first-child) so only the icon column survives */
    html.alo-chat #sidebar.alo-folded .sidebar-body .row > [class*="col"]:not(:first-child),
    html.alo-chat #sidebar.alo-folded .alo-sidebar-extras .row > [class*="col"]:not(:first-child) {
      display: none !important;
      width: 0 !important;
      max-width: 0 !important;
      height: 0 !important;
      max-height: 0 !important;
      overflow: hidden !important;
      padding: 0 !important;
      margin: 0 !important;
      flex: 0 0 0 !important;
    }
    html.alo-chat #sidebar.alo-folded .sidebar-body .row > [class*="col"]:not(:first-child) *,
    html.alo-chat #sidebar.alo-folded .alo-sidebar-extras .row > [class*="col"]:not(:first-child) * {
      display: none !important;
      height: 0 !important;
    }

    html.alo-chat #sidebar.alo-folded .sidebar-body .row,
    html.alo-chat #sidebar.alo-folded .alo-sidebar-extras .row {
      justify-content: center !important;
    }

    html.alo-chat #sidebar.alo-folded .sidebar-body .row .col-3,
    html.alo-chat #sidebar.alo-folded .alo-sidebar-extras .row .col-3 {
      flex: 0 0 100% !important;
      max-width: 100% !important;
      padding: 0 !important;
    }

    /* ── Panel resize handle (between customer list and chat area) ── */
    .alo-panel-resize-handle {
      flex-shrink: 0;
      width: 5px;
      cursor: col-resize;
      pointer-events: auto;
      background: transparent;
      transition: background 0.15s;
      align-self: stretch;
      position: relative;
      z-index: 1;
    }
    .alo-panel-resize-handle::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: 2px;
      width: 1px;
      background: rgba(255, 255, 255, 0.06);
    }
    .alo-panel-resize-handle:hover,
    .alo-panel-resize-handle.alo-dragging {
      background: rgba(255, 255, 255, 0.10);
    }
    .alo-panel-resize-handle.alo-dragging::after {
      background: rgba(255, 255, 255, 0.25);
    }

    /* Status section in folded: center toggle, hide label */
    html.alo-chat #sidebar.alo-folded .alo-status-section {
      justify-content: center !important;
    }
    html.alo-chat #sidebar.alo-folded .alo-status-section .col-9 {
      display: none !important;
      width: 0 !important;
      overflow: hidden !important;
    }
    html.alo-chat #sidebar.alo-folded .alo-status-section .col-3 {
      flex: 0 0 100% !important;
      max-width: 100% !important;
      padding: 0 !important;
    }

    /* ── Tooltips (folded only) ── */
    html.alo-chat #sidebar.alo-folded [data-alo-tip] {
      position: relative !important;
    }
    html.alo-chat #sidebar.alo-folded [data-alo-tip]::after {
      content: attr(data-alo-tip);
      position: absolute;
      left: calc(100% + 10px);
      top: 50%;
      transform: translateY(-50%);
      background: rgba(18, 18, 26, 0.96);
      color: rgba(255, 255, 255, 0.92);
      font-size: 12px;
      line-height: 1.4;
      padding: 4px 10px;
      border-radius: 5px;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.15s;
      z-index: 9999;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
    }
    html.alo-chat #sidebar.alo-folded [data-alo-tip]:hover::after {
      opacity: 1;
    }

    /* ── Status section — nav-row style with custom toggle ── */

    /* Cancel Bootstrap .row negative margins; align with nav rows */
    .alo-status-section {
      margin-left: 0 !important;
      margin-right: 0 !important;
    }

    /* Unfolded: shift section right so icon left-edge = nav icon left-edge (x=10),
       lock icon col to nav icon width (56px) so label starts at x=66 matching nav */
    html.alo-chat #sidebar:not(.alo-folded) .alo-status-section {
      padding-left: 10px !important;
    }
    html.alo-chat #sidebar:not(.alo-folded) .alo-status-section > [class*="col"]:first-child {
      flex: 0 0 56px !important;
      max-width: 56px !important;
    }
    html.alo-chat #sidebar:not(.alo-folded) .alo-status-section > [class*="col"]:last-child {
      flex: 1 1 0 !important;
      max-width: none !important;
    }

    /* col-3 cell: center the toggle vertically */
    .alo-status-section .col-3 {
      display: flex !important;
      align-items: center;
      justify-content: center;
    }

    .alo-status-label {
      padding-left: 6px !important;
    }

    /* Custom toggle switch — sized to match 24px sidebar icons */
    .alo-toggle-wrap {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      margin: 0;
      padding: 0;
      line-height: 0;
    }
    .alo-toggle-input {
      position: absolute;
      opacity: 0;
      width: 0;
      height: 0;
      pointer-events: none;
    }
    .alo-toggle-track {
      display: block;
      width: 36px;
      height: 20px;
      border-radius: 10px;
      background: #c0392b;
      border: 1px solid rgba(255, 255, 255, 0.18);
      position: relative;
      transition: background 0.2s, border-color 0.2s;
      flex-shrink: 0;
    }
    .alo-toggle-track::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: white;
      transition: transform 0.2s;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
    }
    .alo-toggle-input:checked ~ .alo-toggle-track {
      background: #27ae60;
    }
    .alo-toggle-input:checked ~ .alo-toggle-track::after {
      transform: translateX(16px);
    }

    /* Content column: clips, stretches vertically */
    html.alo-chat #content {
      flex: 1 1 auto !important;
      overflow: hidden !important;
      height: 100vh !important;
      display: flex !important;
      flex-direction: column !important;
      min-width: 0 !important;
      padding: 0 !important;
    }

    html.alo-chat .contentInner {
      flex: 1 1 auto !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      min-width: 0 !important;
    }

    html.alo-chat .minDeskTopHeight {
      flex: 1 1 auto !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      height: 100% !important;
      min-width: 0 !important;
    }

    /* Main chat frame row (customer list + chat panel) */
    html.alo-chat .ar_host_chat_frame_box {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      min-width: 0 !important;
      overflow: hidden !important;
      align-items: stretch !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      height: 100% !important;
      margin: 0 !important;
    }

    /* ── Customer list panel ── */
    /* Zero Bootstrap column padding on both panel columns */
    html.alo-chat .ar_host_chat_frame_box > div:first-child {
      padding-left: 0 !important;
      padding-right: 0 !important;
    }

    /* Customer list: ideally 33% but can shrink at narrow widths.
       Prevents Bootstrap col-lg→col-12 responsive stacking.
       flex-shrink:1 allows the list to give up space when the viewport is narrow;
       min-width:160px prevents it from becoming unusably thin. */
    html.alo-chat .customerlist-main-wrap {
      flex: 1 1 33.333% !important;
      max-width: 33.333% !important;
      min-width: 160px !important;
      height: 100% !important;
      overflow: hidden !important;
    }

    html.alo-chat .ChatSectionCustList {
      height: 100% !important;
      width: 100% !important;
      max-width: 100% !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      margin-left: 4px !important;
      margin-right: 0 !important;
    }

    /* Chat column always fills remaining width — right edge stays fixed at viewport right */
    html.alo-chat .all-convo-main-wrap {
      flex: 1 1 0 !important;
      max-width: none !important;
      min-width: 0 !important;
      padding-right: 0 !important;
      display: flex !important;
      flex-direction: column !important;
    }

    html.alo-chat .ChatSectionMsgArea {
      margin: 0 !important;
      max-height: none !important;
    }

    html.alo-chat .CustomerListHeader {
      flex-shrink: 0 !important;
    }

    /* ════════════════════════════════════════════════════════════════
       RESPONSIVE — override Bootstrap/app breakpoints
       ════════════════════════════════════════════════════════════════ */

    /* Prevent sidebar from hiding at ≤768px (app CSS does margin-left:-250px) */
    @media (max-width: 768px) {
      html.alo-chat #sidebar {
        margin-left: 0 !important;
      }
      html.alo-chat #sidebar.active {
        margin-left: 0 !important;
      }
    }

    /* Keep panels side-by-side down to 700px — Bootstrap's col-12
       would otherwise force 100% width below the lg (992px) breakpoint */
    @media (max-width: 991.98px) and (min-width: 700px) {
      html.alo-chat .customerlist-main-wrap {
        flex: 1 1 33.333% !important;
        max-width: 33.333% !important;
        display: flex !important;
      }
      html.alo-chat .all-convo-main-wrap {
        flex: 1 1 0 !important;
        max-width: none !important;
        display: flex !important;
      }
    }

    /* ════════════════════════════════════════════════════════════════
       NARROW MODE (< 700px) — customer list floats over chat
       ════════════════════════════════════════════════════════════════ */
    @media (max-width: 699px) {
      html.alo-chat .ar_host_chat_frame_box {
        position: relative !important;
      }
      html.alo-chat .customerlist-main-wrap {
        position: absolute !important;
        top: 0 !important;
        bottom: 0 !important;
        left: 0 !important;
        width: 280px !important;
        max-width: 280px !important;
        max-height: none !important;
        min-width: 200px !important;
        z-index: 10 !important;
        display: flex !important;
        box-shadow: 4px 0 16px rgba(0, 0, 0, 0.4) !important;
        transition: transform 0.25s ease !important;
      }
      html.alo-chat .customerlist-main-wrap.alo-cust-hidden {
        transform: translateX(-100%) !important;
        box-shadow: none !important;
      }
      html.alo-chat .all-convo-main-wrap {
        flex: 1 1 100% !important;
        max-width: 100% !important;
        padding-left: 4px !important;
        display: flex !important;
      }
      html.alo-chat .alo-panel-resize-handle {
        display: none !important;
      }

      /* Toggle button for showing/hiding the customer list */
      .alo-cust-toggle {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border: none;
        background: rgba(255, 255, 255, 0.08);
        border-radius: 4px;
        cursor: pointer;
        padding: 0;
        color: rgba(255, 255, 255, 0.55);
        flex-shrink: 0;
        transition: background 0.15s, color 0.15s;
      }
      .alo-cust-toggle:hover {
        background: rgba(255, 255, 255, 0.18);
        color: white;
      }
    }
    @media (min-width: 700px) {
      .alo-cust-toggle { display: none !important; }
    }

    html.alo-chat .px-0.card-body {
      flex: 1 1 0 !important;
      min-height: 0 !important;
      overflow: hidden !important;
      height: auto !important;
      padding: 0 !important;
    }

    /* Propagate height through all intermediate wrapper divs React may insert */
    html.alo-chat .px-0.card-body > div,
    html.alo-chat .px-0.card-body .infinite-scroll-component__outerdiv {
      height: 100% !important;
    }

    /* Override React-set inline height; this div is the actual scroll container */
    html.alo-chat .px-0.card-body .infinite-scroll-component {
      height: 100% !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
    }

    /* ── Chat message panel ── */
    html.alo-chat .write-footer.card-body {
      flex: 1 1 0 !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
    }

    /* msg_history is already display:flex column-reverse; let it fill and scroll */
    html.alo-chat .msg_history {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      height: auto !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
    }

    /* ── type_msg resize handle ── */

    /* type_msg becomes a flex column: handle on top, input_msg_write fills the rest */
    html.alo-chat .type_msg {
      flex-shrink: 0 !important;
      display: flex !important;
      flex-direction: column !important;
    }

    /* input_msg_write grows to fill whatever height type_msg gets */
    html.alo-chat .type_msg .input_msg_write {
      flex: 1 1 auto !important;
      min-height: 0 !important;
    }

    /* Left area stretches to fill input_msg_write height, becomes a column
       so the textarea can use flex:1 to fill it completely */
    html.alo-chat .type_msg .input_msg_write_left_area {
      align-self: stretch !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      position: relative !important;
    }

    /* Pull the audio waveform out of the flex flow so it doesn't steal
       height from the textarea; it overlays at the bottom when recording */
    html.alo-chat .type_msg .visualsWrapper {
      position: absolute !important;
      bottom: 0 !important;
      left: 0 !important;
      right: 0 !important;
      pointer-events: none !important;
    }

    /* Textarea fills the left area via flex — this beats the app's inline
       height:54px because flex-basis:0 ignores the height property for sizing */
    html.alo-chat .type_msg .write_msg {
      flex: 1 1 0 !important;
      min-height: 0 !important;
      max-height: none !important;
      overflow-y: auto !important;
      resize: none !important;
    }

    /* Right area anchored to bottom with breathing room */
    html.alo-chat .type_msg .input_msg_write_right_area {
      align-self: flex-end !important;
      margin-bottom: 12px !important;
    }

    .alo-resize-handle {
      width: 100%;
      height: 8px;
      cursor: ns-resize;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      user-select: none;
    }

    .alo-resize-handle::after {
      content: '';
      display: block;
      width: 36px;
      height: 3px;
      border-radius: 2px;
      background: rgba(255, 255, 255, 0.12);
      transition: background 0.16s ease;
    }

    .alo-resize-handle:hover::after,
    .alo-resize-handle.alo-dragging::after {
      background: rgba(255, 255, 255, 0.38);
    }

    /* ── Chat toggle: hide customer list, let chat fill all space ── */
    html.alo-chat .customerlist-main-wrap.alo-cust-collapsed {
      display: none !important;
    }
    html.alo-chat .customerlist-main-wrap.alo-cust-collapsed ~ .alo-panel-resize-handle {
      display: none !important;
    }
    html.alo-chat .customerlist-main-wrap.alo-cust-collapsed ~ .all-convo-main-wrap {
      flex: 1 1 100% !important;
      max-width: 100% !important;
    }
  `;
  document.head.appendChild(styleEl);

  /* ── Route class toggle ─────────────────────────────────────────── */

  function isChat() {
    const h = window.location.hash;
    return h === '#/chat' || h.startsWith('#/chat/') || h.startsWith('#/chat?');
  }

  function updateRouteClass() {
    document.documentElement.classList.toggle('alo-chat', isChat());
  }

  window.addEventListener('hashchange', updateRouteClass);
  updateRouteClass();   // set correct class on initial load

  /* ── SVG icons (24×24, currentColor stroke, matching sidebar style) ── */

  // External link — Hosts Blog
  const ICON_BLOG =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
      <path d="M11 7h-5a2 2 0 0 0 -2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2 -2v-5"/>
      <line x1="10" y1="14" x2="20" y2="4"/>
      <polyline points="15 4 20 4 20 9"/>
    </svg>`;

  // Logout arrow — Log out
  const ICON_LOGOUT =
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
      <path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2"/>
      <path d="M9 12h12l-3 -3m0 6l3 -3"/>
    </svg>`;

  /* ── Build a sidebar nav item matching native row/col structure ───── */

  function makeSidebarRow(svgContent, label) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML =
      `<div class="text-center stroke col-3">${svgContent}</div>` +
      `<div class="p-0 cursor-pointer col-9">${label}</div>`;
    return row;
  }

  /* ── Sidebar button injection ──────────────────────────────────────── */

  function injectSidebarButtons() {
    const sidebarBody = document.querySelector('#sidebar .sidebar-body.col');
    if (!sidebarBody || sidebarBody.dataset.aloDone) return;
    sidebarBody.dataset.aloDone = '1';

    const wrap = document.createElement('div');
    wrap.className = 'alo-sidebar-extras';

    // Hosts Blog — external link
    const blogLink = document.createElement('a');
    blogLink.href = 'https://arousr.com/content/chat-host-information/';
    blogLink.target = '_blank';
    blogLink.rel = 'noopener noreferrer';
    blogLink.appendChild(makeSidebarRow(ICON_BLOG, 'Hosts Blog'));
    wrap.appendChild(blogLink);

    // Log out — proxies the hidden .logOut button
    const logoutBtn = document.createElement('button');
    logoutBtn.appendChild(makeSidebarRow(ICON_LOGOUT, 'Log out'));
    logoutBtn.addEventListener('click', () => {
      const original = document.querySelector('.logOut');
      if (original) original.click();
    });
    wrap.appendChild(logoutBtn);

    sidebarBody.appendChild(wrap);
  }

  /* ── type_msg resize handle ───────────────────────────────────────── */

  function injectResizeHandle() {
    const typeMsg = document.querySelector('.type_msg');
    if (!typeMsg || typeMsg.dataset.aloResizeDone) return;
    typeMsg.dataset.aloResizeDone = '1';

    const handle = document.createElement('div');
    handle.className = 'alo-resize-handle';
    typeMsg.prepend(handle);

    // Set a comfortable default taller than the app's own minimum
    typeMsg.style.height = '90px';

    // Capture after setting the default — becomes the shrink floor
    const naturalTypeMsgH = typeMsg.offsetHeight;

    handle.addEventListener('mousedown', (e) => {
      e.preventDefault();

      const startY        = e.clientY;
      const startTypeMsgH = typeMsg.offsetHeight;
      const parent        = typeMsg.parentElement;

      handle.classList.add('alo-dragging');
      document.body.style.userSelect = 'none';
      document.body.style.cursor     = 'ns-resize';

      function onMove(e) {
        const delta = startY - e.clientY;
        const maxH  = parent ? parent.offsetHeight * 0.75 : window.innerHeight * 0.6;
        const clampedDelta = Math.max(
          naturalTypeMsgH - startTypeMsgH,   // floor: shrink back to natural, no further
          Math.min(delta, maxH - startTypeMsgH)
        );
        typeMsg.style.height = (startTypeMsgH + clampedDelta) + 'px';
      }

      function onUp() {
        handle.classList.remove('alo-dragging');
        document.body.style.userSelect = '';
        document.body.style.cursor     = '';
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup',   onUp);
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup',   onUp);
    });
  }

  /* ── Sidebar fold/unfold icons ─────────────────────────────────────── */

  const SVG_FOLD =
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
         fill="none" stroke="currentColor" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
      <path d="M4 4m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z"/>
      <path d="M9 4v16"/>
      <path d="M15 10l-2 2l2 2"/>
    </svg>`;

  const SVG_UNFOLD =
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
         fill="none" stroke="currentColor" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
      <path d="M4 4m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z"/>
      <path d="M9 4v16"/>
      <path d="M14 10l2 2l-2 2"/>
    </svg>`;

  /* ── SMS status state ──────────────────────────────────────────────── */

  let aloSmsOnline  = null;
  let aloCharObjId  = 37201; // confirmed from HAR; perfcharactergroup objid for this account

  // Intercept API responses to capture char_objid and bidirectionally sync status.
  // Key insight from HAR: the PUT uses NO Authorization header — session cookies handle auth.
  // So we must NOT send any Authorization header ourselves (it would override session auth → 401).
  (function patchFetch() {
    const orig = window.fetch;
    window.fetch = function (input, opts) {
      return orig.call(this, input, opts).then(res => {
        try {
          res.clone().json().then(data => {
            const arr = Array.isArray(data) ? data : (data && data.results);
            if (arr && arr[0] && typeof arr[0] === 'object' && 'char_sms_online' in arr[0]) {
              if (!aloCharObjId && arr[0].objid) aloCharObjId = arr[0].objid;
              aloSmsOnline = arr[0].char_sms_online;
              updateStatusSwitchUI();
              log('patchFetch smsOnline=', aloSmsOnline);
            }
          }).catch(() => {});
        } catch {}
        return res;
      });
    };
  })();

  function updateStatusSwitchUI() {
    const sw = document.querySelector('#alo-sms-status');
    if (!sw || aloSmsOnline === null) return;
    sw.checked = aloSmsOnline;
    const section = document.querySelector('.alo-status-section');
    if (section) section.dataset.aloTip = aloSmsOnline ? 'Chat: Online' : 'Chat: Offline';
  }

  // Read the DRF auth token stored by the app — key confirmed from debug: 'authToken'
  function getAuthToken() {
    const t = localStorage.getItem('authToken');
    return t ? `Token ${t}` : null;
  }

  // Extract char_objid by regex-scanning all localStorage values as raw strings
  function getCharObjIdFromStorage() {
    for (let i = 0; i < localStorage.length; i++) {
      try {
        const raw = localStorage.getItem(localStorage.key(i)) || '';
        const m = raw.match(/"char_objid"\s*:\s*(\d+)/);
        if (m) return parseInt(m[1], 10);
        // Also catch plain objid adjacent to char_sms_online
        const m2 = raw.match(/"objid"\s*:\s*(\d+)[^}]*"char_sms_online"/);
        if (m2) return parseInt(m2[1], 10);
      } catch {}
    }
    return null;
  }

  function setSmsStatus(online) {
    log('setSmsStatus', online);
    const token = getAuthToken();
    if (!token) { warn('no authToken'); return; }

    if (!aloCharObjId) aloCharObjId = getCharObjIdFromStorage();

    const csrf = (document.cookie.match(/csrftoken=([^;]+)/) || [])[1] || '';
    const headers = { 'Content-Type': 'application/json', 'Authorization': token };
    if (csrf) headers['X-CSRFToken'] = csrf;

    const body = { action: 'presence', char_objid: aloCharObjId, presence: 'sms', state: online ? 'available' : 'offline' };

    fetch('/api/perfcharactergroup/update/', {
      method: 'PUT', credentials: 'same-origin', headers, body: JSON.stringify(body)
    })
      .then(r => { log('PUT', r.status); return r.json(); })
      .then(arr => {
        if (Array.isArray(arr) && arr[0]) {
          aloSmsOnline = arr[0].char_sms_online;
          if (!aloCharObjId && arr[0].objid) aloCharObjId = arr[0].objid;
          updateStatusSwitchUI();
          updateSidebarStatusText(aloSmsOnline);
          log('status now', aloSmsOnline);
          // Force React Router to re-render the current route so panels outside
          // the sidebar (which read from Redux state) pick up the new status.
          // Strategy: swap hash to a neutral route then back — same as the user
          // clicking Chat/Dashboard manually. replaceState avoids polluting history.
          const currentHash = location.hash || '#/chat';
          history.replaceState(null, '', '#/');
          window.dispatchEvent(new HashChangeEvent('hashchange', {
            oldURL: location.href.replace(/#.*$/, currentHash),
            newURL: location.href
          }));
          setTimeout(() => {
            history.replaceState(null, '', currentHash);
            window.dispatchEvent(new HashChangeEvent('hashchange', {
              oldURL: location.href.replace(/#.*$/, '#/'),
              newURL: location.href
            }));
          }, 80);
        } else {
          warn('unexpected PUT response', arr);
        }
      })
      .catch(e => err('PUT error', e));
  }

  // Set the sidebar status span text after our PUT — React won't revert it unless
  // something triggers a Redux re-render (which we don't cause).
  function updateSidebarStatusText(online) {
    const sp = document.querySelector('#sidebar .media-body p span');
    if (!sp) return;
    sp.textContent = online ? 'Online' : 'Offline';
    sp.className   = online ? 'online'  : 'offline';
    log('sidebar span set to', online ? 'Online' : 'Offline');
  }

  // Watch the sidebar span so our switch stays in sync when the NATIVE switch
  // (on dashboard route) changes status — React updates Redux → re-renders span.
  function watchSidebarStatusSpan() {
    const p = document.querySelector('#sidebar .media-body p');
    if (!p || p.dataset.aloWatching) return;
    p.dataset.aloWatching = '1';
    new MutationObserver(() => {
      const sp = p.querySelector('span');
      if (!sp) return;
      const nowOnline = sp.classList.contains('online');
      if (aloSmsOnline !== nowOnline) {
        log('span changed by native switch →', nowOnline);
        aloSmsOnline = nowOnline;
        updateStatusSwitchUI();
      }
    }).observe(p, { childList: true, subtree: true, characterData: true, attributes: true });
  }

  // No server probe — initial state comes from the span class (set by React on load).
  // The probe caused 401 → WWW-Authenticate: Basic → browser credential dialog.
  function probeInitialStatus() {
    // intentionally empty — span class is read synchronously in injectSidebarToggle
  }

  /* ── Tooltip labels for sidebar rows ───────────────────────────────── */

  function addTooltipLabels() {
    const sidebar = document.querySelector('#sidebar');
    if (!sidebar) return;
    sidebar.querySelectorAll('.sidebar-body .row').forEach(row => {
      if (row.dataset.aloTip) return;
      // Target any column that isn't the first (icon) column
      const label = row.querySelector('[class*="col"]:not(:first-child)');
      if (label) {
        const text = label.textContent.trim();
        if (text) row.dataset.aloTip = text;
      }
    });
    const blog = sidebar.querySelector('.alo-sidebar-extras a');
    if (blog && !blog.dataset.aloTip) blog.dataset.aloTip = 'Hosts Blog';
    const logout = sidebar.querySelector('.alo-sidebar-extras button');
    if (logout && !logout.dataset.aloTip) logout.dataset.aloTip = 'Log out';
  }

  /* ── Sidebar toggle + status switch injection ───────────────────────── */

  function injectSidebarToggle() {
    const sidebar = document.querySelector('#sidebar');
    if (!sidebar || sidebar.dataset.aloToggleDone) return;
    sidebar.dataset.aloToggleDone = '1';

    // ── Toggle button (sticky, top-right) ──
    const toggleWrap = document.createElement('div');
    toggleWrap.className = 'alo-sidebar-toggle-wrap';
    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'alo-sidebar-toggle';
    toggleWrap.appendChild(toggleBtn);
    sidebar.prepend(toggleWrap);

    // ── Status switch (nav-row style with custom toggle) ──
    const statusSection = document.createElement('div');
    statusSection.className = 'alo-status-section row';
    statusSection.dataset.aloTip = 'Chat';
    statusSection.innerHTML =
      `<div class="text-center stroke col-3">` +
      `<label class="alo-toggle-wrap">` +
      `<input id="alo-sms-status" type="checkbox" class="alo-toggle-input">` +
      `<span class="alo-toggle-track"></span>` +
      `</label></div>` +
      `<div class="p-0 col-9 alo-status-label">Chat</div>`;

    const sidebarBody = sidebar.querySelector('.sidebar-body.col');
    if (sidebarBody) sidebarBody.before(statusSection);
    else sidebar.appendChild(statusSection);

    const ourSwitch = statusSection.querySelector('#alo-sms-status');
    ourSwitch.addEventListener('change', e => setSmsStatus(e.target.checked));

    // ── Initial state: read synchronously from sidebar span, then confirm via API ──
    const initSpan = sidebar.querySelector('.media-body p span');
    if (initSpan) {
      if (initSpan.classList.contains('online'))  { aloSmsOnline = true;  updateStatusSwitchUI(); }
      if (initSpan.classList.contains('offline')) { aloSmsOnline = false; updateStatusSwitchUI(); }
    }
    probeInitialStatus();
    watchSidebarStatusSpan();

    // ── Restore persisted fold state ──
    const folded = localStorage.getItem('alo-sidebar-folded') === '1';
    sidebar.classList.toggle('alo-folded', folded);
    toggleBtn.innerHTML = folded ? SVG_UNFOLD : SVG_FOLD;
    toggleBtn.title     = folded ? 'Expand sidebar' : 'Fold sidebar';
    if (folded) addTooltipLabels();

    toggleBtn.addEventListener('click', () => {
      const nowFolded = sidebar.classList.toggle('alo-folded');
      toggleBtn.innerHTML = nowFolded ? SVG_UNFOLD : SVG_FOLD;
      toggleBtn.title     = nowFolded ? 'Expand sidebar' : 'Fold sidebar';
      localStorage.setItem('alo-sidebar-folded', nowFolded ? '1' : '0');
      addTooltipLabels();
    });

    addTooltipLabels();
  }

  /* ── Panel resize handle (between customer list and chat panels) ──────── */

  function injectPanelResizeHandle() {
    const frameBox = document.querySelector('.ar_host_chat_frame_box');
    if (!frameBox || frameBox.dataset.aloPanelResizeDone) return;

    const custCol = frameBox.querySelector('.customerlist-main-wrap');
    const chatCol = frameBox.querySelector('.all-convo-main-wrap');
    if (!custCol || !chatCol) return;

    frameBox.dataset.aloPanelResizeDone = '1';

    const handle = document.createElement('div');
    handle.className = 'alo-panel-resize-handle';
    custCol.after(handle);

    // Stored ratio (0–1) of custCol relative to frameBox; null = Bootstrap defaults
    let custRatio = null;

    function applyCustWidth(px) {
      // Use setProperty(..., 'important') so inline !important beats the CSS !important rule
      custCol.style.setProperty('flex',      `0 0 ${px}px`, 'important');
      custCol.style.setProperty('max-width', `${px}px`,     'important');
    }

    // Recompute custCol pixel width when the frame box resizes (sidebar fold/unfold)
    new ResizeObserver(() => {
      if (custRatio === null) return;
      const totalW  = frameBox.offsetWidth;
      const newCust = Math.max(160, Math.round(totalW * custRatio));
      applyCustWidth(newCust);
    }).observe(frameBox);

    handle.addEventListener('mousedown', e => {
      console.log('[ALO] mousedown on handle');
      e.preventDefault();
      const handleW = handle.offsetWidth;
      let dragN = 0;

      document.body.style.userSelect = 'none';
      document.body.style.cursor     = 'col-resize';
      handle.classList.add('alo-dragging');

      function onMove(ev) {
        const totalW   = frameBox.offsetWidth;
        const frameL   = frameBox.getBoundingClientRect().left;
        const mouseX   = ev.clientX - frameL;
        const newCust  = Math.max(160, mouseX);
        console.log('[ALO] onMove mouseX', mouseX, 'newCust', newCust);
        if (++dragN % 5 === 0) {
          const custCS = getComputedStyle(custCol);
          console.log('[ALO-DRAG] mouseX', mouseX, 'newCust', newCust, 'custFlex', custCS.flex, 'custMaxW', custCS.maxWidth, 'custOffW', custCol.offsetWidth);
        }
        custRatio = newCust / totalW;
        applyCustWidth(newCust);
      }

      function onUp() {
        document.body.style.userSelect = '';
        document.body.style.cursor     = '';
        handle.classList.remove('alo-dragging');
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup',   onUp);
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup',   onUp);
    });
  }

  /* ── Chat header overflow: collapse action buttons into ⋮ menu ─────── */

  function setupChatHeaderOverflow() {
    const action = document.querySelector('.ar-chat-head-right-action');
    if (!action || action.dataset.aloHdrOvf) return;
    const ellipsis = action.querySelector('.ellipsis-menu.dropdown');
    if (!ellipsis) return;
    const dropMenu = ellipsis.querySelector('.dropdown-menu');
    if (!dropMenu) return;

    // The host-dp div is the direct flex row containing [title-area | action-buttons].
    // Observing IT gives us the real available width that both must share.
    const hostDp = action.closest('.host-dp') || action.parentElement;
    if (!hostDp) return;

    action.dataset.aloHdrOvf = '1';
    ellipsis.style.cssText += ';flex-shrink:0!important;';

    function candidates() {
      return Array.from(action.children).filter(el => !el.classList.contains('ellipsis-menu'));
    }

    // Measure natural button width ONCE, before any hiding occurs.
    // Deferred one frame so the layout has settled.
    let naturalW = 0;
    requestAnimationFrame(() => {
      naturalW = candidates().reduce((s, el) => s + el.offsetWidth, 0)
               + parseInt(getComputedStyle(action).gap || '0') * candidates().length;
      check();
    });

    let prevNarrow = null;

    function update(narrow) {
      if (narrow === prevNarrow) return;
      prevNarrow = narrow;

      dropMenu.querySelectorAll('.alo-ovf').forEach(el => el.remove());

      candidates().forEach(el => {
        el.style.display = narrow ? 'none' : '';
        if (narrow) {
          const a = document.createElement('a');
          a.className = 'dropdown-item alo-ovf';
          const img = el.querySelector('img');
          a.textContent = img
            ? (img.getAttribute('title') || img.getAttribute('alt') || 'Action')
            : (el.getAttribute('title') || el.textContent.trim() || 'Action');
          a.style.cursor = 'pointer';
          a.addEventListener('click', ev => {
            ev.preventDefault();
            (el.querySelector('button, a, img, [onclick]') || el).click();
          });
          dropMenu.insertBefore(a, dropMenu.firstChild);
        }
      });
    }

    function check() {
      if (!naturalW) return;
      // Title area = all siblings of action within hostDp
      const titleW = Array.from(hostDp.children)
        .filter(el => el !== action)
        .reduce((s, el) => s + el.offsetWidth, 0);
      const available = hostDp.clientWidth - titleW - 12; // 12px buffer
      update(naturalW > available);
    }

    new ResizeObserver(check).observe(hostDp);
    check();
  }

  /* ── Narrow mode: floating customer list toggle ──────────────────── */

  const SVG_CUST_LIST =
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
         fill="none" stroke="currentColor" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none"/>
      <path d="M9 5H7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2V7a2 2 0 0 0 -2 -2h-2"/>
      <rect x="9" y="3" width="6" height="4" rx="2"/>
      <line x1="9" y1="12" x2="15" y2="12"/>
      <line x1="9" y1="16" x2="13" y2="16"/>
    </svg>`;

  /* ── Force layout: inline styles to resist any app CSS/JS ───────── */

  /* ── Chat sidebar toggle: hide/show customer list ─────────────────── */

  function setupChatToggle() {
    const sidebar = document.querySelector('#sidebar .sidebar-body');
    if (!sidebar) return;
    sidebar.querySelectorAll('a').forEach(a => {
      const href = a.getAttribute('href');
      if (!href || !href.endsWith('/chat') || a.dataset.aloChatDone) return;
      a.dataset.aloChatDone = '1';
      a.addEventListener('click', e => {
        if (!isChat()) return;
        e.preventDefault();
        const custWrap = document.querySelector('.customerlist-main-wrap');
        if (!custWrap) return;
        if (window.innerWidth < 700) {
          custWrap.classList.toggle('alo-cust-hidden');
        } else {
          custWrap.classList.toggle('alo-cust-collapsed');
        }
      });
    });
  }

  function forceLayout() {
    // Don't run during panel resize drag
    if (document.querySelector('.alo-panel-resize-handle.alo-dragging')) return;
    const w = window.innerWidth;
    const custWrap = document.querySelector('.customerlist-main-wrap');
    const chatWrap = document.querySelector('.all-convo-main-wrap');
    const sidebar  = document.querySelector('#sidebar');
    const handle   = document.querySelector('.alo-panel-resize-handle');
    const html     = document.documentElement;

    // Debug log (only when crossing breakpoints, every 4th call max)
    if (w < 992) {
      const custStyle = custWrap ? getComputedStyle(custWrap) : null;
      console.log(`[ALO] forceLayout w=${w} narrow=${w < 700} cust-flex=${custStyle?.flex} cust-maxW=${custStyle?.maxWidth} cust-display=${custStyle?.display}`);
    }

    // ── Sidebar: never hide at narrow widths ──
    if (sidebar) {
      sidebar.style.setProperty('margin-left', w <= 768 ? '0' : '', 'important');
    }

    const narrow = w < 700;
    const frameBox = document.querySelector('.ar_host_chat_frame_box');

    // ── Middle range (700–991): clear narrow-mode overrides ──
    //   CSS !important rules handle flex/max-width/display, so we never touch
    //   those here — doing so would strip the resize handle's !important.
    if (!narrow && w < 992) {
      if (custWrap) {
        custWrap.style.position  = '';
        custWrap.style.width     = '';
        custWrap.style.zIndex    = '';
        custWrap.style.boxShadow = '';
        custWrap.style.transform = '';
        custWrap.style.top       = '';
        custWrap.style.bottom    = '';
        custWrap.style.left      = '';
        custWrap.style.minWidth  = '';
      }
      if (chatWrap) {
        chatWrap.style.paddingLeft = '';
      }
      if (handle) {
        handle.style.display     = '';
      }
    }

    // ── Narrow mode (< 700) ──
    if (narrow) {
      if (custWrap) {
        custWrap.style.position  = 'absolute';
        custWrap.style.top       = '0';
        custWrap.style.bottom    = '0';
        custWrap.style.left      = '0';
        custWrap.style.width     = '280px';
        custWrap.style.maxWidth  = '280px';
        custWrap.style.minWidth  = '200px';
        custWrap.style.zIndex    = '10';
      }
      if (chatWrap) {
        chatWrap.style.paddingLeft = '4px';
      }
      if (handle) {
        handle.style.display     = 'none';
      }
    }

    // ── Toggle button injection (narrow only) ──
    if (narrow && custWrap && !document.querySelector('.alo-cust-toggle')) {
      const headAction = document.querySelector('.ar-chat-head-right-action');
      const hostDp = document.querySelector('.host-dp');
      if (hostDp && !hostDp.querySelector('.alo-cust-toggle')) {
        const btn = document.createElement('button');
        btn.className = 'alo-cust-toggle';
        btn.innerHTML = SVG_CUST_LIST;
        btn.title = 'Toggle customer list';
        const titleArea = hostDp.querySelector('.ar-chat-head-left-info');
        if (titleArea) {
          hostDp.insertBefore(btn, titleArea);
        } else {
          hostDp.prepend(btn);
        }
        btn.addEventListener('click', () => {
          custWrap.classList.toggle('alo-cust-hidden');
        });
      }
    }

    // ── Force ChatSectionMsgArea to fill remaining parent height ──
    //   Uses explicit pixel height + flex-basis:auto so the card's height is
    //   respected (instead of relying on percentage / flex-grow, which
    //   breaks when the resolved height isn't "definite" in the browser).
    const msgArea = document.querySelector('.ChatSectionMsgArea');
    if (msgArea && msgArea.parentElement) {
      const parentH = msgArea.parentElement.offsetHeight;
      msgArea.style.setProperty('flex-basis',  'auto',        'important');
      msgArea.style.setProperty('height',      parentH + 'px', 'important');
      msgArea.style.setProperty('min-height',  '0',            'important');
      msgArea.style.setProperty('max-height',  'none',         'important');
      msgArea.style.setProperty('flex-grow',   '0',            'important');
    }

    // ── Force ChatSectionCustList to fill parent width/height (handle resizes
    //     the outer .customerlist-main-wrap, but the inner card may not stretch).
    const custCard = document.querySelector('.ChatSectionCustList');
    const frameH = frameBox?.offsetHeight || 0;
    if (custWrap && !narrow) {
      custWrap.style.setProperty('height',     frameH + 'px', 'important');
      custWrap.style.setProperty('max-height', 'none',        'important');
    }
    if (custCard) {
      custCard.style.setProperty('width',      '100%',        'important');
      custCard.style.setProperty('max-width',  '100%',        'important');
      custCard.style.setProperty('height',     frameH + 'px', 'important');
      custCard.style.setProperty('max-height', 'none',        'important');
    }

    // ── Sync html class and hidden/collapsed state ──
    html.classList.toggle('alo-narrow', narrow);
    if (custWrap && !narrow) custWrap.classList.remove('alo-cust-hidden');
    if (custWrap && narrow)  custWrap.classList.remove('alo-cust-collapsed');
  }

  // Attach ResizeObserver to the frame box once it exists (catches React re-renders)
  if (!window.__aloFrameObs && document.querySelector('.ar_host_chat_frame_box')) {
    window.__aloFrameObs = new ResizeObserver(() => { forceLayout(); });
    window.__aloFrameObs.observe(document.querySelector('.ar_host_chat_frame_box'));
  }

  // Run on resize (throttled)
  let layoutRaf = false;
  window.addEventListener('resize', () => {
    if (layoutRaf) return;
    layoutRaf = true;
    requestAnimationFrame(() => {
      layoutRaf = false;
      forceLayout();
    });
  });

  /* ── MutationObserver ──────────────────────────────────────────────── */

  let rafPending = false;
  new MutationObserver(() => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      const sidebarBody = document.querySelector('#sidebar .sidebar-body.col');
      if (sidebarBody && !sidebarBody.dataset.aloDone) injectSidebarButtons();
      if (!document.querySelector('#sidebar[data-alo-toggle-done]')) injectSidebarToggle();
      else addTooltipLabels();
      if (!document.querySelector('.type_msg[data-alo-resize-done]')) injectResizeHandle();
      if (!document.querySelector('.ar_host_chat_frame_box[data-alo-panel-resize-done]')) injectPanelResizeHandle();
      setupChatHeaderOverflow();
      setupChatToggle();
      forceLayout();
    });
  }).observe(document.body, { childList: true, subtree: true });

  /* ── Boot ──────────────────────────────────────────────────────────── */

  if (document.readyState === 'complete') {
    setTimeout(() => { injectSidebarButtons(); injectSidebarToggle(); injectResizeHandle(); injectPanelResizeHandle(); setupChatHeaderOverflow(); setupChatToggle(); forceLayout(); }, 700);
  } else {
    window.addEventListener('load', () => setTimeout(() => { injectSidebarButtons(); injectSidebarToggle(); injectResizeHandle(); injectPanelResizeHandle(); setupChatHeaderOverflow(); setupChatToggle(); forceLayout(); }, 700));
  }

  /* ── Safety net: re-apply layout every 2s to catch any app re-renders ── */
  setInterval(forceLayout, 2000);

})();
