import { readFileSync, writeFileSync } from 'fs';
import { execSync } from 'child_process';
import path from 'path';

const DAYS_DATA = [
  { id: "mon", dir: "/stickers/careerwear", count: 9 },
  { id: "tue", dir: "/stickers/streetwear-y2k", count: 11 },
  { id: "wed", dir: "/stickers/sportwear-jersey", count: 9 },
  { id: "thu", dir: "/stickers/schoolwear", count: 9 },
  { id: "fri", dir: "/stickers/culturalwear", count: 9 },
];

function getDimensions(filepath) {
  try {
    const output = execSync(`identify "${filepath}"`, { encoding: 'utf8' }).trim();
    const match = output.match(/(\d+)x(\d+)/);
    if (match) return { width: parseInt(match[1]), height: parseInt(match[2]) };
  } catch (e) {
    console.error(`Failed to get dimensions for ${filepath}:`, e.message);
  }
  return { width: 0, height: 0 };
}

function getFileSize(filepath) {
  try {
    const stats = execSync(`stat -c%s "${filepath}"`, { encoding: 'utf8' }).trim();
    return parseInt(stats);
  } catch (e) {
    return 0;
  }
}

const publicDir = '/home/mnyapola/debuggandslay/public';

for (const day of DAYS_DATA) {
  const stickers = {};
  const ids = Array.from({ length: day.count }, (_, i) => `s${String(i + 1).padStart(2, '0')}`);
  
  for (const id of ids) {
    const filepath = path.join(publicDir, day.dir, `${id}.webp`);
    const dims = getDimensions(filepath);
    const size = getFileSize(filepath);
    stickers[id] = { w: dims.width, h: dims.height, kb: Math.round(size / 1024) };
    console.log(`${day.id}/${id}.webp: ${dims.width}x${dims.height} (${stickers[id].kb} KB)`);
  }
  
  day.stickers = stickers;
}

console.log('\n--- Generated days data with dimensions ---');
console.log(JSON.stringify(DAYS_DATA, null, 2));

// Update the days.js file
const daysJsPath = '/home/mnyapola/debuggandslay/src/data/days.js';
let daysJsContent = readFileSync(daysJsPath, 'utf8');

// We need to add sticker dimensions to each day object
// Let's reconstruct the export with dimensions
const newDaysContent = `export const DAYS = ${JSON.stringify(DAYS_DATA.map(d => ({
  id: d.id,
  tab: d.tab,
  ready: d.ready,
  side: d.side,
  font: d.font,
  tilt: d.tilt,
  dir: d.dir,
  count: d.count,
  kicker: d.kicker,
  title: d.title,
  text: d.text,
  rows: d.rows,
  center: d.center,
  verticalScale: d.verticalScale,
  stickers: d.stickers
})), null, 2)};`;

writeFileSync(daysJsPath, newDaysContent);
console.log('\nUpdated src/data/days.js with sticker dimensions');