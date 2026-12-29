const { test, expect } = require('./isolation.cjs');

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem('tutorialSeen:v3', 'true');
        localStorage.setItem('advancedTutorialSeen:v1', 'true');
    });
    await page.goto('/');
    await expect(page.locator('[data-toon-id="boxten"]')).toHaveClass(/selected/);
    expect(await page.evaluate(() => window.DandyFeedbackConfig.feedbackApiUrl)).toBe('');
});

const row = (page, label) => page.locator('.stats-table tbody tr').filter({ has: page.locator('td:first-child', { hasText: new RegExp(`^${label}$`) }) });
const finalCell = (page, label) => row(page, label).locator('td').last();

test('Gumballs applies one selected use and resets when removed', async ({ page }) => {
    const tile = page.locator('[data-item-id="gumballs"]');
    const outcome = page.getByLabel('Observed Gumballs result');
    await expect(outcome).toBeHidden();
    await tile.click();
    await expect(outcome).toHaveValue('');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('25%');
    await outcome.selectOption('skillCheck');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('35%');
    await expect(finalCell(page, 'Skill Check Size')).toHaveText('165.0');
    await expect(finalCell(page, 'Skill Check Amount')).toHaveText('2.0');
    await tile.click();
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('35%');
    await outcome.selectOption('movementSpeed');
    await expect(finalCell(page, 'Walk Speed')).toHaveText('16.5');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('25%');
    await page.locator('[data-item-id="speed_candy"]').click({ trial: true });
    await tile.dispatchEvent('contextmenu');
    await expect(outcome).toBeHidden();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
    await tile.click();
    await expect(outcome).toHaveValue('');
    const stateToggles = page.getByRole('region', { name: 'State Toggles' });
    await expect(stateToggles.getByLabel('Observed Gumballs result')).toBeVisible();
    await expect(stateToggles.getByRole('checkbox', { name: 'Extracting or rewiring' })).toBeHidden();
});

test('Keyboard users can activate and remove the Gumballs scenario', async ({ page }) => {
    await page.locator('[data-toon-id="poppy"]').click();
    const tile = page.getByRole('button', { name: 'Gumballs', exact: true });
    await tile.focus();
    await expect(tile).toBeFocused();
    await tile.press('Space');
    await expect(tile).toHaveAttribute('aria-pressed', 'true');
    const outcome = page.getByLabel('Observed Gumballs result');
    await expect(outcome).toBeVisible();
    await outcome.selectOption('extractionSpeed');
    await expect(finalCell(page, 'Extraction Speed')).toHaveText('1.10');
    await tile.press('Enter');
    await expect(tile).toHaveAttribute('aria-pressed', 'false');
    await expect(outcome).toBeHidden();
    await tile.press('Enter');
    await expect(outcome).toHaveValue('');
});

test('Gumballs stays removed after a touch compatibility click and has a visible remove action', async ({ page }) => {
    const tile = page.getByRole('button', { name: 'Gumballs', exact: true });
    const outcome = page.getByLabel('Observed Gumballs result');
    await tile.click();
    await outcome.selectOption('movementSpeed');
    await tile.evaluate(el => {
        el.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, button: 2, pointerType: 'touch' }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    });
    await expect(outcome).toBeHidden();
    await tile.click();
    await expect(outcome).toHaveValue('');
    await page.getByRole('button', { name: 'Remove Gumballs' }).click();
    await expect(outcome).toBeHidden();
});

test('Gumballs uses fresh definitions when the old item URL serves pre-release data', async ({ page }) => {
    const oldItems = await (await page.request.get('/data/items.json')).json();
    const oldGumballs = oldItems.items.find(item => item.id === 'gumballs');
    delete oldGumballs.randomOutcomes;
    delete oldGumballs.uses;
    await page.route(url => url.pathname === '/data/items.json' && !url.search,
        route => route.fulfill({ json: oldItems }));
    const revisedItems = page.waitForResponse(response => {
        const url = new URL(response.url());
        return url.pathname === '/data/items.json' && url.searchParams.has('v') && response.ok();
    });
    await page.reload();
    await revisedItems;
    await page.getByRole('button', { name: 'Gumballs', exact: true }).click();
    await page.getByLabel('Observed Gumballs result').selectOption('skillCheck');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('35%');
    await expect(finalCell(page, 'Skill Check Size')).toHaveText('165.0');
});

