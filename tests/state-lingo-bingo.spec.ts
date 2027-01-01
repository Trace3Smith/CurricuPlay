import { test, expect, type Page, type CDPSession } from '@playwright/test';
import { beginGame, boardLayout, freshSettings, judge, progress, rollAll, setTarget, stateByCode, states, type BingoState, type Settings } from '../src/games/state-lingo-bingo/engine';
import { BINGO_ACTIVE_KEY } from '../src/games/state-lingo-bingo/keys';

const key = BINGO_ACTIVE_KEY;
const historyKey = 'curricuplay.sessions.v1';
const sizes = [[1920, 1080], [1536, 864], [1280, 720]] as const;
function seeded(seed = 7) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
async function saved(page: Page): Promise<BingoState> { return page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key); }
/** Build a game in Node and load it as this browser's active save. */
async function inject(page: Page, patch: Partial<Settings>, moves = true, exercises = false, marks = 2): Promise<BingoState> {
  const start = Date.now() - 60_000, at = (s: number) => new Date(start + s * 1000).toISOString();
  let s = beginGame({ ...freshSettings(), ...patch }, 'injected', at(0), seeded())!;
  if (moves) {
    const card = s.cards!['team-1'];
    Array.from({ length: marks }, (_, i) => i).forEach(i => { s = judge(setTarget(s, 'team-1', card[i]!, at(i * 2 + 1)), 'team-1', 'correct', at(i * 2 + 2)); });
    s = setTarget(s, 'team-1', card[marks]!, at(10));
    s = setTarget(s, 'team-2', s.cards!['team-2'][3]!, at(11));
  }
  if (exercises) s = rollAll(s, seeded(3));
  await page.goto('/games');
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(s)]);
  await page.goto('/games/state-lingo-bingo');
  await expect(page.locator('.slb-team')).toHaveCount(s.teams!.length);
  return s;
}
const done = (page: Page, team: string) => page.getByRole('button', { name: `✓ Done: ${team}` }).click();
const progressTarget = (s: BingoState, team: string) => progress(s, team).target!;
const squareName = (s: BingoState, team: string, i: number) => stateByCode.get(s.cards![team][i]!)!.name;
async function fits(page: Page) {
  expect(await page.evaluate(() => ({ h: document.documentElement.scrollHeight <= innerHeight, w: document.documentElement.scrollWidth <= innerWidth }))).toEqual({ h: true, w: true });
  const over = await page.locator('.slb-team, .slb-square, .slb-square .slb-name, .slb-team-head, .slb-exercise, .slb-exercise-text, .slb-exercise button, .slb-reveal, .slb-kbd, .slb-key, .slb-kbd-change, .slb-target, .slb-controls button, .slb-fitness li, .header-actions button').evaluateAll(nodes => nodes.filter(n => {
    const r = n.getBoundingClientRect();
    return r.top < 0 || r.left < 0 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5 || n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1;
  }).map(n => `${n.className}: ${n.textContent?.slice(0, 30)}`));
  expect(over).toEqual([]);
  // Every line of every square's name stays inside the square (a clipped name is unreadable).
  const clipped = await page.locator('.slb-square .slb-name').evaluateAll(nodes => nodes.filter(n => {
    const sq = n.parentElement!.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(n);
    return [...range.getClientRects()].some(l => l.left < sq.left - .5 || l.right > sq.right + .5 || l.top < sq.top - .5 || l.bottom > sq.bottom + .5);
  }).map(n => n.textContent));
  expect(clipped).toEqual([]);
  // The answer box is at least 44px tall and shows its whole placeholder.
  const boxes = await page.locator('.slb-answer input').evaluateAll((nodes: HTMLInputElement[]) => nodes.map(e => {
    const cs = getComputedStyle(e), c = document.createElement('canvas').getContext('2d')!;
    c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    return e.getBoundingClientRect().height >= 44 && c.measureText(e.placeholder).width <= e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  }));
  expect(boxes.every(Boolean)).toBe(true);
}

