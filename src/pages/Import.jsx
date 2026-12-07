import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { uploadBoardFiles } from '../lib/boardFiles'
import { useAuth } from '../lib/auth'
import { Logo } from '../components/ui'

// Recebe uma captura feita com a extensão "Ardósia" para o Chrome
// (página + anotações) e cria uma ardósia nova com ela.

const rnd = () => Math.floor(Math.random() * 2 ** 31)
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}${rnd()}`).replace(/-/g, '').slice(0, 21)
const num = (v) => typeof v === 'number' && Number.isFinite(v)

function base(extra) {
  return {
    angle: 0, strokeColor: '#e03131', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 1,
    strokeStyle: 'solid', roughness: 0, opacity: 100, groupIds: [], frameId: null, roundness: null,
    seed: rnd(), version: 1, versionNonce: rnd(), isDeleted: false, boundElements: null,
    updated: Date.now(), link: null, locked: false, ...extra,
  }
}

// Transforma a captura em elementos do Excalidraw: a página fica por baixo (bloqueada)
// e cada traço passa a ser um desenho à mão livre, que continua editável.
export function captureToScene(cap) {
  const img = cap?.image
  if (!img || typeof img.dataURL !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(img.dataURL)) throw new Error('Captura inválida.')
  if (img.dataURL.length > 12_000_000) throw new Error('A captura é demasiado grande.')
  if (!num(img.width) || !num(img.height) || img.width <= 0 || img.height <= 0) throw new Error('Captura inválida.')
  const fileId = rid()
  const file = { id: fileId, dataURL: img.dataURL, mimeType: img.dataURL.slice(5, img.dataURL.indexOf(';')), created: Date.now() }
  const elements = [base({
    id: rid(), type: 'image', x: 0, y: 0, width: img.width, height: img.height, fileId, status: 'saved',
    scale: [1, 1], crop: null, strokeColor: 'transparent', locked: true,
  })]
  for (const st of (Array.isArray(cap.strokes) ? cap.strokes : []).slice(0, 3000)) {
    const pts = (Array.isArray(st.points) ? st.points : []).filter((p) => Array.isArray(p) && num(p[0]) && num(p[1])).slice(0, 8000)
    if (!pts.length) continue
    const [x0, y0] = pts[0]
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const [x, y] of pts) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y) }
    const color = /^#[0-9a-f]{3,8}$/i.test(st.color) ? st.color : '#e03131'
    const w = num(st.width) ? Math.min(Math.max(st.width, 1), 60) : 3
    elements.push(base({
      id: rid(), type: 'freedraw', x: x0, y: y0, width: maxX - minX, height: maxY - minY,
      points: (pts.length === 1 ? [pts[0], [pts[0][0] + 0.5, pts[0][1] + 0.5]] : pts).map(([x, y]) => [x - x0, y - y0]),
      pressures: [], simulatePressure: true, lastCommittedPoint: null,
      strokeColor: color, strokeWidth: w / 3,
      opacity: num(st.opacity) ? Math.round(Math.min(Math.max(st.opacity, 0.05), 1) * 100) : 100,
    }))
  }
  const title = `Anotação · ${String(cap.title || cap.url || 'página').slice(0, 100)}`
  return { elements, file, title }
}

export default function Import() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [msg, setMsg] = useState('A receber a captura da extensão…')
  const [err, setErr] = useState('')
  const busy = useRef(false)

  useEffect(() => {
    let got = false
    // a extensão responde a "pronto" com a captura guardada
    const ping = () => window.postMessage({ source: 'ardosia-app', type: 'ready' }, window.location.origin)
    const iv = setInterval(ping, 400); ping()
    const giveUp = setTimeout(() => { if (!got) { clearInterval(iv); setErr('Não encontrei nenhuma captura. Abre a página que queres anotar, escreve com a extensão Ardósia e carrega em "Guardar na Ardósia".') } }, 6000)

    async function onMsg(e) {
      if (e.source !== window || e.origin !== window.location.origin) return
      const d = e.data
      if (!d || d.source !== 'ardosia-ext' || d.type !== 'capture' || busy.current) return
      got = true; busy.current = true; clearInterval(iv); clearTimeout(giveUp)
      try {
        const { elements, file, title } = captureToScene(d.payload)
        setMsg('A criar a ardósia…')
        const { data: b, error } = await supabase.from('boards')
          .insert({ owner_id: user.id, title, scene: { elements, files: {}, appState: { viewBackgroundColor: '#ffffff' } } })
          .select('id').single()
        if (error) throw error
        setMsg('A guardar a imagem da página…')
        const ok = await uploadBoardFiles(b.id, [file])
        if (!ok.length) {
          const { error: e2 } = await supabase.from('boards')
            .update({ scene: { elements, files: { [file.id]: file }, appState: { viewBackgroundColor: '#ffffff' } } }).eq('id', b.id)
          if (e2) throw e2
        }
        window.postMessage({ source: 'ardosia-app', type: 'done' }, window.location.origin)
        nav(`/ardosia/${b.id}`, { replace: true })
      } catch (ex) {
        setErr(ex?.message?.startsWith('Captura') || ex?.message?.startsWith('A captura') ? ex.message : friendlyError(ex))
        busy.current = false
      }
    }
    window.addEventListener('message', onMsg)
    return () => { window.removeEventListener('message', onMsg); clearInterval(iv); clearTimeout(giveUp) }
  }, [user.id, nav])

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Logo />
        <h1>{err ? 'Não foi possível importar' : 'A importar a tua anotação'}</h1>
        <p className="muted" role="status">{err || msg}</p>
        {err && <Link className="btn blue" to="/painel">Ir para o painel</Link>}
      </div>
    </main>
  )
}