test('Astro shows the reworked stats and one teammate Nap Time snapshot', async ({ page }) => {
    const astro = page.locator('[data-toon-id="astro"]');
    await astro.click();
    await expect(finalCell(page, 'Stamina')).toHaveText('125.0');
    await expect(finalCell(page, 'Extraction Speed')).toHaveText('1.20');
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('3.6/s');
    await expect(page.getByText(/fully restores nearby teammates/)).toBeVisible();

    await page.locator('[data-toon-id="poppy"]').click();
    await astro.click({ button: 'right' });
    await astro.click({ button: 'right' });
    const pulse = page.locator('#team-abilities input[value="astro_nap_time"]');
    await expect(pulse).toHaveCount(1);
    await expect(pulse.locator('..')).toContainText('10s');
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('2.4/s');
    await pulse.check();
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('3.6/s');
    await expect(finalCell(page, 'Stamina')).toHaveText('150.0');
    await pulse.uncheck();
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('2.4/s');
    await pulse.check();
    await page.locator('.clear-team-btn').click();
    await expect(pulse).toHaveCount(0);
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('2.4/s');
});

test('Star Pillow applies its extraction or Rewire bonus from State Toggles and resets when removed', async ({ page }) => {
    await page.locator('[data-toon-id="poppy"]').click();
    const pillow = page.locator('[data-trinket-id="star_pillow"]');
    await expect(pillow).toHaveAttribute('title', /Rewire panel in The Labs/);
    const stateToggles = page.getByRole('region', { name: 'State Toggles' });
    const extracting = stateToggles.getByRole('checkbox', { name: 'Extracting or rewiring' });
    const regeneration = finalCell(page, 'Stamina Regeneration');
    await expect(stateToggles).toBeHidden();
    await pillow.click();
    await expect(extracting).toBeVisible();
    const abilitiesBounds = await page.locator('#team-abilities').boundingBox();
    const togglesBounds = await stateToggles.boundingBox();
    expect(togglesBounds.y).toBeGreaterThanOrEqual(abilitiesBounds.y + abilitiesBounds.height);
    await page.locator('[data-item-id="speed_candy"]').click({ trial: true });
    await expect(extracting).not.toBeChecked();
    await expect(regeneration).toHaveText('2.4/s');
    await extracting.check();
    await expect(regeneration).toHaveText('4.8/s');
    await extracting.uncheck();
    await expect(regeneration).toHaveText('2.4/s');
    await extracting.check();
    await pillow.click();
    await expect(stateToggles).toBeHidden();
    await expect(regeneration).toHaveText('2.4/s');
    await pillow.click();
    await expect(extracting).not.toBeChecked();
    await expect(regeneration).toHaveText('2.4/s');
});

test('Flower inventory control keeps held items separate from consumed buffs and trinket selection', async ({ page }, testInfo) => {
    await expect(page.locator('#held-items-container')).toBeHidden();
    const flower = page.locator('[data-trinket-id="whispering_flower"]');
    await flower.click();
    const held = page.locator('#held-item-count');
    await expect(held).toBeVisible();
    for (const [count, regeneration] of [['0', '2.4/s'], ['1', '2.8/s'], ['3', '3.5/s']]) {
        await held.selectOption(count);
        await expect(finalCell(page, 'Stamina Regeneration')).toHaveText(regeneration);
    }
    await page.locator('[data-item-id="speed_candy"]').click();
    await expect(held).toHaveValue('3');
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('3.5/s');
    await flower.click();
    await expect(page.locator('#held-items-container')).toBeHidden();
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('2.4/s');
    await flower.click();
    await expect(held).toHaveValue('3');
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('3.5/s');
    await expect(flower.locator('.count-badge')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('flower-inventory.png'), fullPage: true });
});

test('Bassie fourth inventory slot clamps on Toon change', async ({ page }) => {
    await page.locator('[data-toon-id="bassie"]').click();
    await page.locator('[data-trinket-id="whispering_flower"]').click();
    const held = page.locator('#held-item-count');
    await held.selectOption('4');
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('3.8/s');
    await page.locator('[data-toon-id="boxten"]').click();
    await expect(held).toHaveValue('3');
    await expect(held.locator('option[value="4"]')).toBeDisabled();
    await expect(finalCell(page, 'Stamina Regeneration')).toHaveText('3.5/s');
});

test('Toon selection and Advanced confirmation preserve or clear a custom build', async ({ page }) => {
    await page.locator('[data-toon-id="poppy"]').click();
    await page.locator('#advanced-mode').click();
    const editor = page.locator('[data-custom-stat="walkSpeed"]');
    await editor.fill('18');
    await editor.press('Tab');
    await page.locator('[data-trinket-id="dog_plush"]').click();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('19.8');
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('#advanced-mode').click();
    await expect(editor).toHaveValue('18');
    await expect(page.locator('#advanced-mode')).toHaveAttribute('aria-pressed', 'true');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#advanced-mode').click();
    await expect(page.locator('[data-custom-stat]')).toHaveCount(0);
    await expect(finalCell(page, 'Walk Speed')).toHaveText('16.5');
});