test('Full play-through: setup with custom names, targets, wrong tile, bingo, undo, refresh recovery, end and records', async ({ page }) => {
  await page.goto('/games');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/games/state-lingo-bingo');
  await expect(page.getByTestId('general-practice')).toHaveText('General Practice · Not district-paced · Available on any date');
  // No grade step. Card size defaults from the team count: 5×5 with 6 or fewer, 4×4 with 7 or more; the teacher can override.
  await expect(page.getByText(/Grade/)).toHaveCount(0);
  const four = page.getByRole('button', { name: '4×4' }), five = page.getByRole('button', { name: '5×5 · free center' });
  await expect(page.getByLabel('Number of teams')).toHaveValue('8');
  await expect(four).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Number of teams').selectOption('6');
  await expect(five).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Number of teams').selectOption('7');
  await expect(four).toHaveAttribute('aria-pressed', 'true');
  await five.click();
  await expect(five).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Number of teams').selectOption('2');
  await expect(five).toHaveAttribute('aria-pressed', 'true');
  await four.click();
  // Region filter warning.
  for (const r of ['Midwest', 'South', 'West']) await page.getByRole('button', { name: new RegExp(`^${r}`) }).click();
  await expect(page.getByTestId('setup-errors')).toContainText('A 4×4 card needs at least 16 states. The selected regions have 9.');
  await expect(page.getByRole('button', { name: /Start Game/ })).toBeDisabled();
  await page.getByRole('button', { name: /^South/ }).click();
  await expect(page.getByTestId('region-count')).toHaveText('25 states selected · a 4×4 card needs 16.');
  // Names: length limit and duplicates.
  await page.getByLabel('Name for Team 1').fill('Rockets');
  await page.getByLabel('Name for Team 2').fill('A much too long team name');
  await expect(page.getByLabel('Name for Team 2')).toHaveValue('A much too long ');
  await page.getByLabel('Name for Team 2').fill('rockets');
  await expect(page.getByTestId('setup-errors')).toContainText('Team 2: “rockets” is already used by another team.');
  await page.getByLabel('Name for Team 2').fill('Comets');
  await expect(page.getByTestId('setup-errors')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/slb-setup.png', fullPage: true });
  await page.getByRole('button', { name: /Start Game/ }).click();

  const s = await saved(page);
  expect(s.teams!.map(t => t.name)).toEqual(['Rockets', 'Comets']);
  expect(s.settings.regions).toEqual(['Northeast', 'South']);
  expect(Object.values(s.cards!).every(c => c.length === 16)).toBe(true);
  const sq = (i: number, team = 'team-1') => page.getByRole('button', { name: new RegExp(`^${team === 'team-1' ? 'Rockets' : 'Comets'}: ${squareName(s, team, i)}`) });
  // Every card starts locked behind its own exercise.
  for (const t of ['team-1', 'team-2']) await expect(page.getByTestId(`exercise-${t}`)).toBeVisible();
  await expect(sq(0)).toBeDisabled();
  await done(page, 'Rockets');
  await sq(0).click();
  await expect(page.getByTestId('target-team-1')).toHaveClass(/slb-target-cue/); // short flash inside the card, no pop-up
  await expect(page.getByTestId('target-team-1')).toContainText(squareName(s, 'team-1', 0));
  await page.getByRole('button', { name: '✗ Wrong tile' }).click();
  await expect(page.getByText('Wrong tile recorded for Rockets. Back to the pool!')).toBeVisible();
  // A new exercise locks the card again; the same state stays the target.
  await expect(page.getByTestId('exercise-team-1')).toBeVisible();
  await expect(page.getByRole('button', { name: '✓ Correct capital' })).toHaveCount(0);
  await done(page, 'Rockets');
  await expect(page.getByTestId('target-team-1')).toContainText(squareName(s, 'team-1', 0));
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByTestId('peek-capital')).toHaveText(stateByCode.get(s.cards!['team-1'][0]!)!.capital);
  await page.getByRole('button', { name: '✓ Correct capital' }).click();
  await expect(page.getByTestId('peek-capital')).toHaveCount(0);
  await expect(page.getByTestId('points-team-1')).toHaveText('1');
  for (const i of [1, 2]) { await done(page, 'Rockets'); await sq(i).click(); await page.getByRole('button', { name: '✓ Correct capital' }).click(); }
  await done(page, 'Rockets'); await sq(3).click(); await page.getByRole('button', { name: '✓ Correct capital' }).click();
  await expect(page.locator('[data-testid=card-team-1] .slb-flash')).toHaveText('BINGO!');
  await expect(page.getByTestId('points-team-1')).toHaveText('9');
  await expect(page.getByTestId('card-team-1')).toContainText('1 bingo');
  // Undo the bingo tap: the square returns to being the target and the card unlocks.
  await expect(page.getByTestId('exercise-team-1')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByTestId('points-team-1')).toHaveText('3');
  await expect(page.getByTestId('target-team-1')).toContainText(squareName(s, 'team-1', 3));
  await page.getByRole('button', { name: '✓ Correct capital' }).click();
  await expect(page.getByTestId('points-team-1')).toHaveText('9');
  // Play continues after a bingo; Comets get a wrong tile and a correct one.
  await done(page, 'Comets');
  await sq(0, 'team-2').click();
  await page.getByRole('button', { name: '✗ Wrong tile' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText(/Undid the last tap \(wrong tile\) for Comets/)).toBeVisible();
  await page.getByRole('button', { name: '✗ Wrong tile' }).click();
  await done(page, 'Comets');
  await page.getByRole('button', { name: 'Change state: Comets' }).click(); // the keyboard gives way to the grid
  await sq(5, 'team-2').click(); // change target before the tile returns
  await expect(page.locator('[data-testid=card-team-2] .slb-kbd')).toBeVisible();
  await page.getByRole('button', { name: '✓ Correct capital' }).click();
  await expect(page.getByTestId('points-team-2')).toHaveText('1');
  await fits(page);
  await page.screenshot({ path: 'test-results/slb-play-1920.png' });

  // Refresh mid-game: everything comes back exactly, without End.
  const before = await page.evaluate(k => localStorage.getItem(k), key);
  await page.reload();
  await expect(page.getByTestId('points-team-1')).toHaveText('9');
  await expect(page.getByTestId('points-team-2')).toHaveText('1');
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(before);
  // Leaving and coming back through the hub also resumes.
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  const card = page.getByRole('button', { name: /STATE LINGO BINGO/ });
  await expect(card).toContainText('CONTINUE');
  await expect(card).toContainText('2 teams');
  await expect(card).not.toContainText('Grade');
  await card.click();
  await expect(page.getByTestId('points-team-1')).toHaveText('9');
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(before);
  // Live assessment, then End.
  await page.getByRole('button', { name: 'Assessment', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('State Lingo Bingo');
  await expect(page.getByTestId('response-attempts')).toHaveText('7');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'End Game', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'End Game', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Game over. Great digging!' })).toBeVisible();
  await expect(page.getByTestId('result-team-1').locator('td')).toHaveText(['Rockets', '9', '1', '—', '4', '1', '80%']);
  await expect(page.getByTestId('result-team-2').locator('td')).toHaveText(['Comets', '1', '0', '—', '1', '1', '50%']);
  const review = page.getByRole('region', { name: 'Review list' });
  await expect(review).toContainText(`${squareName(s, 'team-1', 0)} — ${stateByCode.get(s.cards!['team-1'][0]!)!.capital} · Rockets · wrong tile`);
  await expect(review).toContainText(`${squareName(s, 'team-2', 0)} — ${stateByCode.get(s.cards!['team-2'][0]!)!.capital} · Comets · wrong tile`);
  // Exercises each team did: Rockets finished 5, Comets 2.
  const log = (await saved(page)).exerciseLog!;
  expect(log.filter(e => e.teamId === 'team-1')).toHaveLength(5);
  expect(log.filter(e => e.teamId === 'team-2')).toHaveLength(2);
  await expect(page.getByTestId('exercises-team-1')).toContainText('Rockets ·');
  await expect(page.getByTestId('exercises-team-2')).toContainText('Comets ·');
  await page.screenshot({ path: 'test-results/slb-results.png', fullPage: true });
  const history = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), historyKey);
  expect(history.sessions).toHaveLength(1);
  expect(history.sessions[0]).toMatchObject({ gameType: 'state-lingo-bingo', mode: 'team', teams: [{ name: 'Rockets' }, { name: 'Comets' }] });
  expect(history.sessions[0]).not.toHaveProperty('grade');
  expect(history.sessions[0].activities.map((a: any) => [a.teamId, a.label])).toEqual(log.map(e => [e.teamId, e.label]));
  expect(history.sessions[0].responses.map((r: any) => [r.teamId, r.correct, r.pointsAwarded])).toEqual([
    ['team-1', false, 0], ['team-1', true, 1], ['team-1', true, 1], ['team-1', true, 1], ['team-1', true, 6], ['team-2', false, 0], ['team-2', true, 1]]);
  // A finished game is no longer offered as Continue, and it shows in shared Session History.
  await page.getByRole('button', { name: 'Back to Games' }).click();
  await expect(page.getByRole('button', { name: /STATE LINGO BINGO/ })).toContainText('PLAY');
  await page.goto('/games/four-corners');
  await page.getByRole('button', { name: 'Session History' }).click();
  await expect(page.locator('.assessment-history-list button')).toContainText(['State Lingo Bingo']);
  await expect(page.locator('.assessment-history-list button')).not.toContainText(['Grade']);
  await page.locator('.assessment-history-list button').first().click();
  await page.getByRole('button', { name: 'Team Performance' }).click();
  await expect(page.getByTestId('activities-team-1')).toContainText(/^Exercises: .+/);
  // New Game clears the active save and keeps the settings.
  await page.goto('/games/state-lingo-bingo');
  await page.getByRole('button', { name: 'New Game' }).click();
  await expect(page.getByLabel('Name for Team 1')).toHaveValue('Rockets');
  expect((await saved(page)).screen).toBe('setup');
});

test('Board layout for every team count from 2 to 10 at 1920×1080, 1536×864 and 1280×720', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (let count = 2; count <= 10; count++) {
      await inject(page, { teamCount: count, size: 5 }, true, count % 2 === 0);
      await fits(page);
      const boxes = await page.locator('.slb-team').evaluateAll(n => n.map(e => e.getBoundingClientRect().toJSON()));
      const [cols, rows] = boardLayout(count);
      const tops = [...new Set(boxes.map(b => Math.round(b.top)))];
      expect(tops, `${count} teams at ${width}`).toHaveLength(rows);
      expect(boxes.filter(b => Math.round(b.top) === tops[0])).toHaveLength(cols);
      // Equal sections, and a short last row is centered.
      expect(Math.max(...boxes.map(b => b.width)) - Math.min(...boxes.map(b => b.width))).toBeLessThan(2);
      const board = await page.locator('.slb-board').evaluate(e => e.getBoundingClientRect().toJSON());
      const last = boxes.filter(b => Math.round(b.top) === tops.at(-1));
      expect(Math.abs((last[0].left - board.left) - (board.right - last.at(-1)!.right))).toBeLessThan(2);
      if ([2, 5, 10].includes(count)) await page.screenshot({ path: `test-results/slb-layout-${count}-${width}.png` });
    }
  }
  // 4×4 cards for 3rd grade at the smallest size.
  await inject(page, { size: 4, teamCount: 10 }, true, true);
  await fits(page);
});

