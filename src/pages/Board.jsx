import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Excalidraw, MainMenu, CaptureUpdateAction, hashElementsVersion, newElementWith } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { supabase, friendlyError, words } from '../lib/supabase'
import { fetchBoardFiles, uploadBoardFiles } from '../lib/boardFiles'
import { useAuth } from '../lib/auth'
import { Logo, Modal, useToast, LiveBadge } from '../components/ui'

const LIVE_COLOR = { background: '#ff7a59', stroke: '#ff7a59' }
const byIndex = (a, b) => ((a.index || '') < (b.index || '') ? -1 : (a.index || '') > (b.index || '') ? 1 : 0)

// As três cores de fundo da ardósia e a cor de traço que fica bem em cada uma
export const BACKGROUNDS = [
  { id: 'branco', label: 'Branco', bg: '#ffffff', ink: '#1e1e1e' },
  { id: 'preto', label: 'Preto', bg: '#1e1e1e', ink: '#ffffff' },
  { id: 'verde', label: 'Verde (quadro de giz)', bg: '#2e4d3d', ink: '#ffffff' },
]
const inkFor = (bg) => (BACKGROUNDS.find((b) => b.bg === bg) || BACKGROUNDS[0]).ink

function initialDataFrom(board) {
  const s = board.scene || {}
  const bg = s.appState?.viewBackgroundColor || '#ffffff'
  return {
    elements: s.elements || [],
    files: s.files || {},
    appState: { viewBackgroundColor: bg, currentItemStrokeColor: inkFor(bg) },
    scrollToContent: true,
  }
}