test('Looey healing remains a manual heart-scenario change', async ({ page }) => {
    await page.locator('[data-toon-id="looey"]').click();
    await page.locator('input[value="looey_1heart"]').check();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('21.0');
    await page.locator('input[value="looey_3hearts"]').check();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
});

test('Cards, Slow and machine estimates respond through real controls', async ({ page }) => {
    await page.locator('[data-toon-id="poppy"]').click();
    await page.locator('[data-tab="cards-debuffs"]').click();
    await page.locator('[data-debuff="slow"]').click();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('12.75');
    await page.locator('[data-card="timesUp"]').click();
    await expect(finalCell(page, 'Stamina')).toHaveText('200.0');
    await page.locator('[data-card="techSavvy"]').click();
    await page.locator('[data-tab="machine-stats"]').click();
    await expect(page.locator('#default-base-time')).toHaveText('40s');
});

test('Alarm and Pull Toy apply in distinct speed snapshots', async ({ page }) => {
    const alarm = page.locator('[data-trinket-id="alarm"]');
    const pullToy = page.locator('[data-trinket-id="pull_toy"]');
    const mirror = page.locator('[data-trinket-id="vanity_mirror"]');
    const run = finalCell(page, 'Run Speed');
    const start = page.getByRole('columnheader', { name: 'Start 10s' });
    await alarm.click();
    await expect(run).toHaveText('25.0 (31.25)');
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0 (18.75)');
    await expect(page.locator('#alarm-twisted-note')).toBeVisible();
    await mirror.click();
    await alarm.click();
    await expect(run).toHaveText('25.0 (32.5)');
    await expect(page.locator('#alarm-twisted-note')).toBeHidden();
    await mirror.click();

    await pullToy.click();
    await alarm.click();
    await expect(run).toHaveText('25.0 (31.25) [31.25]');
    await expect(start).toBeVisible();
    const squirm = page.locator('.twisted-table-compact tbody tr').filter({ hasText: 'Twisted Squirm' });
    await expect(squirm.locator('.speed-value:visible')).toHaveText(['N/A', 'N/A', 'N/A', 'N/A']);
    await page.locator('#sort-name').click();
    await page.locator('[data-tab="cards-debuffs"]').click();
    await page.locator('[data-card="suppression"]').click();
    await page.locator('[data-tab="twisted-speed"]').click();
    await page.locator('#sort-speed').click();
    await expect(start).toBeVisible();
    await expect(squirm.locator('.speed-value:visible')).toHaveText(['N/A', 'N/A', 'N/A']);
    await expect(squirm.locator('.speed-value:visible').last()).toHaveAttribute('title', /ceiling-bound/i);
    await pullToy.click();
    await expect(start).toBeHidden();
    await expect(run).toHaveText('25.0 (31.25)');
    await alarm.click();
    await expect(run).toHaveText('25.0');
});

test('Dyle speed cells retain maximum-profile qualification after sorting', async ({ page }) => {
    await page.locator('#sort-name').click();
    const dyle = page.locator('.twisted-table-compact tbody tr').filter({ hasText: 'Twisted Dyle' });
    await expect(dyle).toHaveCount(1);
    await expect(dyle.locator('.speed-value').first()).toHaveAttribute('title', /highest speeds.*lower in The Labs/i);
    await page.locator('#sort-speed').click();
    await expect(dyle.locator('.speed-value').first()).toHaveAttribute('title', /highest speeds.*lower in The Labs/i);
});

test('Connie and Squirm remain neutral N/A through sorting and Suppression', async ({ page }) => {
    const table = page.locator('.twisted-table-compact tbody');
    const profiles = [
        ['Twisted Connie', /possessed Machines/i],
        ['Twisted Squirm', /ceiling-bound/i]
    ];
    for (const [name, explanation] of profiles) {
        const twisted = table.getByRole('row').filter({ hasText: name });
        await expect(twisted).toHaveCount(1);
        await expect(twisted.locator('.speed-value')).toHaveText(['N/A', 'N/A', 'N/A']);
        await expect(twisted.locator('.speed-value').first()).toHaveAttribute('title', explanation);
        await expect(twisted.locator('.speed-value').first()).toHaveAttribute('class', 'speed-value');
    }
    const squirm = table.getByRole('row').filter({ hasText: 'Twisted Squirm' });
    await expect(squirm.locator('.twisted-image')).toHaveCSS('background-image', /squirm-render\.webp/);
    await page.locator('#sort-name').click();
    await page.locator('[data-tab="cards-debuffs"]').click();
    await page.locator('[data-card="suppression"]').click();
    await page.locator('[data-tab="twisted-speed"]').click();
    await page.locator('#sort-speed').click();
    await page.locator('[data-toon-id="poppy"]').click();
    for (const [name, explanation] of profiles) {
        const twisted = table.getByRole('row').filter({ hasText: name });
        await expect(twisted.locator('.speed-value:visible')).toHaveText(['N/A', 'N/A']);
        await expect(twisted.locator('.speed-value:visible').last()).toHaveAttribute('title', explanation);
    }
});