test('Every state name fits its square at one size per card in the bundled board font, with a compact empty target bar', async ({ page }) => {
  test.setTimeout(120_000);
  const start = Date.now() - 60_000;
  const codes = [...states].sort((a, b) => b.name.length - a.name.length).map(x => x.code);
  // 10 teams on the 4×4 default and on 5×5, rebuilt so all 50 states appear (the longest names on team 1).
  for (const size of [4, 5] as const) {
    let s = beginGame({ ...freshSettings(), teamCount: 10, size }, 'all-states', new Date(start).toISOString(), seeded())!;
    const per = size === 5 ? 24 : 16;
    s.teams!.forEach((t, ti) => { let n = 0; s.cards![t.id] = s.cards![t.id].map(c => c === null ? null : codes[(ti * per + n++) % 50]); });
    s = setTarget(s, 'team-1', s.cards!['team-1'][0]!, new Date(start + 1000).toISOString());
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto('/games');
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(s)]);
      await page.goto('/games/state-lingo-bingo');
      await expect(page.locator('.slb-card[style*="--card-font"]')).toHaveCount(10);
      expect(await page.evaluate(() => document.fonts.check("700 16px 'Barlow Condensed'"))).toBe(true);
      await fits(page);
      const cards = await page.locator('.slb-card').evaluateAll(cards => cards.map(card => {
        const names = [...card.querySelectorAll<HTMLElement>('.slb-square:not(.slb-free) .slb-name')];
        return { base: parseFloat((card as HTMLElement).style.getPropertyValue('--card-font')),
          family: getComputedStyle(names[0]).fontFamily, sizes: names.map(n => parseFloat(getComputedStyle(n).fontSize)) };
      }));
      for (const card of cards) {
        expect(card.family.startsWith('"Barlow Condensed"')).toBe(true);
        expect(card.base).toBeGreaterThanOrEqual(height / 100 - 0.01);
        // Every name on a card is exactly the card's size.
        for (const n of card.sizes) expect(n).toBeCloseTo(card.base, 1);
        expect(card.sizes).toHaveLength(per);
      }
      expect(await page.getByTestId('target-team-1').locator('.slb-name').evaluate(e => getComputedStyle(e).fontFamily)).toMatch(/^"Barlow Condensed"/);
      const [empty, set] = await Promise.all(['target-team-2', 'target-team-1'].map(id => page.getByTestId(id).evaluate(e => e.getBoundingClientRect().height)));
      expect(empty).toBeLessThan(set / 2);
      if (width === 1920) await page.screenshot({ path: `test-results/slb-all-states-${size}x${size}-1920.png` });
    }
  }
  // No font is fetched from anywhere but this app.
  const fonts: string[] = [];
  page.on('request', r => { if (r.resourceType() === 'font') fonts.push(r.url()); });
  await page.reload();
  await expect(page.locator('.slb-card[style*="--card-font"]')).toHaveCount(10);
  expect(fonts.every(u => new URL(u).origin === new URL(page.url()).origin)).toBe(true);
});

