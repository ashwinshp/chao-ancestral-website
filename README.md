# Terreiro Chão Ancestral

Site institucional do Terreiro Chão Ancestral, com conteúdo público e um painel administrativo para manter a agenda, imagens, links e orientações da casa. A interface e o conteúdo do projeto estão em português.

## Tecnologias

- Next.js 16 (App Router) e React 19
- TypeScript
- Tailwind CSS 4
- Better Auth para autenticação e sessões
- PostgreSQL com Drizzle ORM
- Vercel Blob para imagens públicas enviadas pelo painel
- Vercel Analytics em produção

## Começar a desenvolver

Pré-requisitos: Node.js compatível com o projeto, pnpm (versão declarada no `package.json`) e acesso às integrações/variáveis necessárias.

```bash
pnpm install
pnpm dev
```

O servidor de desenvolvimento do Next.js inicia, por padrão, em `http://localhost:3000`.

Scripts disponíveis:

| Comando | Uso |
| --- | --- |
| `pnpm dev` | Executa o servidor de desenvolvimento. |
| `pnpm build` | Gera a compilação de produção. |
| `pnpm start` | Inicia a aplicação compilada. Execute após `pnpm build`. |

Não há scripts de teste, lint ou migração definidos no `package.json` neste momento.

## Configuração

Configure as variáveis no ambiente de desenvolvimento ou no projeto Vercel. Nunca versione valores secretos.

| Variável | Finalidade |
| --- | --- |
| `DATABASE_URL` | URL de conexão PostgreSQL usada pelo pool em `lib/db/index.ts`. |
| `BETTER_AUTH_SECRET` | Segredo da aplicação Better Auth; deve existir no ambiente da aplicação. |
| `SITE_ADMIN_EMAIL` | E-mail da conta administrativa principal. O e-mail correspondente recebe papel `admin`. |
| `SITE_ADMIN_SETUP_TOKEN` | Token temporário para o cadastro inicial. O endpoint exige pelo menos 32 bytes e só permite a criação quando ainda não existe usuário. |
| `BLOB_READ_WRITE_TOKEN` | Credencial usada pelo Vercel Blob para receber imagens do painel. |
| `BETTER_AUTH_URL` | URL base opcional do Better Auth. Na ausência, a aplicação deriva a URL do ambiente Vercel/runtime. |

O Better Auth configura as origens confiáveis de desenvolvimento e produção em `lib/auth.ts`. Ao adicionar domínios, revise essa lista para que o fluxo de sessão funcione apenas nas origens esperadas.

### Primeiro acesso administrativo

1. Defina `SITE_ADMIN_EMAIL` e `SITE_ADMIN_SETUP_TOKEN` no ambiente. O token deve ter pelo menos 32 bytes; trate-o como segredo e não o compartilhe nem o registre no repositório.
2. Acesse `/admin`. Quando ainda não há contas, a aplicação direciona para `/admin/setup`.
3. Crie a conta usando o e-mail configurado como `SITE_ADMIN_EMAIL`. O endpoint de cadastro verifica o token enviado pelo formulário e bloqueia novos cadastros depois da criação da primeira conta.
4. Entre em `/admin/login`. A conta do e-mail principal é promovida a administradora durante a verificação de acesso.
5. Após a configuração inicial, remova ou rotacione o token de setup no ambiente.

Se já houver uma conta e nenhuma sessão administrativa ativa, `/admin` direciona para `/admin/login`; `/admin/setup` também redireciona para o login.

## Rotas da aplicação

| Rota | Descrição | Acesso |
| --- | --- | --- |
| `/` | Página pública do site. | Público |
| `/login` | Entrada da área de conta. | Público |
| `/conta/senha` | Alteração de senha da conta autenticada. | Conta autenticada |
| `/agenda/editar` | Edição da agenda para usuário autenticado, conforme as verificações da página. | Autenticado |
| `/admin` | Painel de conteúdo: agenda, imagens, orientações e links. | Administrador |
| `/admin/login` | Login administrativo. | Público |
| `/admin/setup` | Cadastro administrativo inicial, apenas enquanto não houver usuários. | Inicialização controlada |
| `/admin/users` | Cadastro e administração de contas e papéis. | Administrador |
| `/api/auth/[...all]` | Endpoints Better Auth; o handler também protege o cadastro inicial. | Conforme a operação de autenticação |
| `/api/site-image` | Recebe imagens para o Vercel Blob. | Administrador |
| `/api/agenda-image` | Endpoint relacionado à imagem da agenda. | Verificar as regras no handler antes de alterar |

## Painel administrativo

Em `/admin`, administradores podem:

