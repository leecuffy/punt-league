#!/usr/bin/env node

/**
 * Screenshot Generator for App Store Submission
 * Converts HTML mockups to PNG images at required App Store sizes
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SCREENSHOTS_DIR = path.join(__dirname, '../screenshots');
const OUTPUT_DIR = path.join(__dirname, '../app-store-assets/screenshots');

// App Store required sizes
const SIZES = {
  'iphone-6.7': { width: 1290, height: 2796 },
  'iphone-6.5': { width: 1284, height: 2778 },
  'iphone-5.5': { width: 1242, height: 2208 },
};

// Screenshot files to convert
const SCREENSHOTS = [
  '01-home-screen.html',
  '02-betting-interface.html',
  '03-leaderboard.html',
  '04-social-chat.html',
  '05-profile-badges.html',
];

console.log('📸 Punt League Screenshot Generator\n');
console.log('This script requires one of the following:');
console.log('1. wkhtmltoimage (recommended)');
console.log('2. Google Chrome or Chromium (headless mode)');
console.log('3. Puppeteer (install with: npm install puppeteer)');
console.log('\n---\n');

// Check for available tools
function checkTool(command) {
  try {
    execSync(`which ${command}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function hasWkhtmltoimage() {
  return checkTool('wkhtmltoimage');
}

function hasChrome() {
  return checkTool('google-chrome') || checkTool('chromium-browser') || checkTool('chromium');
}

function hasPuppeteer() {
  try {
    require.resolve('puppeteer');
    return true;
  } catch {
    return false;
  }
}

// Create output directory
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  console.log('✅ Created output directory:', OUTPUT_DIR);
}

// Method 1: Using wkhtmltoimage
async function generateWithWkhtmltoimage() {
  console.log('🎨 Using wkhtmltoimage...\n');

  SCREENSHOTS.forEach((file, index) => {
    const inputPath = path.join(SCREENSHOTS_DIR, file);
    const baseName = path.basename(file, '.html');

    Object.entries(SIZES).forEach(([sizeName, { width, height }]) => {
      const outputPath = path.join(OUTPUT_DIR, `${baseName}-${sizeName}.png`);

      console.log(`📸 Generating: ${baseName}-${sizeName}.png`);

      try {
        execSync(
          `wkhtmltoimage --width ${width} --height ${height} --quality 100 "${inputPath}" "${outputPath}"`,
          { stdio: 'ignore' }
        );
        console.log(`   ✅ Done`);
      } catch (error) {
        console.error(`   ❌ Failed: ${error.message}`);
      }
    });
  });
}

// Method 2: Using Chrome headless
async function generateWithChrome() {
  console.log('🎨 Using Chrome headless...\n');

  const chromePath = checkTool('google-chrome') ? 'google-chrome'
                   : checkTool('chromium-browser') ? 'chromium-browser'
                   : 'chromium';

  SCREENSHOTS.forEach((file) => {
    const inputPath = path.join(SCREENSHOTS_DIR, file);
    const baseName = path.basename(file, '.html');

    Object.entries(SIZES).forEach(([sizeName, { width, height }]) => {
      const outputPath = path.join(OUTPUT_DIR, `${baseName}-${sizeName}.png`);

      console.log(`📸 Generating: ${baseName}-${sizeName}.png`);

      try {
        execSync(
          `${chromePath} --headless --screenshot="${outputPath}" ` +
          `--window-size=${width},${height} --default-background-color=0 ` +
          `"${inputPath}"`,
          { stdio: 'ignore' }
        );
        console.log(`   ✅ Done`);
      } catch (error) {
        console.error(`   ❌ Failed: ${error.message}`);
      }
    });
  });
}

// Method 3: Using Puppeteer
async function generateWithPuppeteer() {
  console.log('🎨 Using Puppeteer...\n');

  const puppeteer = require('puppeteer');
  const browser = await puppeteer.launch();

  for (const file of SCREENSHOTS) {
    const inputPath = path.join(SCREENSHOTS_DIR, file);
    const baseName = path.basename(file, '.html');

    for (const [sizeName, { width, height }] of Object.entries(SIZES)) {
      const outputPath = path.join(OUTPUT_DIR, `${baseName}-${sizeName}.png`);

      console.log(`📸 Generating: ${baseName}-${sizeName}.png`);

      try {
        const page = await browser.newPage();
        await page.setViewport({ width, height });
        await page.goto(`file://${inputPath}`);
        await page.screenshot({ path: outputPath, type: 'png' });
        await page.close();
        console.log(`   ✅ Done`);
      } catch (error) {
        console.error(`   ❌ Failed: ${error.message}`);
      }
    }
  }

  await browser.close();
}

// Main execution
async function main() {
  if (hasPuppeteer()) {
    await generateWithPuppeteer();
  } else if (hasWkhtmltoimage()) {
    await generateWithWkhtmltoimage();
  } else if (hasChrome()) {
    await generateWithChrome();
  } else {
    console.error('❌ No suitable tool found!\n');
    console.log('Please install one of the following:\n');
    console.log('1. Install Puppeteer:');
    console.log('   npm install puppeteer\n');
    console.log('2. Install wkhtmltoimage:');
    console.log('   • macOS: brew install wkhtmltopdf');
    console.log('   • Ubuntu: sudo apt-get install wkhtmltopdf');
    console.log('   • Windows: Download from https://wkhtmltopdf.org/downloads.html\n');
    console.log('3. Install Google Chrome or Chromium');
    process.exit(1);
  }

  console.log('\n✅ Screenshot generation complete!');
  console.log(`📁 Screenshots saved to: ${OUTPUT_DIR}`);
  console.log('\n📋 Next steps:');
  console.log('1. Review the generated screenshots');
  console.log('2. Optionally enhance with text overlays using Figma or Canva');
  console.log('3. Upload to App Store Connect');
}

main().catch(console.error);
