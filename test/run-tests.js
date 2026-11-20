#!/usr/bin/env node
/**
 * Headless test runner using Playwright
 * Run with: node test/run-tests.js
 */

const { chromium, expect } = require('playwright/test');
const path = require('path');

async function runUnitTests(browser) {
    console.log('🧪 Running TKK Unit Tests...\n');
    
    const page = await browser.newPage();
    
    // Collect console output
    const logs = [];
    page.on('console', msg => {
        const text = msg.text();
        logs.push(text);
        console.log(text);
    });
    
    // Load the test runner
    const testRunnerPath = path.join(__dirname, 'test-runner.html');
    await page.goto(`file://${testRunnerPath}`);
    
    // Wait for tests to complete (look for the summary line)
    await page.waitForFunction(() => {
        const output = document.getElementById('output');
        return output && output.innerHTML.includes('Test Results:');
    }, { timeout: 30000 });
    
    // Small delay to ensure all output is captured
    await new Promise(resolve => setTimeout(resolve, 500));
    await page.close();
    
    // Check if tests passed
    const summaryLine = logs.find(l => l.includes('Test Results:'));
    return summaryLine && summaryLine.includes('0 failed');
}

/**
 * Integration test: verify the URL shortener redirects directly to the
 * destination without interstitial/preview pages or forced delays.
 * 
 * This catches services that add ad pages, "Continue to destination" buttons,
 * or countdown timers before redirecting (e.g. TinyURL's preview page).
 */
