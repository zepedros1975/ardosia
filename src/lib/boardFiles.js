import { supabase } from './supabase'

// As imagens de uma ardósia (capturas, fotografias) ficam guardadas à parte, na tabela
// board_files, para não serem reenviadas em cada gravação automática.
// Se a tabela ainda não existir no Supabase, a app volta ao método antigo (dentro da ardósia).

const missing = (error) => error && /board_files|42P01|PGRST205|schema cache/i.test(`${error.code} ${error.message}`)

export async function fetchBoardFiles(boardId) {
  const { data, error } = await supabase.from('board_files').select('data').eq('board_id', boardId)
  if (error) return []
  return (data || []).map((r) => r.data).filter((f) => f && f.id && f.dataURL)
}

// Devolve os ids que ficaram guardados na tabela (vazio se a tabela não existir)
export async function uploadBoardFiles(boardId, files) {
  const done = []
  for (const f of files) {
    const { error } = await supabase.from('board_files')
      .upsert({ board_id: boardId, id: f.id, data: { id: f.id, dataURL: f.dataURL, mimeType: f.mimeType, created: f.created || Date.now() } }, { onConflict: 'board_id,id', ignoreDuplicates: true })
    if (missing(error)) return done
    if (!error) done.push(f.id)
  }
  return done
}
