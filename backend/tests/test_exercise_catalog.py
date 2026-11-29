import ast
import json
import re
import unittest
from collections import Counter
from pathlib import Path

from backend.services.runner import function_name_from_code, run_tests


EXERCISES_DIR = Path(__file__).resolve().parents[1] / "exercises"
CONCEPTS = {"condicionals", "bucles", "variables", "llistes", "algoritmes"}
NEW_SLUGS = {
    "ex6_condicio_interval",
    "ex7_producte_fins",
    "ex8_afegir_bonus",
    "ex9_intercanviar_valors",
    "ex10_suma_llista",
    "ex11_compta_ocurrencies",
    "ex12_filtra_parells",
    "ex13_cerca_lineal",
    "ex14_maxim_llista",
    "ex15_ordre_creixent",
}

REFERENCE_SOLUTIONS = {
    "ex1_bucle_off_by_one": "def suma(n):\n    total = 0\n    for i in range(1, n + 1):\n        total += i\n    return total\n",
    "ex2_assignacio_vs_comparacio": "def es_parell(n):\n    return n % 2 == 0\n",
    "ex3_condicio_invertida": "def es_major_edat(edat):\n    return edat >= 18\n",
    "ex4_variable_no_inicialitzada": "def compta_vocals(text):\n    total = 0\n    for lletra in text.lower():\n        if lletra in \"aeiou\":\n            total += 1\n    return total\n",
    "ex5_bucle_infinit": "def suma_enrere(n):\n    total = 0\n    while n > 0:\n        total += n\n        n -= 1\n    return total\n",
    "ex6_condicio_interval": "def esta_en_interval(valor):\n    return 1 <= valor <= 10\n",
    "ex7_producte_fins": "def producte_fins(n):\n    resultat = 1\n    for factor in range(1, n + 1):\n        resultat *= factor\n    return resultat\n",
    "ex8_afegir_bonus": "def afegeix_bonus(punts):\n    bonus = 5\n    punts += bonus\n    return punts\n",
    "ex9_intercanviar_valors": "def intercanvia(valor_a, valor_b):\n    anterior_a = valor_a\n    valor_a = valor_b\n    valor_b = anterior_a\n    return [valor_a, valor_b]\n",
    "ex10_suma_llista": "def suma_llista(valors):\n    total = 0\n    for valor in valors:\n        total += valor\n    return total\n",
    "ex11_compta_ocurrencies": "def compta_ocurrencies(valors, objectiu):\n    comptador = 0\n    for valor in valors:\n        if valor == objectiu:\n            comptador += 1\n    return comptador\n",
    "ex12_filtra_parells": "def filtra_parells(valors):\n    resultat = []\n    for valor in valors:\n        if valor % 2 == 0:\n            resultat.append(valor)\n    return resultat\n",
    "ex13_cerca_lineal": "def cerca_lineal(valors, objectiu):\n    for valor in valors:\n        if valor == objectiu:\n            return True\n    return False\n",
    "ex14_maxim_llista": "def maxim_llista(valors):\n    if not valors:\n        return None\n    maxim = valors[0]\n    for valor in valors:\n        if valor > maxim:\n            maxim = valor\n    return maxim\n",
    "ex15_ordre_creixent": "def ordena_creixent(valors):\n    resultat = list(valors)\n    for i in range(len(resultat)):\n        for j in range(len(resultat) - 1):\n            if resultat[j] > resultat[j + 1]:\n                resultat[j], resultat[j + 1] = resultat[j + 1], resultat[j]\n    return resultat\n",
}

SOLUTION_FRAGMENTS = {
    "ex1_bucle_off_by_one": "range(1, n + 1)",
    "ex2_assignacio_vs_comparacio": "n % 2 == 0",
    "ex3_condicio_invertida": "edat >= 18",
    "ex4_variable_no_inicialitzada": "total = 0",
    "ex5_bucle_infinit": "n -= 1",
    "ex6_condicio_interval": "1 <= valor <= 10",
    "ex7_producte_fins": "resultat *= factor",
    "ex8_afegir_bonus": "punts += bonus",
    "ex9_intercanviar_valors": "valor_b = anterior_a",
    "ex10_suma_llista": "for valor in valors",
    "ex11_compta_ocurrencies": "comptador += 1",
    "ex12_filtra_parells": "valor % 2 == 0",
    "ex13_cerca_lineal": "if valor == objectiu",
    "ex14_maxim_llista": "maxim = valors[0]",
    "ex15_ordre_creixent": "resultat[j] > resultat[j + 1]",
}


