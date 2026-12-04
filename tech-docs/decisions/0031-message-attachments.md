# 0031. Anexos da mensagem em uma tabela própria

- **Status:** Aceita; a cópia dos arquivos veio na [ADR 0033](0033-attachment-storage.md)
- **Data:** 2026-11-30
- **Quem decidiu:** dono do projeto

## Contexto

O agente vai mandar a foto do aparelho com o anúncio da loja como legenda. Até aqui, a `Message` só tinha texto (`content`). O áudio é gravado com um conteúdo fixo, sem arquivo. O roadmap já trazia o desenho combinado, no padrão do Chatwoot: o `content` continua sendo só o que foi escrito, e o arquivo fica numa tabela à parte, ligada à mensagem.

No Chatwoot (`db/schema.rb`), a tabela `attachments` tem `file_type` (enum: `image`, `audio`, `video`, `file`...), `external_url`, `meta` (`jsonb`), `message_id` e `account_id`. A legenda é o `content` da mensagem.

## Decisão

- Nova tabela `attachments` (módulo `conversations`): `id`, `business_id`, `message_id`, `file_type`, `external_url`, `meta` (`jsonb`, vazio por enquanto) e `created_at`. Uma linha por arquivo.
- A FK para a mensagem é composta com o negócio (`message_id, business_id`), como as outras tabelas desde a ADR 0028, e é `on delete cascade`: o anexo não existe sem a mensagem. Para isso, `messages` ganha a restrição única `(id, business_id)`.
- O `content` da mensagem guarda a **legenda**. O tipo de arquivo, por enquanto, é só `image`.
- A `Message` tem no máximo um anexo (`attachment`), gravado junto com ela, na mesma transação.
- O arquivo não é copiado: o `external_url` é a URL de onde ele foi enviado.
- No histórico do agente, a mensagem com imagem aparece como `[foto enviada] <legenda>`: o modelo não vê a imagem, só que ela saiu.

## Alternativas consideradas

- **Colunas de mídia na própria `messages` (`media_type`, `media_url`):** mais simples hoje, mas cria colunas nulas que dependem do tipo, contra a convenção do modelo de dados, e não comporta mais de um arquivo por mensagem.
- **Baixar o arquivo para um storage próprio já agora:** necessário para mostrar a foto no painel depois que a URL de origem expira, mas nenhum caso atual precisa disso. Foi para o roadmap.

## Consequências

- Mandar foto (e, no futuro, receber imagem, áudio ou documento) não muda a tabela `messages`: é uma linha a mais em `attachments` com outro `file_type`.
- A URL guardada pode expirar (as URLs assinadas do Supabase da loja valem por pouco tempo). O envio não é afetado, porque o provedor baixa o arquivo na hora, mas o painel não consegue mostrar a foto depois. Copiar o arquivo para um storage próprio está no roadmap.
- Quem gravar uma mensagem com anexo precisa usar o `MessagePort.addIfAbsent`, que grava os dois juntos.
