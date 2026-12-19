import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

describe('StartSehat Athletic Typography System — Montserrat + Inter', () => {
  it('loads Montserrat (700/800 + 800 Italic) and Inter in index.html without obsolete fonts', () => {
    const html = read('index.html');
    assert.ok(html.includes('family=Inter:'), 'index.html must load Inter font family');
    assert.ok(
      html.includes('family=Montserrat:ital,wght@0,700;0,800;1,800'),
      'index.html must load Montserrat 700, 800, and 800 Italic'
    );
    assert.ok(!html.includes('Plus+Jakarta+Sans'), 'Obsolete Plus Jakarta Sans must be removed');
    assert.ok(!html.includes('Teko'), 'Obsolete Teko font must be removed');
    assert.ok(!html.includes('Barlow+Condensed'), 'Barlow Condensed replaced by Montserrat');
    assert.ok(html.includes('font-sans'), 'body should apply Inter font-sans');
  });

  it('defines Montserrat + Inter @theme tokens, italic uppercase h1, upright display h2-h4, and Inter body/UI rules', () => {
    const css = read('src/index.css');
    assert.ok(
      css.includes("--font-display: 'Montserrat'"),
      'Must map --font-display token to Montserrat'
    );
    assert.ok(
      css.includes("--font-sans: 'Inter'"),
      'Must map --font-sans token to Inter'
    );
    assert.ok(
      css.includes('font-family: var(--font-sans);'),
      'Body, paragraphs, labels, nav, forms, and buttons must use Inter'
    );
    assert.ok(
      css.includes('font-style: normal;'),
      'Body text must stay upright (not all italic)'
    );
    assert.ok(
      css.includes('h1 {') &&
        css.includes('font-weight: 800;') &&
        css.includes('font-style: italic;') &&
        css.includes('text-transform: uppercase;'),
      'Primary h1 headings must use Montserrat ExtraBold Italic uppercase'
    );
    assert.ok(
      css.includes('h2, h3, h4, .font-display, .font-stat'),
      'Section headings and large stats must use Montserrat display stack'
    );
    assert.ok(
      css.includes('html.dark h1') && css.includes('html.dark .font-display'),
      'Dark mode should include optical tracking compensation'
    );
    assert.ok(
      !css.includes('TROVEN') && !css.includes('Barlow Condensed') && !css.includes('Plus Jakarta Sans'),
      'Previous font references must not remain in src/index.css'
    );
  });

  it('applies Montserrat ExtraBold Italic uppercase to brand wordmarks and primary page headings', () => {
    const navbar = read('src/components/Navbar.tsx');
    assert.ok(navbar.includes('font-display font-extrabold italic uppercase'));

    const footer = read('src/components/Footer.tsx');
    assert.ok(footer.includes('font-display font-extrabold italic uppercase'));

    const pages = [
      'src/components/Dashboard.tsx',
      'src/components/ProgressOverviewView.tsx',
      'src/components/WinRateView.tsx',
      'src/components/ProfileCapabilitiesView.tsx',
      'src/components/PlanSelectionScreen.tsx',
      'src/components/CompleteProfileView.tsx',
      'src/components/ProfileLoadErrorView.tsx',
      'src/components/ErrorBoundary.tsx',
    ];
    for (const file of pages) {
      const src = read(file);
      assert.ok(
        src.includes('font-extrabold italic uppercase'),
        `${file} primary h1 must apply font-extrabold italic uppercase`
      );
    }

    const landing = read('src/components/LandingPage.tsx');
    assert.ok(landing.includes('font-sport') && landing.includes('font-extrabold italic'));
  });

  it('applies upright Montserrat Bold/ExtraBold to workout names/stats and keeps micro-labels on Inter', () => {
    const dashboard = read('src/components/Dashboard.tsx');
    assert.ok(dashboard.includes('font-extrabold uppercase tracking-tight font-display'));
    assert.ok(dashboard.includes('text-2xl font-bold font-display'));

    const weekly = read('src/components/WeeklyScheduleSection.tsx');
    assert.ok(weekly.includes('font-extrabold uppercase tracking-tight font-display'));
    assert.ok(weekly.includes('font-bold font-display'));

    const workout = read('src/components/WorkoutPlayerModal.tsx');
    assert.ok(workout.includes('font-extrabold uppercase font-display'));

    const progress = read('src/components/ProgressOverviewView.tsx');
    assert.ok(progress.includes('text-4xl sm:text-5xl font-bold font-display'));

    const meal = read('src/components/MealTrackerModal.tsx');
    assert.ok(meal.includes('text-xl font-black font-display'));
    assert.ok(!meal.includes('uppercase tracking-wider text-[#B8820D] dark:text-[#F5C451] inline-flex items-center gap-1.5 font-sport'));

    const premium = read('src/components/PremiumUpgradeModal.tsx');
    assert.ok(premium.includes('text-xl font-black font-display'));
    assert.ok(premium.includes('text-2xl sm:text-3xl font-black font-display'));
    assert.ok(!premium.includes('uppercase font-sport'));
  });
});
