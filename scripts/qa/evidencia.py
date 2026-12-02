"""Procedência do arquivo de evidência de uma simulação de `scripts/qa/`.

Existe por causa de um defeito concreto, medido em 02/12/2026 em
`simular-rls-cruzada-sicoob.py`: a simulação roda contra um PostgreSQL
DESCARTÁVEL em contêiner e, ao gravar a evidência, copiava de volta do arquivo
anterior os campos `producao_verificada`, `projeto_canonico`,
`postgres_remoto` e `aplicacao_remota` quando o anterior trazia
`producao_verificada: true`.

O efeito é que o arquivo passava a afirmar, ao lado de um `resultado` de hoje,
que a produção foi verificada — quando a execução de hoje não tocou produção
nenhuma. Quem lê não tem como distinguir o que foi provado agora do que foi
herdado.

Este módulo resolve com três regras:

1. **Nada é herdado para a raiz.** O que a execução não provou não aparece como
   se tivesse provado.
2. **Toda evidência diz onde e quando rodou**: `sha` do commit, `data` em UTC e
   `origem` (o banco contra o qual rodou).
3. **O histórico não se perde.** Afirmação anterior sobre produção é preservada
   em `verificacao_anterior`, com a data em que foi gravada — informação
   mantida, implicação removida. A regra do dono é não perder trabalho de
   ninguém; a regra da honestidade é não apresentá-lo como novo.
"""
from datetime import datetime, timezone
from pathlib import Path
import json
import subprocess

CAMPOS_DE_PRODUCAO = (
    "producao_verificada",
    "projeto_canonico",
    "postgres_remoto",
    "aplicacao_remota",
)


def sha_do_commit(root: Path) -> str:
    """SHA do HEAD, ou 'desconhecido' fora de um repositório Git."""
    try:
        saida = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=root,
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return "desconhecido"
    sha = saida.stdout.strip()
    return sha if saida.returncode == 0 and sha else "desconhecido"


def arquivar_verificacao_anterior(anterior: dict) -> dict | None:
    """Move a afirmação de produção do arquivo antigo para um bloco datado.

    Devolve `None` quando o arquivo anterior não afirmava nada sobre produção.
    """
    if not anterior or anterior.get("producao_verificada") is not True:
        return None
    arquivado = {campo: anterior[campo] for campo in CAMPOS_DE_PRODUCAO if campo in anterior}
    arquivado["gravada_em"] = anterior.get("data", "desconhecida")
    arquivado["sha"] = anterior.get("sha", "desconhecido")
    arquivado["por_que_aqui"] = (
        "Afirmação de uma execução anterior, preservada para não perder a "
        "informação. NÃO foi reverificada por esta execução."
    )
    return arquivado


def gravar(caminho: Path, resultado: dict, *, root: Path, origem: str) -> dict:
    """Grava a evidência com procedência e sem herdar afirmação de produção."""
    anterior: dict = {}
    if caminho.exists():
        try:
            anterior = json.loads(caminho.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            anterior = {}

    final = dict(resultado)
    final["sha"] = sha_do_commit(root)
    final["data"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    final["origem"] = origem

    arquivado = arquivar_verificacao_anterior(anterior)
    if arquivado is not None:
        final["verificacao_anterior"] = arquivado

    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text(json.dumps(final, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return final
