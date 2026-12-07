// Ardósia — extensão do Chrome (service worker)
const APP = 'https://www.ardosia.me'

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['overlay.js'] })
    chrome.action.setBadgeText({ tabId: tab.id, text: '' })
  } catch {
    // páginas do Chrome, a Chrome Web Store e alguns visualizadores não deixam escrever por cima
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#c0392b' })
    chrome.action.setBadgeText({ tabId: tab.id, text: '✕' })
    chrome.action.setTitle({ tabId: tab.id, title: 'Não é possível anotar nesta página' })
  }
})

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'capture') {
    chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'jpeg', quality: 88 })
      .then((dataURL) => reply({ dataURL }))
      .catch((e) => reply({ error: String(e?.message || e) }))
    return true
  }
  if (msg?.type === 'save') {
    chrome.storage.local.set({ pending: msg.payload })
      .then(() => chrome.tabs.create({ url: `${APP}/importar`, index: sender.tab.index + 1 }))
      .then(() => reply({ ok: true }))
      .catch((e) => reply({ error: String(e?.message || e) }))
    return true
  }
})
