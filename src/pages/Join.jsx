import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, friendlyError } from '../lib/supabase'
import { Logo } from '../components/ui'

export default function Join() {
  const { code } = useParams()
  const nav = useNavigate()
  const [name, setName] = useState(undefined)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase.rpc('group_name_for_code', { code }).then(({ data, error }) => {
      if (error) setErr(friendlyError(error)); else setName(data)
    })
  }, [code])

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Logo />
        {name === undefined && !err && <p>A procurar o convite…</p>}
        {name === null && <><h1>Convite inválido</h1><p className="muted">O código {code} não existe ou o grupo foi apagado.</p></>}
        {name && (
          <>
            <h1>Entrar em {name}</h1>
            <p className="muted">Depois de entrares, vês aqui as ardósias que forem partilhadas com este grupo e podes acompanhá-los ao vivo.</p>
            <button className="btn blue lg full" disabled={busy} onClick={async () => {
              setBusy(true)
              const { error } = await supabase.rpc('join_group', { code })
              setBusy(false)
              if (error) setErr(friendlyError(error)); else nav('/painel', { replace: true })
            }}>{busy ? 'Um momento…' : 'Entrar'}</button>
          </>
        )}
        {err && <p className="msg err" role="alert">{err}</p>}
        <Link className="link" to="/painel">Ir para o painel</Link>
      </div>
    </main>
  )
}
