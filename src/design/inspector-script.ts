export function getFrameInspectorScript(): string {
  return `(function(){
  var commentMode = false;
  var prototypeMode = false;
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
  var protoClosest = typeof Element !== 'undefined' && Element.prototype && Element.prototype.closest;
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
    return 'position:fixed;pointer-events:none;z-index:' + zIdx + ';background:' + bgColor + ';color:#ffffff;font:600 11px/1.25 ui-sans-serif,system-ui,sans-serif;padding:3px 8px;border-radius:5px;white-space:nowrap;max-width:300px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 8px rgba(0,0,0,0.28);display:none;';
  }

  var outlineBox = document.createElement('div');
  outlineBox.style.cssText = makeBoxStyle('#22D3A6', 'rgba(34,211,166,0.10)', 2147483645);
  var outlineLabel = document.createElement('div');
  outlineLabel.style.cssText = makeLabelStyle('#065f4b', 2147483646);

  document.documentElement.appendChild(outlineBox);
  document.documentElement.appendChild(outlineLabel);

  var selectedVkIds = [];
  var selectedOverlays = [];

  function ensureSelectedOverlay(index) {
    while (selectedOverlays.length <= index) {
      var box = document.createElement('div');
      box.style.cssText = makeBoxStyle('#10B981', 'rgba(16,185,129,0.14)', 2147483643);
      var label = document.createElement('div');
      label.style.cssText = makeLabelStyle('#047857', 2147483644);
      document.documentElement.appendChild(box);
      document.documentElement.appendChild(label);
      selectedOverlays.push({ box: box, label: label });
    }
    return selectedOverlays[index];
  }

  function hideAllSelectedOverlays() {
    for (var i = 0; i < selectedOverlays.length; i += 1) {
      selectedOverlays[i].box.style.display = 'none';
      selectedOverlays[i].label.style.display = 'none';
    }
  }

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

  var FONT_LEAF_TAGS = {
    h1: 'Area Font: Judul (H1)',
    h2: 'Area Font: Subjudul (H2)',
    h3: 'Area Font: Subjudul (H3)',
    h4: 'Area Font: Subjudul (H4)',
    h5: 'Area Font: Subjudul (H5)',
    h6: 'Area Font: Subjudul (H6)',
    p: 'Area Font: Paragraf',
    label: 'Area Font: Label',
    small: 'Area Font: Keterangan',
    strong: 'Area Font: Teks Tebal',
    em: 'Area Font: Teks Miring',
    code: 'Area Font: Kode',
    blockquote: 'Area Font: Kutipan'
  };

  var SVG_INNER_TAGS = {
    path: true,
    circle: true,
    rect: true,
    line: true,
    polyline: true,
    polygon: true,
    g: true,
    defs: true,
    lineargradient: true,
    stop: true,
    title: true,
    use: true
  };

  var GRANULAR_LEAF_TAGS = {
    svg: 'Area Ikon SVG',
    img: 'Area Gambar',
    thead: 'Area Header Tabel',
    tbody: 'Area Isi Tabel',
    tr: 'Area Baris Tabel',
    th: 'Area Kolom Tabel',
    td: 'Area Sel Tabel',
    li: 'Area Item Daftar',
    badge: 'Area Badge / Status'
  };

  var BADGE_CLASS_RE = /\\b(?:vk-badge|vk-chip|badge|pill|chip|status-tag)\\b|(?:^|[-_\\s])(badge|chip|pill)(?:$|[-_\\s])/;
  var ICON_WRAP_CLASS_RE = /\\b(?:vk-icon|icon-wrap|svg-wrap|avatar)\\b|(?:^|[-_\\s])(icon|logo)(?:$|[-_\\s])/;

  function isBadgeEl(el) {
    var tag = getTagName(el);
    if (tag === 'badge') return true;
    if (tag !== 'span' && tag !== 'div') return false;
    var cls = (getAttr(el, 'class') || '').toLowerCase();
    return BADGE_CLASS_RE.test(cls);
  }

  function isGranularTextSpan(el) {
    if (getTagName(el) !== 'span') return false;
    if (isBadgeEl(el)) return true;
    var nested = querySel(el, 'div, section, article, header, footer, nav, form, table, ul, ol, button, a, input, select, textarea');
    if (nested) return false;
    return extractSnippet(el).length > 0;
  }

  function findClosestSvgWithVkId(el) {
    var cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (getTagName(cur) === 'svg' && getAttr(cur, 'data-vk-id')) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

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
    if (isBadgeEl(el)) return 'Area Badge / Status';
    if (SEMANTIC_TAGS[tag]) return SEMANTIC_TAGS[tag];
    if (INTERACTIVE_TAGS[tag]) return INTERACTIVE_TAGS[tag];
    if (FONT_LEAF_TAGS[tag]) return FONT_LEAF_TAGS[tag];
    if (GRANULAR_LEAF_TAGS[tag]) return GRANULAR_LEAF_TAGS[tag];
    if (tag === 'span') return 'Area Font: Teks';
    var role = (getAttr(el, 'role') || '').toLowerCase();
    if (role === 'banner') return 'Area Header';
    if (role === 'navigation') return 'Area Navigasi';
    if (role === 'contentinfo') return 'Area Footer';
    if (role === 'dialog') return 'Area Dialog';
    if (role === 'button') return 'Tombol';
    var cls = (getAttr(el, 'class') || '').toLowerCase();
    if ((tag === 'span' || tag === 'div') && ICON_WRAP_CLASS_RE.test(cls)) return 'Area Wadah Ikon';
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
    var directTag = getTagName(target);
    if (directTag === 'svg' || SVG_INNER_TAGS[directTag]) {
      var directSvg = findClosestSvgWithVkId(target);
      if (directSvg) return directSvg;
    }

    var rawEl = findVkEl(target);
    if (!rawEl) return null;
    var rawTag = getTagName(rawEl);
    if (rawTag === 'svg' || SVG_INNER_TAGS[rawTag]) {
      var svgEl = findClosestSvgWithVkId(rawEl);
      if (svgEl) return svgEl;
    }
    if (FONT_LEAF_TAGS[rawTag] || GRANULAR_LEAF_TAGS[rawTag] || isGranularTextSpan(rawEl)) {
      return rawEl;
    }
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
    while (cur && cur !== document.body && cur !== document.documentElement && list.length < 10) {
      var id = getAttr(cur, 'data-vk-id');
      if (id && !seen[id]) {
        var tag = getTagName(cur);
        var keep =
          cur === startEl ||
          tag === 'svg' ||
          Boolean(FONT_LEAF_TAGS[tag]) ||
          Boolean(GRANULAR_LEAF_TAGS[tag]) ||
          isGranularTextSpan(cur) ||
          isSemanticContainer(cur) ||
          Boolean(INTERACTIVE_TAGS[tag]) ||
          (getAttr(cur, 'role') || '').toLowerCase() === 'button';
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

  function setOutlineTheme(mode) {
    if (mode === 'prototype') {
      outlineBox.style.borderColor = '#3B82F6';
      outlineBox.style.background = 'rgba(59,130,246,0.10)';
      outlineLabel.style.background = '#1D4ED8';
    } else {
      outlineBox.style.borderColor = '#22D3A6';
      outlineBox.style.background = 'rgba(34,211,166,0.10)';
      outlineLabel.style.background = '#065f4b';
    }
  }

  function paintBox(boxEl, labelEl, targetEl, customLabelText) {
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

    var labelText = customLabelText || getAreaLabel(targetEl);
    if (!customLabelText) {
      var tag = getTagName(targetEl);
      var snippet = extractSnippet(targetEl);
      if ((INTERACTIVE_TAGS[tag] || FONT_LEAF_TAGS[tag] || GRANULAR_LEAF_TAGS[tag] || tag === 'span') && snippet) {
        labelText = labelText + ': ' + snippet.slice(0, 28);
      }
    }
    labelEl.textContent = labelText;
    labelEl.style.display = 'block';
    var labelTop = r.top >= 26 ? Math.round(r.top - 24) : Math.round(r.top + 4);
    var labelLeft = Math.max(4, Math.min(Math.round(r.left), Math.max(4, window.innerWidth - 260)));
    labelEl.style.left = labelLeft + 'px';
    labelEl.style.top = labelTop + 'px';
  }

  function buildTargetDisplayLabel(targetEl, indexPrefix) {
    var labelText = getAreaLabel(targetEl);
    var tag = getTagName(targetEl);
    var snippet = extractSnippet(targetEl);
    if ((INTERACTIVE_TAGS[tag] || FONT_LEAF_TAGS[tag] || GRANULAR_LEAF_TAGS[tag] || tag === 'span') && snippet) {
      labelText = labelText + ': ' + snippet.slice(0, 28);
    }
    return indexPrefix ? indexPrefix + labelText : labelText;
  }

  function paintSelectedTargets(vkIds) {
    var nextIds = [];
    var seen = {};
    if (Array.isArray(vkIds)) {
      for (var i = 0; i < vkIds.length; i += 1) {
        var id = typeof vkIds[i] === 'string' ? vkIds[i].trim() : '';
        if (id && !seen[id]) {
          seen[id] = true;
          nextIds.push(id);
        }
      }
    }
    selectedVkIds = nextIds;
    hideAllSelectedOverlays();
    if (nextIds.length === 0) return;
    var root = document.documentElement || document;
    var isMulti = nextIds.length > 1;
    for (var j = 0; j < nextIds.length; j += 1) {
      var targetNode = querySel(root, '[data-vk-id="' + escapeSelectorValue(nextIds[j]) + '"]');
      var pair = ensureSelectedOverlay(j);
      if (!targetNode) {
        pair.box.style.display = 'none';
        pair.label.style.display = 'none';
        continue;
      }
      var customLbl = isMulti ? buildTargetDisplayLabel(targetNode, '#' + (j + 1) + ' ') : null;
      paintBox(pair.box, pair.label, targetNode, customLbl);
    }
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

  function readTriggerTarget(el) {
    if (!el) return null;
    var candidates = [
      getAttr(el, 'data-vk-target'),
      getAttr(el, 'data-link'),
      getAttr(el, 'data-target'),
      getAttr(el, 'data-href'),
      getAttr(el, 'data-page')
    ];
    for (var i = 0; i < candidates.length; i += 1) {
      var c = candidates[i] ? String(candidates[i]).trim() : '';
      if (c && c !== '#') return c.slice(0, 160);
    }
    var modalAttr = (getAttr(el, 'data-vk-modal') || '').trim();
    if (modalAttr && modalAttr !== '#') {
      return (modalAttr.charAt(0) === '#' || modalAttr.charAt(0) === '/' ? modalAttr : '#' + modalAttr).slice(0, 160);
    }
    var hrefVal = (getAttr(el, 'href') || '').trim();
    if (hrefVal && hrefVal !== '#') {
      return hrefVal.slice(0, 160);
    }
    return null;
  }

  function safeClosest(el, sel) {
    if (!el || !protoClosest) return null;
    try { return protoClosest.call(el, sel); } catch (_e) { return null; }
  }
  function resolveInteractiveTrigger(target) {
    if (!target) return null;
    return safeClosest(target, 'a, button, input[type="submit"], input[type="button"], [role="button"], .vk-modal-backdrop');
  }

  function dispatchDummyAction(triggerEl, forcedKind) {
    var vkEl = findVkEl(triggerEl) || triggerEl;
    var tag = getTagName(triggerEl);
    var form = safeClosest(triggerEl, 'form');
    var kind = forcedKind || (tag === 'a' ? 'link' : (form && (tag === 'form' || (getAttr(triggerEl, 'type') || 'submit').toLowerCase() === 'submit') ? 'submit' : 'button'));
    var rawAttr = readTriggerTarget(triggerEl) || (form ? readTriggerTarget(form) : null);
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

  function getPatternStyleEl() {
    return typeof document.getElementById === 'function'
      ? document.getElementById('vk-pattern')
      : querySel(document.documentElement || document, '#vk-pattern');
  }

  var patternStyleEl = getPatternStyleEl();
  var initialPatternCss = patternStyleEl ? (patternStyleEl.textContent || '') : '';
  var initialPatternId = document.body && typeof document.body.getAttribute === 'function'
    ? document.body.getAttribute('data-vk-pattern')
    : null;
  var initialPatternTone = document.body && typeof document.body.getAttribute === 'function'
    ? document.body.getAttribute('data-vk-pattern-tone')
    : null;

  window.addEventListener('message', function(ev) {
    if (ev.source !== window.parent) return;
    if (!ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'vk-set-mode') {
      commentMode = Boolean(ev.data.enabled);
      prototypeMode = Boolean(ev.data.prototypeMode);
      if (typeof ev.data.forwardWheel === 'boolean') {
        forwardWheel = ev.data.forwardWheel;
      }
      if (document.body && document.body.style) {
        document.body.style.cursor = commentMode ? 'crosshair' : '';
        document.body.style.userSelect = commentMode ? 'none' : '';
        document.body.style.webkitUserSelect = commentMode ? 'none' : '';
        document.body.style.webkitTouchCallout = commentMode ? 'none' : '';
      }
      setOutlineTheme(commentMode ? 'comment' : 'prototype');
      if (!commentMode) {
        clearLongPressTimer();
        longPressTriggered = false;
        paintBox(outlineBox, outlineLabel, null);
        selectedVkIds = [];
        hideAllSelectedOverlays();
        hovered = null;
      }
    } else if (ev.data.type === 'vk-clear-selection') {
      paintSelectedTargets([]);
    } else if (ev.data.type === 'vk-highlight-target' && typeof ev.data.vk_id === 'string') {
      paintSelectedTargets([ev.data.vk_id]);
    } else if (ev.data.type === 'vk-highlight-targets' && Array.isArray(ev.data.vk_ids)) {
      paintSelectedTargets(ev.data.vk_ids);
    } else if (ev.data.type === 'vk-pan-reset') {
      var wasPanActive = panActive;
      panCandidate = null;
      touchPanCandidate = null;
      panActive = false;
      if (suppressClickResetTimer === null || wasPanActive) {
        suppressNextClick = false;
      }
      document.body.style.cursor = commentMode ? 'crosshair' : '';
    } else if (ev.data.type === 'vk-preview-pattern') {
      if (!patternStyleEl) {
        patternStyleEl = getPatternStyleEl();
      }
      if (ev.data.reset) {
        if (patternStyleEl) {
          patternStyleEl.textContent = initialPatternCss;
        }
        if (document.body) {
          if (initialPatternId) {
            document.body.setAttribute('data-vk-pattern', initialPatternId);
          } else {
            document.body.removeAttribute('data-vk-pattern');
          }
          if (initialPatternTone) {
            document.body.setAttribute('data-vk-pattern-tone', initialPatternTone);
          } else {
            document.body.removeAttribute('data-vk-pattern-tone');
          }
        }
      } else {
        if (patternStyleEl && typeof ev.data.css === 'string') {
          patternStyleEl.textContent = ev.data.css;
        }
        if (document.body) {
          var nextPatId = typeof ev.data.patternId === 'string' ? ev.data.patternId : 'none';
          var nextTone = ev.data.tone === 'colored' ? 'colored' : 'neutral';
          if (nextPatId && nextPatId !== 'none') {
            document.body.setAttribute('data-vk-pattern', nextPatId);
            document.body.setAttribute('data-vk-pattern-tone', nextTone);
          } else {
            document.body.removeAttribute('data-vk-pattern');
            document.body.removeAttribute('data-vk-pattern-tone');
          }
        }
      }
    }
  });

  function isModalContainerEl(el) {
    if (!el) return false;
    if (el.classList && (el.classList.contains('vk-modal') || el.classList.contains('vk-confirm'))) {
      return true;
    }
    return (getAttr(el, 'role') || '').toLowerCase() === 'dialog';
  }

  function closeOpenTargetModal() {
    var closed = false;
    var root = document.documentElement || document;
    var openLightboxes = querySelAll(root, '[data-vk-lightbox]:not([hidden])');
    for (var lb = 0; lb < openLightboxes.length; lb += 1) {
      var box = openLightboxes[lb];
      var closeTrigger = querySel(box, '[data-vk-lightbox-close], button[aria-label*="Tutup" i], button[aria-label*="Close" i]');
      if (closeTrigger && typeof closeTrigger.click === 'function') {
        closeTrigger.click();
      } else {
        box.hidden = true;
        if (box.style) box.style.display = 'none';
      }
      closed = true;
    }
    var openModals = querySelAll(root, '.vk-modal[data-open="true"], .vk-confirm[data-open="true"]');
    for (var i = 0; i < openModals.length; i += 1) {
      openModals[i].removeAttribute('data-open');
      closed = true;
    }
    var hash = window.location && window.location.hash ? window.location.hash.slice(1) : '';
    if (hash) {
      var modalEl = document.getElementById(hash);
      if (isModalContainerEl(modalEl)) {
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
    if (!trigger) return false;
    if (trigger.classList && trigger.classList.contains('vk-modal-backdrop')) {
      closeOpenTargetModal();
      return true;
    }
    var insideModal = trigger.closest ? trigger.closest('.vk-modal, .vk-confirm') : null;
    var rawTarget = readTriggerTarget(trigger) || (getAttr(trigger, 'href') || '').trim();
    if (rawTarget && rawTarget.charAt(0) === '#') {
      var id = rawTarget.slice(1);
      if (id === 'vk-close' || id === '') {
        if (insideModal || id === 'vk-close') {
          closeOpenTargetModal();
          return true;
        }
        return false;
      }
      var targetEl = document.getElementById(id);
      if (isModalContainerEl(targetEl)) {
        closeOpenTargetModal();
        targetEl.setAttribute('data-open', 'true');
        return true;
      }
    }
    if (insideModal) {
      var dismissAttr = getAttr(trigger, 'data-dismiss') === 'modal' || getAttr(trigger, 'data-vk-close') !== null;
      var btnType = (getAttr(trigger, 'type') || '').toLowerCase();
      var snippet = extractSnippet(trigger);
      if (
        dismissAttr ||
        ((getTagName(trigger) === 'a' || (getTagName(trigger) === 'button' && btnType !== 'submit')) &&
          /\b(tutup|batal|close|cancel)\b/i.test(snippet))
      ) {
        closeOpenTargetModal();
        return true;
      }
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
    if (ev.key === 'Escape') {
      window.parent.postMessage({
        type: 'vk-keydown',
        key: 'Escape',
        code: 'Escape',
        shiftKey: Boolean(ev.shiftKey),
        ctrlKey: Boolean(ev.ctrlKey),
        metaKey: Boolean(ev.metaKey),
        altKey: Boolean(ev.altKey)
      }, '*');
      return;
    }
    if (!forwardWheel) return;
    var activeEl = document.activeElement;
    var editing = isEditableFormControl(activeEl) || (activeEl && activeEl.isContentEditable);
    if (!editing && (ev.code === 'Space' || ev.key === 'v' || ev.key === 'V' || ev.key === 'c' || ev.key === 'C' || ev.key === 'p' || ev.key === 'P' || ev.key === 'f' || ev.key === 'F' || (ev.shiftKey && (ev.code === 'Digit1' || ev.code === 'Digit2' || ev.key === '!' || ev.key === '@')))) {
      if (ev.code === 'Space') {
        ev.preventDefault();
      }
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

  window.addEventListener('keyup', function(ev) {
    if (!forwardWheel) return;
    if (ev.code === 'Space') {
      window.parent.postMessage({
        type: 'vk-keyup',
        code: 'Space'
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
  var touchPanCandidate = null;
  var panActive = false;
  var suppressNextClick = false;
  var DRAG_PAN_THRESHOLD_PX = 5;
  var TOUCH_PAN_THRESHOLD_PX = 10;
  var LONG_PRESS_MS = 450;
  var LONG_PRESS_MOVE_TOLERANCE_PX = 10;
  var longPressTimer = null;
  var longPressOrigin = null;
  var longPressTriggered = false;
  var suppressClickResetTimer = null;

  function clearLongPressTimer() {
    if (longPressTimer !== null) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    longPressOrigin = null;
  }

  function emitAreaSelect(el, multi) {
    if (!el) return;
    var vkId = getAttr(el, 'data-vk-id');
    if (!vkId) return;
    if (!multi) {
      paintSelectedTargets([vkId]);
    }
    var r = el.getBoundingClientRect();
    window.parent.postMessage({
      type: 'vk-select',
      vk_id: vkId,
      tag: getTagName(el),
      area_label: getAreaLabel(el),
      text: extractSnippet(el),
      rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
      ancestors: collectAncestors(el),
      multi: Boolean(multi)
    }, '*');
  }

  function isEditableFormControl(el) {
    var t = getTagName(el);
    if (!t) return false;
    return t === 'input' || t === 'textarea' || t === 'select' || t === 'option';
  }

  function finishIframePan(shouldResetSuppress, resetDelayMs) {
    if (panActive) {
      window.parent.postMessage({ type: 'vk-pan-end' }, '*');
      if (shouldResetSuppress) {
        if (suppressClickResetTimer !== null) {
          clearTimeout(suppressClickResetTimer);
        }
        suppressClickResetTimer = setTimeout(function() {
          suppressClickResetTimer = null;
          suppressNextClick = false;
        }, typeof resetDelayMs === 'number' ? resetDelayMs : 0);
      } else {
        if (suppressClickResetTimer !== null) {
          clearTimeout(suppressClickResetTimer);
          suppressClickResetTimer = null;
        }
        suppressNextClick = false;
      }
    } else if (!shouldResetSuppress && suppressClickResetTimer !== null) {
      clearTimeout(suppressClickResetTimer);
      suppressClickResetTimer = null;
      suppressNextClick = false;
    }
    panCandidate = null;
    touchPanCandidate = null;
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
      if (prototypeMode && !isOpenSandboxFrame()) {
        var protoTrigger = resolveInteractiveTrigger(ev.target);
        if (
          protoTrigger &&
          !isPluginInteractiveControl(protoTrigger) &&
          !(protoTrigger.classList && protoTrigger.classList.contains('vk-modal-backdrop'))
        ) {
          setOutlineTheme('prototype');
          var protoTarget = readTriggerTarget(protoTrigger);
          var protoLabel = protoTarget
            ? (protoTarget.charAt(0) === '#' ? 'Modal: ' + protoTarget : 'Ke: ' + protoTarget)
            : ('Aksi: ' + (extractSnippet(protoTrigger) || getAreaLabel(protoTrigger)).slice(0, 26));
          paintBox(outlineBox, outlineLabel, protoTrigger, protoLabel);
          return;
        }
      }
      paintBox(outlineBox, outlineLabel, null);
      return;
    }
    setOutlineTheme('comment');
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
    clearLongPressTimer();
    longPressTriggered = false;
    finishIframePan(false);
  });

  window.addEventListener('scroll', function() {
    if (selectedVkIds.length > 0) {
      paintSelectedTargets(selectedVkIds);
    }
  }, true);

  window.addEventListener('resize', function() {
    if (selectedVkIds.length > 0) {
      paintSelectedTargets(selectedVkIds);
    }
  });

  document.addEventListener('contextmenu', function(ev) {
    if (commentMode) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);

  document.addEventListener('touchstart', function(ev) {
    if (!commentMode) {
      if (prototypeMode && forwardWheel) {
        if (!ev.touches || ev.touches.length !== 1 || isEditableFormControl(ev.target)) {
          touchPanCandidate = null;
          return;
        }
        var protoTouch = ev.touches[0];
        if (!protoTouch) return;
        panActive = false;
        if (suppressClickResetTimer !== null) {
          clearTimeout(suppressClickResetTimer);
          suppressClickResetTimer = null;
        }
        suppressNextClick = false;
        touchPanCandidate = {
          startX: protoTouch.clientX || 0,
          startY: protoTouch.clientY || 0,
          startScreenX: protoTouch.screenX || 0,
          startScreenY: protoTouch.screenY || 0
        };
      }
      return;
    }
    if (!ev.touches || ev.touches.length !== 1) {
      clearLongPressTimer();
      return;
    }
    clearLongPressTimer();
    longPressTriggered = false;
    if (suppressClickResetTimer !== null) {
      clearTimeout(suppressClickResetTimer);
      suppressClickResetTimer = null;
    }
    suppressNextClick = false;
    var touch = ev.touches[0];
    if (!touch) return;
    var startX = touch.clientX || 0;
    var startY = touch.clientY || 0;
    var startTarget = ev.target;
    longPressOrigin = { x: startX, y: startY, target: startTarget };
    longPressTimer = setTimeout(function() {
      var originTarget = longPressOrigin ? longPressOrigin.target : startTarget;
      longPressTimer = null;
      longPressOrigin = null;
      longPressTriggered = true;
      suppressNextClick = true;
      var targetEl = resolveAreaTarget(originTarget);
      if (targetEl) {
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(18);
          }
        } catch (_e) {
          // Ignore vibrate errors on restricted sandboxes
        }
        emitAreaSelect(targetEl, true);
      }
    }, LONG_PRESS_MS);
  }, { passive: true, capture: true });

  document.addEventListener('touchmove', function(ev) {
    if (!commentMode && prototypeMode && forwardWheel && touchPanCandidate) {
      if (!ev.touches || ev.touches.length !== 1) {
        finishIframePan(true);
        return;
      }
      var protoMoveTouch = ev.touches[0];
      if (!protoMoveTouch) return;
      var tcx = protoMoveTouch.clientX || 0;
      var tcy = protoMoveTouch.clientY || 0;
      var tsx = protoMoveTouch.screenX || 0;
      var tsy = protoMoveTouch.screenY || 0;
      if (!panActive) {
        var tDist = Math.hypot(tcx - touchPanCandidate.startX, tcy - touchPanCandidate.startY);
        if (tDist > TOUCH_PAN_THRESHOLD_PX) {
          panActive = true;
          suppressNextClick = true;
          paintBox(outlineBox, outlineLabel, null);
          ev.preventDefault();
          window.parent.postMessage({
            type: 'vk-pan-start',
            clientX: touchPanCandidate.startX,
            clientY: touchPanCandidate.startY,
            screenX: touchPanCandidate.startScreenX,
            screenY: touchPanCandidate.startScreenY
          }, '*');
          window.parent.postMessage({
            type: 'vk-pan-move',
            clientX: tcx,
            clientY: tcy,
            screenX: tsx,
            screenY: tsy
          }, '*');
        }
        return;
      }
      ev.preventDefault();
      window.parent.postMessage({
        type: 'vk-pan-move',
        clientX: tcx,
        clientY: tcy,
        screenX: tsx,
        screenY: tsy
      }, '*');
      return;
    }
    if (!longPressOrigin) return;
    if (!ev.touches || ev.touches.length !== 1) {
      clearLongPressTimer();
      return;
    }
    var touch = ev.touches[0];
    if (!touch) return;
    var dist = Math.hypot((touch.clientX || 0) - longPressOrigin.x, (touch.clientY || 0) - longPressOrigin.y);
    if (dist > LONG_PRESS_MOVE_TOLERANCE_PX) {
      clearLongPressTimer();
    }
  }, { passive: false, capture: true });

  document.addEventListener('touchend', function(ev) {
    clearLongPressTimer();
    if (longPressTriggered) {
      ev.preventDefault();
      ev.stopPropagation();
      longPressTriggered = false;
      if (suppressClickResetTimer !== null) {
        clearTimeout(suppressClickResetTimer);
      }
      suppressClickResetTimer = setTimeout(function() {
        suppressClickResetTimer = null;
        suppressNextClick = false;
      }, 350);
    }
    if (panActive) {
      ev.preventDefault();
      ev.stopPropagation();
      finishIframePan(true, 350);
    } else if (touchPanCandidate) {
      finishIframePan(false);
    }
    if (!commentMode && prototypeMode) {
      paintBox(outlineBox, outlineLabel, null);
    }
  }, { passive: false, capture: true });

  document.addEventListener('touchcancel', function() {
    clearLongPressTimer();
    longPressTriggered = false;
    if (touchPanCandidate || panActive) {
      finishIframePan(false);
    }
  }, true);

  document.addEventListener('mouseleave', function() {
    paintBox(outlineBox, outlineLabel, null);
  });

  function isOpenSandboxFrame() {
    return Boolean(document.body && getAttr(document.body, 'data-vk-sandbox-mode') === 'open_sandbox');
  }

  function isPluginInteractiveControl(target) {
    var el = target && target.nodeType === 3 ? target.parentElement : target;
    if (!el) return false;
    return Boolean(
      safeClosest(
        el,
        '[data-vk-carousel-prev], [data-vk-carousel-next], [data-vk-carousel-dots], [data-vk-carousel-pause], [data-vk-filter-trigger], [data-vk-lightbox-trigger], [data-vk-lightbox], [data-vk-tabs] [role="tab"], [data-vk-tab], [data-vk-accordion-trigger], [data-vk-chart] button, [data-vk-chart] [role="button"]'
      )
    );
  }

  document.addEventListener('submit', function(ev) {
    if (!commentMode && isOpenSandboxFrame()) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (commentMode) return;
    var form = ev.target;
    if (form && getTagName(form) === 'form') {
      var submitBtn = querySel(form, 'button[type="submit"], button:not([type]), input[type="submit"]');
      dispatchDummyAction(submitBtn || form, 'submit');
      if (safeClosest(form, '.vk-modal, .vk-confirm')) {
        closeOpenTargetModal();
      }
    }
  }, true);

  document.addEventListener('auxclick', function(ev) {
    if (!commentMode && isOpenSandboxFrame()) return;
    var trigger = resolveInteractiveTrigger(ev.target);
    if (trigger) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }, true);

  function closeOpenDropdowns(exceptEl) {
    var closed = false;
    var openDds = querySelAll(document.documentElement || document, '.vk-dropdown[open]');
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

    if (!commentMode && (isOpenSandboxFrame() || isPluginInteractiveControl(ev.target))) {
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
        paintBox(outlineBox, outlineLabel, null);
        if (trigger.classList) {
          trigger.classList.add('vk-btn-pressed');
          setTimeout(function() {
            if (trigger.classList) trigger.classList.remove('vk-btn-pressed');
          }, 160);
        }
        var insideModalSubmit =
          trigger.closest &&
          trigger.closest('.vk-modal, .vk-confirm') &&
          ((getAttr(trigger, 'type') || '').toLowerCase() === 'submit' || /\b(simpan|hapus|kirim|konfirmasi|nonaktifkan)\b/i.test(extractSnippet(trigger)));
        if (insideModalSubmit) {
          dispatchDummyAction(trigger);
          closeOpenTargetModal();
          return;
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
    var multi = Boolean(ev.ctrlKey || ev.metaKey);
    emitAreaSelect(el, multi);
  }, true);

  if (document.body && document.body.getAttribute('data-vk-sandbox-mode') === 'open_sandbox') {
    var sbCounter = 1;
    var tagSandboxElements = function(rootNode) {
      if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return;
      var candidates = rootNode.querySelectorAll('section, article, nav, header, footer, main, button, a, h1, h2, h3, form, canvas, svg');
      for (var sbi = 0; sbi < candidates.length; sbi += 1) {
        var node = candidates[sbi];
        if (!node.getAttribute('data-vk-id')) {
          node.setAttribute('data-vk-id', 'sb' + sbCounter);
          sbCounter += 1;
        }
      }
    };
    var sandboxRoot = document.getElementById('vk-sandbox-root') || document.body;
    tagSandboxElements(sandboxRoot);
    if (typeof MutationObserver === 'function') {
      var sbTimer = null;
      var sbObserver = new MutationObserver(function() {
        if (sbTimer !== null) return;
        sbTimer = setTimeout(function() {
          sbTimer = null;
          tagSandboxElements(sandboxRoot);
        }, 60);
      });
      sbObserver.observe(sandboxRoot, { childList: true, subtree: true });
    }
  }
})();`;
}