/** Records every in-card cue as it appears and disappears, so short (1 s) cues are checked even on a busy machine. */
async function watchCues(page: Page) {
  await page.evaluate(() => {
    const log: Record<string, unknown>[] = []; (window as any).__cues = log;
    const seen = new Map<Element, Record<string, unknown>>();
    const scan = () => {
      for (const el of document.querySelectorAll('.slb-flash, .slb-target-cue')) if (!seen.has(el)) {
        const card = el.closest('.slb-team')!, f = el.getBoundingClientRect(), c = card.getBoundingClientRect(), cs = getComputedStyle(el);
        const entry = { team: card.getAttribute('data-testid'), kind: el.classList.contains('slb-flash') ? 'flash' : 'target', text: el.textContent, inside: f.left >= c.left - .5 && f.right <= c.right + .5 && f.top >= c.top - .5 && f.bottom <= c.bottom + .5,
          pointer: cs.pointerEvents, animation: cs.animationName, added: performance.now(), removed: 0 };
        seen.set(el, entry); log.push(entry);
      }
      for (const [el, entry] of seen) if (!el.isConnected || !(el.classList.contains('slb-flash') || el.classList.contains('slb-target-cue'))) { if (!entry.removed) entry.removed = performance.now(); }
    };
    new MutationObserver(scan).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  return async () => page.evaluate(() => (window as any).__cues as { team: string; kind: string; text: string; inside: boolean; pointer: string; animation: string; added: number; removed: number }[]);
}

test('Feedback stays inside each team’s card, lasts about a second, never blocks other teams, and is still under reduced motion', async ({ page }) => {
  for (const motion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion: motion });
    const s = await inject(page, { teamCount: 8, size: 4 }, false);
    const cues = await watchCues(page);
    // Eight teams pick their states one right after another; each card flashes on its own, nothing covers the board.
    for (let t = 1; t <= 8; t++) await page.getByRole('button', { name: new RegExp(`^Team ${t}: ${squareName(s, `team-${t}`, 0)}`) }).click();
    await expect(page.locator('.slb-popup, [data-testid=target-popup]')).toHaveCount(0);
    for (let t = 1; t <= 8; t++) await expect(page.getByTestId(`target-team-${t}`)).toContainText(squareName(s, `team-${t}`, 0));
    // Correct for team 1, and team 2 types at the same time.
    await page.getByRole('button', { name: /^Team 1 / }).first().click();
    await page.getByRole('button', { name: '✓ Correct capital' }).click();
    await page.getByRole('button', { name: 'A: Team 2', exact: true }).click();
    await expect(page.getByTestId('answer-team-2')).toHaveText('A');
    // Everything has ended by itself.
    await expect(page.locator('.slb-flash, .slb-target-cue')).toHaveCount(0, { timeout: 5000 });
    const log = await cues();
    const targets = log.filter(c => c.kind === 'target'), correct = log.find(c => c.kind === 'flash' && c.team === 'card-team-1');
    expect(new Set(targets.map(c => c.team)).size, motion).toBe(8);
    expect(correct?.text).toBe('✓ Correct');
    for (const c of log) {
      expect(c.inside, `${c.team} ${c.kind} inside its card`).toBe(true);
      expect(c.animation === 'none', `${c.kind} animation (${motion})`).toBe(motion === 'reduce');
      // (Team 1's target flash is replaced early by its "✓ Correct", as it should be.)
      if (!(c.team === 'card-team-1' && c.kind === 'target')) expect(c.removed - c.added, `${c.team} ${c.kind} lasts about a second`).toBeGreaterThan(800);
    }
    expect(correct!.pointer).toBe('none');
  }
});

