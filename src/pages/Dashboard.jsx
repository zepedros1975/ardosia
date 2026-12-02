import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, makeCode, words, getSegment, when, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { AppHeader, Modal, useToast, CopyButton, LiveBadge } from '../components/ui'

function BoardCard({ b, groupsById, mine, onDelete }) {
  const shares = (b.board_shares || []).map((s) => groupsById[s.group_id]).filter(Boolean)
  return (
    <article className="bcard">
      <Link to={`/ardosia/${b.id}`} className="bcard-slate" aria-label={`Abrir ${b.title}`}>
        <span className="bcard-chalk">{b.title}</span>
        {b.is_live && <LiveBadge />}
      </Link>
      <div className="bcard-meta">
        <h3>{b.title}</h3>
        {mine && (
          <div className="chips">
            {shares.length ? shares.map((g) => <span key={g.id} className="chip">{g.name}</span>) : <span className="chip off">Não partilhada</span>}
          </div>
        )}
        {!mine && b.ownerName && <small>de {b.ownerName}</small>}
        <small>Atualizada {when(b.updated_at)}</small>
      </div>
      {mine && <button className="btn ghost sm bcard-del" onClick={() => onDelete(b)}>Apagar</button>}
    </article>
  )
}

// Lê um ficheiro CSV (Excel em PT costuma usar ";" e acentos em Windows-1252)
async function readCsvNames(file) {
  const buf = await file.arrayBuffer()
  let text
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { text = new TextDecoder('windows-1252').decode(buf) }
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const names = lines.map((l) => {
    const sep = l.includes(';') ? ';' : l.includes('\t') ? '\t' : ','
    let cell = l.startsWith('"') ? l.slice(1, l.indexOf('"', 1) > 0 ? l.indexOf('"', 1) : undefined) : l.split(sep)[0]
    return cell.replace(/""/g, '"').trim().slice(0, 80)
  }).filter(Boolean)
  if (names.length && /^(nome|name|turma|turmas|equipa|equipas|grupo)$/i.test(names[0])) names.shift()
  return names
}

