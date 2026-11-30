"""Build a signed installable Lumen APK without Gradle.

Uses the Android command-line toolchain directly:
aapt2 -> javac -> d8 -> zipalign -> apksigner.
"""
from __future__ import annotations

import hashlib
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANDROID = ROOT / "android"
APP = ANDROID / "app" / "src" / "main"
BUILD = ANDROID / "build"
DIST = ROOT / "dist"
SDK = Path(r"C:\Users\artem\AppData\Local\AstraAndroid\sdk")
JDK = Path(r"C:\Users\artem\AppData\Local\AstraAndroid\jdk")
BUILD_TOOLS = SDK / "build-tools" / "34.0.0"
ANDROID_JAR = SDK / "platforms" / "android-34" / "android.jar"
KEYSTORE = ANDROID / "debug.keystore"

WEB_FILES = ["index.html", "manifest.webmanifest", "sw.js", "css", "js", "assets"]
VERSION_CODE = "32"
VERSION_NAME = "1.6.10"
APK_NAME = f"Lumen-{VERSION_NAME}.apk"


def run(command, **kwargs):
    print(">", " ".join(str(part) for part in command))
    subprocess.run(command, check=True, **kwargs)


def prepare() -> None:
    for folder in (BUILD, DIST, BUILD / "classes", BUILD / "dex", BUILD / "gen"):
        folder.mkdir(parents=True, exist_ok=True)
    www = APP / "assets" / "www"
    if www.exists():
        shutil.rmtree(www)
    www.mkdir(parents=True)
    for name in WEB_FILES:
        source = ROOT / name
        target = www / name
        if source.is_dir():
            shutil.copytree(source, target)
        elif source.exists():
            shutil.copy2(source, target)
        else:
            raise FileNotFoundError(source)
    print("web assets:", sum(1 for _ in www.rglob("*") if _.is_file()), "files")


def compile_resources() -> None:
    run([
        str(BUILD_TOOLS / "aapt2.exe"), "compile",
        "--dir", str(APP / "res"),
        "-o", str(BUILD / "res.zip"),
    ])
    run([
        str(BUILD_TOOLS / "aapt2.exe"), "link",
        "-o", str(BUILD / "base.apk"),
        "-I", str(ANDROID_JAR),
        "--manifest", str(APP / "AndroidManifest.xml"),
        "-R", str(BUILD / "res.zip"),
        "-A", str(APP / "assets"),
        "--java", str(BUILD / "gen"),
        "--auto-add-overlay",
        "--min-sdk-version", "24",
        "--target-sdk-version", "34",
        "--version-code", VERSION_CODE,
        "--version-name", VERSION_NAME,
    ])


def compile_java() -> None:
    java_files = sorted(str(path) for path in (APP / "java").rglob("*.java"))
    run([
        str(JDK / "bin" / "javac.exe"),
        "-encoding", "UTF-8",
        "--release", "8",
        "-classpath", str(ANDROID_JAR),
        "-d", str(BUILD / "classes"),
        *java_files,
    ])
    run([
        str(JDK / "bin" / "jar.exe"), "--create",
        "--file", str(BUILD / "classes.jar"),
        "-C", str(BUILD / "classes"), ".",
    ])


def dex() -> None:
    run([
        str(JDK / "bin" / "java.exe"), "-cp", str(BUILD_TOOLS / "lib" / "d8.jar"),
        "com.android.tools.r8.D8",
        "--release", "--min-api", "24",
        "--lib", str(ANDROID_JAR),
        "--output", str(BUILD / "dex"),
        str(BUILD / "classes.jar"),
    ])


def merge_apk() -> None:
    dex_file = BUILD / "dex" / "classes.dex"
    if not dex_file.exists():
        raise FileNotFoundError(dex_file)
    merged = BUILD / "merged.apk"
    with zipfile.ZipFile(BUILD / "base.apk") as source, zipfile.ZipFile(merged, "w", zipfile.ZIP_DEFLATED) as target:
        for item in source.infolist():
            target.writestr(item, source.read(item.filename))
        target.writestr("classes.dex", dex_file.read_bytes())
    run([
        str(BUILD_TOOLS / "zipalign.exe"), "-f", "4",
        str(merged), str(BUILD / "aligned.apk"),
    ])


def keystore() -> None:
    if KEYSTORE.exists():
        return
    run([
        str(JDK / "bin" / "keytool.exe"), "-genkeypair",
        "-keystore", str(KEYSTORE),
        "-storepass", "android",
        "-alias", "androiddebugkey",
        "-keypass", "android",
        "-keyalg", "RSA",
        "-keysize", "2048",
        "-validity", "10000",
        "-dname", "CN=Lumen Preview,O=Lumen,C=RU",
        "-noprompt",
    ])


def sign() -> Path:
    final = DIST / APK_NAME
    run([
        str(JDK / "bin" / "java.exe"), "-jar", str(BUILD_TOOLS / "lib" / "apksigner.jar"),
        "sign",
        "--ks", str(KEYSTORE),
        "--ks-pass", "pass:android",
        "--key-pass", "pass:android",
        "--ks-key-alias", "androiddebugkey",
        "--out", str(final),
        str(BUILD / "aligned.apk"),
    ])
    run([
        str(JDK / "bin" / "java.exe"), "-jar", str(BUILD_TOOLS / "lib" / "apksigner.jar"),
        "verify", "--print-certs", str(final),
    ])
    # The v4 sidecar is only useful for adb incremental installs.
    sidecar = final.with_name(final.name + ".idsig")
    if sidecar.exists():
        sidecar.unlink()
    return final


def main() -> int:
    env = os.environ.copy()
    env["JAVA_HOME"] = str(JDK)
    env["PATH"] = f"{JDK / 'bin'};{BUILD_TOOLS};{env.get('PATH', '')}"
    os.environ.update(env)

    prepare()
    compile_resources()
    compile_java()
    dex()
    merge_apk()
    keystore()
    apk = sign()
    digest = hashlib.sha256(apk.read_bytes()).hexdigest()
    print("\nAPK:", apk)
    print("size:", f"{apk.stat().st_size / 1048576:.1f} MB")
    print("sha256:", digest)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except subprocess.CalledProcessError as error:
        print("BUILD FAILED:", error.returncode)
        sys.exit(1)
