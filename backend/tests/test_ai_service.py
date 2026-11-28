import unittest
from types import SimpleNamespace
from unittest.mock import patch, sentinel

from backend.services.ai_service import classify_error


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


if __name__ == "__main__":
    unittest.main()