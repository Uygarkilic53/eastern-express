import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const STOPS_DIR = path.join(ROOT, "public", "images", "stops");
const WINDOWS_DIR = path.join(ROOT, "public", "images", "windows");
const PUBLIC_DIR = path.join(ROOT, "public");
const STOPS = ["ankara", "kayseri", "sivas", "erzincan", "erzurum", "kars"];

async function generateStopVariants() {
  for (const stop of STOPS) {
    const srcPath = path.join(STOPS_DIR, `${stop}.jpg`);
    const input = await fs.readFile(srcPath);

    // 1440w WebP & AVIF (primary full-size responsive target)
    await sharp(input)
      .resize({ width: 1440, withoutEnlargement: true })
      .webp({ quality: 82, effort: 5 })
      .toFile(path.join(STOPS_DIR, `${stop}.webp`));

    await sharp(input)
      .resize({ width: 1440, withoutEnlargement: true })
      .avif({ quality: 52, effort: 5 })
      .toFile(path.join(STOPS_DIR, `${stop}.avif`));

    // 800w WebP & AVIF (mobile & tablet responsive target)
    await sharp(input)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toFile(path.join(STOPS_DIR, `${stop}-800.webp`));

    await sharp(input)
      .resize({ width: 800, withoutEnlargement: true })
      .avif({ quality: 50, effort: 5 })
      .toFile(path.join(STOPS_DIR, `${stop}-800.avif`));

    console.log(`Generated responsive WebP/AVIF variants for stop/${stop}`);
  }
}

async function generateWindowVariants() {
  await fs.mkdir(WINDOWS_DIR, { recursive: true });

  for (const stop of STOPS) {
    const srcPath = path.join(WINDOWS_DIR, `${stop}.jpg`);
    const input = await fs.readFile(srcPath);

    // 1920w WebP & AVIF (primary full-size curved 3D window backdrop target)
    await sharp(input)
      .resize({ width: 1920, withoutEnlargement: true })
      .webp({ quality: 84, effort: 5 })
      .toFile(path.join(WINDOWS_DIR, `${stop}.webp`));

    await sharp(input)
      .resize({ width: 1920, withoutEnlargement: true })
      .avif({ quality: 56, effort: 5 })
      .toFile(path.join(WINDOWS_DIR, `${stop}.avif`));

    // 800w WebP & AVIF (mobile & tablet responsive fallback target)
    await sharp(input)
      .resize({ width: 800, withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toFile(path.join(WINDOWS_DIR, `${stop}-800.webp`));

    await sharp(input)
      .resize({ width: 800, withoutEnlargement: true })
      .avif({ quality: 52, effort: 5 })
      .toFile(path.join(WINDOWS_DIR, `${stop}-800.avif`));

    console.log(`Generated responsive WebP/AVIF variants for window/${stop}`);
  }
}

async function generateOpenGraphCard() {
  const srcPath = path.join(STOPS_DIR, "ankara.jpg");
  const outPath = path.join(PUBLIC_DIR, "images", "og-eastern-express.jpg");

  // Clean 1200x630 center-cropped share card with subtle dark vignette overlay
  const overlaySvg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="og-shade" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0E131B" stop-opacity="0.82" />
          <stop offset="55%" stop-color="#0E131B" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#0E131B" stop-opacity="0.72" />
        </linearGradient>
      </defs>
      <rect width="1200" height="630" fill="url(#og-shade)" />
      <rect x="34" y="34" width="1132" height="562" rx="18" fill="none" stroke="rgba(224,159,62,0.45)" stroke-width="2" />
      <text x="72" y="458" fill="#E09F3E" font-family="monospace" font-size="18" font-weight="700" letter-spacing="4">TCDD WINTER CORRIDOR · EXPRESS LINE 41002</text>
      <text x="72" y="520" fill="#F2F4F8" font-family="Georgia, serif" font-size="56" font-weight="700">The Eastern Express</text>
      <text x="72" y="562" fill="#CBD4E1" font-family="sans-serif" font-size="22">Ankara to Kars · 1,310 km · 6 Stops · 26 Hours</text>
    </svg>
  `);

  await sharp(srcPath)
    .resize(1200, 630, { fit: "cover", position: "center" })
    .composite([{ input: overlaySvg, top: 0, left: 0 }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(outPath);

  console.log("Generated 1200x630 Open Graph card: public/images/og-eastern-express.jpg");
}

async function generateManifestIcons() {
  const svgPath = path.join(PUBLIC_DIR, "favicon.svg");
  const svgBuffer = await fs.readFile(svgPath);

  for (const size of [192, 512]) {
    await sharp(svgBuffer, { density: 384 })
      .resize(size, size)
      .png()
      .toFile(path.join(PUBLIC_DIR, `icon-${size}.png`));
    console.log(`Generated public/icon-${size}.png`);
  }
}

await generateStopVariants();
await generateWindowVariants();
await generateOpenGraphCard();
await generateManifestIcons();
console.log("All visual assets (stops, window vistas, OG card, manifest icons) generated successfully.");
