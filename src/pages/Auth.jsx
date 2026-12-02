import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, configured, friendlyError, getSegment, setSegment } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Logo } from '../components/ui'
import NotConfigured from '../components/NotConfigured'

export default function Auth() {
  const [params, setParams] = useSearchParams()
  const mode = params.get('modo') || 'entrar'
  const next = params.get('next') || '/painel'
  const { user, loading } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [acct, setAcct] = useState(() => (params.get('tipo') === 'empresas' || params.get('tipo') === 'escolas') ? params.get('tipo') : getSegment())

  if (!configured) return <NotConfigured />
  if (!loading && user) return <Navigate to={next} replace />

  const setMode = (m) => { setErr(''); setInfo(''); const p = new URLSearchParams(params); p.set('modo', m); setParams(p, { replace: true }) }
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr(''); setInfo('')
    try {
      if (mode === 'registo') {
        const { data, error } = await supabase.auth.signUp({
          email: f.email.trim(), password: f.password,
          options: { data: { full_name: f.name.trim(), account_type: acct }, emailRedirectTo: window.location.origin + next },
        })
        if (error) throw error
        setSegment(acct)
        if (!data.session) setInfo('Conta criada. Enviámos-te um email: abre o link para confirmares e depois entra.')
        else nav(next, { replace: true })
      } else if (mode === 'recuperar') {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: window.location.origin + '/nova-palavra-passe' })
        if (error) throw error
        setInfo('Se existir uma conta com esse email, vais receber um link para escolher uma nova palavra-passe.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
        if (error) throw error
        nav(next, { replace: true })
      }
    } catch (e2) { setErr(friendlyError(e2)) } finally { setBusy(false) }
  }

  const title = mode === 'registo' ? 'Criar conta' : mode === 'recuperar' ? 'Recuperar a palavra-passe' : 'Entrar na Ardósia'
  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Logo />
        <h1>{title}</h1>
        {mode !== 'recuperar' && (
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'entrar'} className={mode === 'entrar' ? 'on' : ''} onClick={() => setMode('entrar')}>Entrar</button>
            <button type="button" role="tab" aria-selected={mode === 'registo'} className={mode === 'registo' ? 'on' : ''} onClick={() => setMode('registo')}>Criar conta</button>
          </div>
        )}
        {mode === 'registo' && (
          <fieldset className="fld acct">
            <span>Tipo de conta</span>
            <div className="acct-opts" role="radiogroup" aria-label="Tipo de conta">
              {[['escolas', 'Escolar', 'Professores e alunos, organizados por turmas'], ['empresas', 'Empresarial', 'Equipas e reuniões de trabalho']].map(([k, t, d]) => (
                <button type="button" key={k} role="radio" aria-checked={acct === k} className={acct === k ? 'on' : ''} onClick={() => setAcct(k)}>
                  <b>{t}</b><small>{d}</small>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {mode === 'registo' && (
          <label className="fld"><span>O teu nome</span><input required value={f.name} onChange={on('name')} autoComplete="name" placeholder={acct === 'empresas' ? 'Ex.: Rita Silva' : 'Ex.: Ana Costa'} /></label>
        )}
        <label className="fld"><span>Email</span><input required type="email" value={f.email} onChange={on('email')} autoComplete="email" /></label>
        {mode !== 'recuperar' && (
          <label className="fld"><span>Palavra-passe</span><input required type="password" minLength={6} value={f.password} onChange={on('password')} autoComplete={mode === 'registo' ? 'new-password' : 'current-password'} />
            {mode === 'registo' && <small className="muted">Pelo menos 6 caracteres.</small>}</label>
        )}
        {err && <p className="msg err" role="alert">{err}</p>}
        {info && <p className="msg ok" role="status">{info}</p>}
        <button className="btn blue lg full" disabled={busy}>{busy ? 'Um momento…' : title}</button>
        {mode === 'entrar' && <button type="button" className="link" onClick={() => setMode('recuperar')}>Esqueci-me da palavra-passe</button>}
        {mode === 'recuperar' && <button type="button" className="link" onClick={() => setMode('entrar')}>Voltar a entrar</button>}
        <p className="muted small">Vieste convidado? Cria a conta com o teu email e depois entra na turma ou equipa com o código que te deram.</p>
        <Link className="link" to="/">← Voltar ao site</Link>
      </form>
    </main>
  )
}

export function NewPassword() {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  if (!configured) return <NotConfigured />
  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr('')
        const { error } = await supabase.auth.updateUser({ password: pw })
        setBusy(false)
        if (error) setErr(friendlyError(error)); else nav('/painel', { replace: true })
      }}>
        <Logo />
        <h1>Nova palavra-passe</h1>
        <label className="fld"><span>Nova palavra-passe</span><input type="password" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></label>
        {err && <p className="msg err" role="alert">{err}</p>}
        <button className="btn blue lg full" disabled={busy}>Guardar e entrar</button>
      </form>
    </main>
  )
}
