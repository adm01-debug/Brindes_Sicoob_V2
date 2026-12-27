import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  artSpecDivergence,
  ReorderValidationError,
  selectApprovedSourceArt,
  type SourceArtVersion,
} from "./catalog.ts";

const ART: SourceArtVersion = {
  file_path: "u/a.pdf",
  file_sha256: "abc",
  version_number: 1,
  spec_snapshot: { technique_id: "t1", colors_count: 2, width_cm: 8, height_cm: 5 },
};

Deno.test("SIC-080: item sem arte aprovada nao herda nada", () => {
  assertEquals(selectApprovedSourceArt([], "item-1"), undefined);
});

Deno.test("SIC-080: uma unica arte aprovada e herdada", () => {
  assertEquals(selectApprovedSourceArt([ART], "item-1"), ART);
});

Deno.test("SIC-080: duas artes aprovadas bloqueiam a recompra", () => {
  const err = assertThrows(
    () => selectApprovedSourceArt([ART, { ...ART, version_number: 2 }], "item-1"),
    ReorderValidationError,
  );
  assert(err.message.includes("mais de uma arte aprovada"));
});

Deno.test("SIC-080: especificacao identica nao aponta divergencia", () => {
  assertEquals(artSpecDivergence(ART, { technique_id: "t1", colors_count: 2, width_cm: 8, height_cm: 5 }), []);
});

Deno.test("SIC-080: tecnica diferente aponta divergencia", () => {
  assertEquals(artSpecDivergence(ART, { technique_id: "t2", colors_count: 2, width_cm: 8, height_cm: 5 }), [
    "technique_id",
  ]);
});

Deno.test("SIC-080: cor diferente aponta divergencia", () => {
  assertEquals(artSpecDivergence(ART, { ...ART.spec_snapshot, colors_count: 4 }), ["colors_count"]);
});

Deno.test("SIC-080: especificacao ausente na reconsulta aponta todas as chaves", () => {
  assertEquals(artSpecDivergence(ART, null), ["colors_count", "height_cm", "technique_id", "width_cm"]);
});

Deno.test("SIC-080: arte sem snapshot congelado compara contra vazio", () => {
  assertEquals(artSpecDivergence({ ...ART, spec_snapshot: null }, { technique_id: "t1" }), ["technique_id"]);
});
