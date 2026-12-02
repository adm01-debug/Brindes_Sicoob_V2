#!/usr/bin/env python3
"""Prova que a evidência de QA não herda afirmação que a execução não fez.

O defeito medido em 02/12/2026: `simular-rls-cruzada-sicoob.py` roda contra um
PostgreSQL descartável em contêiner e copiava de volta do arquivo anterior os
campos `producao_verificada`, `projeto_canonico`, `postgres_remoto` e
`aplicacao_remota`. A evidência passava a afirmar, ao lado do `resultado` de
hoje, que a produção foi verificada nesta execução.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import evidencia  # noqa: E402


ANTERIOR_COM_PRODUCAO = {
    "resultado": "aprovado",
    "producao_verificada": True,
    "projeto_canonico": "cfmzkthhgliqelozlmwu",
    "postgres_remoto": "17.6",
    "aplicacao_remota": {"ledger": True},
    "data": "2026-11-01T00:00:00+00:00",
    "sha": "abc1234",
}


class TestEvidencia(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.caminho = self.dir / "evidencia.json"
        self.root = Path(__file__).resolve().parents[2]

    def gravar(self, resultado=None):
        return evidencia.gravar(
            self.caminho,
            resultado or {"resultado": "aprovado", "cenario": "s20"},
            root=self.root,
            origem="postgres descartavel em conteiner (teste)",
        )

    def test_nao_herda_producao_verificada_para_a_raiz(self):
        self.caminho.write_text(json.dumps(ANTERIOR_COM_PRODUCAO), encoding="utf-8")
        final = self.gravar()
        for campo in evidencia.CAMPOS_DE_PRODUCAO:
            self.assertNotIn(campo, final, f"{campo} voltou para a raiz")

    def test_preserva_a_afirmacao_antiga_num_bloco_datado(self):
        self.caminho.write_text(json.dumps(ANTERIOR_COM_PRODUCAO), encoding="utf-8")
        final = self.gravar()
        bloco = final["verificacao_anterior"]
        # A informação não se perde: continua lá, com a data em que foi gravada.
        self.assertTrue(bloco["producao_verificada"])
        self.assertEqual(bloco["projeto_canonico"], "cfmzkthhgliqelozlmwu")
        self.assertEqual(bloco["gravada_em"], "2026-11-01T00:00:00+00:00")
        self.assertEqual(bloco["sha"], "abc1234")
        self.assertIn("NÃO foi reverificada", bloco["por_que_aqui"])

    def test_sem_arquivo_anterior_nao_inventa_bloco(self):
        final = self.gravar()
        self.assertNotIn("verificacao_anterior", final)

    def test_anterior_sem_producao_nao_gera_bloco(self):
        self.caminho.write_text(json.dumps({"resultado": "aprovado"}), encoding="utf-8")
        final = self.gravar()
        self.assertNotIn("verificacao_anterior", final)

    def test_anterior_com_producao_false_nao_gera_bloco(self):
        self.caminho.write_text(
            json.dumps({"resultado": "aprovado", "producao_verificada": False}), encoding="utf-8"
        )
        final = self.gravar()
        self.assertNotIn("verificacao_anterior", final)

    def test_arquivo_anterior_corrompido_nao_derruba_a_gravacao(self):
        self.caminho.write_text("{isto nao e json", encoding="utf-8")
        final = self.gravar()
        self.assertEqual(final["resultado"], "aprovado")
        self.assertNotIn("verificacao_anterior", final)

    def test_estampa_procedencia_em_toda_gravacao(self):
        final = self.gravar()
        self.assertIn("sha", final)
        self.assertIn("data", final)
        self.assertIn("conteiner", final["origem"])
        # `data` em UTC, com fuso explícito.
        self.assertTrue(final["data"].endswith("+00:00"), final["data"])

    def test_o_que_foi_gravado_e_o_que_esta_no_disco(self):
        final = self.gravar()
        self.assertEqual(json.loads(self.caminho.read_text(encoding="utf-8")), final)

    def test_sha_do_commit_fora_de_repositorio(self):
        self.assertEqual(evidencia.sha_do_commit(self.dir), "desconhecido")


if __name__ == "__main__":
    unittest.main(verbosity=2)
