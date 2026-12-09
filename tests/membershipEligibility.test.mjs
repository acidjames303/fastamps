import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(path) {
  return readFileSync(join(root, path), 'utf8');
}

test('Installer schema includes membership lifecycle and deferred welcome bonus', () => {
  const schema = read('base44/entities/Installer.jsonc');
  assert.match(schema, /"membership_status"/);
  assert.match(schema, /pre_registered/);
  assert.match(schema, /"deferred"/);
  assert.match(schema, /notify_programme_availability/);
});

test('IncentiveProgramme entity exists as draft-capable controlled beta', () => {
  const schema = read('base44/entities/IncentiveProgramme.jsonc');
  assert.match(schema, /controlled_commercial_beta/);
  assert.match(schema, /held_pending_authorisation/);
  assert.match(schema, /"draft"/);
});

test('claim submitters enforce membership eligibility', () => {
  const v2 = read('base44/functions/submit-install-claim-v2/entry.ts');
  const v1 = read('base44/functions/submit-install-claim/entry.ts');
  assert.match(v2, /membership_status/);
  assert.match(v2, /status: 403/);
  assert.match(v2, /links-electrical-shrewsbury/);
  assert.match(v2, /heldPreRegistration/);
  assert.match(v2, /fail closed|Eligibility must fail closed/i);
  assert.match(v1, /membership_status/);
  assert.match(v1, /heldPreRegistration/);
});

test('deploy-preserve harness re-pushes schemas after publish', () => {
  const script = read('launch-readiness/simulation/src/deploy-preserve.mjs');
  assert.match(script, /schemas_after_publish|pushSchemas/);
  assert.match(script, /deploy-dist/);
  assert.match(script, /membership_status/);
  assert.match(script, /\/welcome/);
});

test('public gateway and pre-registration routes are wired', () => {
  const app = read('src/App.jsx');
  assert.match(app, /path="\/welcome"/);
  assert.match(app, /path="\/pre-register"/);
  assert.match(app, /path="\/invite\/:programmeCode"/);
  assert.match(app, /path="\/admin\/programmes"/);
});

test('wholesaler fallback directory includes Links Shrewsbury and nationwide examples', () => {
  const fallback = read('src/lib/wholesalerDirectoryFallback.js');
  assert.match(fallback, /Links Electrical/);
  assert.match(fallback, /CEF/);
  assert.match(fallback, /Edmundson Electrical/);
  assert.match(fallback, /YESSS Electrical/);
  assert.match(fallback, /Parr Electrical/);
  assert.match(fallback, /Huddersfield/);
});

test('both registration paths use directory-backed wholesaler search', () => {
  const preRegister = read('src/pages/PreRegister.jsx');
  const onboarding = read('src/components/OnboardingCard.jsx');
  const searchUi = read('src/components/WholesalerBranchSearch.jsx');
  const autocomplete = read('src/lib/wholesalerAutocomplete.js');
  const searchFn = read('base44/functions/search-wholesaler-branches/entry.ts');
  assert.match(preRegister, /WholesalerBranchSearch/);
  assert.match(preRegister, /Add another wholesaler/);
  assert.match(onboarding, /WholesalerBranchSearch/);
  assert.match(onboarding, /Add another wholesaler/);
  assert.match(searchUi, /bestPrefixCompletion/);
  assert.match(searchUi, /Exact branch/);
  assert.match(searchUi, /caseOnly/);
  assert.match(autocomplete, /bestPrefixCompletion/);
  assert.match(autocomplete, /properly capitalised/);
  assert.match(autocomplete, /townCandidatesFromDirectory/);
  assert.match(read('src/pages/PreRegister.jsx'), /InlinePredictInput/);
  assert.match(read('src/pages/PreRegister.jsx'), /loadTownCityCandidates/);
  assert.match(read('src/lib/ukPlaces.js'), /ukPlaces\.json/);
  assert.match(read('src/components/AuthTagline.jsx'), /fa-auth-tagline-indicator/);
  assert.match(read('src/pages/PreRegister.jsx'), /minChars=\{3\}/);
  assert.ok(JSON.parse(read('src/data/ukPlaces.json')).some((row) => row[0] === 'Bedford'));
  assert.match(searchFn, /autocomplete/);
  assert.match(searchFn, /Parr Electrical/);
  assert.match(searchFn, /Huddersfield/);
});

