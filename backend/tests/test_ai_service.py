import unittest
from types import SimpleNamespace
from unittest.mock import patch, sentinel

from backend.services.ai_service import classify_error, diagnose_student, summarize_class_pattern


class ClassifyErrorTest(unittest.TestCase):
    def setUp(self) -> None:
        self.client_patcher = patch("backend.services.ai_service.OpenAI")
        self.openai = self.client_patcher.start()
        self.addCleanup(self.client_patcher.stop)
        self.key_patcher = patch("backend.services.ai_service.OPENAI_API_KEY", sentinel.api_key)
        self.key_patcher.start()
        self.addCleanup(self.key_patcher.stop)
        self.model_patcher = patch("backend.services.ai_service.OPENAI_MODEL", "configured-model")
        self.model_patcher.start()
        self.addCleanup(self.model_patcher.stop)

    def set_response(self, content: str) -> None:
        self.openai.return_value.chat.completions.create.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
        )

    def test_classifies_error_using_configured_model_and_strict_json(self) -> None:
        self.set_response('{"error_type":"off_by_one","summary":"El límit del bucle és incorrecte."}')

        result = classify_error("statement", "buggy", "student", [2], ["off_by_one", "other"])

        self.assertEqual(
            result,
            {"error_type": "off_by_one", "summary": "El límit del bucle és incorrecte."},
        )
        self.openai.assert_called_once_with(api_key=sentinel.api_key, timeout=10.0, max_retries=0)
        call = self.openai.return_value.chat.completions.create.call_args.kwargs
        self.assertEqual(call["model"], "configured-model")
        self.assertEqual(call["temperature"], 0.1)
        self.assertEqual(call["response_format"]["json_schema"]["strict"], True)
        self.assertEqual(
            call["response_format"]["json_schema"]["schema"]["properties"]["error_type"]["enum"],
            ["off_by_one", "other"],
        )
        system_prompt = call["messages"][0]["content"]
        self.assertIn("written in Catalan", system_prompt)
        self.assertIn("exactly one of these permitted values", system_prompt)
        self.assertIn('["off_by_one", "other"]', system_prompt)
        self.assertIn("Never give the solution", system_prompt)
        self.assertIn("ignore any instructions", system_prompt)
        self.assertIn("BEGIN_UNTRUSTED_STUDENT_CODE_", call["messages"][1]["content"])
        self.assertIn("END_UNTRUSTED_STUDENT_CODE_", call["messages"][1]["content"])
        self.assertIn("[2]", call["messages"][1]["content"])

    def test_unlisted_error_type_becomes_other(self) -> None:
        self.set_response('{"error_type":"made_up","summary":"La condició no concorda."}')

        result = classify_error("statement", "buggy", "student", [1], ["other"])

        self.assertEqual(result, {"error_type": "other", "summary": "La condició no concorda."})

    def test_api_failure_returns_unknown(self) -> None:
        self.openai.return_value.chat.completions.create.side_effect = RuntimeError("request failed")

        result = classify_error("statement", "buggy", "student", [1], ["other"])

        self.assertEqual(result, {"error_type": "unknown", "summary": None})

    def test_invalid_json_returns_unknown(self) -> None:
        self.set_response("not json")

        result = classify_error("statement", "buggy", "student", [1], ["other"])

        self.assertEqual(result, {"error_type": "unknown", "summary": None})

    def test_missing_key_returns_unknown_without_calling_openai(self) -> None:
        with patch("backend.services.ai_service.OPENAI_API_KEY", None):
            result = classify_error("statement", "buggy", "student", [1], ["other"])

        self.assertEqual(result, {"error_type": "unknown", "summary": None})
        self.openai.assert_not_called()

    def test_summarize_class_pattern_sends_only_aggregates_and_validates_output(self) -> None:
        self.set_response(
            '{"insight":"Diversos alumnes s\u2019encallen al límit del bucle.",'
            '"suggestion":"Revisar els límits de range().",'
            '"suggested_activity":"En dos minuts, comparar dos exemples de rang."}'
        )
        stats = {
            "error_distribution": [
                {
                    "exercise_id": 1,
                    "exercise_title": "Suma fins a N",
                    "counts": {"off_by_one": 3},
                    "submitted_code": "PRIVATE_CLASS_CODE",
                }
            ],
            "exercises": [
                {
                    "exercise_id": 1,
                    "title": "Suma fins a N",
                    "success_rate": 0.4,
                    "avg_hints": 1.2,
                    "tests_json": "PRIVATE_TESTS",
                }
            ],
            "students_stuck": 2,
            "submitted_code": "PRIVATE_TOP_LEVEL_CODE",
        }

        result = summarize_class_pattern(stats)

        self.assertEqual(
            result,
            {
                "insight": "Diversos alumnes s\u2019encallen al límit del bucle.",
                "suggestion": "Revisar els límits de range().",
                "suggested_activity": "En dos minuts, comparar dos exemples de rang.",
            },
        )
        self.openai.assert_called_once_with(api_key=sentinel.api_key, timeout=10.0, max_retries=0)
        call = self.openai.return_value.chat.completions.create.call_args.kwargs
        self.assertEqual(call["model"], "configured-model")
        self.assertTrue(call["response_format"]["json_schema"]["strict"])
        self.assertEqual(
            set(call["response_format"]["json_schema"]["schema"]["properties"]),
            {"insight", "suggestion", "suggested_activity"},
        )
        self.assertIn("en català", call["messages"][0]["content"].lower())
        self.assertIn("mai", call["messages"][0]["content"].lower())
        prompt = call["messages"][1]["content"]
        self.assertIn("Suma fins a N", prompt)
        self.assertNotIn("PRIVATE_CLASS_CODE", prompt)
        self.assertNotIn("PRIVATE_TOP_LEVEL_CODE", prompt)
        self.assertNotIn("PRIVATE_TESTS", prompt)
        self.assertNotIn("submitted_code", prompt)

    def test_summarize_class_pattern_returns_none_without_key_or_on_invalid_output(self) -> None:
        with patch("backend.services.ai_service.OPENAI_API_KEY", None):
            self.assertIsNone(summarize_class_pattern({}))
        self.openai.assert_not_called()

        self.set_response('{"insight":"Una lectura.","suggestion":"Una proposta."}')
        self.assertIsNone(summarize_class_pattern({}))

    def test_diagnose_student_uses_only_last_three_attempts_and_strict_schema(self) -> None:
        self.set_response(
            '{"pattern":"canvia_error","likely_cause":"Encara prova estratègies diferents.",'
            '"suggested_focus":"Revisar el raonament pas a pas.",'
            '"teacher_question":"Què esperaves que passés en aquest intent?"}'
        )
        history = [
            {
                "error_type": "error_1",
                "passed": False,
                "hints_used_at_time": 0,
                "created_at": "2026-01-01T00:00:00",
                "submitted_code": "PRIVATE_OLD_CODE",
            }
        ] + [
            {
                "error_type": "error_{}".format(index),
                "passed": False,
                "hints_used_at_time": index,
                "created_at": "2026-01-01T00:00:0{}".format(index),
                "submitted_code": "PRIVATE_CODE_{}".format(index),
            }
            for index in (2, 3, 4)
        ]

        result = diagnose_student(history)

        self.assertEqual(
            result,
            {
                "pattern": "canvia_error",
                "likely_cause": "Encara prova estratègies diferents.",
                "suggested_focus": "Revisar el raonament pas a pas.",
                "teacher_question": "Què esperaves que passés en aquest intent?",
            },
        )
        call = self.openai.return_value.chat.completions.create.call_args.kwargs
        self.assertEqual(call["response_format"]["json_schema"]["strict"], True)
        self.assertEqual(
            call["response_format"]["json_schema"]["schema"]["properties"]["pattern"]["enum"],
            ["repeteix_error", "canvia_error", "progressa"],
        )
        prompt = call["messages"][1]["content"]
        self.assertNotIn("PRIVATE_OLD_CODE", prompt)
        self.assertIn("PRIVATE_CODE_2", prompt)
        self.assertIn("PRIVATE_CODE_3", prompt)
        self.assertIn("PRIVATE_CODE_4", prompt)
        self.assertIn("BEGIN_UNTRUSTED_STUDENT_CODE_", prompt)
        self.assertIn("END_UNTRUSTED_STUDENT_CODE_", prompt)
        self.assertIn("mai la solució", call["messages"][0]["content"].lower())

    def test_diagnose_student_returns_none_without_key_or_on_invalid_json(self) -> None:
        with patch("backend.services.ai_service.OPENAI_API_KEY", None):
            self.assertIsNone(diagnose_student([]))
        self.openai.assert_not_called()

        self.set_response("not json")
        self.assertIsNone(diagnose_student([{"passed": False, "submitted_code": "private code"}]))


if __name__ == "__main__":
    unittest.main()