// Ardósia — folha transparente para escrever por cima de qualquer página.
// Injetada quando se carrega no ícone da extensão (ou Alt+A). Carregar outra vez fecha.
(() => {
  if (window.__ardosia) { window.__ardosia.toggle(); return }

  const COLORS = [
    { c: '#e03131', n: 'Vermelho' }, { c: '#1971c2', n: 'Azul' }, { c: '#2f9e44', n: 'Verde' },
    { c: '#1e1e1e', n: 'Preto' }, { c: '#fab005', n: 'Amarelo' },
  ]
  const TOOLS = {
    pen: { width: 3, alpha: 1 },
    marker: { width: 18, alpha: 0.35 },
  }
  const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
  const ICON = {
    pen: svg('<path d="M4 20l4-1 11-11a2.1 2.1 0 00-3-3L5 16z"/><path d="M14 7l3 3"/>'),
    marker: svg('<path d="M9 15l-4 4h5l2-2"/><path d="M9 15l8-8 3 3-8 8z"/><path d="M14 10l3 3" opacity=".4"/>'),
    eraser: svg('<path d="M8 20h11"/><path d="M5 15l9-9a2 2 0 013 0l2 2a2 2 0 010 3l-8 8H9z"/>'),
    mouse: svg('<path d="M5 3l14 8-6 1.5L10 19z"/>'),
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
    clear: svg('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>'),
    save: svg('<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>'),
    image: svg('<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-5-5-8 8"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  }
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  canvas{position:fixed;inset:0;width:100vw;height:100vh;touch-action:none;pointer-events:auto;cursor:crosshair}
  canvas.pass{pointer-events:none}
  canvas.erase{cursor:cell}
  .bar{position:fixed;z-index:2;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px;width:48px;
    background:#fff;border:1px solid #d9d6cf;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.18);pointer-events:auto;user-select:none}
  .grip{width:100%;height:18px;border:0;background:none;color:#8a877f;cursor:grab;touch-action:none;font-size:18px;line-height:1;padding:0;border-radius:8px}
  .grip:active{cursor:grabbing}
  .brand{font:700 10px/1 Inter,system-ui,sans-serif;color:#25302b;letter-spacing:.02em;padding:2px 0 4px}
  button.t{width:38px;height:38px;flex:none;display:flex;align-items:center;justify-content:center;border:0;border-radius:10px;
    background:none;color:#1e1e1e;cursor:pointer;padding:0}
  button.t:hover{background:#eef0ee}
  button.t.on{background:#25302b;color:#fff}
  button.t.primary{background:#25302b;color:#fff}
  button.t.primary:hover{background:#3a4a42}
  button.t:disabled{opacity:.35;cursor:default}
  .sep{width:26px;height:1px;background:#e3e0d9;margin:3px 0;flex:none}
  .cols{display:flex;flex-direction:column;gap:6px;padding:3px 0}
  .cols button{width:22px;height:22px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #d9d6cf;cursor:pointer;padding:0}
  .cols button.on{box-shadow:0 0 0 2px #25302b}
  .toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:3;max-width:min(560px,90vw);
    background:#25302b;color:#fff;font-size:14px;line-height:1.4;padding:10px 16px;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.25);pointer-events:none;
    opacity:0;transition:opacity .2s}
  .toast.show{opacity:1}
  `

  // ---------- montar ----------
  const host = document.createElement('div')
  host.id = 'ardosia-ext-host'
  Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: '2147483647', pointerEvents: 'none' })
  const root = host.attachShadow({ mode: 'open' })
  try { const sh = new CSSStyleSheet(); sh.replaceSync(CSS); root.adoptedStyleSheets = [sh] } catch { const st = document.createElement('style'); st.textContent = CSS; root.appendChild(st) }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const bar = document.createElement('div'); bar.className = 'bar'
  bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Ardósia'); bar.setAttribute('aria-orientation', 'vertical')
  const toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status')
  root.append(canvas, bar, toastEl)

  // ---------- estado ----------
  const strokes = []          // { tool, color, width, alpha, pts: [[x, y], ...] } em coordenadas do documento
  const undo = []             // { add } | { removed: [[index, stroke]] } | { cleared: [...] }
  let mode = 'pen', color = COLORS[0].c, cur = null, open = true, savedCount = 0
  let pos = { x: 16, y: 120 }

  const btn = (key, label, cls = 't') => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.title = label
    b.setAttribute('aria-label', label); b.innerHTML = ICON[key] || ''; return b
  }
  const grip = document.createElement('button'); grip.type = 'button'; grip.className = 'grip'; grip.textContent = '⋯'
  grip.title = 'Arrastar a barra'; grip.setAttribute('aria-label', 'Arrastar a barra')
  const brand = document.createElement('div'); brand.className = 'brand'; brand.textContent = 'Ardósia'
  const bPen = btn('pen', 'Caneta (P)'), bMarker = btn('marker', 'Marcador (M)'), bEraser = btn('eraser', 'Borracha (E)')
  const bMouse = btn('mouse', 'Usar a página — clicar, fazer scroll (Esc)')
  const cols = document.createElement('div'); cols.className = 'cols'; cols.setAttribute('role', 'radiogroup'); cols.setAttribute('aria-label', 'Cor')
  const colBtns = COLORS.map(({ c, n }) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('role', 'radio')
    b.style.background = c; b.onclick = () => { color = c; if (mode === 'eraser' || mode === 'mouse') setMode('pen'); paintUi() }
    cols.append(b); return [c, b]
  })
  const bUndo = btn('undo', 'Desfazer (Ctrl+Z)'), bClear = btn('clear', 'Limpar tudo')
  const bSave = btn('save', 'Guardar na Ardósia', 't primary'), bImg = btn('image', 'Descarregar imagem')
  const bClose = btn('close', 'Fechar (Alt+A)')
  const sep = () => { const s = document.createElement('span'); s.className = 'sep'; return s }
  bar.append(grip, brand, bPen, bMarker, bEraser, bMouse, sep(), cols, sep(), bUndo, bClear, sep(), bSave, bImg, sep(), bClose)

  // ---------- desenhar ----------
  let dpr = 1
  function resize() {
    dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr)
    redraw()
  }
  function path(c, s, ox, oy, k = 1) {
    const p = s.pts
    c.save(); c.globalAlpha = s.alpha; c.strokeStyle = s.color; c.lineWidth = s.width * k
    c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath()
    c.moveTo((p[0][0] - ox) * k, (p[0][1] - oy) * k)
    if (p.length === 1) c.lineTo((p[0][0] - ox) * k + 0.1, (p[0][1] - oy) * k)
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2
      c.quadraticCurveTo((p[i][0] - ox) * k, (p[i][1] - oy) * k, (mx - ox) * k, (my - oy) * k)
    }
    if (p.length > 1) { const l = p[p.length - 1]; c.lineTo((l[0] - ox) * k, (l[1] - oy) * k) }
    c.stroke(); c.restore()
  }
  function redraw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    for (const s of strokes) path(ctx, s, scrollX, scrollY)
    if (cur) path(ctx, cur, scrollX, scrollY)
  }

  function eraseAt(x, y) {
    const r = 12, removed = []
    for (let i = strokes.length - 1; i >= 0; i--) {
      const s = strokes[i], rr = r + s.width / 2
      if (s.pts.some(([px, py]) => (px - x) ** 2 + (py - y) ** 2 < rr * rr)) removed.push([i, strokes.splice(i, 1)[0]])
    }
    return removed
  }
  let erasing = null
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.preventDefault(); canvas.setPointerCapture(e.pointerId)
    const x = e.clientX + scrollX, y = e.clientY + scrollY
    if (mode === 'eraser') { erasing = eraseAt(x, y); redraw(); return }
    const t = TOOLS[mode] || TOOLS.pen
    cur = { tool: mode, color, width: t.width, alpha: t.alpha, pts: [[x, y]] }
    redraw()
  })
  canvas.addEventListener('pointermove', (e) => {
    const x = e.clientX + scrollX, y = e.clientY + scrollY
    if (erasing) { erasing.push(...eraseAt(x, y)); redraw(); return }
    if (!cur) return
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]
    for (const ev of evs) {
      const px = ev.clientX + scrollX, py = ev.clientY + scrollY, l = cur.pts[cur.pts.length - 1]
      if ((px - l[0]) ** 2 + (py - l[1]) ** 2 > 2) cur.pts.push([px, py])
    }
    redraw()
  })
  const end = () => {
    if (erasing) { if (erasing.length) { undo.push({ removed: erasing }); paintUi() } erasing = null; return }
    if (!cur) return
    strokes.push(cur); undo.push({ add: cur }); cur = null; redraw(); paintUi()
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
  // a roda do rato continua a fazer scroll à página enquanto se escreve
  canvas.addEventListener('wheel', (e) => { window.scrollBy(e.deltaX, e.deltaY) }, { passive: true })

  function doUndo() {
    const u = undo.pop(); if (!u) return
    if (u.add) { const i = strokes.lastIndexOf(u.add); if (i >= 0) strokes.splice(i, 1) }
    else if (u.removed) for (const [i, s] of [...u.removed].reverse()) strokes.splice(Math.min(i, strokes.length), 0, s)
    else if (u.cleared) strokes.push(...u.cleared)
    redraw(); paintUi()
  }
  function doClear() {
    if (!strokes.length) return
    undo.push({ cleared: strokes.splice(0) }); redraw(); paintUi()
    toast('Anotações apagadas. Pode desfazer com Ctrl+Z.')
  }

  // ---------- modos e barra ----------
  function setMode(m) { mode = m; paintUi() }
  function paintUi() {
    bPen.classList.toggle('on', mode === 'pen'); bMarker.classList.toggle('on', mode === 'marker')
    bEraser.classList.toggle('on', mode === 'eraser'); bMouse.classList.toggle('on', mode === 'mouse')
    for (const [c, b] of colBtns) { b.classList.toggle('on', c === color); b.setAttribute('aria-checked', String(c === color)) }
    canvas.classList.toggle('pass', mode === 'mouse'); canvas.classList.toggle('erase', mode === 'eraser')
    bUndo.disabled = !undo.length; bClear.disabled = !strokes.length
  }
  bPen.onclick = () => setMode('pen'); bMarker.onclick = () => setMode('marker')
  bEraser.onclick = () => setMode('eraser'); bMouse.onclick = () => setMode(mode === 'mouse' ? 'pen' : 'mouse')
  bUndo.onclick = doUndo; bClear.onclick = doClear

  function placeBar() {
    const w = bar.offsetWidth || 48, h = bar.offsetHeight || 560
    pos.x = Math.max(4, Math.min(innerWidth - w - 4, pos.x)); pos.y = Math.max(4, Math.min(innerHeight - h - 4, pos.y))
    bar.style.left = pos.x + 'px'; bar.style.top = pos.y + 'px'
  }
  let drag = null
  grip.addEventListener('pointerdown', (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); drag = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y } })
  grip.addEventListener('pointermove', (e) => { if (!drag) return; pos = { x: drag.ox + e.clientX - drag.sx, y: drag.oy + e.clientY - drag.sy }; placeBar() })
  const dragEnd = () => { if (!drag) return; drag = null; try { chrome.storage.local.set({ barPos: pos }) } catch { /* */ } }
  grip.addEventListener('pointerup', dragEnd); grip.addEventListener('pointercancel', dragEnd)
  grip.addEventListener('dblclick', () => { pos = { x: 16, y: 120 }; placeBar(); dragEnd() })

  let tt = 0
  function toast(t, ms = 3500) { toastEl.textContent = t; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), ms) }

  // ---------- capturar ----------
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))))
  async function capturePage() {
    host.style.visibility = 'hidden'
    await frame()
    let res
    try { res = await chrome.runtime.sendMessage({ type: 'capture' }) } finally { host.style.visibility = 'visible' }
    if (!res || res.error || !res.dataURL) throw new Error(res?.error || 'sem imagem')
    return res.dataURL
  }
  const loadImg = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src })
  // reduz capturas muito grandes (ecrãs retina) para no máximo 2000 px de largura
  async function shrink(dataURL) {
    const img = await loadImg(dataURL)
    const k = Math.min(1, 2000 / img.naturalWidth)
    if (k === 1) return { dataURL, img }
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const out = c.toDataURL('image/jpeg', 0.86)
    return { dataURL: out, img: await loadImg(out) }
  }
  // traços em coordenadas do ecrã visível, sem os que estão totalmente fora
  function visibleStrokes() {
    const W = innerWidth, H = innerHeight
    return strokes.map((s) => ({ ...s, pts: s.pts.map(([x, y]) => [Math.round((x - scrollX) * 10) / 10, Math.round((y - scrollY) * 10) / 10]) }))
      .filter((s) => s.pts.some(([x, y]) => x > -20 && y > -20 && x < W + 20 && y < H + 20))
  }

  async function saveToArdosia() {
    bSave.disabled = true; toast('A capturar a página…', 10000)
    try {
      const { dataURL } = await shrink(await capturePage())
      const payload = {
        title: document.title || location.hostname, url: location.href, capturedAt: Date.now(),
        image: { dataURL, width: innerWidth, height: innerHeight },
        strokes: visibleStrokes().map(({ color: c, width, alpha, pts }) => ({ color: c, width, opacity: alpha, points: pts })),
      }
      const r = await chrome.runtime.sendMessage({ type: 'save', payload })
      if (r?.error) throw new Error(r.error)
      savedCount = strokes.length
      toast('Aberta na Ardósia, num separador novo. Se pedir, inicie sessão.')
    } catch {
      toast('Não foi possível capturar esta página. Tente outra vez.')
    } finally { bSave.disabled = false }
  }
  bSave.onclick = saveToArdosia

  async function downloadImage() {
    bImg.disabled = true
    try {
      const { img } = await shrink(await capturePage())
      const k = img.naturalWidth / innerWidth
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
      const g = c.getContext('2d'); g.drawImage(img, 0, 0)
      for (const s of visibleStrokes()) path(g, s, 0, 0, k)
      const a = document.createElement('a')
      const d = new Date(), p = (n) => String(n).padStart(2, '0')
      a.download = `anotacao-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`
      a.href = c.toDataURL('image/png'); a.click()
      toast('Imagem descarregada.')
    } catch {
      toast('Não foi possível capturar esta página.')
    } finally { bImg.disabled = false }
  }
  bImg.onclick = downloadImage

  // ---------- abrir / fechar ----------
  function onKey(e) {
    if (!open) return
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable
    if (e.key === 'Escape') { setMode(mode === 'mouse' ? 'pen' : 'mouse'); return }
    if (mode === 'mouse' || typing) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); doUndo(); return }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (k === 'p') setMode('pen'); else if (k === 'm') setMode('marker'); else if (k === 'e') setMode('eraser'); else return
    e.preventDefault(); e.stopPropagation()
  }
  function close() {
    if (strokes.length && strokes.length !== savedCount && !confirm('Fechar a Ardósia? As anotações que não guardou nesta página perdem-se.')) return
    open = false; host.remove()
    window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onResize); window.removeEventListener('scroll', redraw)
    delete window.__ardosia
  }
  bClose.onclick = close
  const onResize = () => { resize(); placeBar() }

  window.__ardosia = { toggle: close }
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('resize', onResize)
  window.addEventListener('scroll', redraw, { passive: true })
  document.documentElement.appendChild(host)
  resize(); paintUi(); placeBar()
  try { chrome.storage.local.get('barPos').then((r) => { if (r?.barPos) { pos = r.barPos; placeBar() } }) } catch { /* */ }
  toast('Escreva por cima da página. Para clicar ou fazer scroll na página, use a seta (ou Esc).', 5000)
})()
