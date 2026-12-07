-- Ardósia: estrutura da base de dados
-- Copia este ficheiro inteiro para o SQL Editor do Supabase e carrega em "Run".
-- Pode ser corrido mais do que uma vez sem estragar nada.

-- ============ TABELAS ============

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

-- Um grupo é uma turma (escolas) ou uma equipa (empresas)
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'turma' check (kind in ('turma','equipa')),
  join_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Quadro sem título' check (char_length(title) <= 120),
  scene jsonb not null default '{"elements":[],"files":{}}'::jsonb,
  is_live boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.board_shares (
  board_id uuid not null references public.boards(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  shared_at timestamptz not null default now(),
  primary key (board_id, group_id)
);

create index if not exists group_members_user_idx on public.group_members(user_id);
create index if not exists board_shares_group_idx on public.board_shares(group_id);
create index if not exists boards_owner_idx on public.boards(owner_id);

-- ============ FUNÇÕES AUXILIARES ============

-- Cria o perfil automaticamente quando alguém se regista
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Estas funções evitam regras de segurança circulares
create or replace function public.is_group_member(g uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = auth.uid());
$$;

create or replace function public.is_group_owner(g uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from groups where id = g and owner_id = auth.uid());
$$;

create or replace function public.is_board_owner(b uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from boards where id = b and owner_id = auth.uid());
$$;

create or replace function public.can_view_board(b uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from boards where id = b and owner_id = auth.uid()
  ) or exists (
    select 1 from board_shares s join group_members m on m.group_id = s.group_id
    where s.board_id = b and m.user_id = auth.uid()
  );
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from groups g
    left join group_members me on me.group_id = g.id and me.user_id = auth.uid()
    left join group_members them on them.group_id = g.id and them.user_id = other
    where (g.owner_id = auth.uid() or me.user_id is not null)
      and (g.owner_id = other or them.user_id is not null)
  );
$$;

-- Entrar num grupo com o código (o aluno/colaborador não vê os grupos antes de entrar)
create or replace function public.join_group(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Sessão em falta'; end if;
  select id into g from groups where join_code = upper(trim(code));
  if g is null then raise exception 'Código inválido'; end if;
  insert into group_members (group_id, user_id) values (g, auth.uid())
  on conflict do nothing;
  return g;
end $$;

-- Ver nome de um grupo pelo código, antes de entrar (só o nome)
create or replace function public.group_name_for_code(code text)
returns text language sql security definer stable set search_path = public as $$
  select name from groups where join_code = upper(trim(code));
$$;

-- Atualiza a data de modificação dos quadros
create or replace function public.touch_board()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists boards_touch on public.boards;
create trigger boards_touch before update on public.boards
  for each row execute function public.touch_board();

-- ============ SEGURANÇA (Row Level Security) ============

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.boards enable row level security;
alter table public.board_shares enable row level security;

drop policy if exists "perfil: ver" on public.profiles;
create policy "perfil: ver" on public.profiles for select
  using (id = auth.uid() or public.shares_group_with(id));
drop policy if exists "perfil: editar o próprio" on public.profiles;
create policy "perfil: editar o próprio" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "grupos: ver" on public.groups;
create policy "grupos: ver" on public.groups for select
  using (owner_id = auth.uid() or public.is_group_member(id));
drop policy if exists "grupos: criar" on public.groups;
create policy "grupos: criar" on public.groups for insert
  with check (owner_id = auth.uid());
drop policy if exists "grupos: editar" on public.groups;
create policy "grupos: editar" on public.groups for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "grupos: apagar" on public.groups;
create policy "grupos: apagar" on public.groups for delete
  using (owner_id = auth.uid());

drop policy if exists "membros: ver" on public.group_members;
create policy "membros: ver" on public.group_members for select
  using (user_id = auth.uid() or public.is_group_owner(group_id));
drop policy if exists "membros: remover" on public.group_members;
create policy "membros: remover" on public.group_members for delete
  using (user_id = auth.uid() or public.is_group_owner(group_id));

drop policy if exists "quadros: ver" on public.boards;
create policy "quadros: ver" on public.boards for select
  using (owner_id = auth.uid() or public.can_view_board(id));
drop policy if exists "quadros: criar" on public.boards;
create policy "quadros: criar" on public.boards for insert
  with check (owner_id = auth.uid());
drop policy if exists "quadros: editar" on public.boards;
create policy "quadros: editar" on public.boards for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "quadros: apagar" on public.boards;
create policy "quadros: apagar" on public.boards for delete
  using (owner_id = auth.uid());

drop policy if exists "partilhas: ver" on public.board_shares;
create policy "partilhas: ver" on public.board_shares for select
  using (public.is_board_owner(board_id) or public.is_group_member(group_id));
drop policy if exists "partilhas: criar" on public.board_shares;
create policy "partilhas: criar" on public.board_shares for insert
  with check (public.is_board_owner(board_id) and public.is_group_owner(group_id));
drop policy if exists "partilhas: apagar" on public.board_shares;
create policy "partilhas: apagar" on public.board_shares for delete
  using (public.is_board_owner(board_id));

-- ============ PERMISSÕES ============
-- Os projetos novos do Supabase não dão acesso automático às tabelas criadas aqui.
-- As regras de segurança (RLS) acima continuam a decidir o que cada pessoa vê.
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on
  public.profiles, public.groups, public.group_members, public.boards, public.board_shares
  to authenticated;
grant execute on function
  public.is_group_member(uuid), public.is_group_owner(uuid), public.is_board_owner(uuid),
  public.can_view_board(uuid), public.shares_group_with(uuid)
  to authenticated;

revoke execute on function public.join_group(text) from public, anon;
revoke execute on function public.group_name_for_code(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.group_name_for_code(text) to authenticated;

-- ============ TEMPO REAL ============
-- Avisa os painéis quando um quadro começa ou acaba o "ao vivo"
do $$ begin
  alter publication supabase_realtime add table public.boards;
exception when duplicate_object then null; end $$;

-- =====================================================================
-- Imagens das ardósias (capturas da extensão, fotografias), guardadas à parte
-- para não serem reenviadas em cada gravação automática.
-- =====================================================================
create table if not exists public.board_files (
  board_id uuid not null references public.boards(id) on delete cascade,
  id text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (board_id, id)
);
alter table public.board_files enable row level security;

drop policy if exists "imagens: ver" on public.board_files;
create policy "imagens: ver" on public.board_files for select
  using (public.is_board_owner(board_id) or public.can_view_board(board_id));
drop policy if exists "imagens: criar" on public.board_files;
create policy "imagens: criar" on public.board_files for insert
  with check (public.is_board_owner(board_id));
drop policy if exists "imagens: apagar" on public.board_files;
create policy "imagens: apagar" on public.board_files for delete
  using (public.is_board_owner(board_id));

grant select, insert, delete on public.board_files to authenticated;
