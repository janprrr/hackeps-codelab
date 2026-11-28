"""Configuració: llegeix les variables del fitxer .env (mai hardcodegem la clau d'OpenAI)."""
import os

from dotenv import load_dotenv

load_dotenv()  # busca el .env a la carpeta des d'on s'executa (l'arrel del repo)

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
# Ruta relativa: executa sempre les ordres des de l'arrel del repo
DB_URL = os.getenv("DB_URL", "sqlite:///./codelab.db")
