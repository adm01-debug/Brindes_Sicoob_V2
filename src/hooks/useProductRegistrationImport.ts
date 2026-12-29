/**
 * Import-related logic extracted from useProductRegistration
 */
import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import type { 
  ProductFormData, 
  ProductImageInput, 
  BulkImportRow, 
  ImportValidationResult 
} from './useProductRegistration';
import type { ExternalSupplier, ExternalCategory } from './useExternalDatabase';
import { listExistingLocalSkus, toLocalProductRow, upsertLocalProducts, type LocalProductNames } from '@/lib/local-products';

/** A célula pode trazer o id ou o nome; o que não existe no cadastro é recusado. */
function findByIdOrName<T extends { id: string; name: string }>(items: T[], value: string): T | undefined {
  const wanted = value.trim().toLowerCase();
  return items.find(item => item.id.toLowerCase() === wanted || item.name.trim().toLowerCase() === wanted);
}

function resolveSupplierId(row: BulkImportRow, suppliers: ExternalSupplier[], errors: string[]): string | undefined {
  const wanted = row.supplier_id || row.supplier_name;
  const supplier = wanted ? findByIdOrName(suppliers, wanted) : undefined;
  if (supplier) return supplier.id;
  errors.push(wanted ? `Fornecedor "${wanted}" não encontrado` : 'Fornecedor é obrigatório');
  return undefined;
}

function resolveCategoryId(
  row: BulkImportRow,
  categories: ExternalCategory[],
  errors: string[],
  warnings: string[],
): string | undefined {
  const wanted = row.category_id || row.category_name;
  const category = wanted ? findByIdOrName(categories, wanted) : undefined;
  if (category) return category.id;
  if (wanted) warnings.push(`Categoria "${wanted}" não encontrada`);
  errors.push('Categoria é obrigatória');
  return undefined;
}

function splitValues(value: string | undefined): string[] {
  return value?.split(',').map(item => item.trim()).filter(Boolean) || [];
}

/**
 * Número como o brasileiro digita na planilha: "12,50", "R$ 1.234,56", "1.000".
 * O CSV chega como texto e parseFloat cortava "12,50" em 12 sem avisar.
 */
function parseDecimal(value: string | number): number {
  if (typeof value === 'number') return value;
  const text = String(value).replace(/R\$|\s/g, '');
  if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(text) || /^-?\d+,\d+$/.test(text)) {
    return Number(text.replace(/\./g, '').replace(',', '.'));
  }
  if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(text)) return Number(text.replace(/,/g, ''));
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
}

function optionalFloat(value: string | number | undefined): number | undefined {
  return value ? parseDecimal(value) : undefined;
}

function optionalInteger(value: string | number | undefined, fallback?: number): number | undefined {
  return value ? Math.trunc(parseDecimal(value)) : fallback;
}

function validateText(value: string | undefined, label: string, max: number, errors: string[]): void {
  const text = value?.trim() ?? '';
  if (!text) errors.push(`${label} é obrigatório`);
  else if (text.length > max) errors.push(`${label} com mais de ${max} caracteres`);
}

function validateIdentity(row: BulkImportRow, errors: string[]): void {
  validateText(row.name, 'Nome', 300, errors);
  validateText(row.sku, 'SKU', 50, errors);
}

/** Mesmos limites da tabela local_products: número válido e não negativo; mínimo 1 na quantidade. */
function validateQuantities(row: BulkImportRow, errors: string[]): void {
  const checks: Array<[string, number | undefined, number]> = [
    ['Estoque', optionalInteger(row.stock), 0],
    ['Quantidade mínima', optionalInteger(row.min_quantity), 1],
    ['Preço de custo', optionalFloat(row.cost_price), 0],
    ['Peso', optionalFloat(row.weight_grams), 0],
  ];
  for (const [label, value, min] of checks) {
    if (value !== undefined && (Number.isNaN(value) || value < min)) {
      errors.push(`${label} deve ser um número maior ou igual a ${min}`);
    }
  }
}

