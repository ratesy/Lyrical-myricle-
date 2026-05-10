#!/usr/bin/env python3
"""Inject signingConfigs + release signingConfig into android/app/build.gradle.

Idempotent: does nothing if signingConfigs already present.
Reads no secrets; gradle reads KS_PW / KEY_ALIAS / KEY_PW from env at build time.
"""
import re
import sys

GRADLE_PATH = "android/app/build.gradle"

SIGNING_BLOCK = """
    signingConfigs {
        release {
            storeFile file("upload-keystore.jks")
            storePassword System.getenv("KS_PW")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PW")
        }
    }
"""

def main() -> int:
    with open(GRADLE_PATH) as f:
        s = f.read()

    if "signingConfigs" in s:
        print("signingConfigs already present, skipping")
        return 0

    s, n = re.subn(r"(android\s*\{)", r"\1" + SIGNING_BLOCK, s, count=1)
    if n == 0:
        print("ERROR: could not find android { block", file=sys.stderr)
        return 1

    if re.search(r"buildTypes\s*\{[^}]*release\s*\{", s, re.S):
        s = re.sub(
            r"(release\s*\{)",
            r"\1\n            signingConfig signingConfigs.release",
            s, count=1,
        )
    else:
        s = re.sub(
            r"(buildTypes\s*\{)",
            r"\1\n        release {\n"
            r"            signingConfig signingConfigs.release\n"
            r"            minifyEnabled false\n"
            r"        }",
            s, count=1,
        )

    with open(GRADLE_PATH, "w") as f:
        f.write(s)
    print("Injected signingConfigs and release signingConfig")
    return 0

if __name__ == "__main__":
    sys.exit(main())