def _normalized(value: str) -> str:
    return re.sub(r"\s+", "", value).casefold()


class ExerciseCatalogTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.exercise_paths = sorted(
            EXERCISES_DIR.glob("*.json"),
            key=lambda path: int(path.stem.split("_", 1)[0][2:]),
        )
        cls.exercises = {}
        for path in cls.exercise_paths:
            with path.open("r", encoding="utf-8") as exercise_file:
                exercise = json.load(exercise_file)
            cls.exercises[exercise["slug"]] = exercise

    def test_catalog_has_fifteen_exercises_in_numeric_order_and_three_per_concept(self) -> None:
        self.assertEqual(len(self.exercise_paths), 15)
        self.assertEqual(
            [int(path.stem.split("_", 1)[0][2:]) for path in self.exercise_paths],
            list(range(1, 16)),
        )
        self.assertEqual(set(self.exercises), set(REFERENCE_SOLUTIONS))
        self.assertEqual(
            Counter(exercise["concept"] for exercise in self.exercises.values()),
            {concept: 3 for concept in CONCEPTS},
        )

    def test_runner_and_exercise_content_contracts(self) -> None:
        required_fields = {
            "slug",
            "title",
            "concept",
            "description",
            "buggy_code",
            "function_name",
            "tests",
            "hints",
            "error_types",
        }
        for slug, exercise in self.exercises.items():
            with self.subTest(exercise=slug):
                self.assertTrue(required_fields.issubset(exercise))
                self.assertIn(exercise["concept"], CONCEPTS)
                self.assertEqual(function_name_from_code(exercise["buggy_code"]), exercise["function_name"])

                try:
                    tree = ast.parse(exercise["buggy_code"])
                except SyntaxError:
                    self.assertEqual(slug, "ex2_assignacio_vs_comparacio")
                    self.assertEqual(len(re.findall(r"(?m)^[ \t]*def\s+", exercise["buggy_code"])), 1)
                else:
                    self.assertEqual(len(tree.body), 1)
                    self.assertIsInstance(tree.body[0], ast.FunctionDef)
                    self.assertEqual(
                        sum(isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) for node in ast.walk(tree)),
                        1,
                    )
                self.assertNotRegex(exercise["buggy_code"], r"\b(?:input|print)\s*\(")

                self.assertIn(len(exercise["tests"]), (3, 4))
                for test_case in exercise["tests"]:
                    self.assertEqual(set(test_case), {"args", "expected"})
                    json.loads(json.dumps(test_case, ensure_ascii=False, allow_nan=False))
                self.assertEqual(set(exercise["hints"]), {"1", "2", "3"})
                self.assertTrue(all(isinstance(hint, str) and hint for hint in exercise["hints"].values()))

                text = " ".join([exercise["description"], *exercise["hints"].values()])
                self.assertNotIn(_normalized(SOLUTION_FRAGMENTS[slug]), _normalized(text))
                if slug in NEW_SLUGS:
                    self.assertIn(len(exercise["error_types"]), (3, 4))
                    self.assertIn("other", exercise["error_types"])
                    self.assertTrue(
                        all(re.fullmatch(r"[a-z]+(?:_[a-z]+)*", error_type) for error_type in exercise["error_types"])
                    )
                    normalized_text = _normalized(text)
                    for test_case in exercise["tests"]:
                        expected_value = _normalized(json.dumps(test_case["expected"], ensure_ascii=False))
                        self.assertNotIn(expected_value, normalized_text)

                buggy_result = run_tests(
                    exercise["buggy_code"], exercise["function_name"], exercise["tests"]
                )
                self.assertFalse(buggy_result["passed"])
                reference_result = run_tests(
                    REFERENCE_SOLUTIONS[slug], exercise["function_name"], exercise["tests"]
                )
                self.assertTrue(reference_result["passed"], reference_result["error_message"])


if __name__ == "__main__":
    unittest.main()