async function testShortenerDirectRedirect(browser) {
    console.log('\n🔗 Integration: URL shortener redirect test...\n');

    const targetUrl = 'https://www.example.com';

    // Step 1: Shorten a known URL via the real API (from Node.js, not browser)
    let shortUrl;
    try {
        const resp = await fetch(`https://da.gd/s?url=${encodeURIComponent(targetUrl)}`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const text = (await resp.text()).trim();
        if (!text.startsWith('http')) throw new Error(`Invalid response: ${text}`);
        shortUrl = text;
    } catch (err) {
        console.log(`  ⚠️  Skipped (API unavailable: ${err.message})`);
        return true; // Don't fail the build if the API is down
    }

    console.log(`  Short URL: ${shortUrl}`);

    // Step 2: Navigate to the short URL in a real browser and verify direct redirect
    // Wait for navigation to settle — a direct 301/302 redirect completes immediately,
    // while an interstitial page stays on the shortener domain.
    const page = await browser.newPage();
    try {
        await page.goto(shortUrl, { waitUntil: 'networkidle', timeout: 15000 });
    } catch {
        // networkidle may time out on some pages; check where we ended up
    }

    // Give JS-based redirects a moment to fire
    await new Promise(resolve => setTimeout(resolve, 2000));
    const finalUrl = page.url();
    console.log(`  Final URL: ${finalUrl}`);

    // Verify we landed on the target, not stuck on the shortener's domain
    const shortenerDomain = new URL(shortUrl).hostname;
    const finalDomain = new URL(finalUrl).hostname;
    const redirectedAway = finalDomain !== shortenerDomain;

    // Also check the page doesn't contain interstitial indicators
    const hasInterstitial = await page.evaluate(() => {
        const text = document.body?.innerText?.toLowerCase() || '';
        return text.includes('continue to your destination')
            || text.includes('click here if not redirected')
            || text.includes('you will be redirected')
            || text.includes('activate account');
    });

    if (!redirectedAway) {
        console.error('  ❌ Short URL did not redirect away from shortener domain');
        console.error(`     Expected to leave ${shortenerDomain}, but final URL is ${finalUrl}`);
        await page.close();
        return false;
    }

    if (hasInterstitial) {
        console.error('  ❌ Interstitial/preview page detected');
        await page.close();
        return false;
    }

    console.log('  ✅ URL shortener redirects directly (no interstitial page)');
    await page.close();
    return true;
}

async function testAddDayPersistence(browser) {
    console.log('\n📅 Integration: Add a day and reload persistence...\n');
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    try {
        // This test needs no CDN libraries or external services.
        await page.route('https://**/*', route => route.abort());
        await page.goto(`file://${path.join(__dirname, '../src/index.html')}`);
        await page.evaluate(() => {
            state.currentYear = 2025;
            state.currentMonth = 0;
            renderCalendar();
        });
        await expect(page.locator('[data-date="2025-01-07"][data-group]')).toHaveCount(0);
        await page.locator('#btnActionsDropdown').click();
        await page.locator('#btnAddDay').click();
        await expect(page.locator('#addDayTitle')).toHaveText('Add a day - January 2025');
        await expect(page.locator('#scheduleDay option[value="2025-01-06"]')).toHaveCount(1);
        await expect(page.locator('#scheduleDay option[value]:not([value=""])')).toHaveCount(31);
        await page.locator('#scheduleDay').selectOption('2025-01-07');
        await page.locator('#btnConfirmAddDay').click();
        await expect(page.locator('#addDayModal')).not.toHaveClass(/active/);
        await expect(page.locator('[data-date="2025-01-07"][data-group]')).toHaveCount(3);

        await page.locator('#btnActionsDropdown').click();
        await page.locator('#btnAddDay').click();
        await expect(page.locator('#scheduleDay option[value="2025-01-07"]')).toHaveCount(1);
        await page.locator('#scheduleDay').selectOption('2025-01-08');
        await page.locator('#btnConfirmAddDay').click();
        await page.reload();
        await page.evaluate(() => {
            state.currentYear = 2025;
            state.currentMonth = 0;
            renderCalendar();
        });
        await expect(page.locator('#toggleAllDays')).not.toBeChecked();
        for (const date of ['2025-01-07', '2025-01-08']) {
            await expect(page.locator(`[data-date="${date}"][data-group]`)).toHaveCount(3);
        }
        await expect(page.locator('[data-date="2025-01-14"][data-group]')).toHaveCount(0);
        const storedDays = await page.evaluate(() => JSON.parse(localStorage.getItem(STORAGE_KEY)).addedDays);
        expect(storedDays).toEqual({ '2025-01-07': true, '2025-01-08': true });

        await page.locator('#btnActionsDropdown').click();
        await page.locator('#btnAddDay').click();
        await page.locator('#scheduleDay').selectOption('2025-01-10');
        await page.locator('#btnCancelAddDay').click();
        await expect(page.locator('[data-date="2025-01-10"][data-group]')).toHaveCount(0);
        await page.evaluate(() => {
            state.classDays = [0, 1, 2, 3, 4, 5, 6];
            state.schedule['2025-01-06'] = {
                beginners: { instructorId: null, description: 'Preserved class focus' }
            };
            renderCalendar();
            // Simulate a missing calendar row while its schedule data still exists.
            document.querySelectorAll('[data-date="2025-01-06"][data-group]').forEach(cell => cell.remove());
        });
        await expect(page.locator('[data-date="2025-01-06"][data-group]')).toHaveCount(0);
        await page.locator('#btnActionsDropdown').click();
        await page.locator('#btnAddDay').click();
        await expect(page.locator('#scheduleDay option[value]:not([value=""])')).toHaveCount(31);
        await page.locator('#scheduleDay').selectOption('2025-01-06');
        await page.locator('#btnConfirmAddDay').click();
        await expect(page.locator('[data-date="2025-01-06"][data-group]')).toHaveCount(3);
        await expect(page.locator('[data-date="2025-01-06"][data-group="beginners"]')).toContainText('Preserved class focus');
        await page.locator('#btnActionsDropdown').click();
        await page.locator('#btnAddDay').click();
        await page.locator('#scheduleDay').selectOption('2025-01-06');
        await page.locator('#btnConfirmAddDay').click();
        await expect(page.locator('[data-date="2025-01-06"][data-group]')).toHaveCount(3);
        expect(pageErrors).toEqual([]);
        console.log('  ✅ Added days survive reload; picker lists every date and existing dates can be re-added');
        return true;
    } catch (error) {
        console.error('  ❌ Add a day integration failed:', error);
        return false;
    } finally {
        await context.close();
    }
}

async function testAddDaySaveFailure(browser) {
    console.log('\n📅 Integration: Add a day storage failure and retry...\n');
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
        await page.route('https://**/*', route => route.abort());
        await page.goto(`file://${path.join(__dirname, '../src/index.html')}`);
        await page.evaluate(() => {
            state.currentYear = 2025;
            state.currentMonth = 0;
            saveState();
            renderCalendar();
            window.savedSetItem = Storage.prototype.setItem;
            Storage.prototype.setItem = () => {
                throw new DOMException('Storage full', 'QuotaExceededError');
            };
        });
        await page.locator('#btnActionsDropdown').click();
        await page.locator('#btnAddDay').click();
        await page.locator('#scheduleDay').selectOption('2025-01-07');
        await page.locator('#btnConfirmAddDay').click();
        await expect(page.locator('#addDayModal')).toHaveClass(/active/);
        await expect(page.locator('#toast')).toHaveText('Failed to save - storage may be full');
        await expect(page.locator('[data-date="2025-01-07"][data-group]')).toHaveCount(0);
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem(STORAGE_KEY)).addedDays)).toEqual({});
        await page.evaluate(() => {
            Storage.prototype.setItem = window.savedSetItem;
            delete window.savedSetItem;
        });
        await page.locator('#btnConfirmAddDay').click();
        await expect(page.locator('#addDayModal')).not.toHaveClass(/active/);
        await expect(page.locator('[data-date="2025-01-07"][data-group]')).toHaveCount(3);
        await page.reload();
        await page.evaluate(() => {
            state.currentYear = 2025;
            state.currentMonth = 0;
            renderCalendar();
        });
        await expect(page.locator('[data-date="2025-01-07"][data-group]')).toHaveCount(3);
        console.log('  ✅ Failed save keeps picker open and calendar unchanged; retry survives reload');
        return true;
    } catch (error) {
        console.error('  ❌ Add a day save failure integration failed:', error);
        return false;
    } finally {
        await context.close();
    }
}

async function runTests() {
    const browser = await chromium.launch({ headless: true });
    let allPassed = true;

    allPassed = await runUnitTests(browser) && allPassed;
    allPassed = await testAddDayPersistence(browser) && allPassed;
    allPassed = await testAddDaySaveFailure(browser) && allPassed;
    allPassed = await testShortenerDirectRedirect(browser) && allPassed;

    await browser.close();
    process.exit(allPassed ? 0 : 1);
}

runTests().catch(err => {
    console.error('Test runner error:', err);
    process.exit(1);
});
