// Corre só em ardosia.me/importar: entrega à app a captura guardada pela extensão.
window.addEventListener('message', async (e) => {
  if (e.source !== window || e.origin !== location.origin) return
  const d = e.data
  if (!d || d.source !== 'ardosia-app') return
  if (d.type === 'ready') {
    const { pending } = await chrome.storage.local.get('pending')
    if (pending) window.postMessage({ source: 'ardosia-ext', type: 'capture', payload: pending }, location.origin)
  } else if (d.type === 'done') {
    chrome.storage.local.remove('pending')
  }
})