// ---------- Barra de ferramentas da Ardósia (vertical, arrastável, com fundo e menu) ----------
const I = (d) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
const TOOLS = [
  { type: 'selection', label: 'Selecionar', key: 'V', icon: I(<path d="M5 3l14 8-6 1.5L10 19z" />) },
  { type: 'hand', label: 'Mover a ardósia', key: 'H', icon: I(<path d="M8 13V5.5a1.5 1.5 0 013 0V11m0-1V4.5a1.5 1.5 0 013 0V11m0-4.5a1.5 1.5 0 013 0V14a6 6 0 01-6 6h-1a6 6 0 01-5-2.7L4.3 14a1.5 1.5 0 012.4-1.8L8 14" />) },
  { type: 'freedraw', label: 'Caneta', key: 'P', icon: I(<><path d="M4 20l4-1 11-11a2.1 2.1 0 00-3-3L5 16z" /><path d="M14 7l3 3" /></>) },
  { type: 'rectangle', label: 'Retângulo', key: 'R', icon: I(<rect x="4" y="6" width="16" height="12" rx="2" />) },
  { type: 'ellipse', label: 'Elipse', key: 'O', icon: I(<ellipse cx="12" cy="12" rx="8" ry="6" />) },
  { type: 'arrow', label: 'Seta', key: 'A', icon: I(<><path d="M5 19L19 5" /><path d="M10 5h9v9" /></>) },
  { type: 'line', label: 'Linha', key: 'L', icon: I(<path d="M5 19L19 5" />) },
  { type: 'text', label: 'Texto', key: 'T', icon: I(<><path d="M6 6h12" /><path d="M12 6v13" /></>) },
  { type: 'image', label: 'Imagem', key: '9', icon: I(<><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M20 16l-5-5-8 8" /></>) },
  { type: 'eraser', label: 'Borracha', key: 'E', icon: I(<><path d="M8 20h11" /><path d="M5 15l9-9a2 2 0 013 0l2 2a2 2 0 010 3l-8 8H9z" /></>) },
  { type: 'laser', label: 'Apontador laser', key: 'K', icon: I(<><circle cx="12" cy="12" r="2.5" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>) },
]
const MENU_ICON = I(<path d="M4 7h16M4 12h16M4 17h16" />)

const TB_KEY = 'ardosia:barra'
function readPos() { try { return JSON.parse(localStorage.getItem(TB_KEY)) } catch { return null } }
function savePos(p) { try { localStorage.setItem(TB_KEY, JSON.stringify(p)) } catch { /* sem armazenamento */ } }

function ArdosiaToolbar({ apiRef, stageRef, tool, bg, onPickBg }) {
  const [pos, setPos] = useState(() => readPos() || { x: 12, y: 12 })
  const [mobile, setMobile] = useState(false)
  const [menu, setMenu] = useState(false)
  const barRef = useRef(null)
  const drag = useRef(null)

  // limita a barra ao espaço da ardósia
  function clamp(p) {
    const st = stageRef.current, el = barRef.current
    if (!st || !el) return p
    const maxX = st.clientWidth - el.offsetWidth - 4, maxY = st.clientHeight - el.offsetHeight - 4
    return { x: Math.max(4, Math.min(maxX, p.x)), y: Math.max(4, Math.min(maxY, p.y)) }
  }

  useEffect(() => {
    // em ecrãs pequenos o Excalidraw usa a sua barra própria, em baixo
    const check = () => {
      setMobile(Boolean(stageRef.current?.querySelector('.excalidraw--mobile')))
      setPos((p) => clamp(p))
    }
    const mo = new MutationObserver(check)
    if (stageRef.current) mo.observe(stageRef.current, { attributes: true, attributeFilter: ['class'], subtree: true })
    window.addEventListener('resize', check)
    const t = setTimeout(check, 300)
    return () => { mo.disconnect(); window.removeEventListener('resize', check); clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!menu) return
    const close = (e) => { if (!barRef.current?.contains(e.target)) setMenu(false) }
    const esc = (e) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [menu])

  function down(e) {
    e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y }
  }
  function move(e) {
    const d = drag.current; if (!d) return
    setPos(clamp({ x: d.ox + e.clientX - d.sx, y: d.oy + e.clientY - d.sy }))
  }
  function up() { if (drag.current) { drag.current = null; setPos((p) => { savePos(p); return p }) } }
  function reset() { const p = clamp({ x: 12, y: 12 }); savePos(p); setPos(p) }

  const api = () => apiRef.current
  // devolve o foco à ardósia para os atalhos de teclado continuarem a funcionar
  const refocus = () => setTimeout(() => stageRef.current?.querySelector('.excalidraw')?.focus({ preventScroll: true }), 0)
  const pick = (type) => api()?.setActiveTool({ type })
  const dialog = (name) => { setMenu(false); api()?.updateScene({ appState: { openDialog: { name } } }) }
  function clearAll() {
    setMenu(false)
    const a = api(); if (!a) return
    if (!window.confirm('Apagar tudo o que está nesta ardósia? Pode desfazer com Ctrl+Z.')) return
    a.updateScene({ elements: a.getSceneElements().map((e) => newElementWith(e, { isDeleted: true })), captureUpdate: CaptureUpdateAction.IMMEDIATELY })
  }

  if (mobile) return null
  const menuLeft = stageRef.current && pos.x > stageRef.current.clientWidth / 2
  return (
    <div ref={barRef} className="ard-bar" style={{ left: pos.x, top: pos.y }}
      onMouseDown={(e) => e.preventDefault()} onClickCapture={refocus} role="toolbar" aria-orientation="vertical" aria-label="Ferramentas">
      <button type="button" className="ard-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={reset}
        aria-label="Arrastar a barra (duplo clique para voltar ao sítio)" title="Arrastar a barra · duplo clique para voltar ao sítio">
        <span aria-hidden="true">⋯</span>
      </button>
      <button type="button" className={`ard-tool ${menu ? 'on' : ''}`} onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} title="Menu" aria-label="Menu">{MENU_ICON}</button>
      <span className="ard-sep" />
      {TOOLS.map((t) => (
        <button key={t.type} type="button" className={`ard-tool ${tool === t.type ? 'on' : ''}`} aria-pressed={tool === t.type}
          onClick={() => pick(t.type)} title={`${t.label} (${t.key})`} aria-label={t.label}>{t.icon}</button>
      ))}
      <span className="ard-sep" />
      <div className="ard-bgs" role="radiogroup" aria-label="Cor de fundo">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={bg === b.bg} title={`Fundo ${b.label}`} aria-label={`Fundo ${b.label}`}
            className={bg === b.bg ? 'on' : ''} style={{ background: b.bg }} onClick={() => onPickBg(b)} />
        ))}
      </div>
      {menu && (
        <div className={`ard-menu ${menuLeft ? 'left' : ''}`} role="menu">
          <button role="menuitem" onClick={() => dialog('imageExport')}>Guardar como imagem</button>
          <button role="menuitem" onClick={() => dialog('jsonExport')}>Exportar ficheiro</button>
          <button role="menuitem" className="danger" onClick={clearAll}>Limpar a ardósia</button>
          <hr />
          <button role="menuitem" onClick={() => dialog('help')}>Atalhos e ajuda</button>
        </div>
      )}
    </div>
  )
}

