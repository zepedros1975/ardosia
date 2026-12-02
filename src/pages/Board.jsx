import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Excalidraw, MainMenu, CaptureUpdateAction, hashElementsVersion } from '@excalidraw/excalidraw'
import '@excalidraw/excalidraw/index.css'
import { supabase, friendlyError, words } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Logo, Modal, useToast, LiveBadge } from '../components/ui'

const LIVE_COLOR = { background: '#ff7a59', stroke: '#ff7a59' }
const byIndex = (a, b) => ((a.index || '') < (b.index || '') ? -1 : (a.index || '') > (b.index || '') ? 1 : 0)

function initialDataFrom(board) {
  const s = board.scene || {}
  return {
    elements: s.elements || [],
    files: s.files || {},
    appState: { viewBackgroundColor: s.appState?.viewBackgroundColor || '#ffffff' },
    scrollToContent: true,
  }
}

function Menu({ owner }) {
  return (
    <MainMenu>
      <MainMenu.DefaultItems.SaveAsImage />
      {owner && <MainMenu.DefaultItems.Export />}
      {owner && <MainMenu.DefaultItems.ClearCanvas />}
      <MainMenu.DefaultItems.ToggleTheme />
      {owner && <MainMenu.DefaultItems.ChangeCanvasBackground />}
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
    supabase.from('boards').select('*').eq('id', id).maybeSingle().then(({ data, error }) => {
      if (error) setErr(friendlyError(error))
      else if (!data) setErr('Esta ardósia não existe ou não foi partilhada contigo.')
      else setBoard(data)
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
  const initialData = useMemo(() => initialDataFrom(board), [board])

  const setSt = (s) => { statusRef.current = s; setStatus(s) }

  function send(event, payload) { ch.current?.send({ type: 'broadcast', event, payload }) }
  function sendFull() {
    const els = api.current?.getSceneElements() || []
    sent.current = new Map(els.map((e) => [e.id, e.version]))
    send('scene', { full: true, elements: els })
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
    const { error } = await supabase.from('boards')
      .update({ scene: { elements: els, files: used, appState: { viewBackgroundColor: a.getAppState().viewBackgroundColor } } })
      .eq('id', board.id)
    setSt(error ? 'error' : statusRef.current === 'dirty' ? 'dirty' : 'saved')
    if (error) toast('Não foi possível guardar. Verifica a ligação.')
  }

  function onChange(elements, appState, files) {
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
      <div className="board-stage">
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
    const { data } = await supabase.from('boards').select('scene').eq('id', board.id).maybeSingle()
    const f = Object.values(data?.scene?.files || {})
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
  const clearPointer = () => api.current?.updateScene({ collaborators: new Map(), captureUpdate: CaptureUpdateAction.NEVER })

  useEffect(() => {
    supabase.from('profiles').select('full_name').eq('id', board.owner_id).maybeSingle().then(({ data }) => {
      ownerNameRef.current = data?.full_name || ''; setOwnerName(data?.full_name || '')
    })
    const c = supabase.channel(`board:${board.id}`, { config: { broadcast: { self: false }, presence: { key: user.id } } })
    c.on('broadcast', { event: 'scene' }, ({ payload }) => {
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
