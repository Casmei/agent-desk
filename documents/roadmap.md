# Roadmap

O que vem depois do MVP. Cada item ficou fora do MVP de propósito. A arquitetura não deve impedir nenhum deles: antes de uma decisão estrutural, confira esta lista.

Cada item tem um título e os campos que se aplicam a ele:

- **O que é:** a ideia.
- **Por que ficou fora:** o motivo de não estar no MVP.
- **Depende de:** outro item ou condição que precisa vir antes.
- **O que já prepara:** o que o MVP já faz para não travar o item.

## Agente

### Vários agentes e transferência entre agentes

- **O que é:** mais de um agente na instalação, cada um com um papel, e a conversa passando de um para outro.
- **Por que ficou fora:** a transferência entre agentes tem particularidades próprias, que pedem um design separado.
- **O que já prepara:** o dono da conversa é "um agente" ou "humano", e não "o agente".

### Agente roteador

- **O que é:** um agente que decide qual agente atende cada conversa.
- **Depende de:** vários agentes.

### Ferramenta padrão para registrar o nome do contato

- **O que é:** o agente descobre na conversa o nome de verdade do contato e o grava, por uma ferramenta padrão (`BuiltInTool`). Isso cria a coluna `name` no `Contact`.
- **Por que ficou fora:** no MVP, o nome exibido é o nome de perfil do canal (`profileName`), que a pessoa escolhe e que nem sempre serve como nome. Criar a coluna antes de ter quem a preencha seria uma coluna sem uso.

### Transcrição de áudio

- **O que é:** transcrever o áudio do contato para o agente entender.
- **Por que ficou fora:** no MVP, o agente só recebe a indicação de que há um áudio que ele não consegue ouvir.
- **O que já prepara:** a mensagem de áudio é gravada com o conteúdo fixo `[mensagem em áudio]`. O desenho combinado, no padrão do Chatwoot, é: o arquivo vai para um storage, e uma tabela `attachments` (uma linha por arquivo, ligada à mensagem) guarda o tipo (`audio`), a URL e um `meta` (`jsonb`) com os dados próprios da mídia, como a duração e a transcrição. O `content` da mensagem continua sendo só o que foi escrito. As mensagens antigas de áudio são encontradas por `content = '[mensagem em áudio]'`.

### Skill que melhora instruções

- **O que é:** uma skill que ajuda quem não é programador a escrever boas instruções para o agente.

### Avaliar LangChain/LangGraph

- **O que é:** decidir se um framework de agente compensa.
- **Por que ficou fora:** o MVP chama o modelo direto, para entender melhor o produto e os agentes antes dessa decisão ([ADR 0011](../tech-docs/decisions/0011-no-agent-framework.md)).

### Novos provedores de modelo

- **O que é:** trocar o OpenRouter por outro provedor.
- **Depende de:** um segundo caso real.
- **O que já prepara:** a interface `LlmProvider`.

## Canais

### Novos conectores (OpenWA, GOWA, Z-API, Meta, Baileys)

- **O que é:** outras implementações de `ChannelConnector` além da Evolution.
- **O que já prepara:** a interface de canal separa o domínio da Evolution, então um conector novo é só mais uma implementação. A conexão guarda a configuração própria dela, e a credencial guarda o acesso ao provedor, cada um num formato próprio do conector, porque eles variam (URL, instância, um ou mais segredos, estado de sessão).

### Configuração tipada por conector

- **O que é:** tipar `connectorSettings` e os `settings` e `secrets` da credencial pelo tipo, para que a conexão da Evolution só aceite a configuração da Evolution, a do Z-API só a do Z-API, e assim por diante.
- **Por que ficou fora:** no MVP, esses dados são opacos na conexão.
- **Depende de:** mais de um conector.

### Conexão de ponta a ponta pelo agent-desk

- **O que é:** todo o fluxo de conexão na interface do agent-desk. O comerciante escolhe o provedor, e o sistema cria a instância, mostra o pareamento (QR code), configura o webhook e acompanha o status, sem que ele precise abrir o painel do provedor.
- **Por que ficou fora:** no MVP, o comerciante cria a instância e configura o webhook direto no provedor (hoje, a Evolution) e só registra a conexão no agent-desk.

### Canal Instagram

- **O que é:** o Instagram como outro canal, pelo conector da Meta.
- **O que já prepara:** a conexão guarda o canal, e o `Contact` guarda o endereço como um identificador opaco, com os dados de exibição do canal à parte.

### Nome da conexão

- **O que é:** um nome para a conexão (por exemplo, "Loja Centro"), mostrado no inbox ao lado do canal ("WhatsApp · Loja Centro").
- **Por que ficou fora:** a conexão não tem nome, e criar a coluna muda o cadastro da conexão. Com uma conexão só por instalação, o inbox mostra só o canal.

### Debounce e digitação configuráveis por conexão

- **O que é:** o comerciante ajusta, por conexão, o tempo da janela de debounce e os parâmetros da simulação de digitação.
- **Por que ficou fora:** no MVP, são padrões fixos no código (a janela de debounce é de 8 s). Onde persistir (colunas ou configurações por canal) é decidido nesse momento.

## Conversas e contatos

### Atualizar o contato a cada mensagem (transição para o LID e dados do perfil)