function Menu({ owner }) {
  return (
    <MainMenu>
      <MainMenu.DefaultItems.SaveAsImage />
      {owner && <MainMenu.DefaultItems.Export />}
      {owner && <MainMenu.DefaultItems.ClearCanvas />}
      <MainMenu.DefaultItems.ToggleTheme />
      <MainMenu.Separator />
      <MainMenu.DefaultItems.Help />
    </MainMenu>
  )
}

export default function Board() {
  const { id } = useParams()
  const { user } = useAuth()
  const [board, setBoard] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    setBoard(null); setErr('')
    supabase.from('boards').select('*').eq('id', id).maybeSingle().then(async ({ data, error }) => {
      if (error) return setErr(friendlyError(error))
      if (!data) return setErr('Esta ardósia não existe ou não foi partilhada contigo.')
      // junta as imagens guardadas à parte
      const extra = await fetchBoardFiles(data.id)
      const files = { ...(data.scene?.files || {}) }
      for (const f of extra) files[f.id] = f
      setBoard({ ...data, scene: { ...(data.scene || {}), files }, storedFiles: extra.map((f) => f.id) })
    })
  }, [id])
  if (err) return <main className="auth-page"><div className="auth-card"><Logo /><h1>Ardósia indisponível</h1><p className="muted">{err}</p><Link className="btn blue" to="/painel">Voltar ao painel</Link></div></main>
  if (!board) return <div className="center-load">A abrir a ardósia…</div>
  return board.owner_id === user.id ? <Editor key={board.id} board={board} /> : <Viewer key={board.id} board={board} />
}

