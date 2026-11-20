export function getFrameInspectorScript(): string {
  return `(function(){
  var commentMode = false;
  var forwardWheel = false;
  var hovered = null;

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
    if (!el || !el.tagName || el.tagName.toLowerCase() !== 'div') return false;
    if (el.classList && el.classList.contains('vk-screen')) return false;
    if (isOversizedWrapper(el)) return false;
    var r = el.getBoundingClientRect();
    if (r.height < 36 || r.width < 120) return false;
    return (el.children && el.children.length >= 2) || looksLikeTopHeaderBar(el);
  }

  function getAreaLabel(el) {
    if (!el || !el.tagName) return 'Elemen';
    var tag = el.tagName.toLowerCase();
    if (SEMANTIC_TAGS[tag]) return SEMANTIC_TAGS[tag];
    if (INTERACTIVE_TAGS[tag]) return INTERACTIVE_TAGS[tag];
    var role = (el.getAttribute && el.getAttribute('role') || '').toLowerCase();
    if (role === 'banner') return 'Area Header';
    if (role === 'navigation') return 'Area Navigasi';
    if (role === 'contentinfo') return 'Area Footer';
    if (role === 'dialog') return 'Area Dialog';
    if (role === 'button') return 'Tombol';
    var cls = (el.getAttribute && el.getAttribute('class') || '').toLowerCase();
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
    if (!el || !el.tagName) return false;
    if (el.classList && el.classList.contains('vk-screen')) return false;
    if (isOversizedWrapper(el)) return false;
    var tag = el.tagName.toLowerCase();
    if (tag === 'main') return false;
    if (SEMANTIC_TAGS[tag]) return true;
    var role = (el.getAttribute && el.getAttribute('role') || '').toLowerCase();
    if (role === 'banner' || role === 'navigation' || role === 'contentinfo' || role === 'dialog') return true;
    var cls = (el.getAttribute && el.getAttribute('class') || '').toLowerCase();
    if (/header|topbar|navbar|appbar|hero|banner|sidebar|footer|card|panel/.test(cls)) return true;
    return isStructuralDiv(el);
  }

  function findVkEl(target) {
    var el = target;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.getAttribute && el.getAttribute('data-vk-id')) return el;
      el = el.parentElement;
    }
    return null;
  }

  function resolveAreaTarget(target) {
    var rawEl = findVkEl(target);
    if (!rawEl) return null;
    var rawTag = rawEl.tagName.toLowerCase();
    if (INTERACTIVE_TAGS[rawTag] || (rawEl.getAttribute && rawEl.getAttribute('role') === 'button')) {
      return rawEl;
    }
    var cur = rawEl;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.getAttribute && cur.getAttribute('data-vk-id') && isSemanticContainer(cur)) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return rawEl;
  }

  function extractSnippet(el) {
    if (!el) return '';
    var aria = el.getAttribute && el.getAttribute('aria-label');
    if (aria) return String(aria).trim().slice(0, 80);
    return (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
  }

  function collectAncestors(startEl) {
    var list = [];
    var seen = {};
    var cur = startEl;
    while (cur && cur !== document.body && cur !== document.documentElement && list.length < 8) {
      var id = cur.getAttribute && cur.getAttribute('data-vk-id');
      if (id && !seen[id]) {
        var tag = cur.tagName.toLowerCase();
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
    if (INTERACTIVE_TAGS[targetEl.tagName.toLowerCase()] && snippet) {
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
    var type = (field.getAttribute('type') || field.tagName || 'text').toLowerCase();
    var hint = ((field.getAttribute('name') || '') + ' ' + (field.getAttribute('placeholder') || '')).toLowerCase();
    if (type === 'password') return '••••••••';
    if (type === 'email' || /email|surel/.test(hint)) return 'admin@contoh.id';
    if (type === 'tel' || /hp|telp|phone|wa/.test(hint)) return '081234567890';
    if (type === 'number' || /stok|qty|jumlah|harga|total/.test(hint)) return '25';
    if (type === 'date') return '2026-11-20';
    if (type === 'search' || /cari|search/.test(hint)) return 'Barang Unggulan';
    return 'Contoh Data Uji';
  }

  function collectDummyFormData(triggerEl) {
    var form = triggerEl.closest ? triggerEl.closest('form') : null;
    var scope = form || (triggerEl.closest ? triggerEl.closest('section, article, main, div') : null);
    if (!scope) return [];
    var fields = scope.querySelectorAll('input, select, textarea');
    var entries = [];
    for (var i = 0; i < fields.length && entries.length < 8; i++) {
      var f = fields[i];
      var t = (f.getAttribute('type') || '').toLowerCase();
      if (t === 'hidden' || t === 'submit' || t === 'button' || t === 'reset') continue;
      var val = '';
      if (t === 'checkbox' || t === 'radio') {
        val = f.checked ? 'Dipilih' : 'Tidak dipilih';
      } else if (f.tagName.toLowerCase() === 'select') {
        var opt = f.options && f.selectedIndex >= 0 ? f.options[f.selectedIndex] : null;
        val = opt ? (opt.text || opt.value || 'Pilihan 1') : 'Pilihan 1';
      } else {
        val = (f.value || '').trim();
        if (!val) {
          val = makeDummyValue(f);
          if (t !== 'password') {
            f.value = val;
          }
        } else if (t === 'password') {
          val = '••••••••';
        }
      }
      var lbl = f.getAttribute('aria-label') || f.getAttribute('placeholder') || f.getAttribute('name') || ('Field #' + (i + 1));
      var idAttr = f.getAttribute('id');
      if (idAttr) {
        var labelEl = scope.querySelector('label[for="' + idAttr.replace(/"/g, '') + '"]');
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
    var tag = triggerEl.tagName.toLowerCase();
    var form = triggerEl.closest ? triggerEl.closest('form') : null;
    var kind = forcedKind || (tag === 'a' ? 'link' : (form && (tag === 'form' || (triggerEl.getAttribute('type') || 'submit').toLowerCase() === 'submit') ? 'submit' : 'button'));
    var rawTarget = (triggerEl.getAttribute && (triggerEl.getAttribute('data-vk-target') || triggerEl.getAttribute('data-link'))) || (form && form.getAttribute && (form.getAttribute('data-vk-target') || form.getAttribute('data-link'))) || null;
    var label = extractSnippet(triggerEl) || triggerEl.getAttribute('value') || (kind === 'submit' ? 'Kirim Form' : 'Tombol UI');
    var r = triggerEl.getBoundingClientRect();
    window.parent.postMessage({
      type: 'vk-action',
      kind: kind,
      label: label.slice(0, 120),
      target: rawTarget,
      vk_id: (vkEl.getAttribute && vkEl.getAttribute('data-vk-id')) || 'v1',
      tag: tag,
      rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
      dummyData: collectDummyFormData(triggerEl)
    }, '*');
  }

  window.addEventListener('message', function(ev) {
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
      var targetNode = document.querySelector('[data-vk-id="' + ev.data.vk_id.replace(/"/g, '') + '"]');
      paintBox(selectedBox, selectedLabel, targetNode);
    }
  });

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
    if (!el || !el.tagName) return false;
    var t = el.tagName.toLowerCase();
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
    if (ev.button !== 0) return;
    if (!commentMode && isEditableFormControl(ev.target)) return;
    panActive = false;
    suppressNextClick = false;
    panCandidate = {
      startX: ev.clientX || 0,
      startY: ev.clientY || 0
    };
  }, true);

  document.addEventListener('mousemove', function(ev) {
    if (panCandidate) {
      if ((ev.buttons & 1) === 0) {
        finishIframePan(true);
      } else {
        var cx = ev.clientX || 0;
        var cy = ev.clientY || 0;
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
              clientY: panCandidate.startY
            }, '*');
            window.parent.postMessage({
              type: 'vk-pan-move',
              clientX: cx,
              clientY: cy
            }, '*');
          }
          return;
        }
        window.parent.postMessage({
          type: 'vk-pan-move',
          clientX: cx,
          clientY: cy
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
    if (form && form.tagName && form.tagName.toLowerCase() === 'form') {
      var submitBtn = form.querySelector('button[type="submit"], button:not([type]), input[type="submit"]');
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

  document.addEventListener('click', function(ev) {
    if (suppressNextClick) {
      suppressNextClick = false;
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }

    var trigger = resolveInteractiveTrigger(ev.target);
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
      vk_id: el.getAttribute('data-vk-id'),
      tag: el.tagName.toLowerCase(),
      area_label: getAreaLabel(el),
      text: extractSnippet(el),
      rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) },
      ancestors: collectAncestors(el)
    }, '*');
  }, true);
})();`;
}