test('Brusha paint applies once through player and team controls with precise Chance', async ({ page }) => {
    await page.locator('[data-toon-id="brusha"]').click();
    const paint = page.locator('#ability-toggle-brusha_artistic_inspiration');
    await paint.check();
    await expect(finalCell(page, 'Extraction Speed')).toHaveText('1.25');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('28.75%');
    await expect(row(page, 'Skill Check Chance').locator('.stat-modifier')).toHaveText('+3.75%');
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
    await page.locator('[data-toon-id="brusha"]').click({ button: 'right' });
    await page.locator('[data-toon-id="brusha"]').click({ button: 'right' });
    const teamPaint = page.locator('input[value="brusha_artistic_inspiration"]');
    await expect(teamPaint).toHaveCount(2);
    await teamPaint.nth(0).check();
    await teamPaint.nth(1).check();
    await expect(finalCell(page, 'Extraction Speed')).toHaveText('1.25');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('28.75%');
    await paint.uncheck();
    await expect(finalCell(page, 'Extraction Speed')).toHaveText('1.25');
    await teamPaint.nth(0).uncheck();
    await teamPaint.nth(1).uncheck();
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('25%');
    await paint.check();
    await page.locator('[data-tab="machine-stats"]').click();
    await expect(page.locator('#default-base-time')).toHaveText('36s');
});

test('Paint Bucket speed is independent of paint and resets on removal or Toon changes', async ({ page }) => {
    await page.locator('[data-toon-id="brusha"]').click();
    const bucket = page.locator('[data-trinket-id="paint_bucket"]');
    const speed = page.locator('#paint-bucket-boost');
    await expect(speed).toBeHidden();
    await bucket.click();
    await expect(speed).toBeVisible();
    await expect(speed).not.toBeChecked();
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('35%');
    await speed.check();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('18.75');
    await expect(finalCell(page, 'Run Speed')).toHaveText('31.25');
    await expect(finalCell(page, 'Extraction Speed')).toHaveText('1.00');
    const chance = row(page, 'Skill Check Chance');
    await expect(chance.locator('.stat-base')).toHaveText('35%');
    await expect(chance.locator('.stat-modifier')).toHaveText('-');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('35%');
    await page.locator('#ability-toggle-brusha_artistic_inspiration').check();
    await expect(chance.locator('.stat-base')).toHaveText('35%');
    await expect(chance.locator('.stat-modifier')).toHaveText('+5.25%');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('40.25%');
    await expect(finalCell(page, 'Walk Speed')).toHaveText('18.75');
    await bucket.click({ button: 'right' });
    await expect(speed).toBeHidden();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
    await bucket.click();
    await expect(speed).not.toBeChecked();
    await speed.check();
    await page.locator('[data-toon-id="poppy"]').click();
    await expect(speed).toBeHidden();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('35%');
    await page.locator('[data-toon-id="brusha"]').click();
    await expect(speed).not.toBeChecked();
    await expect(page.locator('#ability-toggle-brusha_artistic_inspiration')).not.toBeChecked();
});

test('Soul Shield stages, reset and Soul Sword ownership', async ({ page }) => {
    const knight = page.locator('[data-toon-id="soulvester"]');
    const shield = page.locator('#ability-toggle-soulvester_soul_shield');
    const defend = page.getByLabel(/After defending/);
    await knight.click();
    await expect(page.locator('.stat-hearts')).toHaveText('♥♥♥');
    await expect(defend).toBeDisabled();
    await shield.click();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('12.5');
    await expect(finalCell(page, 'Run Speed')).toHaveText('22.5');
    await expect(page.locator('.guarded-heart')).toBeVisible();
    await defend.check();
    await expect(page.locator('.guarded-heart')).toHaveCount(0);
    await expect(finalCell(page, 'Walk Speed')).toHaveText('17.5');
    await expect(finalCell(page, 'Run Speed')).toHaveText('27.5');
    await shield.click();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('10.0');
    await page.locator('[data-trinket-id="soul_sword"]').click();
    await expect(page.locator('.stat-hearts')).toHaveText('♥♥♥♥');
    await shield.click();
    await page.locator('[data-toon-id="poppy"]').click();
    await expect(page.locator('.stat-hearts')).toHaveText('♥♥♥');
    await knight.click();
    await expect(shield).not.toBeChecked();
    await expect(defend).not.toBeChecked();
});

