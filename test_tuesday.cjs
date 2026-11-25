const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const widths = [360, 390, 768, 1024, 1440];
const height = 900;
const baseUrl = 'http://localhost:8765';

async function test() {
  const browser = await chromium.launch();
  const results = [];
  
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height } });
    
    page.on('console', msg => console.log(`  [${width}px] ${msg.type()}: ${msg.text()}`));
    page.on('pageerror', err => console.log(`  [${width}px] PAGE ERROR: ${err.message}`));
    
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    
    // Wait for JS to initialize and add day sections
    await page.waitForFunction(() => {
      return document.querySelectorAll('main > section').length >= 6;
    }, { timeout: 10000 });
    
    await page.waitForTimeout(500);
    
    const sections = await page.locator('main > section').all();
    console.log(`Width ${width}: ${sections.length} sections found`);
    for (const sec of sections) {
      const id = await sec.getAttribute('id');
      console.log(`  Section: ${id}`);
    }
    
    const tueSection = await page.locator('#tue').first();
    const tueExists = await tueSection.count();
    if (tueExists === 0) {
      console.log(`  #tue not found!`);
      await page.close();
      continue;
    }
    
    await tueSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(2000);
    
    const bodyScrollWidth = await page.evaluate(() => document.body.scrollWidth);
    const bodyClientWidth = await page.evaluate(() => document.body.clientWidth);
    const hasHorizontalScroll = bodyScrollWidth > bodyClientWidth + 2;
    
    const stickers = await page.locator('#tue .stk').all();
    console.log(`Width ${width}: ${stickers.length} stickers found`);
    
    let allInside = true;
    const viewportBounds = { width, height };
    
    for (let i = 0; i < stickers.length; i++) {
      const box = await stickers[i].boundingBox();
      if (box) {
        const inside = box.x >= -2 && box.y >= -2 && 
                       box.x + box.width <= viewportBounds.width + 2 && 
                       box.y + box.height <= viewportBounds.height + 2;
        if (!inside) {
          console.log(`  Sticker ${i}: OUTSIDE viewport - x:${box.x.toFixed(1)} y:${box.y.toFixed(1)} w:${box.width.toFixed(1)} h:${box.height.toFixed(1)}`);
          allInside = false;
        }
      }
    }
    
    const note = await page.locator('#tue .note').boundingBox();
    const noteText = await page.locator('#tue .note-text').boundingBox();
    let noteTextInside = true;
    if (note && noteText) {
      noteTextInside = noteText.x >= note.x - 2 && noteText.y >= note.y - 2 &&
                       noteText.x + noteText.width <= note.x + note.width + 2 &&
                       noteText.y + noteText.height <= note.y + note.height + 2;
      if (!noteTextInside) {
        console.log(`  Note text OUTSIDE note`);
      }
    }
    
    const screenshotPath = path.resolve(__dirname, `screenshots/tuesday_${width}px.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });
    
    results.push({
      width,
      stickersCount: stickers.length,
      hasHorizontalScroll,
      allStickersInside: allInside,
      noteTextInside,
      screenshot: screenshotPath
    });
    
    await page.close();
  }
  
  await browser.close();
  
  console.log('\n=== SUMMARY ===');
  for (const r of results) {
    console.log(`${r.width}px: stickers=${r.stickersCount}, h-scroll=${r.hasHorizontalScroll}, all-inside=${r.allStickersInside}, note-ok=${r.noteTextInside}`);
  }
  
  fs.writeFileSync(path.resolve(__dirname, 'test_results.json'), JSON.stringify(results, null, 2));
  
  const allPassed = results.every(r => !r.hasHorizontalScroll && r.allStickersInside && r.noteTextInside && r.stickersCount === 11);
  console.log(allPassed ? '\nALL TESTS PASSED' : '\nSOME TESTS FAILED');
  process.exit(allPassed ? 0 : 1);
}

test().catch(e => { console.error(e); process.exit(1); });
