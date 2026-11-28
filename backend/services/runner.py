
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