test('Twisted Group compares a build and clears choices', async ({ page }) => {
    await page.locator('[data-tab="twisted-group"]').click();
    const result = page.locator('#group-results');
    await page.getByLabel('Astro', { exact: true }).press('Space');
    await expect(result).toContainText('Astro at 19');
    await page.getByLabel('Pebble', { exact: true }).check();
    await expect(result).toContainText('Pebble');
    await page.locator('[data-trinket-id="pull_toy"]').click();
    await expect(result).toContainText('Start 10s');
    await expect(page.locator('#group-count')).toHaveText('2 selected');
    await page.locator('#clear-group').click();
    await expect(result).toContainText('Select Twisteds');
});

test('Machine shortcuts and Toy Kit explain limits and reset', async ({ page }) => {
    const remote = page.locator('[data-trinket-id="vees_remote"]');
    const valve = page.locator('[data-item-id="valve"]');
    await page.locator('[data-tab="machine-stats"]').click();
    await remote.click();
    await page.locator('#remote-eligible').check();
    await expect(page.locator('#remote-result')).toContainText('Eligible');
    await valve.press('Space');
    await expect(page.locator('#valve-effect')).toBeVisible();
    await expect(page.locator('#machine-shortcuts')).toContainText('1%');
    await valve.click();
    await expect(page.locator('#valve-effect')).toBeHidden();
    await remote.click();
    await expect(page.locator('#machine-shortcuts')).toBeHidden();
    await remote.click();
    await expect(page.locator('#remote-eligible')).not.toBeChecked();
    await page.locator('[data-trinket-id="toy_kit"]').click();
    await expect(page.locator('#toy-note')).toBeVisible();
});

test('Team hold ignores movement, cancellation and duplicate touch events', async ({ page }) => {
    const tile = page.locator('[data-toon-id="poppy"]');
    const touch = { pointerType: 'touch', isPrimary: true, pointerId: 7, bubbles: true };
    expect(await tile.evaluate(el => {
        const style = getComputedStyle(el);
        return style.userSelect || style.webkitUserSelect;
    })).toBe('none');
    for (const event of ['pointermove', 'pointercancel', 'pointerdown']) {
        await tile.dispatchEvent('pointerdown', touch);
        await tile.dispatchEvent(event, { ...touch, clientX: 20, isPrimary: event !== 'pointerdown' });
        await page.waitForTimeout(500);
        await expect(tile).not.toHaveClass(/team-selected/);
    }
    await tile.dispatchEvent('pointerdown', touch);
    await expect(tile).toHaveClass(/team-selected/);
    await tile.dispatchEvent('contextmenu', touch);
    await tile.dispatchEvent('pointerup', touch);
    await tile.dispatchEvent('click');
    await expect(tile.locator('.toon-counter-overlay')).toHaveText('x1');
    await expect(page.locator('[data-toon-id="boxten"]')).toHaveClass(/selected/);
    if (await page.evaluate(() => navigator.maxTouchPoints)) await tile.tap();
    else await tile.click();
    await expect(tile).toHaveClass(/mixed-selected/);
});

test('Team hold with native Chromium touch input adds only one teammate', async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || !isMobile, 'Chromium mobile input protocol');
    const tile = page.locator('[data-toon-id="poppy"]');
    await tile.scrollIntoViewIfNeeded();
    const box = await tile.boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
    });
    await page.waitForTimeout(850);
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(tile.locator('.toon-counter-overlay')).toHaveText('x1');
    await expect(page.locator('[data-toon-id="boxten"]')).toHaveClass(/selected/);
    await tile.tap();
    await expect(tile).toHaveClass(/mixed-selected/);
});

test('Soul Shield team guard is temporary, non-stacking and clears with team', async ({ page }) => {
    const knight = page.locator('[data-toon-id="soulvester"]');
    await knight.dispatchEvent('contextmenu');
    await knight.dispatchEvent('contextmenu');
    const guards = page.locator('#team-abilities input[value="soulvester_soul_shield"]');
    await guards.first().check();
    await guards.last().check();
    await expect(page.locator('.stat-hearts')).toHaveText('♥♥♥ + ♥');
    await page.locator('.clear-team-btn').click();
    await expect(page.locator('.stat-hearts')).toHaveText('♥♥♥');
});