- **O que é:** quando chega uma mensagem de um contato que já existe, o contato é atualizado em três situações:
  - **Transição para o LID:** o contato gravado pelo telefone é encontrado pelo endereço alternativo quando a mensagem chega com o LID, e o `address` passa a ser o LID, mantendo a mesma conversa.
  - **Nome do perfil trocado:** o `profileName` novo substitui o gravado.
  - **Dado que chega depois:** um telefone que não existia é acrescentado.
  - Em todos os casos, um dado ausente na mensagem não apaga o que já está gravado.
- **Por que ficou fora:** o dono do projeto decidiu não gastar esforço nisso no MVP. Até lá, o contato fica como foi gravado na primeira mensagem, e uma pessoa que passar do telefone para o LID vira um segundo contato, com uma segunda conversa.
- **O que já prepara:** o conector já entrega o `contactAlternativeAddress` e os `ContactDetails` de cada mensagem. A proposta discutida foi pôr a regra na entidade `Contact` (um método que devolve o contato atualizado), testada como regra de domínio.

### Uma conversa por pessoa, em qualquer canal

- **O que é:** a mesma pessoa tem uma única conversa, venha ela pelo WhatsApp (por qualquer conector: Evolution, GOWA, Meta), pelo Instagram, pelo Telegram ou pelo Discord. Entra um conceito acima do `Contact`: a pessoa, que reúne os contatos dela em cada canal, e a conversa passa a ser da pessoa.
- **Por que ficou fora:** no MVP, o `Contact` é o endereço num canal, único por conexão, e a `Conversation` é única por conexão e contato. Só há um canal, então cada pessoa já tem uma conversa só.
- **Depende de:** um jeito de descobrir que dois contatos são a mesma pessoa (por um dado em comum, como telefone ou e-mail, manualmente, ou pelo agente perguntando) e uma regra de por qual canal responder (por exemplo, o último que a pessoa usou).
- **O que já prepara:** o endereço do contato é opaco para o domínio, e os dados de exibição ficam por canal (`ContactDetails`). As unicidades por conexão (`contacts` e `conversations`) serão as que mudam.

### Vários atendentes humanos

- **O que é:** mais de uma pessoa atende pelo agent-desk na mesma conexão. Cada atendente tem login próprio, a conversa pode ter um atendente específico como dono e cada mensagem enviada pelo sistema registra quem a escreveu.
- **Por que ficou fora:** no MVP, quem administra entra pelo token de administração ([ADR 0006](../tech-docs/decisions/0006-admin-token-instead-of-login.md)), sem usuários. O humano é um só.
- **Depende de:** usuários com login.
- **Observação:** quem responde pelo celular do número não pode ser identificado, porque todas essas mensagens chegam como `fromMe` do mesmo número. Só quem responde pelo agent-desk tem autoria individual.
- **O que já prepara:** o dono da conversa é um tipo (`agent` ou `human`) mais a identificação de quem é, e não "o agente".

### Lista de bloqueio de contatos e modo teste

- **O que é:** proteger contatos específicos e testar sem falar com clientes reais.
- **Observação:** não confundir com a lista negra de termos (`ForbiddenTerm`), que já está no MVP.

## Prospecção

### Prospecção (Rastro/scraper, planilha)

- **O que é:** o agente inicia conversas com contatos vindos de um scraper ou de uma planilha.
- **Por que ficou fora:** o foco do MVP é atendimento; o agente só atende quem chama.

### Intervalo entre primeiras mensagens

- **O que é:** um intervalo mínimo e máximo entre as primeiras mensagens enviadas a contatos novos.
- **Depende de:** prospecção, porque só faz sentido quando o agente inicia conversas.

## Instalação e operação

### Multi-tenant

- **O que é:** uma instalação atendendo vários negócios.
- **Por que ficou fora:** adiado conscientemente. O dono do projeto sabe que adicionar multi-tenant depois é caro e escolheu deixá-lo fora do MVP mesmo assim, para manter uma instalação por comerciante e a simplicidade ([ADR 0005](../tech-docs/decisions/0005-single-install-no-multi-tenant.md)).

### Publicar imagem Docker

- **O que é:** publicar a imagem da API, para facilitar a instalação por quem quer rodar por conta própria.

## Interface

### Telas (Pencil)

- **O que é:** as telas do produto, como o inbox e a lista de conversas, desenhadas num brainstorm no Pencil, junto com o design system.
- **Por que ficou fora:** o front entra vazio no MVP.

### Filtro de conversas paradas no inbox

- **O que é:** a aba "Paradas" do inbox, que separa as conversas que precisam de atenção.
- **Por que ficou fora:** falta definir o que é uma conversa parada (uma `AgentRun` que falhou, um handoff sem resposta do humano ou um tempo sem resposta), e o termo ainda não está no glossário.
- **Depende de:** M6 (handoff e `AgentRunFailed`), se a definição usar esses eventos.

### Conversas não lidas no inbox

- **O que é:** o ponto de não lida na lista de conversas, que some quando o humano abre a conversa.
- **Por que ficou fora:** o sistema não registra quando o humano leu uma conversa. Isso pede um registro de leitura e um termo novo no glossário.
- **O que já prepara:** a lista de conversas já devolve a hora da última mensagem (`lastMessageAt`), que basta comparar com a hora da leitura.
