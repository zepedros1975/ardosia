import { Logo } from './ui'

export default function NotConfigured() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Logo />
        <h1>Falta ligar a base de dados</h1>
        <p className="muted">
          O site já funciona, mas para criar contas e guardar quadros a Ardósia precisa de um projeto Supabase.
          Segue o passo 2 do guia <b>COMO-PUBLICAR.md</b> e preenche as variáveis
          <code> VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>.
        </p>
      </div>
    </main>
  )
}
