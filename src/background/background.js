/**
 * Cedo Background Service Worker
 */

// Polyfill
if (typeof browser === 'undefined' && typeof chrome !== 'undefined') {
  globalThis.browser = chrome;
}

// Open side panel / sidebar on action click
browser.action.onClicked.addListener(async (tab) => {
  try {
    // Edge / Chromium
    if (browser.sidePanel) {
      await browser.sidePanel.open({ windowId: tab.windowId });
    }
  } catch (e) {
    console.log('sidePanel open failed, trying sidebarAction', e);
  }

  try {
    // Firefox
    if (browser.sidebarAction) {
      await browser.sidebarAction.open();
    }
  } catch (e) {
    // ignore
  }
});

// Message handling between sidepanel, content scripts and background
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch(err => {
    sendResponse({ error: err.message });
  });
  return true; // async
});

async function handleMessage(message, sender) {
  switch (message.type) {
    case 'GET_ACTIVE_TAB': {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      return { tab };
    }

    case 'GET_PAGE_CONTENT': {
      const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return { content: '', title: '', url: '' };

      try {
        const results = await browser.scripting.executeScript({
          target: { tabId: tab.id },
          func: extractPageContent
        });
        return {
          content: results?.[0]?.result?.text || '',
          title: tab.title || '',
          url: tab.url || ''
        };
      } catch (e) {
        return { content: '', title: tab.title || '', url: tab.url || '', error: e.message };
      }
    }

    case 'AGENT_CLICK': {
      const { selector, tabId } = message;
      const results = await browser.scripting.executeScript({
        target: { tabId },
        func: (sel) => {
          const el = document.querySelector(sel);
          if (el) {
            el.click();
            return { success: true, text: el.innerText?.slice(0, 100) };
          }
          return { success: false, error: 'Element not found' };
        },
        args: [selector]
      });
      return results?.[0]?.result;
    }

    case 'AGENT_TYPE': {
      const { selector, text, tabId } = message;
      const results = await browser.scripting.executeScript({
        target: { tabId },
        func: (sel, value) => {
          const el = document.querySelector(sel);
          if (el) {
            el.focus();
            el.value = value;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            return { success: true };
          }
          return { success: false, error: 'Element not found' };
        },
        args: [selector, text]
      });
      return results?.[0]?.result;
    }

    case 'AGENT_NAVIGATE': {
      const { url, tabId } = message;
      await browser.tabs.update(tabId, { url });
      return { success: true };
    }

    case 'GET_TAB_HTML_SNAPSHOT': {
      const { tabId } = message;
      const results = await browser.scripting.executeScript({
        target: { tabId },
        func: () => {
          const elements = [];
          document.querySelectorAll('a, button, input, textarea, select, [role="button"], h1, h2, h3').forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              elements.push({
                tag: el.tagName.toLowerCase(),
                text: (el.innerText || el.value || el.placeholder || '').slice(0, 80).trim(),
                id: el.id || null,
                name: el.name || null,
                type: el.type || null,
                href: el.href || null,
                selector: el.id ? `#${el.id}` : (el.className ? `${el.tagName.toLowerCase()}.${el.className.toString().split(' ')[0]}` : el.tagName.toLowerCase())
              });
            }
          });
          return {
            title: document.title,
            url: location.href,
            elements: elements.slice(0, 80)
          };
        }
      });
      return results?.[0]?.result;
    }

    default:
      return { error: 'Unknown message type' };
  }
}

function extractPageContent() {
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll('script, style, noscript, iframe, svg').forEach(el => el.remove());

  const main = clone.querySelector('main, article, [role="main"]') || clone;
  let text = main.innerText || main.textContent || '';
  text = text.replace(/\s+/g, ' ').trim().slice(0, 12000);

  return { text, title: document.title };
}

console.log('Cedo background ready');