test('The BINGO! flash never leaves its card at any point of its animation, for 2 to 10 teams at every board size', async ({ page }) => {
  test.setTimeout(180_000);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (let count = 2; count <= 10; count++) {
      await inject(page, { teamCount: count, size: 4 }, true, false, 3); // one square away from a bingo
      await page.getByRole('button', { name: /^Team 1 / }).first().click();
      await page.getByRole('button', { name: '✓ Correct capital' }).click();
      await expect(page.locator('[data-testid=card-team-1] .slb-flash')).toHaveText('BINGO!');
      // Step through the animation instead of sampling it in real time, so a brief overshoot cannot be missed.
      const spills = await page.locator('[data-testid=card-team-1]').evaluate(card => {
        const flash = card.querySelector('.slb-flash')!, [animation] = flash.getAnimations(), out: string[] = [];
        if (!animation) return ['no animation'];
        animation.pause();
        const end = Number(animation.effect!.getComputedTiming().endTime);
        for (let i = 0; i < 100; i++) {
          animation.currentTime = end * i / 100;
          const f = flash.getBoundingClientRect(), c = card.getBoundingClientRect();
          if (f.left < c.left - .5 || f.right > c.right + .5 || f.top < c.top - .5 || f.bottom > c.bottom + .5 || card.scrollWidth > card.clientWidth + 1 || card.scrollHeight > card.clientHeight + 1) out.push(`${i}%`);
        }
        return out;
      });
      expect(spills, `${count} teams at ${width}×${height}`).toEqual([]);
    }
  }
});

test('Map-only modes hide names on the board but keep them for screen readers and the teacher', async ({ page }) => {
  for (const mode of ['outline', 'location'] as const) {
    const s = await inject(page, { teamCount: 3, size: 5, squareMode: mode }, false);
    await expect(page.locator('.slb-square .slb-name')).toHaveCount(3); // only the FREE centers
    await expect(page.locator(mode === 'location' ? '.slb-square svg.slb-location' : '.slb-square svg.slb-solo')).toHaveCount(72);
    const name = squareName(s, 'team-1', 0);
    await page.getByRole('button', { name: /Team 1/ }).first().click();
    await page.getByRole('button', { name: new RegExp(`^Team 1: ${name}`) }).click();
    await expect(page.locator('.slb-controls')).toContainText('Target: shown on card');
    await expect(page.locator('.slb-board')).not.toContainText(name);
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(page.locator('.slb-controls')).toContainText(`Target: ${name} · Capital: ${stateByCode.get(s.cards!['team-1'][0]!)!.capital}`);
    await page.screenshot({ path: `test-results/slb-map-${mode}.png` });
  }
});

test('Phones can scroll, but every control stays reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const s = await inject(page, { teamCount: 8 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const name = squareName(s, 'team-8', 0);
  await page.getByRole('button', { name: /Team 8/ }).first().click();
  await page.getByRole('button', { name: new RegExp(`^Team 8: ${name}`) }).click();
  const controls = page.getByRole('region', { name: 'Teacher controls' });
  await expect(controls).toBeInViewport();
  await page.getByRole('button', { name: '✓ Correct capital' }).click();
  await expect(page.getByTestId('points-team-8')).toHaveText('1');
  for (const label of ['Undo', 'Assessment', 'End Game', 'Home', 'Full Screen']) await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/slb-phone.png', fullPage: true });
});

test('An unreadable save is left untouched until the teacher discards it', async ({ page }) => {
  await page.goto('/games');
  await page.evaluate(k => localStorage.setItem(k, '{"version":1,"screen":"play"'), key);
  await page.goto('/games/state-lingo-bingo');
  await expect(page.getByRole('alert')).toContainText('could not be read. It was left untouched');
  await expect(page.getByRole('button', { name: /Start Game/ })).toBeDisabled();
  await page.getByLabel('Number of teams').selectOption('4');
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe('{"version":1,"screen":"play"');
  await page.goto('/games');
  await expect(page.getByRole('button', { name: /STATE LINGO BINGO/ })).toContainText('PLAY');
  await page.goto('/games/state-lingo-bingo');
  await page.getByRole('button', { name: 'Discard saved game' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Start Game/ })).toBeEnabled();
  expect((await saved(page)).screen).toBe('setup');
});

test('Games hub shows all six games without scrolling at each screen size', async ({ page }) => {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto('/games');
    await expect(page.locator('.game-card.live')).toHaveCount(6);
    expect(await page.locator('.game-card.live').evaluateAll(cards => cards.every(card => {
      const b = card.getBoundingClientRect();
      return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && card.scrollHeight <= card.clientHeight + 1;
    }))).toBe(true);
    if (width === 1920) await page.screenshot({ path: 'test-results/slb-hub-1920.png' });
  }
});

