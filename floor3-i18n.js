// Keep warehouse addresses, shift messages and saved records in their original format.
// Translate them at the DOM, canvas and speech boundaries.
const Floor3Locale = (() => {
  const languages = ['ko', 'en', 'ja', 'zh-Hans', 'zh-Hant'];
  const languageNames = ['한국어', 'English', '日本語', '简体中文', '繁體中文'];
  const storageKey = 'floor3.language';
  const originals = new WeakMap();
  const attributeSources = new WeakMap();
  const cache = new Map();
  let preference = 'auto';
  try {
    const saved = localStorage.getItem(storageKey);
    if (languages.includes(saved)) preference = saved;
  } catch (_) {}
  try {
    if (parent !== window && parent.location.origin === location.origin && parent.Floor3Locale) {
      preference = parent.Floor3Locale.preference;
    }
  } catch (_) {}

  function resolveLanguage() {
    if (preference !== 'auto') return preference;
    for (const tag of [...(navigator.languages || []), navigator.language || '']) {
      const parts = tag.toLowerCase().split('-');
      if (parts[0] === 'zh') {
        if (parts.includes('hant')) return 'zh-Hant';
        if (parts.includes('hans')) return 'zh-Hans';
        return parts.some(p => ['tw', 'hk', 'mo'].includes(p)) ? 'zh-Hant' : 'zh-Hans';
      }
      if (languages.includes(parts[0])) return parts[0];
    }
    return 'ko';
  }
  let language = resolveLanguage();
  document.documentElement.lang = language;

  // Longest fixed text first: a complete shift summary takes precedence over "Day {0}".
  const adjacent = {
    '{0}-{1}{2} · 12초 손해': /^(.+?)-([^ ]+)( · .+) · 12초 손해$/,
    '{0}{1}일차 마감 · 파지 롤테이너 5대': /^(.*?)(\d+)일차 마감 · 파지 롤테이너 5대$/,
    '한 획 최다 {0}개{1}{2}': /^한 획 최다 (\d+)개( · 최고 (?:기록|\d+개))?( · 재고 회수 \d+ · 버려진 재고 \d+)?$/,
  };
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = Object.keys(floor3Messages).filter(k => k.includes('{0}')).map(key => {
    const parts = key.split(/\{\d+\}/);
    const regex = adjacent[key] || new RegExp('^' + parts.map(escape).join('([\\s\\S]*?)') + '$');
    return { key, regex, length: parts.join('').length };
  }).sort((a, b) => b.length - a.length);

  function translate(source) {
    if (language === 'ko' || typeof source !== 'string' || !/[가-힣]/.test(source)) return source;
    const col = languages.indexOf(language) - 1;
    if (Object.hasOwn(floor3Messages, source)) return floor3Messages[source][col];
    if (cache.has(source)) return cache.get(source);
    let result = source;
    for (const { key, regex } of patterns) {
      const match = regex.exec(source);
      if (!match) continue;
      result = floor3Messages[key][col].replace(/\{(\d+)\}/g, (_, n) => translate(match[+n + 1] || ''));
      break;
    }
    if (result === source && source.startsWith(' · ')) result = ' · ' + translate(source.slice(3));
    if (result === source && source.trim() !== source) result = source.replace(source.trim(), () => translate(source.trim()));
    if (cache.size >= 512) cache.clear();
    cache.set(source, result);
    return result;
  }

  function text(el, value) {
    const raw = value == null ? '' : String(value);
    const rendered = translate(raw);
    if (el.childElementCount || el.textContent !== rendered) el.textContent = rendered;
    const node = el.nodeType === Node.TEXT_NODE ? el : el.firstChild;
    if (node && /[가-힣]/.test(raw)) originals.set(node, raw);
    else if (node) originals.delete(node);
  }
  function source(el) {
    const node = el.nodeType === Node.TEXT_NODE ? el : el.firstChild;
    return originals.get(node) ?? el.textContent;
  }
  function attr(el, key, value) {
    let saved = attributeSources.get(el);
    if (!saved) attributeSources.set(el, saved = {});
    saved[key] = value;
    el.setAttribute(key, translate(value));
  }
  function localize(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1 && (['SCRIPT','STYLE','TEMPLATE'].includes(node.tagName) || node.hasAttribute('data-verbatim'))) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === Node.TEXT_NODE) {
        const raw = originals.get(node) ?? node.data;
        if (/[가-힣]/.test(raw)) text(node, raw);
      } else {
        for (const name of ['aria-label', 'title', 'alt', 'placeholder', 'content']) {
          const raw = attributeSources.get(node)?.[name] ?? node.getAttribute(name);
          if (raw && /[가-힣]/.test(raw)) attr(node, name, raw);
        }
      }
    }
  }
  function refresh() {
    const next = resolveLanguage();
    const changed = next !== language;
    language = next;
    document.documentElement.lang = next;
    if (changed) {
      cache.clear();
      localize(document.documentElement);
      window.dispatchEvent(new Event('floor3-language'));
    }
    for (const select of document.querySelectorAll('[data-floor-language]')) select.value = preference;
  }
  function setPreference(value, relay = true) {
    if (value !== 'auto' && !languages.includes(value)) return;
    preference = value;
    try {
      if (value === 'auto') localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, value);
    } catch (_) {}
    refresh();
    if (relay) {
      if (parent !== window) parent.postMessage({type:'floor3-language', value}, location.origin);
      for (const frame of document.querySelectorAll('iframe')) frame.contentWindow?.postMessage({type:'floor3-language', value}, location.origin);
    }
  }
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.data?.type !== 'floor3-language') return;
    if (e.source === parent || [...document.querySelectorAll('iframe')].some(f => f.contentWindow === e.source)) setPreference(e.data.value, false);
  });
  window.addEventListener('languagechange', refresh);
  window.addEventListener('storage', e => {
    if (e.key !== storageKey && e.key !== null) return;
    preference = languages.includes(e.newValue) ? e.newValue : 'auto';
    refresh();
  });
  function bind() {
    for (const select of document.querySelectorAll('[data-floor-language]')) {
      for (const [i, value] of ['auto', ...languages].entries()) {
        select.add(new Option(i ? languageNames[i - 1] : '자동', value));
      }
      select.value = preference;
      select.addEventListener('change', () => setPreference(select.value));
    }
    localize(document.documentElement);
  }

  // A texture owns its redraw callback, so disposing a game object releases the binding.
  function artwork(texture, repaint) {
    const redraw = () => {
      const canvas = repaint();
      texture.image = texture.image instanceof ImageData ? canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height) : canvas;
      texture.needsUpdate = true;
    };
    window.addEventListener('floor3-language', redraw);
    texture.addEventListener('dispose', () => window.removeEventListener('floor3-language', redraw));
    return texture;
  }
  const api = { translate, text, source, attr, localize, bind, artwork,
    get language() { return language; }, get preference() { return preference; },
    get speechTag() { return ({ko:'ko-KR',en:'en-US',ja:'ja-JP','zh-Hans':'zh-CN','zh-Hant':'zh-TW'})[language]; },
  };
  window.Floor3Locale = api;
  return api;
})();
