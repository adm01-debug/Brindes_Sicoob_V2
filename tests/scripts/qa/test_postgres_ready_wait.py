"""Prova que a espera do Postgres descartável ignora o servidor do initdb.

Roda sem Docker: `command` e `time.sleep` são substituídos por dublês.
"""
import os
import sys
import types
import unittest
from unittest import mock

QA = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))),
    "scripts", "qa",
)
sys.path.insert(0, QA)

# `postgres_ready` exige Docker ao ser importado; aqui só a espera interessa.
with mock.patch("subprocess.run", return_value=types.SimpleNamespace(returncode=0, stdout="", stderr="")):
    import postgres_ready

MARCADOR = "PostgreSQL init process complete; ready for start up."


def resultado(returncode=0, stdout="", stderr=""):
    return types.SimpleNamespace(returncode=returncode, stdout=stdout, stderr=stderr)


class FakeDocker:
    """Responde `docker logs`, `docker inspect` e `pg_isready` por roteiro.

    `logs` recebe a saída da vez (o initdb só imprime o marcador no fim);
    `running` diz se o container ainda está de pé; `ready` é o `pg_isready`.
    """

    def __init__(self, roteiro):
        self.roteiro = list(roteiro)
        self.passo = None
        self.prontos = 0

    def _atual(self):
        if self.roteiro:
            self.passo = self.roteiro.pop(0)
        return self.passo

    def __call__(self, args, check=True, stdin=None):
        if args[:2] == ["docker", "logs"]:
            self.passo = self._atual()
            return resultado(stdout=self.passo["logs"])
        if args[:2] == ["docker", "inspect"]:
            return resultado(stdout="true" if self.passo["running"] else "false")
        if "pg_isready" in args:
            if self.passo["ready"]:
                self.prontos += 1
            return resultado(0 if self.passo["ready"] else 1)
        return resultado(0)


class TestWaitForPostgres(unittest.TestCase):
    def test_nao_libera_enquanto_o_initdb_nao_terminou(self):
        """`pg_isready` OK no meio do initdb não pode liberar as fixtures."""
        docker = FakeDocker([
            {"logs": "database system is ready to accept connections", "running": True, "ready": True},
            {"logs": "database system is ready to accept connections", "running": True, "ready": True},
            {"logs": f"...\n{MARCADOR}\n...", "running": True, "ready": True},
        ])
        with mock.patch.object(postgres_ready.time, "sleep"):
            postgres_ready.wait_for_postgres(docker, "cont", attempts=10)
        # Liberou só na terceira rodada: as duas primeiras viram o servidor do initdb.
        self.assertEqual(docker.prontos, 3)

    def test_libera_quando_o_marcador_e_o_pg_isready_coincidem(self):
        docker = FakeDocker([
            {"logs": f"{MARCADOR}", "running": True, "ready": True},
        ])
        with mock.patch.object(postgres_ready.time, "sleep"):
            postgres_ready.wait_for_postgres(docker, "cont", attempts=3)
        self.assertEqual(docker.prontos, 1)

    def test_falha_rapido_quando_o_container_morreu(self):
        docker = FakeDocker([
            {"logs": "initdb: error: directory exists but is not empty", "running": False, "ready": False},
        ])
        with mock.patch.object(postgres_ready.time, "sleep"):
            with self.assertRaises(RuntimeError) as erro:
                postgres_ready.wait_for_postgres(docker, "cont", attempts=10)
        self.assertIn("encerrou antes de ficar pronto", str(erro.exception))
        self.assertIn("initdb: error", str(erro.exception))

    def test_estoura_as_tentativas_sem_o_marcador(self):
        docker = FakeDocker([
            {"logs": "ainda subindo", "running": True, "ready": False},
        ])
        with mock.patch.object(postgres_ready.time, "sleep"):
            with self.assertRaises(RuntimeError) as erro:
                postgres_ready.wait_for_postgres(docker, "cont", attempts=4)
        self.assertIn("não concluiu a inicialização", str(erro.exception))


if __name__ == "__main__":
    unittest.main()
