import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, makeCode, words, getSegment, when, friendlyError } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { AppHeader, Modal, useToast, CopyButton, LiveBadge } from '../components/ui'

function BoardCard({ b, groupsById, mine, onDelete }) {
  const shares = (b.board_shares || []).map((s) => groupsById[s.group_id]).filter(Boolean)
  return (
    <article className="bcard">
      <Link to={`/quadro/${b.id}`} className="bcard-slate" aria-label={`Abrir ${b.title}`}>
        <span className="bcard-chalk">{b.title}</span>
        {b.is_live && <LiveBadge />}
      </Link>
      <div className="bcard-meta">
        <h3>{b.title}</h3>
        {mine && (
          <div className="chips">
            {shares.length ? shares.map((g) => <span key={g.id} className="chip">{g.name}</span>) : <span className="chip off">Não partilhado</span>}
          </div>
        )}
        {!mine && b.ownerName && <small>de {b.ownerName}</small>}
        <small>Atualizado {when(b.updated_at)}</small>
      </div>
      {mine && <button className="btn ghost sm bcard-del" onClick={() => onDelete(b)}>Apagar</button>}
    </article>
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
  const seg = getSegment()
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [manage, setManage] = useState(null)
  const [newG, setNewG] = useState({ name: '', kind: seg === 'empresas' ? 'equipa' : 'turma' })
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
    const { data: b, error } = await supabase.from('boards').insert({ owner_id: user.id, title: 'Quadro sem título' }).select('id').single()
    if (error) return toast(friendlyError(error))
    nav(`/quadro/${b.id}`)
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
    setCode(''); toast('Entraste no grupo. Os quadros partilhados aparecem já aqui.'); load()
  }

  if (err) return <><AppHeader /><main className="wrap dash"><p className="msg err">{err}</p><button className="btn" onClick={() => { setErr(''); load() }}>Tentar outra vez</button></main></>
  if (!data) return <><AppHeader /><div className="center-load">A carregar o painel…</div></>

  const liveShared = data.shared.filter((b) => b.is_live)
  const sharedByGroup = data.member.map((g) => ({ g, boards: data.shared.filter((b) => (b.board_shares || []).some((s) => s.group_id === g.id)) }))
  const ownedKinds = new Set(data.own.map((g) => g.kind))
  const groupLabel = ownedKinds.size === 1 ? words([...ownedKinds][0]).Many : seg === 'empresas' ? 'Equipas' : 'Turmas'

  return (
    <>
      <AppHeader />
      <main className="wrap dash">
        {liveShared.map((b) => (
          <div className="banner" key={b.id}>
            <LiveBadge />
            <span><b>{b.title}</b> está a ser escrito agora{b.ownerName ? ` por ${b.ownerName}` : ''}.</span>
            <Link className="btn red" to={`/quadro/${b.id}`}>Acompanhar</Link>
          </div>
        ))}

        <section>
          <div className="sec-h"><h2>Os meus quadros</h2></div>
          <div className="bgrid">
            <button className="newcard" onClick={newBoard}><span aria-hidden="true">+</span>Novo quadro</button>
            {data.mine.map((b) => <BoardCard key={b.id} b={b} groupsById={groupsById} mine onDelete={setConfirm} />)}
          </div>
        </section>

        {data.member.length > 0 && (
          <section>
            <div className="sec-h"><h2>Partilhados comigo</h2></div>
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
                  : <p className="empty">Ainda não há quadros partilhados com esta {words(g.kind).one}.</p>}
              </div>
            ))}
          </section>
        )}

        <section>
          <div className="sec-h"><h2>{groupLabel}</h2><p className="muted">Crie um grupo para partilhar quadros, ou entre num com o código que lhe deram.</p></div>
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
              <h3>Criar {newG.kind === 'equipa' ? 'equipa' : 'turma'}</h3>
              <div className="seg-switch" role="radiogroup" aria-label="Tipo de grupo">
                {['turma', 'equipa'].map((k) => (
                  <button type="button" key={k} role="radio" aria-checked={newG.kind === k} className={newG.kind === k ? 'on' : ''} onClick={() => setNewG({ ...newG, kind: k })}>{words(k).One}</button>
                ))}
              </div>
              <input className="field" value={newG.name} onChange={(e) => setNewG({ ...newG, name: e.target.value })} placeholder={newG.kind === 'equipa' ? 'Ex.: Marketing' : 'Ex.: 10.º A'} aria-label="Nome do grupo" required maxLength={80} />
              <button className="btn blue">Criar</button>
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

      {manage && <Members g={manage} onClose={() => { setManage(null); load() }} toast={toast} />}
      {confirm && (
        <Modal title={confirm.group ? `Apagar a ${words(confirm.group.kind).one} ${confirm.group.name}?` : `Apagar "${confirm.title}"?`} onClose={() => setConfirm(null)}>
          <p className="muted">{confirm.group ? 'Os membros saem do grupo e deixam de ver os quadros partilhados com ele. Os quadros continuam teus.' : 'O quadro desaparece para ti e para quem o tinha partilhado. Isto não pode ser desfeito.'}</p>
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
