"""Publica o app no GitHub Pages: copia app\\ (sem os testes) pra publicado\\, que é um repositório à parte, e envia.
Uso: py publicar.py           publica
     py publicar.py --prepara só monta a pasta, sem enviar"""
import pathlib
import shutil
import subprocess
import sys

AQUI = pathlib.Path(__file__).parent
APP, FORA = AQUI / "app", AQUI / "publicado"


def roda(*cmd, pasta=AQUI):
    return subprocess.run(cmd, cwd=pasta, check=True, capture_output=True, text=True, encoding="utf-8").stdout.strip()


print("versão:", roda("node", "app/testes/versao.cjs"))
FORA.mkdir(exist_ok=True)
# tira o que saiu do app, sem tocar no .git da pasta publicada
for p in FORA.iterdir():
    if p.name != ".git":
        shutil.rmtree(p) if p.is_dir() else p.unlink()
shutil.copytree(APP, FORA, dirs_exist_ok=True, ignore=shutil.ignore_patterns("testes"))
(FORA / ".nojekyll").touch()
print("arquivos:", sum(1 for p in FORA.rglob("*") if p.is_file() and ".git" not in p.relative_to(FORA).parts))
if "--prepara" not in sys.argv:
    roda("git", "add", "-A", pasta=FORA)
    if roda("git", "status", "--porcelain", pasta=FORA):
        roda("git", "commit", "-qm", "Atualiza o app", pasta=FORA)
    roda("git", "push", "-q", "origin", "main", pasta=FORA)
    print("enviado")
