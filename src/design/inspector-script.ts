export function getFrameInspectorScript(): string {
  return `(function(){
  var commentMode = false;
  var forwardWheel = false;
  var hovered = null;

  function escapeSelectorValue(val) {
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(String(val));
    }
    return String(val).replace(/[^a-zA-Z0-9_-]/g, '\\\\$&');
  }

  var protoGetAttr = typeof Element !== 'undefined' && Element.prototype && Element.prototype.getAttribute;
  var protoQuerySel = typeof Element !== 'undefined' && Element.prototype && Element.prototype.querySelector;
  var protoDocQuerySel = typeof Document !== 'undefined' && Document.prototype && Document.prototype.querySelector;
  var protoQuerySelAll = typeof Element !== 'undefined' && Element.prototype && Element.prototype.querySelectorAll;
  var protoDocQuerySelAll = typeof Document !== 'undefined' && Document.prototype && Document.prototype.querySelectorAll;
  var protoTagNameDesc = typeof Element !== 'undefined' && Element.prototype && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(Element.prototype, 'tagName') : null;
  var protoTagNameGet = protoTagNameDesc && typeof protoTagNameDesc.get === 'function' ? protoTagNameDesc.get : null;
  function getAttr(el, name) {
    if (!el || !protoGetAttr) return null;
    try { return protoGetAttr.call(el, name); } catch (_e) { return null; }
  }
  function getTagName(el) {
    if (!el) return '';
    if (protoTagNameGet) {
      try {
        var tn = protoTagNameGet.call(el);
        return typeof tn === 'string' ? tn.toLowerCase() : '';
      } catch (_e) { /* fallback below */ }
    }
    return typeof el.tagName === 'string' ? el.tagName.toLowerCase() : '';
  }
  function querySel(root, sel) {
    if (!root) return null;
    if (root === document && protoDocQuerySel) {
      try { return protoDocQuerySel.call(root, sel); } catch (_e) { return null; }
    }
    if (!protoQuerySel) return null;
    try { return protoQuerySel.call(root, sel); } catch (_e) { return null; }
  }
  function querySelAll(root, sel) {
    if (!root) return [];
    if (root === document && protoDocQuerySelAll) {
      try { return protoDocQuerySelAll.call(root, sel); } catch (_e) { return []; }
    }
    if (!protoQuerySelAll) return [];
    try { return protoQuerySelAll.call(root, sel); } catch (_e) { return []; }
  }

  function makeBoxStyle(borderColor, bgColor, zIdx) {
    return 'position:fixed;pointer-events:none;z-index:' + zIdx + ';border:2px solid ' + borderColor + ';background:' + bgColor + ';border-radius:6px;display:none;transition:all 80ms ease-out;';
  }

  function makeLabelStyle(bgColor, zIdx) {
    return 'position:fixed;pointer-events:none;z-index:' + zIdx + ';background:' + bgColor + ';color:#ffffff;font:600 11px/1.25 ui-sans-serif,system-ui,sans-serif;padding:3px 8px;border-radius:5px;white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 8px rgba(0,0,0,0.28);display:none;';
  }

  var outlineBox = document.createElement('div');
  outlineBox.style.cssText = makeBoxStyle('#22D3A6', 'rgba(34,211,166,0.10)', 2147483645);
  var outlineLabel = document.createElement('div');
  outlineLabel.style.cssText = makeLabelStyle('#065f4b', 2147483646);

  var selectedBox = document.createElement('div');
  selectedBox.style.cssText = makeBoxStyle('#10B981', 'rgba(16,185,129,0.14)', 2147483643);
  var selectedLabel = document.createElement('div');
  selectedLabel.style.cssText = makeLabelStyle('#047857', 2147483644);

  document.documentElement.appendChild(outlineBox);
  document.documentElement.appendChild(outlineLabel);
  document.documentElement.appendChild(selectedBox);
  document.documentElement.appendChild(selectedLabel);

  var SEMANTIC_TAGS = {
    header: 'Area Header',
    nav: 'Area Navigasi',
    footer: 'Area Footer',
    form: 'Area Form',
    section: 'Area Bagian',
    article: 'Area Kartu',
    aside: 'Area Sidebar',
    table: 'Area Tabel',
    main: 'Area Konten Utama'
  };

  var INTERACTIVE_TAGS = {
    button: 'Tombol',
    a: 'Tautan',
    input: 'Input Form',
    textarea: 'Input Teks',
    select: 'Pilihan Dropdown'
  };

  function isOversizedWrapper(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    return r.width > window.innerWidth * 0.85 && r.height > window.innerHeight * 0.85;
  }

  function looksLikeTopHeaderBar(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    return r.top <= 48 && r.height >= 40 && r.height <= 180 && r.width >= window.innerWidth * 0.55;
  }

  function isStructuralDiv(el) {
    if (getTagName(el) !== 'div') return false;
    if (el.classList && el.classList.contains('vk-screen')) return false;
    if (isOversizedWrapper(el)) return false;
    var r = el.getBoundingClientRect();
    if (r.height < 36 || r.width < 120) return false;
    return (el.children && el.children.length >= 2) || looksLikeTopHeaderBar(el);
  }

  function getAreaLabel(el) {
    var tag = getTagName(el);
    if (!tag) return 'Elemen';
    if (SEMANTIC_TAGS[tag]) return SEMANTIC_TAGS[tag];
    if (INTERACTIVE_TAGS[tag]) return INTERACTIVE_TAGS[tag];
    var role = (getAttr(el, 'role') || '').toLowerCase();
    if (role === 'banner') return 'Area Header';
    if (role === 'navigation') return 'Area Navigasi';
    if (role === 'contentinfo') return 'Area Footer';
    if (role === 'dialog') return 'Area Dialog';
    if (role === 'button') return 'Tombol';
    var cls = (getAttr(el, 'class') || '').toLowerCase();
    if (/header|topbar|navbar|appbar/.test(cls)) return 'Area Header';
    if (/hero|banner/.test(cls)) return 'Area Hero';
    if (/sidebar|drawer/.test(cls)) return 'Area Sidebar';
    if (/footer/.test(cls)) return 'Area Footer';
    if (/card|panel|tile/.test(cls)) return 'Area Kartu';
    if (/toolbar|actions/.test(cls)) return 'Area Tombol Aksi';
    if (/modal|dialog/.test(cls)) return 'Area Dialog';
    if (looksLikeTopHeaderBar(el)) return 'Area Header';
    if (isStructuralDiv(el)) return 'Area Bagian';
    return 'Blok <' + tag + '>';
  }

  function isSemanticContainer(el) {
    var tag = getTagName(el);
    if (!tag) return false;
    if (el.classList && el.classList.contains('vk-screen')) return false;
    if (isOversizedWrapper(el)) return false;
    if (tag === 'main') return false;
    if (SEMANTIC_TAGS[tag]) return true;
    var role = (getAttr(el, 'role') || '').toLowerCase();
    if (role === 'banner' || role === 'navigation' || role === 'contentinfo' || role === 'dialog') return true;
    var cls = (getAttr(el, 'class') || '').toLowerCase();
    if (/header|topbar|navbar|appbar|hero|banner|sidebar|footer|card|panel/.test(cls)) return true;
    return isStructuralDiv(el);
  }

  function findVkEl(target) {
    var el = target;
    while (el && el !== document.body && el !== document.documentElement) {
      if (getAttr(el, 'data-vk-id')) return el;
      el = el.parentElement;
    }
    return null;
  }

  function resolveAreaTarget(target) {
    var rawEl = findVkEl(target);
    if (!rawEl) return null;
    var rawTag = getTagName(rawEl);
    if (INTERACTIVE_TAGS[rawTag] || (getAttr(rawEl, 'role') || '').toLowerCase() === 'button') {
      return rawEl;
    }
    var cur = rawEl;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      var curTag = getTagName(cur);
      if (
        getAttr(cur, 'data-vk-id') &&
        (INTERACTIVE_TAGS[curTag] ||
          (getAttr(cur, 'role') || '').toLowerCase() === 'button' ||
          isSemanticContainer(cur))
      ) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return rawEl;
  }

  function extractSnippet(el) {
    if (!el) return '';
    var aria = getAttr(el, 'aria-label');
    if (aria) return String(aria).trim().slice(0, 80);
    return (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
  }

  function collectAncestors(startEl) {
    var list = [];
    var seen = {};
    var cur = startEl;
    while (cur && cur !== document.body && cur !== document.documentElement && list.length < 8) {
      var id = getAttr(cur, 'data-vk-id');
      if (id && !seen[id]) {
        var tag = getTagName(cur);
        var keep = cur === startEl || isSemanticContainer(cur) || Boolean(INTERACTIVE_TAGS[tag]);
        if (keep) {
          seen[id] = true;
          var r = cur.getBoundingClientRect();
          list.push({
            vk_id: id,
            tag: tag,
            area_label: getAreaLabel(cur),
            text: extractSnippet(cur),
            rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
          });
        }
      }
      cur = cur.parentElement;
    }
    return list;
  }

  function paintBox(boxEl, labelEl, targetEl) {
    if (!targetEl) {
      boxEl.style.display = 'none';
      labelEl.style.display = 'none';
      return;
    }
    var r = targetEl.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) {
      boxEl.style.display = 'none';
      labelEl.style.display = 'none';
      return;
    }
    boxEl.style.display = 'block';
    boxEl.style.left = Math.round(r.left) + 'px';
    boxEl.style.top = Math.round(r.top) + 'px';
    boxEl.style.width = Math.round(r.width) + 'px';
    boxEl.style.height = Math.round(r.height) + 'px';

    var labelText = getAreaLabel(targetEl);
    var snippet = extractSnippet(targetEl);
    if (INTERACTIVE_TAGS[getTagName(targetEl)] && snippet) {
      labelText = labelText + ': ' + snippet.slice(0, 28);
    }
    labelEl.textContent = labelText;
    labelEl.style.display = 'block';
    var labelTop = r.top >= 26 ? Math.round(r.top - 24) : Math.round(r.top + 4);
    var labelLeft = Math.max(4, Math.min(Math.round(r.left), Math.max(4, window.innerWidth - 220)));
    labelEl.style.left = labelLeft + 'px';
    labelEl.style.top = labelTop + 'px';
  }

  function makeDummyValue(field) {
    var type = (getAttr(field, 'type') || getTagName(field) || 'text').toLowerCase();
    var hint = ((getAttr(field, 'name') || '') + ' ' + (getAttr(field, 'placeholder') || '')).toLowerCase();
    if (type === 'password') return '••••••••';
    if (type === 'email' || /email|surel/.test(hint)) return 'admin@contoh.id';
    if (type === 'tel' || /hp|telp|phone|wa/.test(hint)) return '081234567890';
    if (type === 'number' || /stok|qty|jumlah|harga|total/.test(hint)) return '25';
    if (type === 'date') return '2026-11-20';
    if (type === 'search' || /cari|search/.test(hint)) return 'Barang Unggulan';
    return 'Contoh Data Uji';
  }

  function collectDummyFormData(triggerEl, actionKind) {
    var form = triggerEl.closest ? triggerEl.closest('form') : null;
    if (!form && actionKind !== 'submit') return [];
    var scope = form || (getTagName(triggerEl) === 'form' ? triggerEl : null) || (triggerEl.closest ? triggerEl.closest('section, article, main, div') : null);
    if (!scope) return [];
    var fields = querySelAll(scope, 'input, select, textarea');
    var entries = [];
    for (var i = 0; i < fields.length && entries.length < 8; i++) {
      var f = fields[i];
      var t = (getAttr(f, 'type') || '').toLowerCase();
      if (t === 'hidden' || t === 'submit' || t === 'button' || t === 'reset' || t === 'image') continue;
      var val = '';
      if (t === 'file') {
        val = (f.files && f.files.length > 0 && f.files[0].name) ? f.files[0].name : 'contoh-berkas.pdf';
      } else if (t === 'checkbox' || t === 'radio') {
        val = f.checked ? 'Dipilih' : 'Tidak dipilih';
      } else if (getTagName(f) === 'select') {
        var opt = f.options && f.selectedIndex >= 0 ? f.options[f.selectedIndex] : null;
        val = opt ? (opt.text || opt.value || 'Pilihan 1') : 'Pilihan 1';
      } else {
        val = (f.value || '').trim();
        if (!val) {
          val = makeDummyValue(f);
          if (t !== 'password') {
            try {
              f.value = val;
            } catch (_e) {
              // Ignore read-only or browser-restricted input value assignments
            }
          }
        } else if (t === 'password') {
          val = '••••••••';
        }
      }
      var lbl = getAttr(f, 'aria-label') || getAttr(f, 'placeholder') || getAttr(f, 'name') || ('Field #' + (i + 1));
      var idAttr = getAttr(f, 'id');
      if (idAttr) {
        var labelEl = querySel(scope, 'label[for="' + escapeSelectorValue(idAttr) + '"]');
        if (labelEl && labelEl.textContent) {
          lbl = labelEl.textContent.replace(/\\s+/g, ' ').trim();
        }
      }
      entries.push({ label: String(lbl).slice(0, 60), value: String(val).slice(0, 120) });
    }
    return entries;
  }

  function resolveInteractiveTrigger(target) {
    if (!target || !target.closest) return null;
    return target.closest('a, button, input[type="submit"], input[type="button"], [role="button"]');
  }

  function dispatchDummyAction(triggerEl, forcedKind) {
    var vkEl = findVkEl(triggerEl) || triggerEl;
    var tag = getTagName(triggerEl);
    var form = triggerEl.closest ? triggerEl.closest('form') : null;
    var kind = forcedKind || (tag === 'a' ? 'link' : (form && (tag === 'form' || (getAttr(triggerEl, 'type') || 'submit').toLowerCase() === 'submit') ? 'submit' : 'button'));
    var rawAttr = (getAttr(triggerEl, 'data-vk-target') || getAttr(triggerEl, 'data-link')) || (form ? (getAttr(form, 'data-vk-target') || getAttr(form, 'data-link')) : null);
    var rawTarget = rawAttr ? (String(rawAttr).trim().slice(0, 160) || null) : null;
    var snippetLabel = extractSnippet(triggerEl).trim();
    var attrVal = (getAttr(triggerEl, 'value') || '').trim();
    var label = snippetLabel || attrVal || (kind === 'submit' ? 'Kirim Form' : 'Tombol UI');
    var r = triggerEl.getBoundingClientRect();
    window.parent.postMessage({
      type: 'vk-action',
      kind: kind,
      label: label.slice(0, 120),
      target: rawTarget,
      vk_id: (getAttr(vkEl, 'data-vk-id')) || 'v1',
      tag: tag,
      rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
      dummyData: collectDummyFormData(triggerEl, kind)
    }, '*');
  }

  window.addEventListener('message', function(ev) {
    if (ev.source !== window.parent) return;
    if (!ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'vk-set-mode') {
      commentMode = Boolean(ev.data.enabled);
      if (typeof ev.data.forwardWheel === 'boolean') {
        forwardWheel = ev.data.forwardWheel;
      }
      document.body.style.cursor = commentMode ? 'crosshair' : '';
      if (!commentMode) {
        paintBox(outlineBox, outlineLabel, null);
        paintBox(selectedBox, selectedLabel, null);
        hovered = null;
      }
    } else if (ev.data.type === 'vk-clear-selection') {
      paintBox(selectedBox, selectedLabel, null);
    } else if (ev.data.type === 'vk-highlight-target' && typeof ev.data.vk_id === 'string') {
      var targetNode = querySel(document.documentElement || document, '[data-vk-id="' + escapeSelectorValue(ev.data.vk_id) + '"]');
      paintBox(selectedBox, selectedLabel, targetNode);
    }
  });

  function closeOpenTargetModal() {
    var closed = false;
    var openModals = querySelAll(document, '.vk-modal[data-open="true"]');
    for (var i = 0; i < openModals.length; i += 1) {
      openModals[i].removeAttribute('data-open');
      closed = true;
    }
    var hash = window.location && window.location.hash ? window.location.hash.slice(1) : '';
    if (hash) {
      var modalEl = document.getElementById(hash);
      if (modalEl && modalEl.classList && modalEl.classList.contains('vk-modal')) {
        closed = true;
        try {
          window.location.hash = 'vk-close';
        } catch (_e) {
          // Ignore restricted hash updates in opaque frames
        }
      }
    }
    return closed;
  }

  function handleInPageModalHashLink(trigger) {
    if (getTagName(trigger) !== 'a') return false;
    var href = (getAttr(trigger, 'href') || '').trim();
    if (!href || href.charAt(0) !== '#') return false;
    var id = href.slice(1);
    if (id === 'vk-close' || id === '' || trigger.closest && trigger.closest('.vk-modal')) {
      closeOpenTargetModal();
      return true;
    }
    var targetEl = document.getElementById(id);
    if (targetEl && targetEl.classList && targetEl.classList.contains('vk-modal')) {
      closeOpenTargetModal();
      targetEl.setAttribute('data-open', 'true');
      return true;
    }
    return false;
  }

  window.addEventListener('keydown', function(ev) {
    if (ev.key === 'Escape' && !commentMode) {
      if (closeOpenDropdowns(null)) {
        ev.preventDefault();
        return;
      }
      if (closeOpenTargetModal()) {
        ev.preventDefault();
        return;
      }
    }
    if (!forwardWheel) return;
    var activeEl = document.activeElement;
    var editing = isEditableFormControl(activeEl) || (activeEl && activeEl.isContentEditable);
    if (ev.key === 'Escape' || (!editing && (ev.code === 'Space' || ev.key === 'v' || ev.key === 'V' || ev.key === 'c' || ev.key === 'C' || ev.key === 'p' || ev.key === 'P' || (ev.shiftKey && (ev.code === 'Digit1' || ev.code === 'Digit2' || ev.key === '!' || ev.key === '@'))))) {
      window.parent.postMessage({
        type: 'vk-keydown',
        key: String(ev.key || ''),
        code: String(ev.code || ''),
        shiftKey: Boolean(ev.shiftKey),
        ctrlKey: Boolean(ev.ctrlKey),
        metaKey: Boolean(ev.metaKey),
        altKey: Boolean(ev.altKey)
      }, '*');
    }
  }, true);

  window.addEventListener('wheel', function(ev) {
    if (!forwardWheel) return;
    ev.preventDefault();
    window.parent.postMessage({
      type: 'vk-wheel',
      deltaX: ev.deltaX || 0,
      deltaY: ev.deltaY || 0,
      deltaMode: ev.deltaMode || 0,
      shiftKey: Boolean(ev.shiftKey),
      ctrlKey: Boolean(ev.ctrlKey),
      metaKey: Boolean(ev.metaKey),
      clientX: ev.clientX || 0,
      clientY: ev.clientY || 0
    }, '*');
  }, { passive: false, capture: true });

  var panCandidate = null;
  var panActive = false;
  var suppressNextClick = false;
  var DRAG_PAN_THRESHOLD_PX = 5;

  function isEditableFormControl(el) {
    var t = getTagName(el);
    if (!t) return false;
    return t === 'input' || t === 'textarea' || t === 'select' || t === 'option';
  }

  function finishIframePan(shouldResetSuppress) {
    if (panActive) {
      window.parent.postMessage({ type: 'vk-pan-end' }, '*');
      if (shouldResetSuppress) {
        setTimeout(function() { suppressNextClick = false; }, 0);
      }
    }
    panCandidate = null;
    panActive = false;
    document.body.style.cursor = commentMode ? 'crosshair' : '';
  }

  document.addEventListener('mousedown', function(ev) {
    if (!forwardWheel) return;
    if (ev.button !== 0) return;
    if (!commentMode && isEditableFormControl(ev.target)) return;
    panActive = false;
    suppressNextClick = false;
    panCandidate = {
      startX: ev.clientX || 0,
      startY: ev.clientY || 0,
      startScreenX: ev.screenX || 0,
      startScreenY: ev.screenY || 0
    };
  }, true);

  document.addEventListener('mousemove', function(ev) {
    if (forwardWheel && panCandidate) {
      if ((ev.buttons & 1) === 0) {
        finishIframePan(true);
      } else {
        var cx = ev.clientX || 0;
        var cy = ev.clientY || 0;
        var sx = ev.screenX || 0;
        var sy = ev.screenY || 0;
        if (!panActive) {
          var dist = Math.hypot(cx - panCandidate.startX, cy - panCandidate.startY);
          if (dist > DRAG_PAN_THRESHOLD_PX) {
            panActive = true;
            suppressNextClick = true;
            paintBox(outlineBox, outlineLabel, null);
            document.body.style.cursor = 'grabbing';
            window.parent.postMessage({
              type: 'vk-pan-start',
              clientX: panCandidate.startX,
              clientY: panCandidate.startY,
              screenX: panCandidate.startScreenX,
              screenY: panCandidate.startScreenY
            }, '*');
            window.parent.postMessage({
              type: 'vk-pan-move',
              clientX: cx,
              clientY: cy,
              screenX: sx,
              screenY: sy
            }, '*');
          }
          return;
        }
        window.parent.postMessage({
          type: 'vk-pan-move',
          clientX: cx,
          clientY: cy,
          screenX: sx,
          screenY: sy
        }, '*');
        return;
      }
    }

    if (!commentMode) {
      paintBox(outlineBox, outlineLabel, null);
      return;
    }
    var areaEl = resolveAreaTarget(ev.target);
    hovered = areaEl;
    paintBox(outlineBox, outlineLabel, areaEl);
  }, true);

  window.addEventListener('mouseup', function() {
    if (panCandidate || panActive) {
      finishIframePan(true);
    }
  }, true);

  window.addEventListener('blur', function() {
    suppressNextClick = false;
    finishIframePan(false);
  });

  document.addEventListener('mouseleave', function() {
    paintBox(outlineBox, outlineLabel, null);
  });

  document.addEventListener('submit', function(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    if (commentMode) return;
    var form = ev.target;
    if (form && getTagName(form) === 'form') {
      var submitBtn = querySel(form, 'button[type="submit"], button:not([type]), input[type="submit"]');
      dispatchDummyAction(submitBtn || form, 'submit');
    }
  }, true);

  document.addEventListener('auxclick', function(ev) {
    var trigger = resolveInteractiveTrigger(ev.target);
    if (trigger) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);

  function closeOpenDropdowns(exceptEl) {
    var closed = false;
    var openDds = querySelAll(document, '.vk-dropdown[open]');
    for (var i = 0; i < openDds.length; i += 1) {
      if (exceptEl && openDds[i] === exceptEl) continue;
      openDds[i].removeAttribute('open');
      closed = true;
    }
    return closed;
  }

  document.addEventListener('click', function(ev) {
    if (suppressNextClick) {
      suppressNextClick = false;
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }

    if (!commentMode && ev.target && typeof ev.target.closest === 'function') {
      var ddOption = ev.target.closest('.vk-dropdown-option');
      if (ddOption) {
        ev.preventDefault();
        ev.stopPropagation();
        var ddOwner = ddOption.closest('.vk-dropdown');
        if (ddOwner) {
          var optVal = getAttr(ddOption, 'data-value') || '';
          var labelEl = querySel(ddOption, '.vk-dropdown-option-label');
          var labelTextVal = ((labelEl ? labelEl.textContent : ddOption.textContent) || '').trim();
          var valEl = querySel(ddOwner, '.vk-dropdown-value');
          if (valEl && labelTextVal) valEl.textContent = labelTextVal;
          if (optVal) ddOwner.setAttribute('data-value', optVal);
          var allOpts = querySelAll(ddOwner, '.vk-dropdown-option');
          for (var oi = 0; oi < allOpts.length; oi += 1) {
            allOpts[oi].setAttribute('aria-selected', allOpts[oi] === ddOption ? 'true' : 'false');
          }
          ddOwner.removeAttribute('open');
        }
        return;
      }
      var ddTrigger = ev.target.closest('.vk-dropdown-trigger');
      if (ddTrigger) {
        closeOpenDropdowns(ddTrigger.closest('.vk-dropdown'));
        return;
      }
      if (!ev.target.closest('.vk-dropdown')) {
        closeOpenDropdowns(null);
      }
    }

    var trigger = resolveInteractiveTrigger(ev.target);
    if (!commentMode && trigger && handleInPageModalHashLink(trigger)) {
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    if (trigger) {
      ev.preventDefault();
    }

    if (!commentMode) {
      if (trigger) {
        ev.stopPropagation();
        if (trigger.classList) {
          trigger.classList.add('vk-btn-pressed');
          setTimeout(function() {
            if (trigger.classList) trigger.classList.remove('vk-btn-pressed');
          }, 160);
        }
        dispatchDummyAction(trigger);
      } else {
        window.parent.postMessage({ type: 'vk-frame-click' }, '*');
      }
      return;
    }

    ev.preventDefault();
    ev.stopPropagation();
    var el = resolveAreaTarget(ev.target) || hovered;
    if (!el) return;
    paintBox(selectedBox, selectedLabel, el);
    var r = el.getBoundingClientRect();
    window.parent.postMessage({
      type: 'vk-select',
      vk_id: getAttr(el, 'data-vk-id'),
      tag: getTagName(el),
      area_label: getAreaLabel(el),
      text: extractSnippet(el),
      rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
      ancestors: collectAncestors(el)
    }, '*');
  }, true);
})();`;
}