test('Exercise lock: dimmed squares cannot be tapped, Re-roll changes the exercise, Done unlocks; no roll animation under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const s = await inject(page, { teamCount: 4, size: 5 }, false, true);
  const text = page.getByTestId('exercise-team-3').locator('.slb-exercise-text');
  expect(await text.evaluate(e => getComputedStyle(e).animationName)).toBe('none');
  const square = page.getByRole('button', { name: new RegExp(`^Team 3: ${squareName(s, 'team-3', 0)}`) });
  await expect(square).toBeDisabled();
  expect(Number(await square.evaluate(e => getComputedStyle(e).opacity))).toBeLessThan(0.5);
  const doneButton = page.getByRole('button', { name: '✓ Done: Team 3' });
  expect((await doneButton.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const before = (await saved(page)).exercises!['team-3'];
  await page.getByRole('button', { name: '↻ Re-roll: Team 3' }).click();
  const after = (await saved(page)).exercises!['team-3'];
  expect(after.exercise).not.toBe(before.exercise);
  expect(after.done).toBe(false);
  await expect(text).toContainText(s.settings.fitness[after.exercise]);
  await doneButton.click();
  await expect(page.getByTestId('exercise-team-3')).toHaveCount(0);
  await expect(square).toBeEnabled();
  await expect(page.getByTestId('exercise-team-2')).toBeVisible(); // other teams stay locked
  // One tap on an unlocked card picks the state for that team.
  await square.click();
  await expect(page.getByTestId('target-team-3')).toContainText(squareName(s, 'team-3', 0));
  await fits(page);
});

/** Two teams whose cards hold Minnesota (Rockets) and Florida (Comets) in the top-left square. */
async function capitalsGame(page: Page) {
  const start = Date.now() - 60_000, at = (n: number) => new Date(start + n * 1000).toISOString();
  let s = beginGame({ ...freshSettings(), teamCount: 2, size: 5, names: ['Rockets', 'Comets', ...Array(8).fill('')] }, 'typed', at(0), seeded())!;
  s = { ...s, cards: { 'team-1': ['MN', ...s.cards!['team-1'].filter(c => c !== 'MN').slice(1)], 'team-2': ['FL', ...s.cards!['team-2'].filter(c => c !== 'FL').slice(1)] } };
  s = { ...s, cards: Object.fromEntries(Object.entries(s.cards!).map(([k, c]) => [k, c.length === 25 ? c : [...c, ...states.map(x => x.code).filter(x => !c.includes(x))].slice(0, 25)])) };
  s.cards!['team-1'][12] = null; s.cards!['team-2'][12] = null;
  await page.goto('/games');
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(s)]);
  await page.goto('/games/state-lingo-bingo');
  return s;
}

test('Teacher override box: Enter checks leniently, marks like ✓/✗, only “Not quite” after a wrong, and records the teacher entered it', async ({ page }) => {
  await capitalsGame(page);
  const box = (team: string) => page.getByLabel(`Capital ${team} said`);
  await expect(box('Rockets')).toHaveCount(0); // no box until a state is picked
  await page.getByRole('button', { name: /^Rockets: Minnesota/ }).click();
  // The teacher's box is in the bottom bar, never on the board, and never opens the touch keyboard.
  await expect(page.locator('.slb-board input')).toHaveCount(0);
  await expect(box('Rockets')).toHaveAttribute('inputmode', 'none');
  await expect(box('Rockets')).not.toBeFocused();
  expect((await box('Rockets').boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await box('Rockets').fill('  st. PAUL ');
  await box('Rockets').press('Enter');
  await expect(page.getByTestId('points-team-1')).toHaveText('1');
  await expect(page.getByTestId('exercise-team-1')).toBeVisible(); // new exercise, card relocked
  await expect(box('Rockets')).toHaveCount(0);
  // A different capital is wrong; only "✗ Not quite" shows, never the capital.
  await page.getByRole('button', { name: /^Comets: Florida/ }).click();
  await box('Comets').fill('Miami');
  await page.getByRole('button', { name: 'Check Comets’s capital' }).click();
  await expect(page.getByTestId('points-team-2')).toHaveText('0');
  await expect(page.getByTestId('reveal-team-2')).toHaveText('✗ Not quite');
  await expect(page.getByText('✗ Not quite for Comets. Same state, new exercise.')).toBeVisible();
  await expect(page.locator('.slb-app')).not.toContainText('Tallahassee');
  await expect(page.getByTestId('target-team-2')).toContainText('Florida');
  await done(page, 'Comets');
  await expect(page.getByTestId('reveal-team-2')).toHaveCount(0);
  await box('Comets').fill('Talahasee'); // two letters off: accepted
  await box('Comets').press('Enter');
  await expect(page.getByTestId('points-team-2')).toHaveText('1');
  // Empty Enter does nothing; the ✗ button still works.
  await done(page, 'Rockets');
  await page.getByRole('button', { name: /^Rockets: / }).filter({ hasNot: page.locator('.slb-marked') }).nth(1).click();
  await box('Rockets').press('Enter');
  await expect(page.getByTestId('points-team-1')).toHaveText('1');
  await page.getByRole('button', { name: '✗ Wrong tile' }).click();
  await expect(page.getByText('Wrong tile recorded for Rockets. Back to the pool!')).toBeVisible();
  await expect(page.getByTestId('reveal-team-1')).toHaveText('✗ Not quite');
  const second = (await saved(page)).events!.filter(e => e.kind === 'wrong' && e.teamId === 'team-1')[0].state;
  expect((await saved(page)).events!.filter(e => e.kind !== 'target').map(e => [e.teamId, e.kind, e.said, e.by])).toEqual([
    ['team-1', 'correct', 'st. PAUL', 'teacher'], ['team-2', 'wrong', 'Miami', 'teacher'], ['team-2', 'correct', 'Talahasee', 'teacher'], ['team-1', 'wrong', undefined, 'teacher']]);
  // Results and the shared Session Report list each answer, what was said, and who entered it.
  await page.getByRole('button', { name: 'End Game', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'End Game', exact: true }).click();
  await expect(page.getByTestId('answers-team-1').locator('li')).toHaveText(['Minnesota — said: st. PAUL ✓ · teacher', `${stateByCode.get(second)!.name} — ✗ · teacher`]);
  await expect(page.getByTestId('answers-team-2').locator('li')).toHaveText(['Florida — said: Miami ✗ · teacher', 'Florida — said: Talahasee ✓ · teacher']);
  await page.getByRole('button', { name: 'Session Report' }).click();
  await page.getByRole('button', { name: 'Team Performance' }).click();
  await expect(page.getByTestId('said-team-2').locator('li')).toHaveText(['Florida — said: Miami ✗ · teacher', 'Florida — said: Talahasee ✓ · teacher']);
});

test('Setup shows an answer-key link with a QR code; the game board does not', async ({ page }) => {
  await page.goto('/games');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/games/state-lingo-bingo');
  const link = page.getByTestId('answer-key-link');
  await expect(link).toContainText('Answer key on your phone');
  await expect(link).toHaveAttribute('href', '/games/state-lingo-bingo/answer-key');
  await expect(link.getByRole('img', { name: 'QR code for the answer key' })).toBeVisible();
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth), `setup fits at ${width}`).toBe(true);
  }
  await page.getByRole('button', { name: /Start Game/ }).click();
  await expect(page.locator('.slb-team').first()).toBeVisible();
  await expect(page.getByTestId('answer-key-link')).toHaveCount(0);
});

