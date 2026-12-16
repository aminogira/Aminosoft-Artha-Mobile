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

function resolveGradleJavaHome() {
  const candidates = [
    process.env.ARTHA_MOBILE_JAVA_HOME,
    '/usr/lib/jvm/java-21-openjdk-amd64',
    '/usr/lib/jvm/java-1.21.0-openjdk-amd64',
    '/usr/lib/jvm/java-17-openjdk-amd64',
    process.env.JAVA_HOME
  ].filter(Boolean)
  return candidates.find(dir => fs.existsSync(path.join(dir, 'bin', 'java')))
}

const javaHome = resolveGradleJavaHome()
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
execFileSync('npx', ['cap', 'sync', 'android'], { cwd: rootDir, env, stdio: 'inherit' })

const gradleWrapper = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')
const task = variant === 'release' ? 'assembleRelease' : 'assembleDebug'
execFileSync(gradleWrapper, [task], { cwd: androidDir, env, stdio: 'inherit' })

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