test('wholesaler prefix completion uses directory capitalisation', async () => {
  // Inline the pure helper so the test does not need the Vite @ alias.
  const source = read('src/lib/wholesalerAutocomplete.js');
  const helperStart = source.indexOf('function normaliseCompletionCandidates');
  const start = source.indexOf('export function bestPrefixCompletion');
  const end = source.indexOf('export function branchCandidatesForCompany');
  assert.ok(helperStart >= 0 && start > helperStart && end > start);
  // eslint-disable-next-line no-new-func
  const bestPrefixCompletion = new Function(
    `${source.slice(helperStart, end).replace('export function', 'function')}; return bestPrefixCompletion;`,
  )();
  assert.equal(bestPrefixCompletion('w', ['Wolverhampton']), 'Wolverhampton');
  assert.equal(bestPrefixCompletion('wolverhampton', ['Wolverhampton']), 'Wolverhampton');
  assert.equal(bestPrefixCompletion('ce', ['CEF']), 'CEF');
  assert.equal(bestPrefixCompletion('birmi', ['Birmingham']), 'Birmingham');
  assert.equal(bestPrefixCompletion('Wolverhampton', ['Wolverhampton']), null);
  // Finished place name must not extend into a longer sibling (Bedford → Bedford Park).
  assert.equal(bestPrefixCompletion('Bedford', [['Bedford', 2], ['Bedford Park', 4]]), null);
  assert.equal(bestPrefixCompletion('bedford', [['Bedford', 2], ['Bedford Park', 4]]), 'Bedford');
  assert.equal(bestPrefixCompletion('Bedfor', [['Bedford', 2], ['Bedford Park', 4]], { minChars: 3 }), 'Bedford');
  assert.equal(bestPrefixCompletion('be', [['Bedford', 2], ['Beck', 3]], { minChars: 3 }), null);
  assert.equal(bestPrefixCompletion('bed', [['Beck', 3], ['Bedford', 2]], { minChars: 3 }), 'Bedford');

  const townStart = source.indexOf('export function townCandidatesFromDirectory');
  assert.ok(townStart >= 0);
  // eslint-disable-next-line no-new-func
  const townCandidatesFromDirectory = new Function(
    `${source.slice(source.indexOf('function uniqueSorted'), source.indexOf('function fromFallback'))}
     const LOOKS_LIKE_COMPANY = /\\b(electrical|ltd|limited|supplies|wholesale|wholesaler)\\b/i;
     ${source.slice(townStart).replace('export function', 'function')};
     return townCandidatesFromDirectory;`,
  )();
  const towns = townCandidatesFromDirectory({
    branches: [
      { town: 'Shrewsbury', branch: 'Shrewsbury' },
      { town: '', branch: 'Parr Electrical' },
      { town: 'Birmingham', branch: 'Birmingham' },
    ],
  });
  assert.deepEqual(towns, ['Birmingham', 'Shrewsbury']);
  assert.equal(bestPrefixCompletion('shrews', towns), 'Shrewsbury');
});

test('installer documents and claim photos open in-app, not Base44 tabs', () => {
  const docs = read('src/components/InstallerDocumentsList.jsx');
  const viewer = read('src/components/InAppFileViewer.jsx');
  const installs = read('src/pages/AdminInstalls.jsx');
  assert.match(docs, /InAppFileViewerDialog/);
  assert.doesNotMatch(docs, /window\.open/);
  assert.doesNotMatch(docs, /ExternalLink/);
  assert.match(viewer, /createObjectURL/);
  assert.match(installs, /InAppMediaThumb/);
  assert.doesNotMatch(installs, /ExternalLink/);
});

test('two-installer pilot is the go-live path; Links stays gated', () => {
  const manage = read('base44/functions/manage-incentive-programme/entry.ts');
  const register = read('src/pages/Register.jsx');
  const admin = read('src/pages/AdminProgrammes.jsx');
  const doc = read('docs/ops/TWO_INSTALLER_PILOT.md');
  assert.match(manage, /ensure_direct_pilot/);
  assert.match(manage, /fastamps-direct-pilot/);
  assert.match(manage, /confirm_links_electrical/);
  assert.match(manage, /create_programme/);
  assert.match(manage, /Giftbit live payout is blocked/);
  assert.doesNotMatch(register, /invite \|\| "links-electrical-shrewsbury"/);
  assert.match(admin, /Two-installer pilot/);
  assert.match(admin, /ensure_direct_pilot/);
  assert.match(doc, /Not.*Links Electrical/);
  assert.match(doc, /manual voucher/);
});
