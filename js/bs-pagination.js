/**
 * Shared Bootstrap 5 pagination renderer used across archives, categories,
 * tags, projects, goodies, page designs, and filtered feeds.
 */
(function () {
  'use strict';

  function pageNumbers(current, total) {
    if (total <= 7) {
      var list = [];
      for (var i = 1; i <= total; i++) list.push(i);
      return list;
    }
    var pages = [1];
    var start = Math.max(2, current - 1);
    var end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push('ellipsis');
    for (var j = start; j <= end; j++) pages.push(j);
    if (end < total - 1) pages.push('ellipsis');
    pages.push(total);
    return pages;
  }

  function makeItem(label, targetPage, opts) {
    var li = document.createElement('li');
    li.className = 'page-item';
    if (opts.active) li.classList.add('active');
    if (opts.disabled) li.classList.add('disabled');
    if (opts.active) li.setAttribute('aria-current', 'page');

    if (opts.disabled || opts.active || opts.ellipsis) {
      var span = document.createElement('span');
      span.className = 'page-link';
      if (opts.disabled) span.setAttribute('aria-disabled', 'true');
      span.innerHTML = label;
      li.appendChild(span);
    } else {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'page-link';
      if (opts.ariaLabel) btn.setAttribute('aria-label', opts.ariaLabel);
      btn.innerHTML = label;
      btn.addEventListener('click', function () {
        opts.onSelect(targetPage);
      });
      li.appendChild(btn);
    }
    return li;
  }

  function render(container, config) {
    if (!container) return;
    var page = Math.max(1, parseInt(config.page, 10) || 1);
    var totalPages = Math.max(0, parseInt(config.totalPages, 10) || 0);
    if (totalPages <= 1) {
      container.replaceChildren();
      container.hidden = true;
      return;
    }

    if (page > totalPages) page = totalPages;
    container.hidden = false;

    var ul = document.createElement('ul');
    ul.className = 'pagination justify-content-center flex-wrap site-pagination';
    if (config.size === 'sm') ul.classList.add('pagination-sm');

    var onSelect = function (nextPage) {
      if (typeof config.onPageChange === 'function') {
        config.onPageChange(nextPage);
      }
    };

    ul.appendChild(makeItem(
      '<i class="fa-solid fa-chevron-left fa-xs me-1" aria-hidden="true"></i>Previous',
      page - 1,
      { disabled: page <= 1, ariaLabel: 'Previous page', onSelect: onSelect }
    ));

    var nums = pageNumbers(page, totalPages);
    for (var i = 0; i < nums.length; i++) {
      var n = nums[i];
      if (n === 'ellipsis') {
        ul.appendChild(makeItem('&hellip;', 0, { disabled: true, ellipsis: true, onSelect: onSelect }));
      } else {
        ul.appendChild(makeItem(String(n), n, {
          active: n === page,
          ariaLabel: 'Page ' + n,
          onSelect: onSelect
        }));
      }
    }

    ul.appendChild(makeItem(
      'Next<i class="fa-solid fa-chevron-right fa-xs ms-1" aria-hidden="true"></i>',
      page + 1,
      { disabled: page >= totalPages, ariaLabel: 'Next page', onSelect: onSelect }
    ));

    if (config.ariaLabel && container.tagName === 'NAV') {
      container.setAttribute('aria-label', config.ariaLabel);
    }

    container.replaceChildren(ul);

    if (config.summaryText) {
      var info = document.createElement('p');
      info.className = 'text-center text-muted small mt-2 mb-0';
      info.textContent = config.summaryText;
      container.appendChild(info);
    }
  }

  window.BSPagination = { render: render, pageNumbers: pageNumbers };
}());
