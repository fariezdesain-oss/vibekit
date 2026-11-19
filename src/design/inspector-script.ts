export function getFrameInspectorScript(): string {
  return `(function(){
  var commentMode = false;
  var hovered = null;
  var outlineBox = document.createElement('div');
  outlineBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #22D3A6;background:rgba(34,211,166,0.12);border-radius:4px;display:none;';
  document.documentElement.appendChild(outlineBox);

  function findVkEl(target) {
    var el = target;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.getAttribute && el.getAttribute('data-vk-id')) return el;
      el = el.parentElement;
    }
    return null;
  }

  window.addEventListener('message', function(ev) {
    if (!ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'vk-set-mode') {
      commentMode = Boolean(ev.data.enabled);
      document.body.style.cursor = commentMode ? 'crosshair' : '';
      if (!commentMode) {
        outlineBox.style.display = 'none';
        hovered = null;
      }
    }
  });

  document.addEventListener('mousemove', function(ev) {
    if (!commentMode) return;
    var el = findVkEl(ev.target);
    hovered = el;
    if (!el) {
      outlineBox.style.display = 'none';
      return;
    }
    var r = el.getBoundingClientRect();
    outlineBox.style.display = 'block';
    outlineBox.style.left = r.left + 'px';
    outlineBox.style.top = r.top + 'px';
    outlineBox.style.width = r.width + 'px';
    outlineBox.style.height = r.height + 'px';
  }, true);

  document.addEventListener('click', function(ev) {
    var link = ev.target && ev.target.closest ? ev.target.closest('a') : null;
    if (link) ev.preventDefault();
    if (!commentMode) return;
    ev.preventDefault();
    ev.stopPropagation();
    var el = findVkEl(ev.target) || hovered;
    if (!el) return;
    var r = el.getBoundingClientRect();
    var snippet = (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
    window.parent.postMessage({
      type: 'vk-select',
      vk_id: el.getAttribute('data-vk-id'),
      tag: el.tagName.toLowerCase(),
      text: snippet,
      rect: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
    }, '*');
  }, true);
})();`;
}