test('Guarded Health stays on one line and team effects remain fully visible', async ({ page, isMobile }) => {
    const knight = page.locator('[data-toon-id="soulvester"]');
    await knight.click();
    await page.locator('[data-trinket-id="soul_sword"]').click();
    await page.locator('#ability-toggle-soulvester_soul_shield').click();
    await expect(page.locator('.stat-hearts')).toHaveText('♥♥♥♥ + ♥');
    for (const id of ['soulvester', 'shelly', 'bobette']) {
        await page.locator('[data-toon-id="' + id + '"]').dispatchEvent('contextmenu');
    }
    await page.locator('#team-abilities input[value="soulvester_soul_shield"]').check();
    await expect(page.locator('.guarded-heart')).toBeVisible();
    const labels = page.locator('#team-abilities .ability-name, #team-abilities .ability-effect');
    await expect(labels).toHaveCount(6);
    for (const width of isMobile ? [320, 360, 390] : [1280, 1366]) {
        await page.setViewportSize({ width, height: 840 });
        const lines = await page.locator('.stat-hearts').evaluate(cell => {
            const range = document.createRange();
            range.selectNodeContents(cell);
            return Array.from(range.getClientRects(), r => Math.round(r.y + r.height / 2));
        });
        expect(Math.max(...lines) - Math.min(...lines), 'Heart alignment at ' + width).toBeLessThan(3);
        const clipped = await page.locator('.column-two, .stat-hearts, #team-abilities, #team-abilities label, #team-abilities label span')
            .evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 1 ||
                (el.matches('label, span') && el.scrollHeight > el.clientHeight + 1)).map(el => el.className));
        expect(clipped, 'Content fit at ' + width).toEqual([]);
    }
});

test('Floor effects update the build, switch Present roles and clear independently', async ({ page }) => {
    await page.locator('[data-tab="cards-debuffs"]').click();
    const walk = finalCell(page, 'Walk Speed');
    const run = finalCell(page, 'Run Speed');
    const regen = finalCell(page, 'Stamina Regeneration');
    await page.locator('#spectator-nearby').press('Space');
    await expect(regen).toHaveText('2.5/s');
    await page.locator('#present-role').selectOption('sender');
    await expect(walk).toHaveText('16.2');
    await page.locator('#present-role').selectOption('receiver');
    await expect(walk).toHaveText('17.25');
    await expect(run).toHaveText('28.75');
    await page.locator('#iced-over').check();
    await expect(walk).toHaveText('21.56');
    await page.locator('#present-role').selectOption('');
    await expect(walk).toHaveText('18.75');
    await page.locator('[data-card="wellPaced"]').click();
    await page.locator('#clear-floor-effects').click();
    await expect(walk).toHaveText('15.0');
    await expect(regen).toHaveText('2.4/s');
    await expect(page.locator('[data-card="wellPaced"]')).toHaveClass(/selected/);
});

test('Trinket picks follow the player without changing equipment', async ({ page }) => {
    const filter = page.locator('#trinket-filter-select');
    const panel = page.locator('#trinket-picks');
    const visible = page.locator('#trinket-list .trinket-grid-item:visible');
    await expect(panel).toBeHidden();
    await filter.selectOption('recommended');
    await expect(panel).toContainText('Suggested pair for Boxten');
    await page.locator('[data-trinket-id="pink_bow"]').click();
    await page.locator('[data-toon-id="shelly"]').click();
    await expect(panel).toContainText('Magnifying Glass + Participation Award');
    await expect(visible).toHaveCount(2);
    await filter.selectOption('all');
    await expect(panel).toBeHidden();
    await expect(page.locator('[data-trinket-id="pink_bow"]')).toHaveClass(/selected/);
    await filter.selectOption('recommended');
    const failures = await page.evaluate(() => {
        const issues = [];
        for (const toon of DataLoader.getAllToons()) {
            App.handleToonChange(toon.id);
            const panel = document.querySelector('#trinket-picks');
            const tiles = [...document.querySelectorAll('#trinket-list .trinket-grid-item')]
                .filter(tile => tile.offsetWidth);
            if (panel.hidden || panel.scrollWidth > panel.clientWidth ||
                !panel.textContent.includes(toon.name) || tiles.length !== 2 ||
                tiles.some(tile => !panel.textContent.includes(DataLoader.getTrinket(tile.dataset.trinketId).name))) {
                issues.push(toon.id);
            }
        }
        return issues;
    });
    expect(failures).toEqual([]);
});

