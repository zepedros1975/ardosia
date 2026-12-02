# Ardósia

Quadro branco no browser para escolas e empresas: quem escreve partilha ao vivo com turmas ou equipas, e os quadros ficam guardados para consulta.

**Para pôr online, segue o [COMO-PUBLICAR.md](COMO-PUBLICAR.md).**

## O que tem

- **Site:** página inicial (`/`), página para escolas (`/escolas`) e página para empresas (`/empresas`).
- **Contas:** registo, entrada e recuperação da palavra-passe por email.
- **Grupos:** turmas (escolas) e equipas (empresas), cada um com um código e um link de convite (`/convite/CODIGO`).
- **Quadros:** editor Excalidraw com caneta, formas, setas, texto e imagens. Guarda sozinho na nuvem.
- **Partilha:** cada quadro pode ser partilhado com um ou mais grupos. Os membros só podem ver.
- **Ao vivo:** quem vê acompanha cada traço, incluindo os que ainda estão a ser desenhados, e o cursor de quem escreve. Quem escreve vê quantas pessoas estão a acompanhar.
- **Segurança:** as regras da base de dados (Row Level Security) garantem que cada pessoa só vê os seus quadros e os dos grupos onde está.

## Tecnologia

React + Vite, Supabase (Auth, Postgres, Realtime), Excalidraw, alojamento no Vercel.

## Estrutura

```
src/
  pages/Site.jsx        site: início, escolas, empresas
  pages/Auth.jsx        entrar, criar conta, recuperar palavra-passe
  pages/Dashboard.jsx   painel: quadros, partilhados, turmas/equipas
  pages/Board.jsx       editor e vista ao vivo
  pages/Join.jsx        entrar num grupo por link de convite
  lib/                  ligação ao Supabase, sessão, textos
  components/           cabeçalhos, janelas, ilustração do quadro
supabase/schema.sql     base de dados e regras de segurança
```