function downloadTemplate(kind) {
  const ex = kind === 'equipa' ? ['nome', 'Marketing', 'Vendas', 'Projeto Norte'] : ['nome', '10.º A', '10.º B', '11.º A']
  const blob = new Blob(['﻿' + ex.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = kind === 'equipa' ? 'modelo-equipas.csv' : 'modelo-turmas.csv'
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function ImportCsv({ kind, existing, onClose, onDone, userId, toast }) {
  const w = words(kind)
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const have = new Set(existing.map((n) => n.toLowerCase()))

  async function pick(e) {
    const file = e.target.files?.[0]; if (!file) return
    setErr('')
    try {
      const names = await readCsvNames(file)
      const seen = new Set()
      const list = names.map((n) => {
        const k = n.toLowerCase()
        const status = have.has(k) ? 'existe' : seen.has(k) ? 'repetida' : 'nova'
        seen.add(k); return { name: n, status }
      })
      if (!list.length) setErr('Não encontrei nomes neste ficheiro. A primeira coluna deve ter um nome por linha.')
      setRows(list)
    } catch { setErr('Não consegui ler o ficheiro. Confirma que é um CSV.') }
  }

  async function run() {
    const todo = rows.filter((r) => r.status === 'nova').map((r) => r.name)
    setBusy(true); let ok = 0
    for (const name of todo) {
      for (let i = 0; i < 4; i++) {
        const { error } = await supabase.from('groups').insert({ owner_id: userId, name, kind, join_code: makeCode() })
        if (!error) { ok++; break }
        if (!/duplicate|unique/i.test(error.message)) { setBusy(false); setErr(friendlyError(error)); toast(`${ok} ${w.many} importadas`); return onDone() }
      }
    }
    setBusy(false); toast(`${ok} ${ok === 1 ? w.one : w.many} ${ok === 1 ? 'criada' : 'criadas'}`); onDone(); onClose()
  }

  const novas = rows?.filter((r) => r.status === 'nova').length ?? 0
  return (
    <Modal title={`Importar ${w.many} de um CSV`} onClose={onClose} wide>
      <p className="muted">Um nome de {w.one} por linha, na primeira coluna. Pode exportar do Excel como <b>CSV</b>. As {w.many} que já tem não são duplicadas.</p>
      <div className="row left">
        <label className="btn">Escolher ficheiro CSV<input type="file" accept=".csv,text/csv,.txt" onChange={pick} hidden /></label>
        <button type="button" className="btn ghost" onClick={() => downloadTemplate(kind)}>Descarregar modelo</button>
      </div>
      {err && <p className="msg err" role="alert">{err}</p>}
      {rows && rows.length > 0 && (
        <ul className="csv-list">
          {rows.map((r, i) => (
            <li key={i} className={r.status}><span>{r.name}</span><small>{r.status === 'nova' ? 'Nova' : r.status === 'existe' ? 'Já existe' : 'Repetida no ficheiro'}</small></li>
          ))}
        </ul>
      )}
      <div className="row">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn blue" disabled={!novas || busy} onClick={run}>{busy ? 'A criar…' : `Criar ${novas} ${novas === 1 ? w.one : w.many}`}</button>
      </div>
    </Modal>
  )
}

function Members({ g, onClose, toast }) {
  const [list, setList] = useState(null)
  const w = words(g.kind)
  const load = useCallback(async () => {
    const { data: m } = await supabase.from('group_members').select('user_id, joined_at').eq('group_id', g.id).order('joined_at')
    const ids = (m || []).map((x) => x.user_id)
    const { data: p } = ids.length ? await supabase.from('profiles').select('id, full_name').in('id', ids) : { data: [] }
    const names = Object.fromEntries((p || []).map((x) => [x.id, x.full_name]))
    setList((m || []).map((x) => ({ ...x, name: names[x.user_id] || 'Sem nome' })))
  }, [g.id])
  useEffect(() => { load() }, [load])
  const link = `${window.location.origin}/convite/${g.join_code}`
  return (
    <Modal title={`${w.One} ${g.name}`} onClose={onClose} wide>
      <div className="invite">
        <div><span className="muted small">Código</span><b className="code">{g.join_code}</b></div>
        <div className="invite-link"><span className="muted small">Link de convite</span><code>{link}</code></div>
        <CopyButton text={link} label="Copiar link" />
      </div>
      <h3>{list ? `${list.length} ${list.length === 1 ? w.member : w.members}` : 'A carregar…'}</h3>
      {list && !list.length && <p className="muted">Ainda ninguém entrou. Envia o link ou dita o código.</p>}
      <ul className="members">
        {(list || []).map((m) => (
          <li key={m.user_id}><span>{m.name}</span><small className="muted">entrou {when(m.joined_at)}</small>
            <button className="btn ghost sm" onClick={async () => {
              await supabase.from('group_members').delete().eq('group_id', g.id).eq('user_id', m.user_id)
              toast(`${m.name} saiu da ${w.one}`); load()
            }}>Remover</button></li>
        ))}
      </ul>
      <div className="row"><button className="btn" onClick={onClose}>Fechar</button></div>
    </Modal>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [toastNode, toast] = useToast()
  const seg = user?.user_metadata?.account_type || getSegment()
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [manage, setManage] = useState(null)
  const kind = seg === 'empresas' ? 'equipa' : 'turma'
  const W = words(kind)
  const [newG, setNewG] = useState({ name: '', kind })
  const [importing, setImporting] = useState(false)
  const [code, setCode] = useState('')

  const load = useCallback(async () => {
    try {
      const [own, mem, mine, shared] = await Promise.all([
        supabase.from('groups').select('*, group_members(count)').eq('owner_id', user.id).order('created_at'),
        supabase.from('group_members').select('group_id, groups(*)').eq('user_id', user.id),
        supabase.from('boards').select('id, title, is_live, updated_at, board_shares(group_id)').eq('owner_id', user.id).order('updated_at', { ascending: false }),
        supabase.from('boards').select('id, title, is_live, updated_at, owner_id, board_shares(group_id)').neq('owner_id', user.id).order('updated_at', { ascending: false }),
      ])
      for (const r of [own, mem, mine, shared]) if (r.error) throw r.error
      const ownerIds = [...new Set(shared.data.map((b) => b.owner_id))]
      const { data: owners } = ownerIds.length ? await supabase.from('profiles').select('id, full_name').in('id', ownerIds) : { data: [] }
      const on = Object.fromEntries((owners || []).map((o) => [o.id, o.full_name]))
      setData({
        own: own.data,
        member: mem.data.map((m) => m.groups).filter(Boolean),
        mine: mine.data,
        shared: shared.data.map((b) => ({ ...b, ownerName: on[b.owner_id] })),
      })
    } catch (e) { setErr(friendlyError(e)) }
  }, [user.id])

  useEffect(() => {
    load()
    const t = setInterval(load, 20000)
    const f = () => load()
    window.addEventListener('focus', f)
    return () => { clearInterval(t); window.removeEventListener('focus', f) }
  }, [load])

  const groupsById = useMemo(() => Object.fromEntries([...(data?.own || []), ...(data?.member || [])].map((g) => [g.id, g])), [data])

  async function newBoard() {
    const { data: b, error } = await supabase.from('boards').insert({ owner_id: user.id, title: 'Ardósia sem título' }).select('id').single()
    if (error) return toast(friendlyError(error))
    nav(`/ardosia/${b.id}`)
  }
  async function createGroup(e) {
    e.preventDefault()
    const name = newG.name.trim(); if (!name) return
    for (let i = 0; i < 4; i++) {
      const { error } = await supabase.from('groups').insert({ owner_id: user.id, name, kind: newG.kind, join_code: makeCode() })
      if (!error) { setNewG({ ...newG, name: '' }); toast(`${words(newG.kind).One} ${name} criada`); return load() }
      if (!/duplicate|unique/i.test(error.message)) return toast(friendlyError(error))
    }
  }
  async function join(e) {
    e.preventDefault()
    const { error } = await supabase.rpc('join_group', { code: code.trim() })
    if (error) return toast(friendlyError(error))
    setCode(''); toast('Entraste no grupo. As ardósias partilhadas aparecem já aqui.'); load()
  }

  if (err) return <><AppHeader /><main className="wrap dash"><p className="msg err">{err}</p><button className="btn" onClick={() => { setErr(''); load() }}>Tentar outra vez</button></main></>
  if (!data) return <><AppHeader /><div className="center-load">A carregar o painel…</div></>

  const liveShared = data.shared.filter((b) => b.is_live)
  const sharedByGroup = data.member.map((g) => ({ g, boards: data.shared.filter((b) => (b.board_shares || []).some((s) => s.group_id === g.id)) }))
  const groupLabel = W.Many

  return (
    <>
      <AppHeader />
      <main className="wrap dash">
        {liveShared.map((b) => (
          <div className="banner" key={b.id}>
            <LiveBadge />
            <span><b>{b.title}</b> está a ser escrito agora{b.ownerName ? ` por ${b.ownerName}` : ''}.</span>
            <Link className="btn red" to={`/ardosia/${b.id}`}>Acompanhar</Link>
          </div>
        ))}

        <section>
          <div className="sec-h"><h2>As minhas ardósias</h2></div>
          <div className="bgrid">
            <button className="newcard" onClick={newBoard}><span aria-hidden="true">+</span>Nova ardósia</button>
            {data.mine.map((b) => <BoardCard key={b.id} b={b} groupsById={groupsById} mine onDelete={setConfirm} />)}
          </div>
        </section>

        {data.member.length > 0 && (
          <section>
            <div className="sec-h"><h2>Partilhadas comigo</h2></div>
            {sharedByGroup.map(({ g, boards }) => (
              <div key={g.id} className="shared-group">
                <div className="shared-h">
                  <h3>{g.name}</h3>
                  <button className="btn ghost sm" onClick={async () => {
                    await supabase.from('group_members').delete().eq('group_id', g.id).eq('user_id', user.id)
                    toast(`Saíste da ${words(g.kind).one} ${g.name}`); load()
                  }}>Sair da {words(g.kind).one}</button>
                </div>
                {boards.length ? <div className="bgrid">{boards.map((b) => <BoardCard key={b.id} b={b} groupsById={groupsById} />)}</div>
                  : <p className="empty">Ainda não há ardósias partilhadas com esta {words(g.kind).one}.</p>}
              </div>
            ))}
          </section>
        )}

        <section>
          <div className="sec-h"><h2>{groupLabel}</h2><p className="muted">Crie uma {W.one} (ou importe várias de um CSV) para partilhar ardósias, ou entre numa com o código que lhe deram.</p></div>
          <div className="ggrid">
            {data.own.map((g) => {
              const w = words(g.kind), n = g.group_members?.[0]?.count ?? 0
              return (
                <article key={g.id} className="gcard">
                  <span className="kind">{w.One}</span>
                  <h3>{g.name}</h3>
                  <p className="muted">{n} {n === 1 ? w.member : w.members}</p>
                  <p>Código <b className="code">{g.join_code}</b></p>
                  <div className="row left">
                    <button className="btn sm" onClick={() => setManage(g)}>Convidar e gerir</button>
                    <button className="btn ghost sm" onClick={() => setConfirm({ group: g })}>Apagar</button>
                  </div>
                </article>
              )
            })}
            <form className="gcard form" onSubmit={createGroup}>
              <h3>Criar {W.one}</h3>
              <input className="field" value={newG.name} onChange={(e) => setNewG({ ...newG, name: e.target.value })} placeholder={kind === 'equipa' ? 'Ex.: Marketing' : 'Ex.: 10.º A'} aria-label={`Nome da ${W.one}`} required maxLength={80} />
              <div className="row left">
                <button className="btn blue">Criar</button>
                <button type="button" className="btn ghost" onClick={() => setImporting(true)}>Importar CSV</button>
              </div>
            </form>
            <form className="gcard form" onSubmit={join}>
              <h3>Entrar com código</h3>
              <p className="muted small">O professor ou o responsável da equipa dá-lhe um código de 6 letras.</p>
              <input className="field code-in" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Ex.: K7MQ2P" aria-label="Código do grupo" required maxLength={12} />
              <button className="btn">Entrar</button>
            </form>
          </div>
        </section>
      </main>

      {importing && <ImportCsv kind={kind} existing={data.own.filter((g) => g.kind === kind).map((g) => g.name)} userId={user.id} toast={toast} onClose={() => setImporting(false)} onDone={load} />}
      {manage && <Members g={manage} onClose={() => { setManage(null); load() }} toast={toast} />}
      {confirm && (
        <Modal title={confirm.group ? `Apagar a ${words(confirm.group.kind).one} ${confirm.group.name}?` : `Apagar "${confirm.title}"?`} onClose={() => setConfirm(null)}>
          <p className="muted">{confirm.group ? 'Os membros saem do grupo e deixam de ver as ardósias partilhadas com ele. As ardósias continuam tuas.' : 'A ardósia desaparece para ti e para quem a tinha partilhada. Isto não pode ser desfeito.'}</p>
          <div className="row">
            <button className="btn ghost" onClick={() => setConfirm(null)}>Cancelar</button>
            <button className="btn red" onClick={async () => {
              const r = confirm.group ? await supabase.from('groups').delete().eq('id', confirm.group.id) : await supabase.from('boards').delete().eq('id', confirm.id)
              setConfirm(null); toast(r.error ? friendlyError(r.error) : 'Apagado'); load()
            }}>Apagar</button>
          </div>
        </Modal>
      )}
      {toastNode}
    </>
  )
}
