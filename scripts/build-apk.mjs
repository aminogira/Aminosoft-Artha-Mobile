import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const variant = process.argv[2] === 'release' ? 'release' : 'debug'
const sdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '/home/ranga/Android/Sdk'

if (!fs.existsSync(sdkPath)) {
  console.error(`Android SDK not found at ${sdkPath}. Set ANDROID_HOME to your Android SDK directory.`)
  process.exit(1)
}

function readJavacMajorVersion(jdkDir) {
  const javac = path.join(jdkDir, 'bin', process.platform === 'win32' ? 'javac.exe' : 'javac')
  if (!fs.existsSync(javac)) return null
  try {
    const out = execFileSync(javac, ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const match = /\b(\d+)\./.exec(out) || /\b(\d+)\b/.exec(out)
    return match ? Number(match[1]) : null
  } catch {
    return null
  }
}

function resolveGradleJavaHome() {
  const home = process.env.HOME || ''
  const candidates = [
    process.env.ARTHA_MOBILE_JAVA_HOME,
    '/usr/lib/jvm/java-21-openjdk-amd64',
    '/usr/lib/jvm/java-1.21.0-openjdk-amd64',
    '/usr/lib/jvm/java-17-openjdk-amd64',
    home ? path.join(home, 'Applications', 'android-studio', 'jbr') : '',
    '/opt/android-studio/jbr',
    process.env.JAVA_HOME
  ].filter(Boolean)
  // Gradle 8.11 requires a full JDK (with javac) between Java 17 and Java 23.
  return candidates.find(dir => {
    const major = readJavacMajorVersion(dir)
    return major !== null && major >= 17 && major <= 23
  })
}

const javaHome = resolveGradleJavaHome()
if (!javaHome) {
  console.error(
    'A full JDK 17–21 (with javac) is required for Android Gradle 8.11 (Java 25 and JRE-only installs are unsupported).\n' +
    'Install OpenJDK 21 JDK (leaves your default Java 25 untouched):\n' +
    '  sudo apt update && sudo apt install -y openjdk-21-jdk\n' +
    'Or set ARTHA_MOBILE_JAVA_HOME to a JDK 17–21 directory.'
  )
  process.exit(1)
}
const env = {
  ...process.env,
  ANDROID_HOME: sdkPath,
  ANDROID_SDK_ROOT: sdkPath,
  ...(javaHome ? { JAVA_HOME: javaHome, PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${process.env.PATH || ''}` } : {})
}

execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'prepare-config.mjs'), variant === 'release' ? 'prod' : (fs.existsSync(path.join(rootDir, 'config', 'production.json')) ? 'prod' : 'dev')], {
  cwd: rootDir,
  env,
  stdio: 'inherit'
})

const androidDir = path.join(rootDir, 'android')
if (!fs.existsSync(androidDir)) {
  execFileSync('npx', ['cap', 'add', 'android'], { cwd: rootDir, env, stdio: 'inherit' })
}
execFileSync(process.execPath, [path.join(rootDir, 'scripts', 'sync-android-icons.mjs')], { cwd: rootDir, env, stdio: 'inherit' })
execFileSync('npx', ['cap', 'sync', 'android'], { cwd: rootDir, env, stdio: 'inherit' })

const gradleWrapper = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')
const task = variant === 'release' ? 'assembleRelease' : 'assembleDebug'
execFileSync(gradleWrapper, [
  task,
  '-Dorg.gradle.internal.http.socketTimeout=120000',
  '-Dorg.gradle.internal.http.connectionTimeout=120000'
], { cwd: androidDir, env, stdio: 'inherit' })

const apkSource = variant === 'release'
  ? path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk')
  : path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')

const signedReleaseSource = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk')
const resolvedApk = variant === 'release' && fs.existsSync(signedReleaseSource) ? signedReleaseSource : apkSource

if (!fs.existsSync(resolvedApk)) {
  console.error(`Expected APK not found at ${resolvedApk}`)
  process.exit(1)
}

const releaseDir = path.join(rootDir, 'release')
fs.mkdirSync(releaseDir, { recursive: true })
const targetName = variant === 'release' ? 'artha-mobile-release.apk' : 'artha-mobile-debug.apk'
const targetPath = path.join(releaseDir, targetName)
fs.copyFileSync(resolvedApk, targetPath)
console.log(`APK ready: ${targetPath}`)
