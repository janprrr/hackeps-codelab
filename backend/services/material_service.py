"""Extracció de text dels fitxers que puja el professor (teoria o exemples).

Només es desa el TEXT extret (no el fitxer original): així no cal gestionar
rutes de disc ni noms de fitxer perillosos. Funcions pures, fàcils de provar.
"""
import io
import unicodedata
from pathlib import PurePath

ALLOWED_EXTENSIONS = (".txt", ".md", ".py", ".pdf")
MAX_UPLOAD_BYTES = 2 * 1024 * 1024     # 2 MB
MAX_TEXT_CHARS = 200_000               # text extret màxim
MAX_PDF_PAGES = 100


class MaterialError(Exception):
    """Error de l'usuari (fitxer no vàlid). El router el converteix en HTTPException."""

    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _plain_text(data: bytes) -> str:
    # UTF-8 primer; si no, la codificació habitual de Windows (Windows-1252).
    for encoding in ("utf-8-sig", "cp1252"):
        try:
            text = data.decode(encoding)
        except UnicodeDecodeError:
            continue
        if any(
            unicodedata.category(character) == "Cc" and character not in "\t\n\r\f"
            for character in text
        ):
            raise MaterialError("El fitxer sembla binari, no text.")
        return text
    raise MaterialError("No s'ha pogut llegir la codificació del fitxer.")


def _pdf_text(data: bytes) -> str:
    if not data.startswith(b"%PDF-"):
        raise MaterialError("El fitxer no és un PDF vàlid.")
    try:
        from pypdf import PdfReader      # llibreria Python pura: no depèn de res compilat
    except ImportError:
        raise MaterialError("Falta instal·lar 'pypdf' al servidor per llegir PDFs.", 501)
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise MaterialError("El PDF està xifrat.")
        pages = min(len(reader.pages), MAX_PDF_PAGES)
        return "\n\n".join((reader.pages[i].extract_text() or "") for i in range(pages))
    except MaterialError:
        raise
    except Exception:
        raise MaterialError("No s'ha pogut llegir el PDF.")


def extract_text(filename: str, data: bytes) -> str:
    """Retorna el text del fitxer o llança MaterialError."""
    if len(data) > MAX_UPLOAD_BYTES:
        raise MaterialError("El fitxer supera el màxim de 2 MB", 413)
    extension = PurePath(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise MaterialError(
            "Tipus de fitxer no admès. Admesos: " + ", ".join(ALLOWED_EXTENSIONS) + ".", 415
        )
    text = _pdf_text(data) if extension == ".pdf" else _plain_text(data)
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\x00", "")
    if not text.strip():
        message = "El fitxer no conté text."
        if extension == ".pdf":
            message = "El PDF no té text extraïble (potser és una imatge escanejada)."
        raise MaterialError(message)
    if len(text) > MAX_TEXT_CHARS:
        raise MaterialError(f"El text és massa llarg (màxim {MAX_TEXT_CHARS} caràcters).", 413)
    return text
