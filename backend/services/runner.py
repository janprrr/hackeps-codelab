<<<<<<< HEAD

import json
import subprocess
import sys


# Aquest codi s'executa en un procés Python separat.
_CHILD_RUNNER = r'''
import contextlib
import io
import json
import sys

data = json.load(sys.stdin)

student_code = data["code"]
function_name = data["function_name"]
tests = data["tests"]

result = {
    "passed": False,
    "status": "failed",
    "tests_total": len(tests),
    "tests_passed": 0,
    "failed_tests": [],
    "error_type": None,
}

try:
    namespace = {}

    # Evitem que els print() de l'alumne contaminin la resposta.
    with contextlib.redirect_stdout(io.StringIO()):
        with contextlib.redirect_stderr(io.StringIO()):
            exec(compile(student_code, "<student_code>", "exec"), namespace)

            function = namespace.get(function_name)

            if not callable(function):
                result["error_type"] = "function_not_found"
            else:
                for index, test in enumerate(tests):
                    try:
                        args = test.get("args", [])
                        kwargs = test.get("kwargs", {})
                        actual = function(*args, **kwargs)

                        if actual == test["expected"]:
                            result["tests_passed"] += 1
                        else:
                            result["failed_tests"].append(index + 1)

                    except Exception:
                        result["failed_tests"].append(index + 1)
                        if result["error_type"] is None:
                            result["error_type"] = "runtime_error"

except SyntaxError:
    result["error_type"] = "syntax_error"

except Exception:
    result["error_type"] = "runtime_error"

result["passed"] = (
    result["error_type"] is None
    and result["tests_passed"] == result["tests_total"]
)

result["status"] = "passed" if result["passed"] else "failed"

print(json.dumps(result))
'''


def run_code(
    student_code: str,
    exercise: dict,
    timeout_seconds: int = 5,
) -> dict:
    """
    Executa el codi de l'alumne i el compara amb els tests de l'exercici.

    No retorna mai els resultats esperats ni els valors obtinguts.
    """

    function_name = exercise.get("function_name")
    tests = exercise.get("tests")

    # Validacions bàsiques de les dades de l'exercici.
    if not isinstance(function_name, str) or not function_name.isidentifier():
        raise ValueError("Nom de funció de l'exercici invàlid")

    if not isinstance(tests, list) or not tests:
        raise ValueError("L'exercici no té tests vàlids")

    for test in tests:
        if (
            not isinstance(test, dict)
            or not isinstance(test.get("args", []), list)
            or not isinstance(test.get("kwargs", {}), dict)
            or "expected" not in test
        ):
            raise ValueError("Format de test invàlid")

    payload = {
        "code": student_code,
        "function_name": function_name,
        "tests": tests,
    }

    try:
        process = subprocess.run(
            [sys.executable, "-I", "-S", "-c", _CHILD_RUNNER],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            check=False,
        )

    except subprocess.TimeoutExpired:
        return {
            "passed": False,
            "status": "failed",
            "tests_total": len(tests),
            "tests_passed": 0,
            "failed_tests": [],
            "error_type": "timeout",
        }

    # Si el procés ha acabat inesperadament.
    if process.returncode != 0:
        return {
            "passed": False,
            "status": "failed",
            "tests_total": len(tests),
            "tests_passed": 0,
            "failed_tests": [],
            "error_type": "execution_error",
        }

    try:
        result = json.loads(process.stdout)
    except (json.JSONDecodeError, TypeError):
        return {
            "passed": False,
            "status": "failed",
            "tests_total": len(tests),
            "tests_passed": 0,
            "failed_tests": [],
            "error_type": "execution_error",
        }

    return result
=======
import json
import logging
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List

logger = logging.getLogger(__name__)

