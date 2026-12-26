-- EDG-34 (parte 2): rechecar a análise de arquivo enviado ao VirusTotal.
--
-- A submissão pela metade deixava o `analysis_id` sem destino: o arquivo ia para
-- o bucket `verified` marcado como `analise_pendente` e ninguém consultava o
-- resultado. Um arquivo malicioso enviado como peça nova entrava e ficava.
--
-- Este índice dá ao worker `recheck-file-scans` o que ele varre: uploads que
-- ficaram pendentes e ainda podem ser rechecados.

INSERT INTO public.system_secrets (name, description, required)
VALUES (
  'VIRUSTOTAL_API_KEY',
  'Chave da API do VirusTotal para varredura de arquivos (secure-upload e recheck-file-scans)',
  true
)
ON CONFLICT (name) DO UPDATE
  SET description = EXCLUDED.description,
      required = EXCLUDED.required;

CREATE INDEX IF NOT EXISTS idx_file_scan_logs_analise_pendente
  ON public.file_scan_logs (created_at)
  WHERE scan_result ->> 'analise_pendente' = 'true';

COMMENT ON INDEX public.idx_file_scan_logs_analise_pendente IS
  'EDG-34: fila de rechecagem — uploads cuja análise no VirusTotal ainda não foi concluída.';