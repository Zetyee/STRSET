import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('Global Border & UI Refinement — Premium Athletic Outlined UI', () => {
  it('defines centralized Light and Dark border tokens and interactive control states in src/index.css', () => {
    const css = read('src/index.css');
    for (const token of [
      '--ss-border-subtle',
      '--ss-border-primary',
      '--ss-border-strong',
      '--ss-border-accent',
      '--ss-border-input',
      '--ss-border-input-focus',
      '--ss-border-danger',
      '--ss-divider',
      '--ss-ring-focus',
    ]) {
      assert.ok(css.includes(token), `Missing design token ${token}`);
    }
    assert.ok(css.includes('html.dark {'), 'Must define dark mode token overrides');
    assert.ok(css.includes('.ss-card-primary'), 'Must provide reusable primary card token class');
    assert.ok(css.includes('.ss-card-secondary'), 'Must provide reusable secondary card token class');
    assert.ok(css.includes('.ss-card-accent'), 'Must provide reusable accent card token class');
    assert.ok(css.includes(':focus-visible'), 'Must define clear focus-visible outline state');
    assert.ok(css.includes(':disabled'), 'Must define clear disabled state');
    assert.ok(css.includes('aria-invalid="true"'), 'Must define clear error outline state');
  });

  it('anchors Header, Bottom Navigation, and Footer with crisp theme-aware dividers', () => {
    const navbar = read('src/components/Navbar.tsx');
    assert.ok(navbar.includes('border-b border-[#C8D3E2] dark:border-[#2B436B]'));

    const bottomNav = read('src/components/BottomNavBar.tsx');
    assert.ok(bottomNav.includes('border-t border-[#C8D3E2] dark:border-[#2B436B]'));
    assert.ok(bottomNav.includes('border-[#93C5FD]/85 dark:border-[#3B82F6]/50'));

    const footer = read('src/components/Footer.tsx');
    assert.ok(footer.includes('border-t border-[#C8D3E2] dark:border-[#2B436B]'));
  });

  it('applies sporty blue accent outline on Today hero workout card and active exercise card', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    assert.ok(dashboard.includes('border border-[#2563EB]/35 dark:border-[#3B82F6]/45'));
    assert.ok(
      dashboard.includes('ss-card-primary rounded-2xl bg-white dark:bg-[#111D35]'),
      'Today Welcome Card must use ss-card-primary design token and elevated theme surface'
    );
    assert.ok(
      dashboard.includes('border-[#D8B454]/65 dark:border-[#F5C451]/35'),
      'Premium status inside Welcome Card must retain gold accent outline'
    );

    const player = read('src/components/WorkoutPlayerModal.tsx');
    assert.ok(player.includes('border border-[#2563EB]/30 dark:border-[#3B82F6]/45'));
  });

  it('keeps zero legacy washed-out border-[#E4E8EF] tokens in components and preserves Montserrat + Inter', () => {
    const dir = path.resolve(process.cwd(), 'src/components');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.tsx'));
    const offenders = files.filter((f) =>
      fs.readFileSync(path.join(dir, f), 'utf8').includes('border-[#E4E8EF]')
    );
    assert.deepEqual(offenders, [], `Found legacy border-[#E4E8EF] in: ${offenders.join(', ')}`);

    const css = read('src/index.css');
    assert.ok(css.includes("--font-display: 'Montserrat'"));
    assert.ok(css.includes("--font-sans: 'Inter'"));
  });
});
