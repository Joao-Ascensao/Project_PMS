# Cuidar de Quem Cuida

App de telemóvel de apoio emocional para **cuidadores informais**: pessoas que cuidam, sem ser por profissão, de um familiar ou amigo dependente. A app permite registar o humor e o stress em menos de um minuto, ver a evolução ao longo da semana e do mês, e conversar com um assistente virtual que ouve primeiro e sugere pausas curtas.

Projeto da unidade curricular de Processos e Métricas de Software, do Mestrado em Engenharia Informática da Universidade da Madeira (2026/27).

![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-Expo-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)

![Ecrãs da app: login, início, registo emocional, evolução, assistente e exercício de respiração](docs/ecras.png)

## Funcionalidades

| | Requisito | O que a app faz |
|---|---|---|
| RF1 | Criar conta | Registo com nome, email e palavra-passe, com validação dos campos |
| RF2 | Iniciar e terminar sessão | Sessão guardada de forma segura no telemóvel e renovada automaticamente |
| RF3 | Registo emocional | Um registo de humor e stress por dia, com possibilidade de o corrigir no próprio dia |
| RF4 | Chatbot de apoio emocional | Conversa com um modelo de linguagem, com histórico e contexto do último registo |
| RF5 | Sugestões de descompressão | O assistente propõe uma pausa de cada vez: respiração, 5-4-3-2-1, alongamentos ou escrita |
| RF6 | Evolução do bem-estar | Gráficos da última semana ou do último mês e o dia mais exigente do período |
| RF7 | Voz | Ditar mensagens (transcrição no servidor) e ouvir as respostas em voz alta |

## Como funciona

```mermaid
flowchart LR
    App["App Expo<br/>React Native + TypeScript"] -- "HTTP + token" --> API["API ASP.NET Core<br/>.NET 10"]
    API --> DB[("SQLite")]
    API -- "mensagens" --> LLM["Groq<br/>modelo de linguagem"]
    API -- "áudio" --> STT["Groq<br/>Whisper"]
```

A app nunca fala diretamente com o serviço de IA: a chave fica só no servidor. O backend aceita qualquer serviço compatível com a API da OpenAI, por isso trocar de serviço é mudar duas linhas no `appsettings.json`.

## Como correr

### Requisitos

- [.NET 10 SDK](https://dotnet.microsoft.com/download), ou Visual Studio com .NET 10
- [Node.js](https://nodejs.org) 20 ou mais recente
- A app **Expo Go** no telemóvel ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) ou [iPhone](https://apps.apple.com/app/expo-go/id982107779))
- Uma chave gratuita do [Groq](https://console.groq.com) (em **API Keys**, começa por `gsk_`)

### 1. Backend

```powershell
cd backend\CuidarDeQuemCuida.Api
dotnet user-secrets set "Llm:ApiKey" "gsk_a_tua_chave"
dotnet run
```

A chave fica nos *user-secrets* do .NET, fora da pasta do projeto, e nunca vai para o Git. A API arranca em `http://localhost:5080` e cria a base de dados `cuidar.db` na primeira execução. Em <http://localhost:5080/api/health> deve aparecer `"assistantConfigured": true`.

Também podes abrir `backend\CuidarDeQuemCuida.sln` no Visual Studio e correr o perfil **http**. O ficheiro `CuidarDeQuemCuida.Api.http` tem pedidos de exemplo.

### 2. App

```powershell
cd mobile
npm install
npx expo start
```

Lê o código QR com o Expo Go. O telemóvel e o PC têm de estar na **mesma rede Wi-Fi**. A app procura o backend no PC onde corre o `npx expo start`, na porta 5080. Se não o encontrar, copia `mobile/.env.example` para `mobile/.env.local` e escreve lá o IP do PC.

No Windows, abre a porta 5080 na firewall para a rede privada (PowerShell como administrador):

```powershell
netsh advfirewall firewall add rule name="Cuidar de Quem Cuida API" dir=in action=allow protocol=TCP localport=5080 profile=private
```

Para ver a app no browser do PC: `npm run web`.
Para usar o microfone na versão web, abre a app em `localhost` no próprio PC ou através de HTTPS.

## Estrutura

```
backend/
  CuidarDeQuemCuida.Api/
    Assistant/        cliente do serviço de IA, instruções do assistente, sugestões, deteção de crise
    Data/             contexto do Entity Framework (SQLite)
    Domain/           utilizador, registo emocional, mensagem
    Endpoints/        autenticação, registos e evolução, assistente
    Wellbeing/        cálculo da evolução por dia
mobile/
  src/
    api/              pedidos ao backend e renovação da sessão
    auth/             sessão e armazenamento seguro dos tokens
    components/       botões, campos, cartões, escala de carinhas, gráfico
    screens/          um ficheiro por ecrã
    data/exercises.ts passos de cada pausa de descompressão
docs/                 imagens deste README
```

## API

| Método | Caminho | Descrição |
|---|---|---|
| `POST` | `/api/auth/register` | Criar conta e iniciar sessão |
| `POST` | `/api/auth/login` | Iniciar sessão |
| `POST` | `/api/auth/refresh` | Renovar o token de acesso |
| `GET` | `/api/auth/me` | Dados da conta |
| `POST` | `/api/records` | Guardar o primeiro registo emocional do dia (`409` se já existir) |
| `GET` | `/api/records/today` | Consultar a data e o registo do dia |
| `PUT` | `/api/records/{id}` | Corrigir o registo emocional do próprio dia |
| `GET` | `/api/records?days=30` | Registos recentes |
| `GET` | `/api/dashboard?period=week\|month` | Evolução por dia, médias e dia mais exigente |
| `POST` | `/api/chat/consent` | Aceitar o aviso de privacidade do assistente |
| `GET` | `/api/chat/messages` | Histórico da conversa |
| `POST` | `/api/chat/messages` | Enviar uma mensagem e receber a resposta |
| `DELETE` | `/api/chat/messages` | Apagar a conversa |
| `POST` | `/api/chat/transcribe` | Passar uma gravação de voz a texto |

Todos os caminhos exceto login, registo e renovação precisam do cabeçalho `Authorization: Bearer <token>`.

## Privacidade e segurança

- As palavras-passe são guardadas com *hash* e cada pessoa só tem acesso aos seus próprios registos e conversas.
- Antes da primeira conversa, a app explica que as mensagens e o áudio são enviados para um serviço externo de IA. O assistente só fica disponível depois de a pessoa aceitar, e a conversa pode ser apagada a qualquer momento.
- O Groq não guarda os pedidos por defeito e permite ativar retenção zero em **Settings > Data Controls**. Não usámos o escalão gratuito do Gemini porque os termos não o permitem em apps para utilizadores da União Europeia.
- Há limites de pedidos (10 por minuto no login, 20 por minuto no assistente) para travar abusos e proteger a quota gratuita.

## Aviso

O assistente é um programa de inteligência artificial e **não substitui um profissional de saúde**. Quando uma mensagem tem sinais de crise, a app mostra sempre os contactos do **112** e do **SNS 24 (808 24 24 24)**, mesmo que o serviço de IA esteja indisponível.
