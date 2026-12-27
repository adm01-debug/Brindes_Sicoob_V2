// Contratos de entrada do grupo "uploads": os dois endpoints cujo corpo é
// `multipart/form-data`. O arquivo em si não passa por schema — os bytes vão
// direto para o SHA-256 e para o Storage — mas cada entrada `File` é descrita
// como `{ filename, size, type }` (`ContractFileInfo`), então teto de tamanho e
// nome entram no contrato sem o conteúdo sair do lugar. Os campos de texto ao
// redor (`orderId`, `purpose`, `folder`, `bucket`, `filePath`) são validados
// como em qualquer outro grupo, por `parseContractFormData`.
import type { ContractFieldSpec, ContractSpec, ContractVersion } from "./_base.ts";
import type { LegacyMessages } from "./_base.ts";
import { legadaUnica, versionar } from "./_base.ts";

/**
 * O arquivo como o envelope o enxerga, sem teto nenhum: é a forma que
 * `parseContractFormData` monta para toda entrada `File`
 * (contract-envelope.ts:882-887). Serve às duas v1, que não podem endurecer
 * nada — o limite de tamanho de cada endpoint continua sendo o do handler.
 */
const ARQUIVO_SEM_TETO: readonly ContractFieldSpec[] = [
  { name: "filename", kind: "string", required: true },
  { name: "size", kind: "number", required: true },
  { name: "type", kind: "string", required: true },
];

// ========== secure-upload ==========
// Chamado pelo front autenticado com FormData: `file` + `folder` e, só no
// upload de arte, `bucket` (src/components/mockup/ArtFileUpload.tsx:82-85,
// src/components/sicoob/orders/OrderIncidentDialog.tsx:26-28,
// src/components/admin/security/SecureUploadManager.tsx:65-67,
// src/components/admin/ImageUploadButton.tsx:84-86).

/**
 * v1: a função praticamente não valida. O único campo comprovadamente exigido é
 * `file` — sem ele, `index.ts:63` lança `Arquivo obrigatório` — e por isso ele é
 * o único `required` aqui. `folder` e `bucket` ficam `unknown`: hoje qualquer
 * valor passa (`(formData.get("folder") as string) || "uploads"`, index.ts:55) e
 * bucket fora da lista cai em silêncio no padrão (index.ts:57-61), o que a v1
 * tem de continuar fazendo. Sem teto em `size`: a função nunca mediu tamanho.
 */
const SECURE_UPLOAD_V1: readonly ContractFieldSpec[] = [
  { name: "file", kind: "object", required: true, fields: ARQUIVO_SEM_TETO },
  { name: "folder", kind: "unknown", required: false },
  { name: "bucket", kind: "unknown", required: false },
];

/**
 * v2: o bucket vira `enum` com os dois valores de `VERIFIED_UPLOAD_BUCKETS`
 * (index.ts:13) — hoje valor inválido não é recusado, é trocado por
 * `personalization-images` sem avisar quem pediu. O teto de 25 MiB em `size` é o
 * maior limite que algum chamador real já aplica (MAX_SIZE_MB = 25 em
 * src/components/mockup/ArtFileUpload.tsx:23); os outros dois cortam antes, em 5
 * e 10 MB (ImageUploadButton.tsx:71, OrderIncidentDialog.tsx:75), e o bucket de
 * destino padrão tem `file_size_limit` de 5 MiB
 * (supabase/migrations/20260427213631_6025a80d-b988-4dc1-a56f-7afeb4dc5c96.sql:3),
 * então 25 MiB não recusa upload legítimo nenhum — só impede que a edge gaste
 * SHA-256 e VirusTotal em payload que o Storage rejeitaria depois.
 * `folder` entra no caminho do objeto (`verified/${folder}/...`, index.ts:74) e
 * o maior valor real é `products/<uuid>`, 45 chars
 * (src/components/admin/personalization-manager/ComponentAccordionItem.tsx:139):
 * 120 é folga larga sobre isso.
 */
const SECURE_UPLOAD_V2: readonly ContractFieldSpec[] = [
  {
    name: "file",
    kind: "object",
    required: true,
    fields: [
      { name: "filename", kind: "string", required: true, min: 1, max: 255 },
      { name: "size", kind: "int", required: true, min: 1, max: 26_214_400 },
      { name: "type", kind: "string", required: true },
    ],
  },
  { name: "folder", kind: "string", required: false, min: 1, max: 120 },
  {
    name: "bucket",
    kind: "enum",
    required: false,
    values: ["personalization-images", "mockup-art-files"],
  },
];

// ========== sicoob-document-ingest ==========
// Chamado pelo front autenticado: nota fiscal e comprovante
// (src/services/sicoob/documentIngestService.ts:13-16) e arte do pedido, com
// `itemId` opcional (src/hooks/orders/extensions/useOrderPilotApprovals.ts:143-147).
// Nenhum chamador manda `filePath`, mas `index.ts:130` ainda o lê.

