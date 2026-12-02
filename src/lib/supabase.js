import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const configured = Boolean(url && key && !url.includes('xxxxxxxx'))

export const supabase = configured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function makeCode(n = 6) {
  const a = new Uint32Array(n)
  crypto.getRandomValues(a)
  return Array.from(a, (x) => ALPHABET[x % ALPHABET.length]).join('')
}

// Palavras que mudam entre escolas e empresas
export const WORDS = {
  turma: { one: 'turma', many: 'turmas', One: 'Turma', Many: 'Turmas', member: 'aluno', members: 'alunos', owner: 'professor' },
  equipa: { one: 'equipa', many: 'equipas', One: 'Equipa', Many: 'Equipas', member: 'membro', members: 'membros', owner: 'responsável' },
}
export const words = (kind) => WORDS[kind] || WORDS.turma

export function getSegment() {
  try { return localStorage.getItem('ardosia-segmento') || 'escolas' } catch { return 'escolas' }
}
export function setSegment(s) {
  try { localStorage.setItem('ardosia-segmento', s) } catch { /* sem armazenamento */ }
}

export function when(ts) {
  const d = new Date(ts)
  const diff = Date.now() - d.getTime()
  if (diff < 60e3) return 'agora mesmo'
  if (diff < 3600e3) return `há ${Math.round(diff / 60e3)} min`
  const hm = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
  if (new Date().toDateString() === d.toDateString()) return `hoje às ${hm}`
  return d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: diff > 300 * 864e5 ? 'numeric' : undefined })
}

export function friendlyError(e) {
  const m = (e && (e.message || e.error_description)) || String(e)
  if (/Invalid login credentials/i.test(m)) return 'Email ou palavra-passe errados.'
  if (/Email not confirmed/i.test(m)) return 'Ainda não confirmaste o teu email. Procura a mensagem na tua caixa de correio.'
  if (/already registered/i.test(m)) return 'Já existe uma conta com este email. Experimenta entrar.'
  if (/Password should be at least/i.test(m)) return 'A palavra-passe tem de ter pelo menos 6 caracteres.'
  if (/rate limit/i.test(m)) return 'Demasiadas tentativas. Espera um pouco e tenta outra vez.'
  if (/Código inválido/i.test(m)) return 'Esse código não existe. Confirma com quem to deu.'
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem ligação à internet ou ao servidor.'
  return m
}