_MAX_CAPTURED_OUTPUT = 65536
_MAX_STUDENT_OUTPUT = 65536
_MAX_RESULT_BYTES = 8192
_FUNCTION_PATTERN = re.compile(r"(?m)^[ \t]*def[ \t]+([A-Za-z_]\w*)[ \t]*\(")
_HARNESS = r'''import contextlib
import json
import sys

MAX_OUTPUT = __MAX_OUTPUT__
MAX_RESULT = __MAX_RESULT__


class LimitedOutput:
    def __init__(self):
        self.parts = []
        self.remaining = MAX_OUTPUT
        self.truncated = False

    def write(self, value):
        value = str(value)
        kept = value[:self.remaining]
        if kept:
            self.parts.append(kept)
            self.remaining -= len(kept)
        if len(kept) < len(value):
            self.truncated = True
        return len(value)

    def flush(self):
        pass

    def isatty(self):
        return False


def main():
    response = {"results": []}
    output = LimitedOutput()
    with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
        try:
            with open(sys.argv[1], "r", encoding="utf-8") as source_file:
                source = source_file.read()
            namespace = {"__name__": "student_code"}
            exec(compile(source, sys.argv[1], "exec"), namespace)
        except SyntaxError as error:
            response = {"error": "syntax", "line": error.lineno or 1}
        except BaseException:
            response = {"error": "runtime"}
        else:
            function = namespace.get(sys.argv[2])
            if not callable(function):
                response = {"error": "runtime"}
            else:
                try:
                    test_arguments = json.loads(sys.argv[3])
                except (IndexError, ValueError):
                    response = {"error": "runtime"}
                else:
                    for arguments in test_arguments:
                        try:
                            value = function(*arguments)
                            encoded_value = json.dumps(value, ensure_ascii=False, allow_nan=False)
                            if len(encoded_value.encode("utf-8")) > MAX_RESULT:
                                response = {"error": "output"}
                                break
                            response["results"].append(json.loads(encoded_value))
                        except BaseException:
                            response["results"].append({"runner_error": "runtime"})
                        if output.truncated:
                            response["error"] = "output"
                            break
    sys.__stdout__.write(json.dumps(response, ensure_ascii=False, separators=(",", ":")))


main()
'''


def run_tests(code: str, function_name: str, tests: List[Dict[str, Any]]) -> Dict[str, Any]:
    tests_total = len(tests)
    result = {
        "passed": False,
        "tests_passed": 0,
        "tests_total": tests_total,
        "failed_test_indices": [],
        "error_message": "No s'ha pogut executar l'exercici.",
    }
    try:
        test_arguments = json.dumps([test["args"] for test in tests], ensure_ascii=False)
        with tempfile.TemporaryDirectory(prefix="codelab-attempt-") as temporary_directory:
            directory = Path(temporary_directory)
            student_path = directory / "student.py"
            harness_path = directory / "harness.py"
            student_path.write_text(code, encoding="utf-8")
            harness_path.write_text(
                _HARNESS.replace("__MAX_OUTPUT__", str(_MAX_STUDENT_OUTPUT)).replace(
                    "__MAX_RESULT__", str(_MAX_RESULT_BYTES)
                ),
                encoding="utf-8",
            )
            try:
                completed = subprocess.run(
                    [sys.executable, str(harness_path), str(student_path), function_name, test_arguments],
                    timeout=5,
                    capture_output=True,
                    cwd=temporary_directory,
                    env={"PYTHONIOENCODING": "utf-8"},
                )
            except subprocess.TimeoutExpired:
                logger.warning("Student submission exceeded the runner timeout")
                result["error_message"] = "El codi ha trigat massa."
                return result

            if len(completed.stdout) > _MAX_CAPTURED_OUTPUT or len(completed.stderr) > _MAX_CAPTURED_OUTPUT:
                logger.warning("Student submission exceeded the captured output limit")
                result["error_message"] = "La sortida del codi és massa llarga."
                return result
            if completed.returncode != 0:
                logger.warning("Student runner exited with status %s", completed.returncode)
                return result
            try:
                harness_result = json.loads(completed.stdout.decode("utf-8"))
            except (UnicodeDecodeError, ValueError):
                logger.warning("Student runner returned an invalid response")
                return result

        error = harness_result.get("error")
        if error == "syntax":
            result["error_message"] = "Error de sintaxi a la línia {}.".format(
                max(1, int(harness_result.get("line", 1)))
            )
            return result
        if error == "output":
            result["error_message"] = "La sortida del codi és massa llarga."
            return result

        actual_results = harness_result.get("results")
        if not isinstance(actual_results, list) or len(actual_results) != tests_total:
            logger.warning("Student runner returned an incomplete result set")
            return result

        tests_passed = 0
        first_failed_test = None
        failed_test_indices = []
        for index, (actual, test) in enumerate(zip(actual_results, tests), start=1):
            if isinstance(actual, dict) and actual.get("runner_error") == "runtime":
                matches = False
            else:
                try:
                    matches = actual == test["expected"]
                except Exception:
                    matches = False
            if matches:
                tests_passed += 1
            else:
                failed_test_indices.append(index)
                if first_failed_test is None:
                    first_failed_test = index

        result["tests_passed"] = tests_passed
        result["failed_test_indices"] = failed_test_indices
        result["passed"] = tests_total > 0 and tests_passed == tests_total
        if result["passed"]:
            result["error_message"] = ""
        elif first_failed_test is not None:
            result["error_message"] = "El test {} ha fallat.".format(first_failed_test)
        return result
    except Exception:
        logger.exception("Unexpected error while running a student submission")
        return result


def function_name_from_code(code: str) -> str:
    match = _FUNCTION_PATTERN.search(code)
    if match is None:
        raise ValueError("Exercise code does not define a function")
    return match.group(1)
>>>>>>> fd6b45a15db1dbe7fcc5afa4e1897b08be4e3a7a