/* ======================= quem escreve ======================= */
export function Editor({ board }) {
  const { user, name } = useAuth()
  const [toastNode, toast] = useToast()
  const [title, setTitle] = useState(board.title)
  const [live, setLive] = useState(board.is_live)
  const [status, setStatus] = useState('saved')
  const [viewers, setViewers] = useState(0)
  const [share, setShare] = useState(false)
  const api = useRef(null)
  const ch = useRef(null)
  const liveRef = useRef(board.is_live)
  const statusRef = useRef('saved')
  const sent = useRef(new Map())
  const hadDraft = useRef(false)
  const lastHash = useRef(null)
  const fileCount = useRef(Object.keys(board.scene?.files || {}).length)
  const timers = useRef({ save: 0, bc: 0, title: 0 })
  const lastBc = useRef(0)
  const lastPtr = useRef(0)
  const pending = useRef(null)
  const stored = useRef(new Set(board.storedFiles || []))
  const initialData = useMemo(() => initialDataFrom(board), [board])
  const [bg, setBgState] = useState(initialData.appState.viewBackgroundColor)
  const bgRef = useRef(bg)
  const stageRef = useRef(null)
  const [tool, setTool] = useState('selection')
  const toolRef = useRef('selection')

  const setSt = (s) => { statusRef.current = s; setStatus(s) }

  function send(event, payload) { ch.current?.send({ type: 'broadcast', event, payload }) }
  function sendFull() {
    const els = api.current?.getSceneElements() || []
    sent.current = new Map(els.map((e) => [e.id, e.version]))
    send('scene', { full: true, elements: els, bg: bgRef.current })
  }
  function flush() {
    timers.current.bc = 0
    lastBc.current = Date.now()
    const { elements, draft } = pending.current || { elements: [] }
    const changed = []
    for (const e of elements) if (sent.current.get(e.id) !== e.version) { changed.push(e); sent.current.set(e.id, e.version) }
    const d = draft && !elements.some((e) => e.id === draft.id) ? draft : null
    if (changed.length || d || hadDraft.current) send('scene', { elements: changed, draft: d })
    hadDraft.current = !!d
  }
  async function save() {
    clearTimeout(timers.current.save)
    const a = api.current; if (!a) return
    const els = a.getSceneElements(), files = a.getFiles(), used = {}
    for (const e of els) if (e.type === 'image' && e.fileId && files[e.fileId]) used[e.fileId] = files[e.fileId]
    setSt('saving')
    // imagens novas vão para a tabela à parte (uma só vez); as que lá estão saem da ardósia
    const fresh = Object.values(used).filter((f) => !stored.current.has(f.id))
    if (fresh.length) for (const id of await uploadBoardFiles(board.id, fresh)) stored.current.add(id)
    for (const id of stored.current) delete used[id]
    const { error } = await supabase.from('boards')
      .update({ scene: { elements: els, files: used, appState: { viewBackgroundColor: a.getAppState().viewBackgroundColor } } })
      .eq('id', board.id)
    setSt(error ? 'error' : statusRef.current === 'dirty' ? 'dirty' : 'saved')
    if (error) toast('Não foi possível guardar. Verifica a ligação.')
  }

  function onChange(elements, appState, files) {
    if (appState.activeTool.type !== toolRef.current) { toolRef.current = appState.activeTool.type; setTool(toolRef.current) }
    if (appState.viewBackgroundColor !== bgRef.current) {
      bgRef.current = appState.viewBackgroundColor; setBgState(bgRef.current)
      send('bg', { bg: bgRef.current })
      setSt('dirty'); clearTimeout(timers.current.save); timers.current.save = setTimeout(save, 300)
    }
    if (liveRef.current) {
      pending.current = { elements, draft: appState.newElement || null }
      const wait = 80 - (Date.now() - lastBc.current)
      if (wait <= 0) flush(); else if (!timers.current.bc) timers.current.bc = setTimeout(flush, wait)
    }
    const h = hashElementsVersion(elements), fc = Object.keys(files).length
    if (lastHash.current === null) { lastHash.current = h; return }
    if (h !== lastHash.current || fc !== fileCount.current) {
      const newFile = fc !== fileCount.current
      lastHash.current = h; fileCount.current = fc
      setSt('dirty')
      clearTimeout(timers.current.save)
      timers.current.save = setTimeout(save, newFile ? 200 : 1200)
    }
  }

  useEffect(() => {
    const c = supabase.channel(`board:${board.id}`, { config: { broadcast: { self: false }, presence: { key: user.id } } })
    c.on('presence', { event: 'sync' }, () => {
      const st = c.presenceState()
      setViewers(Object.entries(st).filter(([k, v]) => k !== user.id && v.some((p) => p.role === 'viewer')).length)
    })
      .on('broadcast', { event: 'hello' }, () => { if (liveRef.current) sendFull() })
      .subscribe((s) => { if (s === 'SUBSCRIBED') c.track({ role: 'owner', name }) })
    ch.current = c
    const beforeUnload = (e) => { if (statusRef.current !== 'saved') { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', beforeUnload)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      if (statusRef.current !== 'saved') save()
      if (liveRef.current) { send('live', { live: false }); supabase.from('boards').update({ is_live: false }).eq('id', board.id).then(() => {}) }
      Object.values(timers.current).forEach(clearTimeout)
      supabase.removeChannel(c)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.id])

  async function toggleLive() {
    const nv = !live
    const { error } = await supabase.from('boards').update({ is_live: nv }).eq('id', board.id)
    if (error) return toast(friendlyError(error))
    liveRef.current = nv; setLive(nv)
    if (nv) { send('live', { live: true }); sendFull(); toast('Ao vivo: quem tem a ardósia aberta vê cada traço e o teu cursor.') }
    else { send('live', { live: false }); save(); toast('Ao vivo terminado. A ardósia fica guardada.') }
  }

  function onTitle(v) {
    setTitle(v)
    clearTimeout(timers.current.title)
    timers.current.title = setTimeout(() => supabase.from('boards').update({ title: v.trim() || 'Ardósia sem título' }).eq('id', board.id), 600)
  }

  // Muda o fundo e ajusta a cor do traço: o preto passa a branco num fundo escuro e vice-versa
  function pickBg(b) {
    const a = api.current; if (!a || b.bg === bgRef.current) return
    const oldInk = inkFor(bgRef.current)
    const els = a.getSceneElementsIncludingDeleted()
    const recolor = oldInk !== b.ink
    a.updateScene({
      elements: recolor ? els.map((e) => (e.strokeColor === oldInk ? newElementWith(e, { strokeColor: b.ink }) : e)) : els,
      appState: { viewBackgroundColor: b.bg, currentItemStrokeColor: b.ink },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    })
  }

  const statusText = { saved: 'Guardado', dirty: 'Alterações por guardar', saving: 'A guardar…', error: 'Erro ao guardar' }[status]
  return (
    <div className="board-page">
      <header className="board-head">
        <Link to="/painel" className="btn ghost" aria-label="Voltar ao painel">←<span className="lbl"> Painel</span></Link>
        <input className="board-title" value={title} onChange={(e) => onTitle(e.target.value)} aria-label="Título da ardósia" maxLength={120} />
        <span className={`save-st ${status}`}>{statusText}</span>
        <div className="board-acts">
          {live && <span className="viewers">{viewers} a ver</span>}
          <button className={`btn ${live ? 'red' : 'blue'}`} onClick={toggleLive}>{live ? 'Terminar ao vivo' : 'Iniciar ao vivo'}</button>
          <button className="btn" onClick={() => setShare(true)}>Partilhar</button>
        </div>
      </header>
      <div className="board-stage ard-custom" ref={stageRef}>
        <ArdosiaToolbar apiRef={api} stageRef={stageRef} tool={tool} bg={bg} onPickBg={pickBg} />
        <Excalidraw
          excalidrawAPI={(a) => { api.current = a }}
          initialData={initialData}
          onChange={onChange}
          onPointerUpdate={({ pointer, button }) => {
            if (!liveRef.current) return
            const n = Date.now(); if (n - lastPtr.current < 50) return
            lastPtr.current = n; send('pointer', { pointer, button })
          }}
          langCode="pt-BR"
          name={title}
          UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false } }}
        >
          <Menu owner />
        </Excalidraw>
      </div>
      {share && <ShareDialog board={board} onClose={() => setShare(false)} toast={toast} />}
      {toastNode}
    </div>
  )
}

