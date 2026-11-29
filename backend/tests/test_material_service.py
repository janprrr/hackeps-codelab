import importlib.util
import unittest
from unittest import mock

from backend.services import material_service as ms
from backend.services.material_service import MaterialError, extract_text

HAS_PYPDF = importlib.util.find_spec("pypdf") is not None


def minimal_pdf(text=None) -> bytes:
    """Construeix un PDF mínim d'una pàgina (amb text o sense) sense cap llibreria."""
    stream = b"" if text is None else ("BT /F1 12 Tf 72 720 Td (%s) Tj ET" % text).encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R"
        b" /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = b"%PDF-1.4\n"
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref_position = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, xref_position)
    return out


class ExtractTextTest(unittest.TestCase):
    def test_text_markdown_and_python(self):
        for name in ("teoria.txt", "apunts.MD", "exemple.py"):
            self.assertEqual(extract_text(name, "Hola\r\nbucles".encode("utf-8")), "Hola\nbucles")

    def test_utf8_and_windows_encodings(self):
        self.assertEqual(extract_text("a.txt", "Què és un bucle?".encode("utf-8")), "Què és un bucle?")
        self.assertEqual(extract_text("a.txt", "Què és un bucle?".encode("cp1252")), "Què és un bucle?")

    def test_rejects_unsupported_extension(self):
        with self.assertRaises(MaterialError) as ctx:
            extract_text("virus.exe", b"MZ")
        self.assertEqual(ctx.exception.status_code, 415)

    def test_rejects_binary_empty_and_too_long(self):
        with self.assertRaises(MaterialError):
            extract_text("a.txt", b"abc\x00def")
        with self.assertRaises(MaterialError):
            extract_text("a.txt", b"binary\x80\x81")
        with self.assertRaises(MaterialError):
            extract_text("a.txt", b"   \n  ")
        with self.assertRaises(MaterialError) as ctx:
            extract_text("a.txt", b"a" * (ms.MAX_TEXT_CHARS + 1))
        self.assertEqual(ctx.exception.status_code, 413)

    def test_rejects_source_larger_than_upload_limit(self):
        with self.assertRaises(MaterialError) as ctx:
            extract_text("a.txt", b"a" * (ms.MAX_UPLOAD_BYTES + 1))
        self.assertEqual(ctx.exception.status_code, 413)

    def test_pdf_invalid_header(self):
        with self.assertRaises(MaterialError):
            extract_text("fals.pdf", b"no soc un pdf")

    @unittest.skipUnless(HAS_PYPDF, "cal instal·lar pypdf per provar PDFs")
    def test_pdf_text(self):
        self.assertIn("Bucles for", extract_text("teoria.pdf", minimal_pdf("Bucles for i while")))

    @unittest.skipUnless(HAS_PYPDF, "cal instal·lar pypdf per provar PDFs")
    def test_pdf_without_text(self):
        with self.assertRaises(MaterialError) as ctx:
            extract_text("buit.pdf", minimal_pdf(None))
        self.assertIn("extraïble", ctx.exception.message)

    @unittest.skipUnless(HAS_PYPDF, "cal instal·lar pypdf per provar PDFs")
    def test_rejects_encrypted_pdf(self):
        with mock.patch("pypdf.PdfReader") as reader_class:
            reader_class.return_value.is_encrypted = True
            with self.assertRaises(MaterialError) as ctx:
                extract_text("xifrat.pdf", b"%PDF-1.4 encrypted")
        self.assertIn("xifrat", ctx.exception.message)

    def test_pdf_without_pypdf_installed(self):
        with mock.patch.dict("sys.modules", {"pypdf": None}):
            with self.assertRaises(MaterialError) as ctx:
                extract_text("teoria.pdf", b"%PDF-1.4 ...")
        self.assertEqual(ctx.exception.status_code, 501)


if __name__ == "__main__":
    unittest.main()