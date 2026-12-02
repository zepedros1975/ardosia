# Como pôr a Ardósia online

Este guia leva-te do zero até à app a funcionar em **ardosia.app**. Não é preciso saber programar: são cliques e copiar/colar. Conta com cerca de 1 hora na primeira vez.

Vais usar três serviços, todos com plano gratuito:

| Serviço | Para quê |
|---|---|
| **GitHub** | Guarda o código da app |
| **Supabase** | Contas, base de dados e o "ao vivo" |
| **Vercel** | Põe o site online e liga-o ao teu domínio |

---

## Passo 1 — Criar as contas

1. Cria uma conta em **github.com**.
2. Cria uma conta em **supabase.com** (podes entrar com a conta do GitHub).
3. Cria uma conta em **vercel.com** e escolhe **Continue with GitHub**.

---

## Passo 2 — Preparar a base de dados (Supabase)

1. No Supabase, carrega em **New project**.
   - Nome: `ardosia`
   - Database password: inventa uma palavra-passe forte e guarda-a num sítio seguro.
   - Region: escolhe uma da Europa (por exemplo **West EU (Paris)** ou **Central EU (Frankfurt)**), para os dados ficarem perto dos utilizadores.
2. Espera 1 a 2 minutos até o projeto ficar pronto.
3. No menu da esquerda, abre **SQL Editor** e carrega em **New query**.
4. Abre o ficheiro `supabase/schema.sql` desta pasta, copia **todo** o conteúdo, cola-o no editor e carrega em **Run**. Deve aparecer "Success".
5. Abre **Authentication → URL Configuration**:
   - **Site URL:** `https://ardosia.app`
   - Em **Redirect URLs**, adiciona:
     - `https://ardosia.app/**`
     - `https://*.vercel.app/**`
     - `http://localhost:5173/**`
6. Abre **Project Settings → API** (ou **Data API / API Keys**) e copia dois valores para um bloco de notas:
   - **Project URL** (algo como `https://abcd1234.supabase.co`)
   - **anon public key** (também chamada **publishable key**), uma chave comprida

> A chave "anon/publishable" pode estar no site: é pública por natureza. **Nunca** uses a chave `service_role` / `secret` na app.

---

## Passo 3 — Pôr o código no GitHub

1. No GitHub, carrega em **New repository**.
   - Nome: `ardosia`
   - Escolhe **Private**.
   - Carrega em **Create repository**.
2. Na página do repositório vazio, carrega em **uploading an existing file**.
3. Arrasta para lá **o conteúdo** desta pasta (não a pasta em si): `index.html`, `package.json`, `package-lock.json`, `vite.config.js`, `vercel.json`, `.gitignore`, `.env.example`, e as pastas `src`, `public` e `supabase`.
   - Se existirem as pastas `node_modules` ou `dist`, **não** as envies.
   - Os ficheiros que começam por ponto (`.gitignore`, `.env.example`) podem estar escondidos. No Mac carrega em Cmd+Shift+. para os veres; no Windows ativa "Itens ocultos" no Explorador. Se não aparecerem, não faz mal: não são obrigatórios.
4. Carrega em **Commit changes**.

---

## Passo 4 — Publicar (Vercel)

1. No Vercel, carrega em **Add New… → Project** e importa o repositório `ardosia`.
2. O Vercel deteta sozinho que é um projeto **Vite**. Não mudes nada nas definições de build.
3. Abre **Environment Variables** e adiciona as duas variáveis do passo 2:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | o Project URL |
   | `VITE_SUPABASE_ANON_KEY` | a anon/publishable key |

4. Carrega em **Deploy**. Ao fim de um ou dois minutos recebes um endereço do tipo `ardosia-xxxx.vercel.app`. A app já está online.

---

## Passo 5 — Ligar o domínio ardosia.app

1. Regista **ardosia.app** num registador (OVHcloud, Namecheap, Dynadot…).
2. No Vercel, abre o projeto → **Settings → Domains**, escreve `ardosia.app` e carrega em **Add**. Adiciona também `www.ardosia.app`.
3. O Vercel mostra 1 ou 2 registos DNS (normalmente um registo **A** e um **CNAME**). No site do registador, abre a zona DNS do domínio e cria esses registos exatamente como o Vercel indica.
4. Em minutos (às vezes algumas horas), o Vercel mostra "Valid Configuration" e a app abre em `https://ardosia.app`. O certificado HTTPS é automático, e os domínios `.app` exigem HTTPS.

---

## Passo 6 — Testar tudo

1. Abre `https://ardosia.app`, carrega em **Criar conta** e regista-te como professor. Confirma o email.
2. No painel, cria uma turma (por exemplo "Teste") e anota o código.
3. Cria um quadro, escreve alguma coisa, carrega em **Partilhar** e escolhe a turma "Teste".
4. Abre uma **janela anónima** ou outro computador e cria uma segunda conta com outro email (o "aluno").
5. Com a conta do aluno, escreve o código em **Entrar com código**.
6. Volta à conta do professor, abre o quadro e carrega em **Iniciar ao vivo**. O aluno vê o aviso no painel e, ao abrir o quadro, vê cada traço a aparecer.

---

## Antes de abrir ao público

- **Emails de confirmação:** no plano gratuito, o Supabase só envia poucos emails por hora, o que serve para testar mas não para uma turma inteira a registar-se ao mesmo tempo. Para o lançamento, configura um serviço de email próprio (por exemplo **Resend** ou **Brevo**) em **Authentication → Emails → SMTP Settings**. Também podes traduzir os textos dos emails para português em **Authentication → Emails → Templates**.
- **Plano gratuito do Supabase:** os projetos gratuitos são pausados após uma semana sem uso. Com utilizadores reais, considera o plano pago.
- **Privacidade e RGPD:** como vais guardar dados de alunos (e muitos podem ser menores), vais precisar de uma política de privacidade e de termos de utilização antes de trabalhar com escolas. Vale a pena falar com um jurista.

---

## Fazer alterações no futuro

1. Pede a alteração ao Claude e recebe os ficheiros novos.
2. No GitHub, abre o repositório, carrega em **Add file → Upload files** e arrasta os ficheiros alterados (para as mesmas pastas).
3. O Vercel publica a nova versão sozinho, normalmente em 1 a 2 minutos.

Se mudares o `schema.sql`, volta a corrê-lo no SQL Editor do Supabase. Pode ser corrido várias vezes sem apagar dados.

---

## Experimentar no teu computador (opcional)

Precisas do **Node.js** (versão 20 ou mais recente, em nodejs.org).

```bash
cp .env.example .env.local   # depois preenche as duas variáveis
npm install
npm run dev
```

Abre `http://localhost:5173`.