test('Chase adjustment follows sorting, groups, non-chasers and reset', async ({ page }) => {
    const percent = page.locator('#chase-percent');
    const direction = page.locator('#chase-direction');
    const speeds = name => page.locator('.twisted-table-compact tbody tr').filter({ hasText: name }).locator('.speed-value');
    const astro = speeds('Twisted Astro');
    await percent.fill('9');
    await expect(astro).toHaveText(['17.29', '20.748', '19.884']);
    await page.locator('#sort-name').click();
    await expect(astro.first()).toHaveText('17.29');
    await percent.fill('25');
    await expect(astro.first()).toHaveClass(/green/);
    await direction.selectOption('faster');
    await percent.fill('32.5');
    await expect(astro.first()).toHaveText('25.175');
    await expect(astro.first()).toHaveClass(/red/);
    await expect(speeds('Twisted Squirm').first()).toHaveText('N/A');
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
    await page.locator('[data-tab="twisted-group"]').click();
    await page.getByLabel('Astro', { exact: true }).check();
    const results = page.locator('#group-results');
    await expect(results).toContainText('Astro at 25.175');
    await percent.fill('101');
    await expect(percent).toHaveAttribute('aria-invalid', 'true');
    await expect(results).toContainText('Astro at 19');
    await page.locator('#reset-chase').press('Enter');
    await expect(percent).toHaveValue('0');
    await expect(direction).toHaveValue('slower');
    await expect(page.locator('#group-count')).toHaveText('1 selected');
    await page.locator('[data-tab="twisted-speed"]').click();
    await expect(astro.first()).toHaveText('19.0');
});

test('Stacked chase columns fit alongside long names on small screens', async ({ page }) => {
    await page.locator('[data-trinket-id="alarm"]').click();
    await page.locator('[data-trinket-id="pull_toy"]').click();
    await page.locator('#chase-percent').fill('9');
    await page.locator('#sort-name').click();
    await page.evaluate(() => {
        const profile = { walk: 10, run: 999.9 };
        DataLoader.data.twisteds.push({
            id: 'custom-limit', name: 'Twisted Custom Limit', custom: true,
            speeds: { normal: profile, panic: profile, panicSuppressed: profile }
        });
    });
    await page.locator('#chase-direction').selectOption('faster');
    await page.locator('#chase-percent').fill('12');
    const wrapper = page.locator('.twisted-table-wrapper-compact');
    await expect(wrapper.locator('tr').filter({ hasText: 'Twisted Custom Limit' })
        .locator('.speed-value')).toHaveText(Array(4).fill('1119.888'));
    for (const width of [320, 360, 390, 460, 529, 531, 1366, 1440]) {
        await page.setViewportSize({ width, height: 810 });
        await expect(wrapper.locator('th.group-header:visible')).toHaveCount(4);
        expect(await wrapper.evaluate(el => [el, ...el.querySelectorAll('th, td, .twisted-name-cell')]
            .filter(cell => cell.scrollWidth > cell.clientWidth + 1).map(cell => cell.className))).toEqual([]);
    }
});