function ShareDialog({ board, onClose, toast }) {
  const { user } = useAuth()
  const [groups, setGroups] = useState(null)
  const [sel, setSel] = useState(new Set())
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    Promise.all([
      supabase.from('groups').select('id, name, kind, group_members(count)').eq('owner_id', user.id).order('created_at'),
      supabase.from('board_shares').select('group_id').eq('board_id', board.id),
    ]).then(([g, s]) => { setGroups(g.data || []); setSel(new Set((s.data || []).map((x) => x.group_id))) })
  }, [board.id, user.id])
  async function saveShares() {
    setBusy(true)
    const ids = [...sel]
    const del = supabase.from('board_shares').delete().eq('board_id', board.id)
    const { error: e1 } = ids.length ? await del.not('group_id', 'in', `(${ids.join(',')})`) : await del
    const { error: e2 } = ids.length ? await supabase.from('board_shares').upsert(ids.map((group_id) => ({ board_id: board.id, group_id })), { onConflict: 'board_id,group_id', ignoreDuplicates: true }) : { error: null }
    setBusy(false)
    if (e1 || e2) return toast(friendlyError(e1 || e2))
    toast(ids.length ? 'Partilha atualizada' : 'Esta ardósia deixou de estar partilhada'); onClose()
  }
  return (
    <Modal title="Partilhar a ardósia" onClose={onClose}>
      <p className="muted">Quem estiver nos grupos escolhidos vê esta ardósia no seu painel e pode acompanhá-lo ao vivo.</p>
      {!groups && <p>A carregar…</p>}
      {groups && !groups.length && <p className="empty">Ainda não criaste nenhuma turma ou equipa. Cria uma no painel e volta aqui.</p>}
      <div className="checks">
        {(groups || []).map((g) => {
          const n = g.group_members?.[0]?.count ?? 0, w = words(g.kind)
          return (
            <label key={g.id} className="check">
              <input type="checkbox" checked={sel.has(g.id)} onChange={(e) => { const s = new Set(sel); e.target.checked ? s.add(g.id) : s.delete(g.id); setSel(s) }} />
              <span>{g.name}</span><small>{w.One} · {n} {n === 1 ? w.member : w.members}</small>
            </label>
          )
        })}
      </div>
      <div className="row">
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
        {groups?.length > 0 && <button className="btn blue" disabled={busy} onClick={saveShares}>Guardar</button>}
      </div>
    </Modal>
  )
}

