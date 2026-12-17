import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const resDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'res')

if (!fs.existsSync(resDir)) {
  console.log('Skipping icon sync: android/ platform directory not yet created.')
  process.exit(0)
}

// 1. Remove stale Capacitor default icon overrides that shadow drawable/ic_launcher_foreground.xml on API 24+
for (const stale of [
  path.join(resDir, 'drawable-v24', 'ic_launcher_foreground.xml'),
  path.join(resDir, 'drawable', 'ic_launcher_background.xml'),
]) {
  if (fs.existsSync(stale)) {
    fs.unlinkSync(stale)
  }
}

// 2. Write Artha green (#1E5B48) adaptive icon background color
const valuesDir = path.join(resDir, 'values')
fs.mkdirSync(valuesDir, { recursive: true })
fs.writeFileSync(
  path.join(valuesDir, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#1E5B48</color>
</resources>
`,
  'utf8',
)

// 3. Write crisp white Artha "A" vector foreground (centered in the 108dp adaptive icon safe zone)
const drawableDir = path.join(resDir, 'drawable')
fs.mkdirSync(drawableDir, { recursive: true })
fs.writeFileSync(
  path.join(drawableDir, 'ic_launcher_foreground.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <group
        android:translateX="17.2"
        android:translateY="17.2"
        android:scaleX="1.15"
        android:scaleY="1.15">
        <path
            android:fillColor="#FFFFFF"
            android:pathData="M32,12 L14,52 L24,52 L27.8,43 L36.2,43 L40,52 L50,52 L32,12 Z M32,28 L35.4,36 L28.6,36 L32,28 Z" />
    </group>
</vector>
`,
  'utf8',
)

// 4. Wire adaptive launcher XMLs (API 26+) + monochrome themed icon (API 33+)
const anydpiDir = path.join(resDir, 'mipmap-anydpi-v26')
fs.mkdirSync(anydpiDir, { recursive: true })
const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`
fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8')
fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8')

// 5. Regenerate legacy mipmap PNGs (mdpi..xxxhdpi) if python3 + PIL is available
const pyScript = `
import os
from PIL import Image, ImageDraw

RES = ${JSON.stringify(resDir)}
BG = (30, 91, 72, 255)
WHITE = (255, 255, 255, 255)

def draw_a(draw, size, pad_ratio=0.0):
    s = size * (1.0 - 2 * pad_ratio) / 64.0
    o = size * pad_ratio
    def pt(x, y): return (o + x * s, o + y * s)
    outer = [pt(32, 12), pt(14, 52), pt(24, 52), pt(27.8, 43), pt(36.2, 43), pt(40, 52), pt(50, 52)]
    inner = [pt(32, 28), pt(35.4, 36), pt(28.6, 36)]
    draw.polygon(outer, fill=WHITE)
    return inner

def render_icon(size, mode):
    ss = size * 4
    img = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if mode == "foreground":
        inner = draw_a(d, ss, pad_ratio=0.16)
        d.polygon(inner, fill=(0, 0, 0, 0))
    else:
        if mode == "round":
            d.ellipse((0, 0, ss - 1, ss - 1), fill=BG)
        else:
            r = int(ss * 15 / 64)
            d.rounded_rectangle((0, 0, ss - 1, ss - 1), radius=r, fill=BG)
        inner = draw_a(d, ss, pad_ratio=0.0)
        d.polygon(inner, fill=BG)
    return img.resize((size, size), Image.Resampling.LANCZOS)

sizes = {"mdpi": (48, 108), "hdpi": (72, 162), "xhdpi": (96, 216), "xxhdpi": (144, 324), "xxxhdpi": (192, 432)}
for density, (launcher_px, fg_px) in sizes.items():
    folder = os.path.join(RES, f"mipmap-{density}")
    if os.path.isdir(folder):
        render_icon(launcher_px, "square").save(os.path.join(folder, "ic_launcher.png"))
        render_icon(launcher_px, "round").save(os.path.join(folder, "ic_launcher_round.png"))
        render_icon(fg_px, "foreground").save(os.path.join(folder, "ic_launcher_foreground.png"))
`
try {
  execFileSync('python3', ['-c', pyScript], { stdio: 'inherit' })
} catch {
  console.warn('Warning: python3/PIL not available; adaptive vector icons were updated and existing mipmap PNGs kept.')
}

console.log('Synced Artha green A Android launcher icons.')
