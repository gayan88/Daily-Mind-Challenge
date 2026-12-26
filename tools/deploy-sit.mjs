// Deploy the `sit` branch to the SIT test site (Firebase project playdailymindchallenge-sit).
//
//   node tools/deploy-sit.mjs            hosting + Firestore rules + indexes
//   node tools/deploy-sit.mjs hosting    hosting only
//
// Safety checks before anything is sent:
//   - the checked-out branch is `sit` and has no uncommitted changes;
//   - src/js/api/firebase-config.js has the SIT switch (otherwise the SIT pages would talk to the
//     LIVE database).
// Every SIT page is served with "X-Robots-Tag: noindex, nofollow" so search engines skip it. That
// header is added to a temporary copy of firebase.json, so firebase.json stays the live config.
// See "Branches and release flow" in docs/deployment-and-release-document.md.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = 'playdailymindchallenge-sit';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const fail = (msg) => { console.error(`Not deployed: ${msg}`); process.exit(1); };

const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
if (branch !== 'sit') fail(`the checked-out branch is "${branch}", not "sit".`);
if (git('status', '--porcelain')) fail('there are uncommitted changes. Commit or stash them first.');

const config = readFileSync(join(root, 'src/js/api/firebase-config.js'), 'utf8');
if (!config.includes(`projectId: '${PROJECT}'`) || !config.includes('IS_SIT')) {
    fail('src/js/api/firebase-config.js has no SIT switch, so the SIT site would use the live database.');
}

const what = process.argv[2] === 'hosting' ? 'hosting' : 'hosting,firestore';
const firebaseJson = JSON.parse(readFileSync(join(root, 'firebase.json'), 'utf8'));
firebaseJson.hosting.headers = [
    ...(firebaseJson.hosting.headers || []),
    { source: '**', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
];
const tmpConfig = join(root, '.firebase-sit.json'); // dot-file: ignored by hosting and by git
writeFileSync(tmpConfig, JSON.stringify(firebaseJson, null, 2));

try {
    console.log(`Deploying ${what} from branch sit (${git('rev-parse', '--short', 'HEAD')}) to ${PROJECT}...`);
    execFileSync('firebase', ['deploy', '--only', what, '--project', PROJECT, '--config', tmpConfig], {
        cwd: root,
        stdio: 'inherit',
    });
    console.log(`\nSIT site: https://${PROJECT}.web.app`);
} finally {
    rmSync(tmpConfig, { force: true });
}