test('Lab cards combine effects, preserve manual chase and clear independently', async ({ page }) => {
    await page.locator('[data-tab="cards-debuffs"]').click();
    const expand = name => page.locator('#lab-groups summary').filter({ hasText: name }).click();
    await page.locator('[data-card="techSavvy"]').click();
    await expand('Movement');
    await page.locator('#lab-fastFeet').check();
    await expect(finalCell(page, 'Walk Speed')).toHaveText('16.2');
    await expect(page.locator('[data-card="timesUp"]')).toBeDisabled();
    await expand('Skill Checks');
    await expect(page.locator('#lab-goldStar')).toHaveCount(0);
    await expect(page.locator('.lab-panel')).toContainText('Gold Star has conflicting bonuses');
    await expect(finalCell(page, 'Skill Check Amount')).toHaveText('2.0');
    await page.locator('#lab-extraCredit').check();
    await expect(finalCell(page, 'Skill Check Amount')).toHaveText('3.0');
    await page.locator('#lab-popQuiz').check();
    await expect(finalCell(page, 'Skill Check Chance')).toHaveText('30%');
    await expand('Hearts');
    await page.locator('#lab-bubble').check();
    await expect(page.getByText('Temporary Lab Hearts: 1')).toBeVisible();
    await expand('Twisted chase');
    await page.locator('#lab-labChase').selectOption('9');
    await expect(page.locator('#chase-percent')).toHaveValue('9');
    await page.locator('#lab-clear').click();
    await expect(page.locator('#chase-percent')).toHaveValue('0');
    await expect(finalCell(page, 'Walk Speed')).toHaveText('15.0');
    await expect(page.locator('[data-card="techSavvy"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-card="timesUp"]').click();
    await expect(page.locator('#lab-fastFeet')).toBeDisabled();
});

test('Lab cards keep stacked Final values inside the stats panel', async ({ page }) => {
    await page.locator('[data-item-id="extraction_speed_candy"]').click();
    await page.locator('[data-tab="cards-debuffs"]').click();
    await page.locator('[data-card="techSavvy"]').click();
    await page.locator('#lab-groups').evaluate(groups => {
        for (const field of groups.querySelectorAll('[data-lab]')) {
            if (field.type === 'checkbox') field.checked = true;
            else field.value = ({ dice: '12', labItem: '1' })[field.dataset.lab] || field.options[field.length - 1].value;
            field.dispatchEvent(new Event('change', { bubbles: true }));
        }
    });
    await expect(finalCell(page, 'Run Speed')).toHaveText('196.56');
    for (const width of [320, 360, 390, 1366]) {
        await page.setViewportSize({ width, height: 840 });
        const overflow = await page.locator('.stats-display-compact').evaluate(panel => {
            const edge = panel.getBoundingClientRect().right;
            return Array.from(panel.querySelectorAll('tbody td')).filter(cell =>
                cell.getBoundingClientRect().right > edge + 1 || cell.scrollWidth > cell.clientWidth + 1
            ).map(cell => cell.textContent);
        });
        expect(overflow, 'Clipping at ' + width).toEqual([]);
    }
});

test('Current portraits load in the Toon grid and sorted Twisted profiles', async ({ page }) => {
    for (const id of ['finn', 'gigi', 'sprout', 'tisha']) {
        await expect(page.locator('[data-toon-id="' + id + '"] .toon-grid-image'))
            .toHaveCSS('background-image', new RegExp(id + '-render[.]webp'));
    }
    for (const sort of ['#sort-name', '#sort-speed']) {
        await page.locator(sort).click();
        const table = page.locator('.twisted-table-compact tbody');
        await expect(table.locator('.twisted-image')).toHaveCount(45);
        await expect.poll(() => table.locator('.twisted-image').evaluateAll(nodes =>
            nodes.filter(el => getComputedStyle(el).backgroundImage.includes('-render.webp')).length
        )).toBe(42); // Both Coal profiles use one portrait.
        await expect(table.locator('tr').filter({ hasText: 'Twisted Bobette' }).locator('.speed-value').first())
            .toHaveAttribute('title', /Experimental Bobette.*chase at 25/);
    }
});

test('Ginger distinguishes uncertain solo cost from extra Ginger increases', async ({ page }) => {
    await page.locator('[data-toon-id="ginger"]').click();
    const note = page.locator('.ability-description').filter({ hasText: 'Ginger spends Tapes' });
    await expect(note).toBeVisible();
    await expect(note).toContainText('Sources disagree on the base Tape cost');
    await expect(note).toContainText('Each extra Ginger adds 50 Tapes and 30 seconds.');
    await expect(note).not.toHaveText(/(75|100) Tapes/);
    await page.locator('[data-toon-id="boxten"]').click();
    await expect(note).toHaveCount(0);
});

test('Stacked team results fit without Lab cards in normal and Advanced mode', async ({ page }) => {
    await page.locator('[data-toon-id="ginger"]').click();
    for (const id of ['ginger', 'soulvester', 'shelly', 'bobette', 'brusha', 'shelly', 'soulvester']) {
        await page.locator('[data-toon-id="' + id + '"]').dispatchEvent('contextmenu');
    }
    const abilities = page.locator('#team-abilities input[type="checkbox"]');
    await expect(abilities).toHaveCount(6);
    for (const ability of await abilities.all()) await ability.check();
    for (const advanced of [false, true]) {
        if (advanced) {
            await page.locator('#advanced-mode').click();
            const health = page.locator('[data-custom-stat="hearts"]');
            await health.fill('99');
            await health.press('Tab');
            await expect(page.locator('.stat-hearts')).toContainText('99');
        }
        for (const width of [320, 360, 390, 1366]) {
            await page.setViewportSize({ width, height: 840 });
            const clipped = await page.locator('.column-two').evaluate(panel => {
                const edge = panel.getBoundingClientRect().right;
                return Array.from(panel.querySelectorAll('.stats-table tbody td')).filter(cell =>
                    cell.getBoundingClientRect().right > edge + 1 || cell.scrollWidth > cell.clientWidth + 1
                ).map(cell => cell.textContent);
            });
            expect(clipped, 'Stat cell overflow at ' + width).toEqual([]);
        }
    }
});