function parsePrice(value: string | number, errors: string[]): number {
  const price = parseDecimal(value);
  if (isNaN(price) || price <= 0) errors.push('Preço deve ser um número maior que zero');
  return price;
}

function requireValues(values: string[], message: string, errors: string[]): void {
  if (values.length === 0) errors.push(message);
}

type RowErrors = Array<{ row: number; errors: string[] }>;
type ValidRow = { row: number; data: ProductFormData };

function partitionRows(
  rows: BulkImportRow[],
  validate: (row: BulkImportRow, rowNumber: number) => ImportValidationResult,
): { valid: ValidRow[]; errors: RowErrors } {
  const valid: ValidRow[] = [];
  const errors: RowErrors = [];
  rows.forEach((row, i) => {
    if (!row) return;
    const validation = validate(row, i + 1);
    if (validation.valid && validation.data) valid.push({ row: i + 1, data: validation.data });
    else errors.push({ row: i + 1, errors: validation.errors });
  });
  return { valid: dropRepeatedSkus(valid, errors), errors };
}

/** SKU repetido na planilha: grava a última linha e aponta as anteriores, sem contá-las como gravadas. */
function dropRepeatedSkus(valid: ValidRow[], errors: RowErrors): ValidRow[] {
  const last = new Map<string, number>();
  for (const { row, data } of valid) last.set(data.sku.trim(), row);
  return valid.filter(({ row, data }) => {
    const keep = last.get(data.sku.trim());
    if (keep === row) return true;
    errors.push({ row, errors: [`SKU repetido na planilha: vale a linha ${keep}`] });
    return false;
  });
}

/** Quantas linhas gravadas eram SKU que ja existia: o upsert atualizou em vez de criar. */
function countUpdated(
  valid: ValidRow[],
  saved: number,
  existingSkus: ReadonlySet<string>,
): number {
  if (saved === 0 || existingSkus.size === 0) return 0;
  const skus = new Set(valid.map(({ data }) => data.sku.trim()));
  let count = 0;
  for (const sku of skus) if (existingSkus.has(sku)) count++;
  return Math.min(count, saved);
}

/**
 * Destino da planilha: base local do banco oficial (decisão do dono, 24/12/2026). O catálogo
 * mestre externo segue somente leitura; createProduct continua barrado para ele.
 * Devolve quantas linhas foram gravadas e acrescenta em `errors` as que não foram.
 */
async function saveToLocalBase(
  valid: ValidRow[],
  errors: RowErrors,
  namesOf: (data: ProductFormData) => LocalProductNames,
  onChunk: (done: number) => void,
): Promise<number> {
  try {
    const rows = valid.map(({ data }) => toLocalProductRow(data, namesOf(data)));
    const { saved, failed } = await upsertLocalProducts(rows, onChunk);
    let count = 0;
    for (const { row, data } of valid) {
      const sku = data.sku.trim();
      if (saved.has(sku)) count++;
      else errors.push({ row, errors: [failed.get(sku) ?? 'Erro ao salvar na base local'] });
    }
    return count;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao salvar na base local';
    for (const { row } of valid) errors.push({ row, errors: [message] });
    return 0;
  }
}