- **Agenda pública:** editar título, chamada, cores, imagem e eventos (data, hora e nome). A gravação valida formato de data/hora, identificadores, limite de eventos e contraste das cores.
- **Imagens do site:** enviar imagens para slots do site. O upload aceita JPG, PNG e WebP, até 8 MB, valida a assinatura do arquivo e grava no Blob sob `site-images/`.
- **Orientações da Casa:** editar os cards de instruções, vestimentas, guias, conduta e mural de avisos.
- **Links dos materiais:** atualizar endereços de materiais, Drive e PDF de pontos.
- **Usuários:** criar, editar, desativar/reativar e excluir contas, além de atribuir papéis. Senhas definidas pelo painel devem ter entre 12 e 128 caracteres. A conta ligada a `SITE_ADMIN_EMAIL` não pode ser rebaixada, renomeada para outro e-mail, desativada nem excluída.

As operações de gravação estão em `app/actions/`. Elas verificam sessão/permissão, validam os dados e revalidam as rotas afetadas.

## Banco de dados e persistência

A aplicação conecta ao PostgreSQL pela variável `DATABASE_URL`. `lib/db/index.ts` cria um único pool `pg` e o compartilha entre Drizzle e Better Auth; `lib/db/schema.ts` descreve as tabelas da aplicação no schema PostgreSQL `public`.

| Tabela em `public` | Responsabilidade |
| --- | --- |
| `user` | Contas, e-mail, papel e estado da conta. |
| `session` | Sessões e metadados de acesso; vinculada ao usuário. |
| `account` | Credenciais e contas de autenticação Better Auth. |
| `verification` | Dados temporários de verificação do Better Auth. |
| `site_settings` | Configuração identificada por `main`: agenda, links e URLs das imagens. |
| `house_guidelines` | Conteúdo JSON dos cards das orientações da casa. |

No Neon conectado durante a revisão, essas seis tabelas existem em `public` e correspondem às declarações de `lib/db/schema.ts`. O banco também contém tabelas no schema separado `neon_auth`; elas são distintas das tabelas `public` usadas diretamente pelo código da aplicação.

Os valores iniciais e tipos de conteúdo ficam em `lib/agenda-config.ts` e `lib/house-guidelines-content.ts`. A página administrativa usa valores padrão quando a linha de configuração ainda não existe.

### Preparar um banco novo

O repositório não contém migrações SQL, um diretório de migrações nem um comando de bootstrap do schema. Portanto, `pnpm install` e `pnpm dev` não criam as tabelas: antes de iniciar a aplicação em um banco vazio, crie as tabelas `public` definidas em `lib/db/schema.ts` usando o fluxo de gerenciamento de schema aprovado para o ambiente Neon/PostgreSQL. Não trate as tabelas em `neon_auth` como substitutas das tabelas de `public`.

Antes de alterar o schema em produção, planeje e aplique uma mudança de banco compatível e atualize `lib/db/schema.ts` para refletir o estado resultante. Alterar apenas o arquivo TypeScript não modifica as tabelas existentes. A criação de migrações versionadas/um processo repetível de bootstrap continua sendo uma melhoria pendente do projeto.

## Organização do código

```text
app/
  page.tsx                  Página pública
  login/                    Login de conta
  conta/senha/              Alteração de senha
  agenda/editar/            Edição da agenda
  admin/                    Painel, setup e gestão de usuários
  actions/                  Server Actions para gravações e gestão
  api/                      Endpoints Better Auth, upload e imagem da agenda
components/                 Componentes de interface e editores do painel
lib/
  auth.ts                   Configuração Better Auth
  admin-access.ts           Verificação de sessão e papel administrativo
  db/                       Pool PostgreSQL e schema Drizzle
  admin-page-data.ts        Leitura dos dados do painel
  *-config.ts               Tipos e valores padrão de conteúdo/configuração
  *-settings.ts             Leitura e gravação de configurações
public/                     Ícones e imagens estáticas do projeto
```

## Segurança e operação

- Não coloque credenciais, tokens de setup, cookies ou valores de variáveis de ambiente no código, documentação, logs ou commits.
- Ações administrativas devem continuar validando o usuário no servidor; esconder controles na interface não substitui autorização.
- Preserve a validação no servidor de dados recebidos em formulários e uploads. Não confie apenas no tipo/nome de arquivo informado pelo navegador.
- O upload atual torna as imagens públicas no Blob; não use esse mecanismo para arquivos privados ou dados pessoais.
- O setup inicial foi desenhado para uma única conta antes de qualquer usuário existir. Não habilite cadastro público sem revisar as proteções em `app/api/auth/[...all]/route.ts`.
- Revise `SITE_ADMIN_EMAIL` e acesso à conta principal quando houver troca de responsáveis.
- Alterações de schema precisam de migração explícita e revisão antes de publicação.

## Arquivos úteis

- `app/page.tsx` e `components/chao-ancestral-site.tsx`: composição do site público.
- `app/admin/page.tsx`: seções do painel.
- `app/actions/`: operações de gravação no servidor.
- `lib/admin-access.ts`: autorização administrativa.
- `lib/db/schema.ts`: estrutura das tabelas.
- `next.config.mjs`, `tsconfig.json`, `postcss.config.mjs`: configuração da aplicação.