const FINALIDADES = [
  "invoice_pdf",
  "invoice_xml",
  "delivery_proof",
  "artwork",
  "artwork_pdf",
] as const;

/**
 * v1: transcrição do que `index.ts:96` já exige — `orderId` de 36 caracteres,
 * `purpose` na lista de `isPurpose` (index.ts:30-32) e `file` como `File` —, com
 * a MESMA recusa de hoje (400 `Pedido, finalidade ou arquivo inválido.`). Por
 * isso aqui `required: true` não endurece nada: o que falta já é recusado, com
 * este texto e neste status.
 * `orderId` fica `string` de 36, não `uuid`: a regex de hoje
 * (`/^[0-9a-f-]{36}$/i`, index.ts:96) aceita qualquer combinação de hex e hífen
 * com 36 chars, e `uuid` recusaria parte dela.
 * `itemId` e `filePath` ficam `unknown` porque hoje têm recusa própria, com
 * outro texto: `Item do pedido inválido.` (index.ts:99-101) e
 * `Formato de arte não permitido.` (index.ts:43, 422 via DocumentInspectionError).
 * Sem teto em `size`: o limite por finalidade de `MAX_BYTES` responde 413
 * (index.ts:123), e declará-lo na v1 trocaria esse 413 por 400.
 */
const DOCUMENT_INGEST_V1: readonly ContractFieldSpec[] = [
  { name: "orderId", kind: "string", required: true, min: 36, max: 36 },
  { name: "purpose", kind: "enum", required: true, values: FINALIDADES },
  { name: "file", kind: "object", required: true, fields: ARQUIVO_SEM_TETO },
  { name: "itemId", kind: "unknown", required: false },
  { name: "filePath", kind: "unknown", required: false },
];

/**
 * v2: `orderId` e `itemId` como UUID de verdade (o `itemId` já é conferido assim
 * em index.ts:61,99 — aqui só muda a mensagem), e o teto de `size` em 20 MiB,
 * que é o MAIOR valor de `MAX_BYTES` (artwork/artwork_pdf, index.ts:19-20). As
 * finalidades mais estreitas (10 MiB para nota, 5 MiB para comprovante,
 * index.ts:16-18) seguem recusadas pelo 413 do handler: o contrato não consegue
 * variar o teto por finalidade, então para aqui em 20 MiB em vez de recusar
 * arte legítima. `min: 1` é o mesmo `file.size < 1` da linha 123.
 * `filePath` com 512 acompanha o contrato irmão de `sicoob-artwork-register`
 * (contracts/sicoob-pedidos.ts:65), que descreve o mesmo caminho de arte.
 */
const DOCUMENT_INGEST_V2: readonly ContractFieldSpec[] = [
  { name: "orderId", kind: "uuid", required: true },
  { name: "purpose", kind: "enum", required: true, values: FINALIDADES },
  {
    name: "file",
    kind: "object",
    required: true,
    fields: [
      { name: "filename", kind: "string", required: true, min: 1, max: 255 },
      { name: "size", kind: "int", required: true, min: 1, max: 20_971_520 },
      { name: "type", kind: "string", required: true },
    ],
  },
  { name: "itemId", kind: "uuid", required: false },
  { name: "filePath", kind: "string", required: false, min: 1, max: 512 },
];

export const CONTRATOS: Record<string, Record<ContractVersion, ContractSpec>> = {
  "secure-upload": versionar(
    "secure-upload",
    SECURE_UPLOAD_V1,
    SECURE_UPLOAD_V2,
    "FormData do front autenticado: file + folder, e bucket só no upload de arte " +
      "(ArtFileUpload.tsx:82-85). Os bytes seguem para SHA-256/VirusTotal/Storage " +
      "pelo FormData já lido, não pelo contrato.",
  ),
  "sicoob-document-ingest": versionar(
    "sicoob-document-ingest",
    DOCUMENT_INGEST_V1,
    DOCUMENT_INGEST_V2,
    "FormData do front autenticado: nota/comprovante (documentIngestService.ts:13-16) " +
      "e arte por pedido ou por item (useOrderPilotApprovals.ts:143-147).",
  ),
};

export const LEGADAS: Record<string, LegacyMessages> = {
  // Único texto fixo que a função devolve para formulário inválido: o
  // `throw new Error("Arquivo obrigatório")` de index.ts:63, que o catch de
  // index.ts:193-208 repassa em `{ error: ... }`. O status de hoje nesse caso é
  // 500 (o catch genérico), e passa a 400 — a mensagem é que fica igual.
  "secure-upload": legadaUnica("Arquivo obrigatório"),
  // `index.ts:97`: qualquer corpo sem orderId válido, sem finalidade da lista ou
  // sem arquivo já respondia 400 com exatamente este texto.
  "sicoob-document-ingest": legadaUnica("Pedido, finalidade ou arquivo inválido."),
};
