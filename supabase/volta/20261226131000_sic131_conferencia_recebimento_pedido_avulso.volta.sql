-- Desfazer de 20261226131000_sic131_conferencia_recebimento_pedido_avulso.sql.
-- Completa o rascunho do conferente no ponto FALTA: devolve o CHECK do
-- sicoob_document_registry ao conjunto antigo (sem 'order_receipt').
\set ON_ERROR_STOP on
BEGIN;
ALTER TABLE public.sicoob_document_registry
  DROP CONSTRAINT IF EXISTS sicoob_document_registry_linked_entity_check;
ALTER TABLE public.sicoob_document_registry
  ADD CONSTRAINT sicoob_document_registry_linked_entity_check
  CHECK (linked_entity IS NULL OR linked_entity IN ('invoice','shipment','artwork'));
-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
BEGIN;
DROP POLICY IF EXISTS "sicoob_order_receipt_items_select" ON public.sicoob_order_receipt_items;
DROP POLICY IF EXISTS "sicoob_order_receipts_select" ON public.sicoob_order_receipts;
DROP FUNCTION IF EXISTS sicoob_record_order_receipt(uuid,uuid,uuid,jsonb,text);
DO $g$ BEGIN IF to_regclass('sicoob_order_receipt_items') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM sicoob_order_receipt_items) THEN RAISE EXCEPTION 'desfazer recusado: sicoob_order_receipt_items tem dado'; END IF; DROP TABLE sicoob_order_receipt_items; END IF; END $g$;
DO $g$ BEGIN IF to_regclass('sicoob_order_receipts') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM sicoob_order_receipts) THEN RAISE EXCEPTION 'desfazer recusado: sicoob_order_receipts tem dado'; END IF; DROP TABLE sicoob_order_receipts; END IF; END $g$;
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_check";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_damaged_incident_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_damaged_quantity_check";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_missing_incident_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_missing_quantity_check";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_order_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_order_item_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_pkey";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_receipt_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipt_items DROP CONSTRAINT IF EXISTS "sicoob_order_receipt_items_received_quantity_check";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_document_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_document_id_key";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_idempotency_key_key";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_notes_check";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_order_id_fkey";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_pkey";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_proof_path";
ALTER TABLE IF EXISTS sicoob_order_receipts DROP CONSTRAINT IF EXISTS "sicoob_order_receipts_received_by_fkey";
DROP INDEX IF EXISTS public."sicoob_order_receipt_items_damaged_incident_idx";
DROP INDEX IF EXISTS public."sicoob_order_receipt_items_item_idx";
DROP INDEX IF EXISTS public."sicoob_order_receipt_items_missing_incident_idx";
DROP INDEX IF EXISTS public."sicoob_order_receipt_items_order_idx";
DROP INDEX IF EXISTS public."sicoob_order_receipt_items_pkey";
DROP INDEX IF EXISTS public."sicoob_order_receipts_document_id_key";
DROP INDEX IF EXISTS public."sicoob_order_receipts_idempotency_key_key";
DROP INDEX IF EXISTS public."sicoob_order_receipts_order_idx";
DROP INDEX IF EXISTS public."sicoob_order_receipts_pkey";
DROP INDEX IF EXISTS public."sicoob_order_receipts_received_by_idx";
COMMIT;
COMMIT;
