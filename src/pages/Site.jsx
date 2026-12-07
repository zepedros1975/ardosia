import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { SiteHeader, SiteFooter } from '../components/ui'
import HeroBoard from '../components/HeroBoard'
import { setSegment } from '../lib/supabase'

const I = {
  live: <path d="M12 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M5.6 5.6a9 9 0 000 12.8M18.4 5.6a9 9 0 010 12.8" />,
  group: <path d="M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 3.5a4 4 0 010 7M22 21v-1a6 6 0 00-4-5.6" />,
  archive: <path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4" />,
  tablet: <path d="M6 2h12a2 2 0 012 2v16a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2zM11 18h2" />,
  pen: <path d="M4 20l4-1 11-11-3-3L5 16zM14 7l3 3" />,
  lock: <path d="M6 11h12v10H6zM8 11V7a4 4 0 018 0v4" />,
}
const Icon = ({ n }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">{I[n]}</svg>

const SEG = {
  escolas: {
    kind: 'turma',
    title: 'A aula fica na ardósia, e a ardósia fica com os alunos.',
    sub: 'O professor escreve na Ardósia como num quadro de sala. Os alunos acompanham ao vivo, no computador ou no tablet, e voltam a consultar tudo quando estudam para o teste.',
    who: 'Prof.ª Ana', watching: '27 alunos do 10.º A a acompanhar',
    features: [
      ['live', 'Ao vivo, na sala ou em casa', 'Cada traço aparece no ecrã dos alunos no momento em que é escrito, e veem também onde o professor está a apontar.'],
      ['group', 'Organizado por turmas', 'Crie uma turma, dê o código aos alunos e escolha com que turmas partilha cada ardósia.'],
      ['archive', 'Tudo guardado para estudar', 'As ardósias de cada aula ficam na página do aluno, por ordem, prontos a rever ou a guardar como imagem.'],
      ['tablet', 'No quadro interativo ou no tablet', 'Funciona no browser: não há nada para instalar, nem para o professor nem para os alunos.'],
    ],
    steps: [
      ['Crie a turma', 'Dê-lhe um nome, como 10.º A. A Ardósia gera um código e um link de convite.'],
      ['Os alunos entram', 'Cada aluno cria a sua conta e entra na turma com o código.'],
      ['Escreva e partilhe', 'Abra uma ardósia, carregue em "Iniciar ao vivo" e dê a aula como sempre.'],
    ],
    uses: ['Matemática e Física', 'Ciências', 'Línguas', 'Explicações e apoio ao estudo', 'Ensino à distância'],
    faq: [
      ['Os alunos podem alterar a ardósia?', 'Não. Os alunos veem e podem mover-se e fazer zoom na ardósia, mas só o professor escreve.'],
      ['O que precisam os alunos para entrar?', 'Um email para criar conta e o código da turma. Funciona em qualquer browser recente.'],
      ['Posso usar a mesma ardósia em várias turmas?', 'Sim. Ao partilhar, escolha todas as turmas que devem ver essa ardósia.'],
    ],
    cta: 'Criar a minha primeira turma',
  },
  empresas: {
    kind: 'equipa',
    title: 'Reuniões que não se apagam quando a sala fica vazia.',
    sub: 'Desenhe ideias, esquemas e planos numa ardósia partilhada. A equipa acompanha ao vivo, esteja na sala ou à distância, e cada ardósia fica guardada para quem precisar de o consultar.',
    who: 'Rita · Marketing', watching: '6 pessoas da equipa a acompanhar',
    features: [
      ['tablet', 'Anotações à mão no tablet', 'Escreva com caneta ou com o dedo, como num caderno, e junte formas, setas e texto.'],
      ['live', 'Partilha em tempo real', 'Quem está na reunião, presencial ou online, vê a ardósia a ser construída e o cursor de quem apresenta.'],
      ['group', 'Equipas e projetos', 'Organize as pessoas por equipas e decida que ardósias cada equipa pode ver.'],
      ['archive', 'Um arquivo das decisões', 'Cada ardósia fica guardada com a data, para retomar uma ideia ou mostrar o que ficou decidido.'],
    ],
    steps: [
      ['Crie a equipa', 'Dê-lhe um nome, como Marketing ou Projeto Norte. Recebe um código e um link de convite.'],
      ['Convide as pessoas', 'Envie o link: cada pessoa cria a sua conta e entra na equipa.'],
      ['Desenhe e partilhe', 'Abra uma ardósia, inicie o ao vivo e apresente. A ardósia fica guardada no fim.'],
    ],
    uses: ['Reuniões de equipa', 'Formações', 'Brainstorming', 'Apresentações a clientes', 'Visitas técnicas com tablet'],
    faq: [
      ['Quem pode editar uma ardósia?', 'Quem a criou. As equipas com quem é partilhada veem-na ao vivo e consultam-na depois.'],
      ['É preciso instalar alguma coisa?', 'Não. A Ardósia funciona no browser, em computador, tablet ou telemóvel.'],
      ['Posso partilhar uma ardósia com várias equipas?', 'Sim. Ao partilhar, escolha todas as equipas que a devem ver.'],
    ],
    cta: 'Criar a minha primeira equipa',
  },
}

function Steps({ steps }) {
  return (
    <ol className="steps">
      {steps.map(([t, d], i) => (
        <li key={t}><span className="step-n" aria-hidden="true">{i + 1}</span><h3>{t}</h3><p>{d}</p></li>
      ))}
    </ol>
  )
}

export function Segment({ seg }) {
  const s = SEG[seg]
  useEffect(() => { setSegment(seg); window.scrollTo(0, 0) }, [seg])
  return (
    <div className={`site seg-${seg}`}>
      <div className="slate-band">
        <SiteHeader />
        <section className="hero wrap">
          <div className="hero-copy">
            <p className="kicker">Ardósia para {seg}</p>
            <h1>{s.title}</h1>
            <p className="lead">{s.sub}</p>
            <div className="hero-cta">
              <Link className="btn chalk lg" to={`/entrar?modo=registo&tipo=${seg}`}>{s.cta}</Link>
              <a className="btn outline-light lg" href="#como-funciona">Como funciona</a>
            </div>
          </div>
          <HeroBoard variant={seg} who={s.who} watching={s.watching} />
        </section>
      </div>
      <section className="band wrap">
        <h2 className="sec-title">Feito para {seg === 'escolas' ? 'a sala de aula' : 'o trabalho em equipa'}</h2>
        <div className="features">
          {s.features.map(([ic, t, d]) => (
            <article key={t} className="feature"><Icon n={ic} /><h3>{t}</h3><p>{d}</p></article>
          ))}
        </div>
      </section>
      <section className="band paper" id="como-funciona">
        <div className="wrap">
          <h2 className="sec-title">Como funciona</h2>
          <Steps steps={s.steps} />
        </div>
      </section>
      <section className="band wrap two-col">
        <div>
          <h2 className="sec-title">Onde se usa</h2>
          <ul className="uses">{s.uses.map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
        <div>
          <h2 className="sec-title">Perguntas frequentes</h2>
          <div className="faq">
            {s.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </div>
      </section>
      <section className="cta-band">
        <div className="wrap cta-in">
          <h2>{seg === 'escolas' ? 'Experimente na próxima aula.' : 'Experimente na próxima reunião.'}</h2>
          <Link className="btn chalk lg" to={`/entrar?modo=registo&tipo=${seg}`}>{s.cta}</Link>
        </div>
      </section>
      <SiteFooter />
    </div>
  )
}

export function Home() {
  useEffect(() => { window.scrollTo(0, 0) }, [])
  return (
    <div className="site">
      <div className="slate-band">
        <SiteHeader />
        <section className="hero wrap">
          <div className="hero-copy">
            <h1>O quadro que fica.</h1>
            <p className="lead">
              A Ardósia é um quadro branco no browser. Escreva à mão ou com formas, mostre-o ao vivo a quem está a ver
              e deixe tudo guardado para consultar mais tarde.
            </p>
            <div className="doors">
              <Link to="/escolas" className="door">
                <span className="door-k">Para escolas</span>
                <span className="door-t">Professores e turmas</span>
                <span className="door-a" aria-hidden="true">→</span>
              </Link>
              <Link to="/empresas" className="door">
                <span className="door-k">Para empresas</span>
                <span className="door-t">Equipas e reuniões</span>
                <span className="door-a" aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <HeroBoard variant="escolas" who="Prof.ª Ana" watching="27 pessoas a acompanhar" />
        </section>
      </div>
      <section className="band wrap">
        <h2 className="sec-title">Uma ardósia, três momentos</h2>
        <div className="features three">
          <article className="feature"><Icon n="pen" /><h3>Escrever</h3><p>Caneta, marcador, formas, setas, texto e imagens, numa ardósia sem limites que se move e aproxima.</p></article>
          <article className="feature"><Icon n="live" /><h3>Mostrar ao vivo</h3><p>Quem está a ver acompanha cada traço e o cursor de quem escreve, no próprio ecrã.</p></article>
          <article className="feature"><Icon n="archive" /><h3>Guardar e consultar</h3><p>As ardósias ficam organizadas por turma ou equipa, prontos a rever ou a guardar como imagem.</p></article>
        </div>
      </section>
      <section className="band paper">
        <div className="wrap split">
          <div>
            <h2 className="sec-title">Quem escreve decide quem vê</h2>
            <p className="lead dark">
              Cada ardósia pertence a quem a criou. Só as turmas ou equipas com quem é partilhada a conseguem abrir,
              e ninguém além do autor a pode alterar.
            </p>
          </div>
          <article className="feature"><Icon n="lock" /><h3>Contas pessoais</h3><p>Cada pessoa entra com o seu email e só vê as ardósias dos grupos a que pertence.</p></article>
        </div>
      </section>
      <section className="cta-band">
        <div className="wrap cta-in">
          <h2>Comece com a primeira ardósia.</h2>
          <Link className="btn chalk lg" to="/entrar?modo=registo">Criar conta</Link>
        </div>
      </section>
      <SiteFooter />
    </div>
  )
}

export function NotFound() {
  return (
    <div className="site">
      <div className="slate-band">
        <SiteHeader />
        <section className="hero wrap"><div className="hero-copy"><h1>Esta página foi apagada do quadro.</h1><p className="lead">O endereço não existe ou mudou.</p><div className="hero-cta"><Link className="btn chalk lg" to="/">Voltar ao início</Link></div></div></section>
      </div>
    </div>
  )
}

export function Privacy() {
  return (
    <div className="site">
      <div className="slate-band">
        <SiteHeader />
        <section className="hero wrap"><div className="hero-copy"><h1>Privacidade</h1><p className="lead">O que a Ardósia guarda, e porquê.</p></div></section>
      </div>
      <main className="wrap legal">
        <h2>A app Ardósia</h2>
        <p>Para criar conta guardamos o seu nome, o email e o tipo de conta (escolar ou empresarial). Guardamos também as ardósias que cria, as turmas ou equipas e quem pertence a cada uma, para as poder partilhar. Os dados ficam guardados no Supabase, o nosso fornecedor de base de dados, e são usados apenas para o funcionamento da Ardósia. Não vendemos nem partilhamos dados com terceiros para publicidade.</p>
        <p>Cada ardósia só é visível para quem a criou e para os membros das turmas ou equipas com quem foi partilhada.</p>
        <h2>A extensão do Chrome “Ardósia — anotar páginas”</h2>
        <p>A extensão só funciona quando carrega no seu ícone (ou em Alt+A) e apenas no separador aberto nesse momento. Não lê nem guarda o conteúdo das páginas por onde navega.</p>
        <p>As anotações que faz ficam no seu computador até escolher uma ação. Com <b>Descarregar imagem</b>, a extensão tira uma captura do ecrã visível e grava-a no seu computador, sem enviar nada. Com <b>Guardar na Ardósia</b>, a captura, as anotações, o título e o endereço da página são guardados temporariamente no browser e entregues à sua conta em ardosia.me, onde passam a ser uma ardósia sua. Depois de entregues, são apagados da extensão.</p>
        <p>Os conteúdos capturados (por exemplo, de manuais digitais) pertencem aos respetivos autores e editoras. Use as capturas dentro das condições da sua licença, por exemplo partilhando-as apenas com as suas turmas.</p>
        <h2>Apagar os seus dados</h2>
        <p>Pode apagar qualquer ardósia, turma ou equipa no painel. Para apagar a conta e todos os dados, contacte-nos a partir do email da conta.</p>
        <p className="muted">Última atualização: dezembro de 2026.</p>
      </main>
      <SiteFooter />
    </div>
  )
}
