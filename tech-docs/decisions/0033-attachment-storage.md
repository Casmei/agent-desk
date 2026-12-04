# 0033. Cópia dos anexos num storage S3 próprio

- **Status:** Aceita
- **Data:** 2026-12-02
- **Quem decidiu:** Claude, a pedido do dono do projeto

## Contexto

A [ADR 0031](0031-message-attachments.md) guardou só a URL de onde a foto do anexo foi enviada (`external_url`). A ferramenta de estoque da loja devolve URLs assinadas do Supabase, que valem por uma hora. O contato recebe a foto, porque a Evolution baixa o arquivo na hora do envio, mas o painel mostra uma imagem quebrada depois que a URL expira: o Supabase responde `400 InvalidJWT`.

## Decisão

- **Storage S3 próprio.** Os anexos ficam num bucket `attachments` de um storage compatível com S3. Em produção, é o serviço `agent-desk-storage` (SeaweedFS) no Coolify, em `https://agent-desk-storage.byal.com.br`. No ambiente local e na CI, é o mesmo SeaweedFS (`chrislusf/seaweedfs`), pelo `docker compose` e pelo serviço do job.
- **SeaweedFS, não MinIO.** As imagens do MinIO deixaram de ser publicadas no Docker Hub e no quay.io, então não dá para subir o mesmo storage em produção, na CI e localmente. O SeaweedFS tem imagem publicada, template no Coolify e lê as credenciais de `AWS_ACCESS_KEY_ID` e `AWS_SECRET_ACCESS_KEY`, sem acesso anônimo.
- **Cliente `@aws-sdk/client-s3`**, com `forcePathStyle`, e `@aws-sdk/s3-request-presigner` para as URLs de leitura. A porta é `AttachmentStoragePort` (`copyFrom`, `urlOf`), no módulo `conversations`. O adaptador cria o bucket quando a API sobe.
- **A cópia acontece no envio.** O `SendConversationMessage` baixa o arquivo da URL de origem e grava a cópia em `<business_id>/<uuid>` antes de gravar a mensagem. A chave fica em `attachments.storage_key`.
- **A cópia não trava o envio.** Se ela falhar, a mensagem segue com `storage_key` nulo e um `warn` (`attachment copy failed`). O contato recebe a foto do mesmo jeito, e o painel usa o `external_url`.
- **A Evolution continua baixando da URL de origem.** O envio não muda.
- **O bucket é privado e o painel lê por URL assinada.** A API de mensagens devolve uma URL assinada da cópia, assinada no começo da janela de uma hora e válida por duas. Assim, a URL fica igual entre as atualizações da thread, e o navegador não baixa a foto de novo a cada poucos segundos.

## Alternativas consideradas

- **Bucket com leitura pública:** sem assinatura e com cache simples, mas qualquer pessoa com a URL vê as fotos de todos os negócios, para sempre.
- **Rota da API que serve o arquivo (`GET /attachments/:id`):** o storage não precisaria ficar exposto, mas cada foto passaria pela API, que hoje só lida com JSON.
- **Copiar em segundo plano, por uma fila, depois do envio:** não atrasa a resposta do agente, mas a URL de origem pode expirar antes de a fila rodar, e é mais uma peça para cuidar. Baixar uma foto leva menos de um segundo diante dos segundos de digitação simulada.
- **Usar o MinIO que já roda no servidor:** ele é de outros projetos, e a imagem não pode mais ser baixada.

## Consequências

- O painel mostra as fotos enviadas a partir desta mudança a qualquer momento. As fotos anteriores não têm cópia (`storage_key` nulo) e continuam quebradas depois que a URL expira.
- A API depende do storage: sem `S3_ENDPOINT`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY`, ela não sobe, e com o storage fora do ar ela falha ao subir (criação do bucket). Com o storage fora do ar depois de subir, as fotos saem sem cópia.
- O `S3_ENDPOINT` precisa ser público, porque o navegador abre a URL assinada direto no storage.
- Receber imagens do contato e guardar áudios pode usar a mesma porta.
