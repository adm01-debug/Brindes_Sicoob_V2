# DOC-18 — Gerador de mockups: templates de posicionamento e upload de arquivo de arte

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: ORFA | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor refaz o posicionamento do logo a cada mockup e não anexa a arte final do cliente.

## Estado real conferido

**PARCIAL no início desta rodada — CORRIGIDO AGORA.** As duas metades existiam na tela mas uma delas perdia dado.

Metade 1 — templates de posicionamento: **PRONTA**. `MockupTemplatesMenu` aplica o template nas áreas
(`MockupTemplatesMenu.tsx:122` `aplicar`, `:127` `onAreasChange(aplicarTemplateNasAreas(...))`, `:130`
`menu.registerUse`), save/delete/uso contados em `useMockupTemplates`, montado em
`MockupGenerator.tsx:22,274`.

Metade 2 — upload de arquivo de arte: **ESTAVA QUEBRADA**. `MockupConfigPanel` renderizava `ArtFileUpload`
sem `mockupId` nem `quoteId` (`MockupConfigPanel.tsx:120`), então `uploadArtFile` gravava em
`art_file_attachments` com `mockup_id = null, quote_id = null` (`ArtFileUpload.tsx:108`): o arquivo subia
para o bucket e o registro ficava desligado do mockup e do orçamento — a arte do cliente se perdia da
geração. Nenhum erro aparecia, porque a inserção funciona com as duas colunas nulas.

## Correcao aplicada

- `MockupConfigPanel.tsx`: nova prop `mockupId` (`:76`), repassada por `ArtFilesSection` (`:109`, `:120`,
  `:132`).
- `MockupGenerator.tsx:311`: passa `mockupId={mg.lastSavedRecordId}` ao painel.
- `useMockupGenerator.ts`: `vincularArtesAoMockup` roda em `rememberSavedMockup` — quando o mockup é
  persistido, todas as artes ainda sem `mockup_id` do usuário são vinculadas ao registro novo. Sem isto, a
  arte anexada ANTES de gerar continuaria órfã, porque o passo de arquivos não espera a geração.

## Evidencia

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx vitest run tests/components/mockup tests/components/mockup-template-areas.test.ts` | 5 arquivos, **24 testes passando** |
| Consumidores de todos os 28 componentes de `src/components/mockup/` | 0 sem consumidor |

## Estado final

- PRONTO
