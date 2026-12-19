"""Build a Linux-compatible deployment package for HeatSafe."""

import shutil
import subprocess
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
BUILD_DIR = PROJECT_ROOT / ".aws-sam" / "heatsafe-package"
BACKEND_DIR = PROJECT_ROOT / "backend"
DATA_DIR = PROJECT_ROOT / "data"

MAX_PACKAGE_SIZE = 250 * 1024 * 1024


def build_package():
    """Create a clean Lambda deployment package."""

    if sys.version_info[:2] != (3, 13):
        raise RuntimeError("Python 3.13 is required.")

    print("Preparing HeatSafe deployment package...")

    if BUILD_DIR.exists():
        shutil.rmtree(BUILD_DIR)

    BUILD_DIR.mkdir(parents=True)

    package_backend = BUILD_DIR / "backend"
    package_data = BUILD_DIR / "data"

    package_backend.mkdir()
    package_data.mkdir()

    print("Copying backend source files...")

    for source_file in BACKEND_DIR.glob("*.py"):
        shutil.copy2(source_file, package_backend)

    print("Copying safety data...")

    for file_name in (
        "safety_rules.json",
        "device_profiles.json",
    ):
        shutil.copy2(DATA_DIR / file_name, package_data)

    print("Installing Linux-compatible dependencies...")

    subprocess.run(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "--platform",
            "manylinux2014_x86_64",
            "--implementation",
            "cp",
            "--python-version",
            "3.13",
            "--only-binary=:all:",
            "--no-compile",
            "--target",
            str(BUILD_DIR),
            "-r",
            str(BACKEND_DIR / "requirements.txt"),
        ],
        check=True,
        cwd=PROJECT_ROOT,
    )

    print("Validating deployment package...")

    required_files = [
        "backend/app.py",
        "backend/auth.py",
        "backend/bedrock_service.py",
        "backend/electrical.py",
        "backend/reassessment.py",
        "backend/rule_engine.py",
        "backend/storage.py",
        "data/safety_rules.json",
        "data/device_profiles.json",
        "boto3/__init__.py",
        "PIL/__init__.py",
    ]

    for relative_path in required_files:
        if not (BUILD_DIR / relative_path).is_file():
            raise RuntimeError(
                f"Missing required file: {relative_path}"
            )

    linux_binaries = list(
        (BUILD_DIR / "PIL").glob(
            "*cpython-313-x86_64-linux-gnu.so"
        )
    )

    if not linux_binaries:
        raise RuntimeError(
            "Linux-compatible Pillow binaries not found."
        )

    incompatible_files = [
        path
        for path in BUILD_DIR.rglob("*")
        if path.is_file()
        and path.suffix.lower() in {".pyd", ".dll", ".exe"}
    ]

    if incompatible_files:
        raise RuntimeError(
            f"Windows binaries found: {incompatible_files}"
        )

    package_size = sum(
        path.stat().st_size
        for path in BUILD_DIR.rglob("*")
        if path.is_file()
    )

    if package_size > MAX_PACKAGE_SIZE:
        raise RuntimeError(
            "Deployment package exceeds Lambda size limit."
        )

    print("\nDeployment package created successfully.")
    print(f"Location: {BUILD_DIR}")
    print(f"Size: {package_size / (1024 ** 2):.2f} MiB")
    print(f"Linux Pillow binaries: {len(linux_binaries)}")


if __name__ == "__main__":
    build_package()