test('Answer key opens without sign-in at its own address', async ({ page }) => {
  await page.goto('/games/state-lingo-bingo/answer-key');
  await expect(page).toHaveURL(/\/games\/state-lingo-bingo\/answer-key$/);
  await expect(page.getByTestId('key-WY')).toContainText('Cheyenne');
});

/** Every team has picked a state and is typing (no exercises), so every card shows its keyboard. */
async function typingGame(page: Page, teamCount: number) {
  const start = Date.now() - 60_000, at = (n: number) => new Date(start + n * 1000).toISOString();
  let s = beginGame({ ...freshSettings(), teamCount }, 'typing', at(0), seeded())!;
  s.teams!.forEach((t, i) => { s = setTarget(s, t.id, s.cards![t.id].find(Boolean)!, at(1 + i)); });
  await page.goto('/games');
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(s)]);
  await page.goto('/games/state-lingo-bingo');
  await expect(page.locator('.slb-kbd')).toHaveCount(teamCount);
  return s;
}
/** Several fingers at once: one touch point per key, all down together, then all up (real multi-touch, not taps in turn). */
async function touchAll(cdp: CDPSession, points: { x: number; y: number }[]) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points.map((p, id) => ({ ...p, id })) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('Eight teams type on their own keyboards at the same moment; each answer stays separate and is checked as the team’s', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true, baseURL: 'http://127.0.0.1:5173' });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  const s = await typingGame(page, 8);
  const teams = s.teams!, capital = (t: number) => stateByCode.get(progressTarget(s, teams[t].id))!.capital;
  // Teams 1–6 type their own capital; teams 7 and 8 type each other's (a wrong answer).
  const answers = teams.map((_, t) => (t === 6 ? capital(7) : t === 7 ? capital(6) : capital(t)).toUpperCase());
  const center = async (label: string) => { const b = (await page.getByRole('button', { name: label, exact: true }).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const keyFor = (ch: string, team: string) => ch === ' ' ? `Space: ${team}` : `${ch}: ${team}`;
  const longest = Math.max(...answers.map(a => a.length));
  for (let i = 0; i < longest; i++) {
    const presses = await Promise.all(teams.flatMap((t, n) => answers[n][i] ? [center(keyFor(answers[n][i], t.name))] : []));
    await touchAll(cdp, presses);
    for (const [n, t] of teams.entries()) await expect(page.getByTestId(`answer-${t.id}`), `${t.name} after ${i + 1} presses`).toHaveText(answers[n].slice(0, i + 1).replace(/ $/, ' '));
  }
  // Nothing on the board ever took text focus (so no touch keyboard), and no text box exists there.
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT');
  await expect(page.locator('.slb-board input, .slb-board textarea, .slb-board [contenteditable]')).toHaveCount(0);
  // Backspace in two cards at once only shortens those two answers.
  await touchAll(cdp, [await center(`Backspace: ${teams[0].name}`), await center(`Backspace: ${teams[3].name}`)]);
  await expect(page.getByTestId(`answer-${teams[0].id}`)).toHaveText(answers[0].slice(0, -1));
  await expect(page.getByTestId(`answer-${teams[1].id}`)).toHaveText(answers[1]);
  await touchAll(cdp, [await center(keyFor(answers[0].at(-1)!, teams[0].name)), await center(keyFor(answers[3].at(-1)!, teams[3].name))]);
  // All eight press Submit together.
  await touchAll(cdp, await Promise.all(teams.map(t => center(`Submit: ${t.name}`))));
  for (let n = 0; n < 8; n++) await expect(page.getByTestId(`points-${teams[n].id}`)).toHaveText(n < 6 ? '1' : '0');
  for (const n of [6, 7]) await expect(page.getByTestId(`reveal-${teams[n].id}`)).toHaveText('✗ Not quite');
  for (const t of teams) await expect(page.getByTestId(`exercise-${t.id}`)).toBeVisible(); // everyone gets a new exercise
  await expect(page.locator('.slb-app')).not.toContainText(capital(6));
  const judged = (await saved(page)).events!.filter(e => e.kind !== 'target');
  expect(judged).toHaveLength(8);
  expect(judged.every(e => e.by === 'team')).toBe(true);
  expect(Object.fromEntries(judged.map(e => [e.teamId, [e.kind, e.said]]))).toEqual(Object.fromEntries(teams.map((t, n) => [t.id, [n < 6 ? 'correct' : 'wrong', answers[n]]])));
  await page.screenshot({ path: 'test-results/kbd-8-after-submit.png' });
  await context.close();
});