/* ======================= quem vê ======================= */
export function Viewer({ board }) {
  const { user, name } = useAuth()
  const [title, setTitle] = useState(board.title)
  const [live, setLive] = useState(board.is_live)
  const [ownerOnline, setOwnerOnline] = useState(false)
  const [ownerName, setOwnerName] = useState('')
  const [gone, setGone] = useState(false)
  const api = useRef(null)
  const els = useRef(new Map((board.scene?.elements || []).map((e) => [e.id, e])))
  const draft = useRef(null)
  const raf = useRef(0)
  const fileT = useRef(0)
  const ownerNameRef = useRef('')
  const initialData = useMemo(() => initialDataFrom(board), [board])

  async function refetchFiles() {
    const [{ data }, extra] = await Promise.all([
      supabase.from('boards').select('scene').eq('id', board.id).maybeSingle(),
      fetchBoardFiles(board.id),
    ])
    const f = [...Object.values(data?.scene?.files || {}), ...extra]
    if (f.length) api.current?.addFiles(f)
  }
  function apply() {
    raf.current = 0
    const a = api.current; if (!a) return
    const list = [...els.current.values()].sort(byIndex)
    if (draft.current && !els.current.has(draft.current.id)) list.push(draft.current)
    a.updateScene({ elements: list, captureUpdate: CaptureUpdateAction.NEVER })
    const files = a.getFiles()
    if (list.some((e) => e.type === 'image' && !e.isDeleted && e.fileId && !files[e.fileId])) {
      clearTimeout(fileT.current); fileT.current = setTimeout(refetchFiles, 1500)
    }
  }
  const schedule = () => { if (!raf.current) raf.current = requestAnimationFrame(apply) }
  const setViewBg = (c) => api.current?.updateScene({ appState: { viewBackgroundColor: c }, captureUpdate: CaptureUpdateAction.NEVER })
  const clearPointer = () => api.current?.updateScene({ collaborators: new Map(), captureUpdate: CaptureUpdateAction.NEVER })

  useEffect(() => {
    supabase.from('profiles').select('full_name').eq('id', board.owner_id).maybeSingle().then(({ data }) => {
      ownerNameRef.current = data?.full_name || ''; setOwnerName(data?.full_name || '')
    })
    const c = supabase.channel(`board:${board.id}`, { config: { broadcast: { self: false }, presence: { key: user.id } } })
    c.on('broadcast', { event: 'scene' }, ({ payload }) => {
      if (payload.bg) setViewBg(payload.bg)
      if (payload.full) els.current = new Map(payload.elements.map((e) => [e.id, e]))
      else for (const e of payload.elements) els.current.set(e.id, e)
      draft.current = payload.draft || null
      setLive(true); schedule()
    })
      .on('broadcast', { event: 'pointer' }, ({ payload }) => {
        api.current?.updateScene({
          collaborators: new Map([['autor', { pointer: payload.pointer, button: payload.button, username: ownerNameRef.current || 'Autor', color: LIVE_COLOR }]]),
          captureUpdate: CaptureUpdateAction.NEVER,
        })
      })
      .on('broadcast', { event: 'bg' }, ({ payload }) => setViewBg(payload.bg))
      .on('broadcast', { event: 'live' }, ({ payload }) => {
        setLive(payload.live)
        if (!payload.live) { draft.current = null; clearPointer(); schedule() }
      })
      .on('presence', { event: 'sync' }, () => {
        const st = c.presenceState()
        setOwnerOnline(Boolean(st[board.owner_id]?.some((p) => p.role === 'owner')))
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'boards', filter: `id=eq.${board.id}` }, ({ new: row }) => {
        setTitle(row.title); setLive(row.is_live)
        if (row.scene) {
          if (row.scene.appState?.viewBackgroundColor) setViewBg(row.scene.appState.viewBackgroundColor)
          if (!row.is_live) { els.current = new Map((row.scene.elements || []).map((e) => [e.id, e])); draft.current = null; clearPointer(); schedule() }
          const f = Object.values(row.scene.files || {}); if (f.length) api.current?.addFiles(f)
        }
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'boards', filter: `id=eq.${board.id}` }, () => setGone(true))
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') { c.track({ role: 'viewer', name }); c.send({ type: 'broadcast', event: 'hello', payload: {} }) }
      })
    return () => { cancelAnimationFrame(raf.current); clearTimeout(fileT.current); supabase.removeChannel(c) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board.id])

  return (
    <div className="board-page">
      <header className="board-head">
        <Link to="/painel" className="btn ghost" aria-label="Voltar ao painel">←<span className="lbl"> Painel</span></Link>
        <h1 className="board-title ro">{title}</h1>
        <div className="board-acts">
          {live && ownerOnline ? <LiveBadge>Ao vivo{ownerName ? ` · ${ownerName}` : ''}</LiveBadge>
            : <span className="save-st saved">{ownerName ? `Ardósia de ${ownerName}` : 'Só leitura'}</span>}
          <button className="btn" onClick={() => api.current?.scrollToContent(undefined, { fitToContent: true, animate: true })}>Ajustar</button>
        </div>
      </header>
      {gone && <div className="banner warn"><span>Esta ardósia foi apagada por quem a criou.</span><Link className="btn" to="/painel">Voltar ao painel</Link></div>}
      <div className="board-stage">
        <Excalidraw
          excalidrawAPI={(a) => { api.current = a }}
          initialData={initialData}
          viewModeEnabled
          isCollaborating={live}
          langCode="pt-BR"
          name={title}
          UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, clearCanvas: false } }}
        >
          <Menu />
        </Excalidraw>
      </div>
    </div>
  )
}