export function useProductImport(
  referenceData: { suppliers: ExternalSupplier[]; categories: ExternalCategory[] },
) {
  const [importProgress, setImportProgress] = useState<{
    total: number; processed: number; succeeded: number; failed: number;
  } | null>(null);

  const validateImportRow = useCallback((
    row: BulkImportRow, rowNumber: number,
    suppliers: ExternalSupplier[], categories: ExternalCategory[]
  ): ImportValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    validateIdentity(row, errors);
    validateQuantities(row, errors);
    const price = parsePrice(row.price, errors);

    const supplierId = resolveSupplierId(row, suppliers, errors);
    const categoryId = resolveCategoryId(row, categories, errors, warnings);

    const colors = splitValues(row.colors);
    requireValues(colors, 'Pelo menos uma cor é obrigatória', errors);

    const materials = splitValues(row.materials);
    requireValues(materials, 'Pelo menos um material é obrigatório', errors);

    const imageUrls = splitValues(row.images);
    requireValues(imageUrls, 'Pelo menos uma imagem é obrigatória', errors);

    const images: ProductImageInput[] = imageUrls.map((url, idx) => ({
      url, is_primary: idx === 0, image_type: 'main' as const,
    }));

    if (errors.length > 0 || !supplierId || !categoryId) {
      return { valid: false, errors, warnings, row: rowNumber };
    }

    return {
      valid: true, errors: [], warnings, row: rowNumber,
      data: {
        name: row.name.trim(), sku: row.sku.trim(), price,
        supplier_id: supplierId, category_id: categoryId,
        description: row.description?.trim(),
        cost_price: optionalFloat(row.cost_price),
        brand: row.brand?.trim(), model: row.model?.trim(),
        weight_grams: optionalFloat(row.weight_grams),
        stock: optionalInteger(row.stock, 0),
        min_quantity: optionalInteger(row.min_quantity, 1),
        colors, materials, images,
      },
    };
  }, []);

  const importProducts = useCallback(async (
    rows: BulkImportRow[],
    onProgress?: (progress: typeof importProgress) => void,
    /** SKUs da planilha que ja existiam na base local: foram atualizados, nao criados. */
    existingSkus: ReadonlySet<string> = new Set<string>(),
  ) => {
    const { suppliers, categories } = referenceData;
    const progress = { total: rows.length, processed: 0, succeeded: 0, failed: 0 };
    setImportProgress(progress);
    onProgress?.(progress);

    const { valid, errors } = partitionRows(rows, (row, n) => validateImportRow(row, n, suppliers, categories));
    progress.failed = errors.length;
    const namesOf = (data: ProductFormData): LocalProductNames => ({
      supplier_name: suppliers.find((item) => item.id === data.supplier_id)?.name,
      category_name: categories.find((item) => item.id === data.category_id)?.name,
    });
    const reportChunk = (done: number) => {
      const update = { ...progress, processed: errors.length + done };
      setImportProgress(update);
      onProgress?.(update);
    };
    const saved = await saveToLocalBase(valid, errors, namesOf, reportChunk);
    const updatedCount = countUpdated(valid, saved, existingSkus);
    progress.succeeded = saved;
    progress.failed += valid.length - saved;
    progress.processed = rows.length;
    setImportProgress({ ...progress });
    onProgress?.({ ...progress });

    if (progress.succeeded > 0) {
      const resumo = updatedCount > 0
        ? `${updatedCount} atualizado(s) e ${progress.succeeded - updatedCount} criado(s) na base local`
        : `${progress.succeeded} produto(s) gravado(s) na base local`;
      toast.success(resumo);
    }
    if (progress.failed > 0) toast.error(`${progress.failed} produto(s) falharam na importação`);
    setImportProgress(null);
    errors.sort((a, b) => a.row - b.row);
    return { succeeded: progress.succeeded, failed: progress.failed, updated: updatedCount, errors };
  }, [referenceData, validateImportRow]);

  const generateTemplate = useCallback(() => {
    const headers = ['name','sku','price','supplier_name','category_name','description','cost_price','brand','model','weight_grams','colors','materials','images','stock','min_quantity'];
    const exampleRow = ['Caneta Personalizada','CAN-001','5.99','Fornecedor ABC','Canetas','Caneta esferográfica para brindes','2.50','Marca XYZ','Modelo Standard','15','Azul,Vermelho,Preto','Plástico,Metal','https://exemplo.com/imagem1.jpg,https://exemplo.com/imagem2.jpg','1000','50'];
    const csvContent = [headers.join(','), exampleRow.join(',')].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template_produtos.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Template baixado com sucesso!');
  }, []);

  return { importProgress, importProducts, validateImportRow, generateTemplate };
}
