/**
 * Cedo Content Script
 * Lightweight page bridge for agent actions and context
 */

if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  globalThis.browser = chrome;
}

function highlightElement(selector) {
  const el = document.querySelector(selector);
  if (!el) return;

  const original = el.style.outline;
  const originalTransition = el.style.transition;
  el.style.transition = 'outline 0.2s ease';
  el.style.outline = '3px solid #7c5cff';
  el.style.outlineOffset = '2px';

  setTimeout(() => {
    el.style.outline = original;
    el.style.transition = originalTransition;
  }, 1200);
}

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'HIGHLIGHT') {
    highlightElement(message.selector);
    sendResponse({ ok: true });
  }
  return false;
});

console.log('Cedo content script loaded');