test('Card keyboards: QWERTY or A–Z by card size; keys at least 44px at 1920×1080 for 2–10 teams; nothing overflows anywhere', async ({ page }) => {
  test.setTimeout(240_000);
  const smallest: string[] = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (let count = 2; count <= 10; count++) {
      await typingGame(page, count);
      await page.waitForTimeout(100);
      const min = await page.locator('.slb-key').evaluateAll(keys => Math.min(...keys.map(k => { const b = k.getBoundingClientRect(); return Math.min(b.width, b.height); })));
      if (width === 1920) expect(min, `${count} teams at 1920`).toBeGreaterThanOrEqual(44);
      expect(min, `${count} teams at ${width}`).toBeGreaterThanOrEqual(26);
      smallest.push(`${width}:${count}=${Math.floor(min)}`);
      await fits(page);
    }
  }
  console.log('Smallest keys:', smallest.join(' '));
});

test('Answer bar: every long state name stays readable (at least the Change button’s size, at most two lines) at 2–10 teams and all three screens', async ({ page }) => {
  test.setTimeout(300_000);
  // The names called out from class use, plus every other state name of 10 or more letters.
  const named = ['Massachusetts', 'Pennsylvania', 'New Hampshire', 'North Carolina', 'South Carolina', 'Connecticut', 'West Virginia', 'Rhode Island'];
  const long = [...new Set([...named, ...states.map(x => x.name).filter(n => n.length >= 10)])];
  const code = (name: string) => states.find(x => x.name === name)!.code;
  const problems: string[] = [];
  let smallest = Infinity;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    for (let count = 2; count <= 10; count++) {
      for (let pass = 0; pass * count < long.length; pass++) {
        const start = Date.now() - 60_000, at = (n: number) => new Date(start + n * 1000).toISOString();
        let s = beginGame({ ...freshSettings(), teamCount: count, size: 5 }, 'long', at(0), seeded())!;
        const cards = { ...s.cards! };
        s.teams!.forEach((t, i) => {
          const want = code(long[(pass * count + i) % long.length]), card = [...cards[t.id]];
          if (!card.includes(want)) card[card.findIndex(Boolean)] = want;
          cards[t.id] = card;
        });
        s = { ...s, cards };
        s.teams!.forEach((t, i) => { s = setTarget(s, t.id, code(long[(pass * count + i) % long.length]), at(1 + i)); });
        await page.goto('/games');
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(s)]);
        await page.goto('/games/state-lingo-bingo');
        await expect(page.locator('.slb-kbd')).toHaveCount(count);
        await page.evaluate(() => document.fonts.ready);
        const bars = await page.locator('.slb-target:has(.slb-kbd-text)').evaluateAll(nodes => nodes.map(bar => {
          const name = bar.querySelector('.slb-target-face .slb-name') as HTMLElement, change = bar.querySelector('.slb-kbd-change') as HTMLElement;
          const box = bar.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(name);
          const lines = new Set([...range.getClientRects()].map(r => Math.round(r.top))).size;
          const clipped = [...range.getClientRects()].some(r => r.left < box.left - .5 || r.right > box.right + .5 || r.top < box.top - .5 || r.bottom > box.bottom + .5);
          return { text: name.textContent, size: parseFloat(getComputedStyle(name).fontSize), change: parseFloat(getComputedStyle(change).fontSize), lines, clipped };
        }));
        for (const b of bars) {
          smallest = Math.min(smallest, b.size);
          if (b.size < b.change || b.lines > 2 || b.clipped) problems.push(`${width} ${count} teams: ${b.text} ${b.size}px (Change ${b.change}px), ${b.lines} lines${b.clipped ? ', clipped' : ''}`);
        }
        await fits(page);
        if (width === 1920 && count === 8 && pass === 0) await page.screenshot({ path: 'test-results/long-names-8-1920.png' });
        if (width === 1280 && count === 10 && pass === 0) await page.screenshot({ path: 'test-results/long-names-10-1280.png' });
      }
    }
  }
  expect(problems).toEqual([]);
  console.log(`Long names checked: ${long.join(', ')}. Smallest name size: ${smallest}px.`);
});
