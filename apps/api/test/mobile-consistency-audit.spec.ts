import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const MOBILE_ROOT = path.join(REPO_ROOT, 'apps', 'mobile');

function walkFiles(
  dir: string,
  predicate: (filePath: string) => boolean,
  out: string[] = [],
): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, predicate, out);
    } else if (predicate(fullPath)) {
      out.push(fullPath);
    }
  }
  return out;
}

function isAllowedHexHost(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/');
  return (
    normalized.includes('/src/shared/theme/') ||
    normalized.includes('/src/features/map/mapboxStyle.ts') ||
    normalized.includes('/src/shared/assets/illustrations') ||
    normalized.includes('/src/shared/components/ExtrolyBrandMark.tsx') ||
    // Google brand mark colors are trademarked assets fixed by Google, not app design tokens.
    normalized.endsWith('/src/features/auth/components/GoogleMark.tsx')
  );
}

describe('TASK-045 & TASK-046 Monorepo Mobile Audit & Maestro Selector Integrity', () => {
  it('enforces zero non-theme hardcoded hexes, invalid muted text, QR codes, waitlist placeholders, or Google CDN URLs across all mobile screens', () => {
    const prodFiles = [
      ...walkFiles(path.join(MOBILE_ROOT, 'app'), (p) => /\.(ts|tsx)$/.test(p)),
      ...walkFiles(
        path.join(MOBILE_ROOT, 'src'),
        (p) => /\.(ts|tsx)$/.test(p) && !p.replace(/\\/g, '/').includes('/__tests__/'),
      ),
    ];

    expect(prodFiles.length).toBeGreaterThanOrEqual(150);

    const hardcodedHexViolations: string[] = [];
    const forbiddenPatternViolations: string[] = [];

    for (const filePath of prodFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split(/\r?\n/);

      lines.forEach((line, idx) => {
        const lineNum = idx + 1;
        if (!isAllowedHexHost(filePath) && !/^\s*\*/.test(line)) {
          const hexMatches = line.match(/#[0-9a-fA-F]{3,8}\b/g);
          if (hexMatches) {
            hardcodedHexViolations.push(
              `${path.relative(MOBILE_ROOT, filePath)}:${lineNum} (${hexMatches.join(',')})`,
            );
          }
        }
        if (/lh3\.googleusercontent\.com|waitlist_placeholder|#ext-/i.test(line)) {
          forbiddenPatternViolations.push(`${path.relative(MOBILE_ROOT, filePath)}:${lineNum}`);
        }
        if (
          /#747686/i.test(line) &&
          !filePath.replace(/\\/g, '/').endsWith('/src/shared/theme/tokens.ts')
        ) {
          forbiddenPatternViolations.push(
            `${path.relative(MOBILE_ROOT, filePath)}:${lineNum} (#747686)`,
          );
        }
      });
    }

    expect(hardcodedHexViolations).toEqual([]);
    expect(forbiddenPatternViolations).toEqual([]);
  });

  it('lazy-loads ExploreMapView inside explore.tsx with React.lazy + Suspense fallback', () => {
    const exploreSource = fs.readFileSync(
      path.join(MOBILE_ROOT, 'app', '(tabs)', 'explore.tsx'),
      'utf8',
    );
    expect(exploreSource).toContain('lazy(');
    expect(exploreSource).toContain('<Suspense');
    expect(exploreSource).toContain('mapActivated');
  });

  it('validates all 5 Maestro E2E flows target com.extroly.app and reference genuine mobile testIDs', () => {
    const maestroDir = path.join(MOBILE_ROOT, '.maestro');
    const expectedFlows = [
      '01_auth_onboarding.yaml',
      '02_discovery_map_join.yaml',
      '03_create_approve_cancel.yaml',
      '04_chat_retry_connections.yaml',
      '05_safety_block_delete.yaml',
    ];

    expect(fs.existsSync(path.join(maestroDir, 'README.md'))).toBe(true);

    const mobileSourceCorpus = [
      ...walkFiles(path.join(MOBILE_ROOT, 'app'), (p) => /\.(ts|tsx)$/.test(p)),
      ...walkFiles(path.join(MOBILE_ROOT, 'src'), (p) => /\.(ts|tsx)$/.test(p)),
    ]
      .map((p) => fs.readFileSync(p, 'utf8'))
      .join('\n');

    for (const fileName of expectedFlows) {
      const flowPath = path.join(maestroDir, fileName);
      expect(fs.existsSync(flowPath)).toBe(true);
      const yaml = fs.readFileSync(flowPath, 'utf8');
      expect(yaml).toMatch(/^appId:\s*com\.extroly\.app/m);
      expect(yaml).not.toContain('host.exp.Exponent');

      const idMatches = [...yaml.matchAll(/^\s*id:\s*"([^"]+)"/gm)].map((m) => m[1] ?? '');
      expect(idMatches.length).toBeGreaterThan(0);

      for (const selectorId of idMatches) {
        let found = mobileSourceCorpus.includes(selectorId);
        if (!found && selectorId === 'otp-input-field') {
          found =
            mobileSourceCorpus.includes("testID = 'otp-input'") &&
            mobileSourceCorpus.includes('`${testID}-field`');
        } else if (!found && selectorId.startsWith('tab-')) {
          found = mobileSourceCorpus.includes('`tab-${tab.key}`');
        } else if (!found && selectorId.startsWith('interest-')) {
          found = mobileSourceCorpus.includes('`interest-${interest.slug}`');
        } else if (!found && selectorId.startsWith('onboarding-radius-')) {
          found = mobileSourceCorpus.includes('`onboarding-radius-${option}`');
        } else if (!found && /^onboarding-step-\d+-continue$/.test(selectorId)) {
          found = mobileSourceCorpus.includes('`onboarding-step-${step}-continue`');
        } else if (!found && selectorId.startsWith('cancel-reason-')) {
          found = mobileSourceCorpus.includes('`cancel-reason-${option.value.toLowerCase()}`');
        } else if (!found && selectorId.startsWith('thread-')) {
          found = mobileSourceCorpus.includes('`thread-${conversation.conversationId}`');
        } else if (!found && selectorId.startsWith('explore-sort-')) {
          found = mobileSourceCorpus.includes('`explore-sort-${option.value}`');
        }
        expect({ fileName, selectorId, found }).toEqual({ fileName, selectorId, found: true });
      }
    }
  });
});
