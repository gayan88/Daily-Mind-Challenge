// Security-rules test for "Today's picture" (home page revamp, session HR-01): `myGames` on guests
// and members, `dailyPictures` (no future pictures) and `playerPictures` (own collection only).
// Plain fetch against the local emulators; no npm packages. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth \
//     --project playdailymindchallenge "node tools/home-pictures-rules-test.mjs"
const PROJECT = 'playdailymindchallenge';
const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const FS = `http://127.0.0.1:8080/v1/${ROOT}`;
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test';
const run = Date.now();

let failures = 0;
function check(cond, msg) {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
}

function enc(v) {
    if (v === null) return { nullValue: null };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return { integerValue: String(v) };
    if (typeof v === 'string') return { stringValue: v };
    if (v instanceof Date) return { timestampValue: v.toISOString() };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    return { mapValue: { fields: encFields(v) } };
}
const encFields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
const headers = (token) => ({ 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) });

// Every call returns 'ok', 'denied' or 'missing'; anything else is a broken test, so it throws.
async function outcome(res) {
    if (res.ok) return 'ok';
    if (res.status === 403) return 'denied';
    if (res.status === 404) return 'missing';
    throw new Error(`unexpected ${res.status}: ${await res.text()}`);
}
const NOW = Symbol('server time');

/** kind: 'create' (must not exist), 'update' (must exist, only the given fields), 'set' (either). */
async function write(token, path, data, kind = 'set') {
    const stamps = Object.keys(data).filter((k) => data[k] === NOW);
    const plain = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== NOW));
    const w = { update: { name: `${ROOT}/${path}`, fields: encFields(plain) } };
    if (stamps.length) w.updateTransforms = stamps.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }));
    if (kind === 'create') w.currentDocument = { exists: false };
    if (kind === 'update') {
        w.currentDocument = { exists: true };
        w.updateMask = { fieldPaths: Object.keys(plain) };
    }
    return outcome(await fetch(`${FS}:commit`, { method: 'POST', headers: headers(token), body: JSON.stringify({ writes: [w] }) }));
}
const read = async (token, path) => outcome(await fetch(`${FS}/${path}`, { headers: headers(token) }));
const remove = async (token, path) => outcome(await fetch(`${FS}/${path}`, { method: 'DELETE', headers: headers(token) }));
async function queryByUid(token, collectionId, uid) {
    const where = uid ? { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: enc(uid) } } : undefined;
    return outcome(await fetch(`${FS}:runQuery`, { method: 'POST', headers: headers(token), body: JSON.stringify({ structuredQuery: { from: [{ collectionId }], where } }) }));
}
async function signUp(body = {}) {
    const res = await fetch(AUTH, { method: 'POST', headers: headers(), body: JSON.stringify({ returnSecureToken: true, ...body }) });
    if (!res.ok) throw new Error(`auth emulator: ${await res.text()}`);
    const { idToken, localId } = await res.json();
    return { token: idToken, uid: localId };
}
const seed = async (path, data) => { if (await write('owner', path, data) !== 'ok') throw new Error(`seed ${path}`); };

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const dateAt = (ms) => new Date(ms).toISOString().slice(0, 10);
const newest = dateAt(Date.now() + 14 * HOUR);          // today in UTC+14, the first place to reach it
const upcoming = dateAt(Date.now() + 14 * HOUR + DAY);  // not begun anywhere
const today = dateAt(Date.now());
const daysAgo = (n) => dateAt(Date.now() - n * DAY);
const FOUR = ['sudoku', 'quilt', 'pounce', 'wordle'];

const guest = await signUp();
const other = await signUp();
const member = await signUp({ email: `m${run}@dmc.local`, password: 'Passw0rd1' });
const banned = await signUp({ email: `b${run}@dmc.local`, password: 'Passw0rd1' });
const admin = await signUp({ email: `a${run}@dmc.local`, password: 'Passw0rd1' });
const noProfile = await signUp();
const user = (name, extra = {}) => ({ username: name, displayName: name, isAdmin: false, isBanned: false, loginPoints: 0, xp: 0, ...extra });
await seed(`guests/${guest.uid}`, { displayName: 'Clever Fox 1', nameKey: 'clever-fox-1', xp: 40, currentStreak: 2 });
await seed(`guests/${other.uid}`, { displayName: 'Clever Fox 2', nameKey: 'clever-fox-2', xp: 0, currentStreak: 0 });
await seed(`registeredUsers/${member.uid}`, user('member'));
await seed(`registeredUsers/${banned.uid}`, user('banned', { isBanned: true }));
await seed(`registeredUsers/${admin.uid}`, user('admin', { isAdmin: true }));

console.log('\n-- myGames');
for (const [who, p, path] of [['guest', guest, `guests/${guest.uid}`], ['member', member, `registeredUsers/${member.uid}`]]) {
    const set = (myGames) => write(p.token, path, { myGames }, 'update');
    check(await set(FOUR) === 'ok', `${who} saves 4 games`);
    check(await set(['sudoku', '', 'pounce', 'wordle']) === 'ok', `${who} can have an empty square (one unstarred)`);
    check(await set(['', '', '', '']) === 'ok', `${who} can have 4 empty squares`);
    check(await set([...FOUR, 'tally']) === 'denied', `${who}: 5 games refused`);
    check(await set(['sudoku', 'sudoku']) === 'denied', `${who}: the same game twice refused`);
    check(await set(['sudoku', 7]) === 'denied', `${who}: a number refused`);
    check(await set(['sudoku', 'quilt', 'pounce', 'x'.repeat(500)]) === 'denied', `${who}: a long text refused`);
    check(await set('sudoku') === 'denied', `${who}: not a list refused`);
    check(await write(p.token, path, { myGames: FOUR, xp: 9999 }, 'update') === 'denied', `${who}: can't slip XP in with it`);
    check(await write(other.token, path, { myGames: FOUR }, 'update') === 'denied', `${who}: another player can't change it`);
}
check(await write(guest.token, `guests/${guest.uid}`, { xp: 50 }, 'update') === 'ok', 'guest still earns XP');
check(await write(other.token, `guests/${other.uid}`, { xp: 10 }, 'update') === 'ok', 'a guest without myGames still earns XP');
check(await write(member.token, `registeredUsers/${member.uid}`, { xp: 10 }, 'update') === 'ok', 'member still earns XP');
const fresh = await signUp({ email: `n${run}@dmc.local`, password: 'Passw0rd1' });
check(await write(fresh.token, `registeredUsers/${fresh.uid}`, user('fresh', { myGames: ['a'] }), 'create') === 'denied', 'sign-up with a bad myGames refused');
check(await write(fresh.token, `registeredUsers/${fresh.uid}`, user('fresh', { myGames: FOUR }), 'create') === 'ok', 'sign-up carries myGames over');
const fresh2 = await signUp({ email: `o${run}@dmc.local`, password: 'Passw0rd1' });
check(await write(fresh2.token, `registeredUsers/${fresh2.uid}`, user('fresh2'), 'create') === 'ok', 'sign-up without myGames still works');

console.log('\n-- dailyPictures');
for (const d of [newest, upcoming, today, '2026-08-09']) await seed(`dailyPictures/${d}`, { file: 'x7f3.webp', title: 'Test' });
check(await read(null, `dailyPictures/${today}`) === 'ok', "a visitor without an account reads today's picture");
check(await read(null, `dailyPictures/${newest}`) === 'ok', 'the newest date that has begun somewhere is readable');
check(await read(null, `dailyPictures/2026-08-09`) === 'ok', 'a past picture is readable (dates with 08 and 09)');
check(await read(null, `dailyPictures/2026-08-01`) === 'missing', 'a missing past day answers "missing", not an error');
check(await read(null, `dailyPictures/${upcoming}`) === 'denied', 'the next picture is refused for a visitor');
check(await read(member.token, `dailyPictures/${upcoming}`) === 'denied', 'the next picture is refused for a member');
check(await read(null, `dailyPictures/_meta`) === 'denied', 'an id that is not a date is refused');
check(await queryByUid(member.token, 'dailyPictures') === 'denied', 'players cannot list the pictures');
check(await read(admin.token, `dailyPictures/${upcoming}`) === 'ok' && await queryByUid(admin.token, 'dailyPictures') === 'ok', 'an admin reads and lists all');
check(await write(member.token, `dailyPictures/${today}`, { file: 'y', title: 'y' }) === 'denied', 'a member cannot change a picture');
check(await write(admin.token, `dailyPictures/${upcoming}`, { file: 'y', title: 'y' }) === 'ok', 'an admin can');

console.log('\n-- playerPictures');
const pic = (p, date, extra = {}) => ({ uid: p.uid, date, games: FOUR, goldFrame: false, createdAt: NOW, ...extra });
const add = (p, date, extra, id) => write(p.token, `playerPictures/${id || `${p.uid}_${date}`}`, pic(p, date, extra), 'create');
check(await read(guest.token, `playerPictures/${guest.uid}_${today}`) === 'missing', 'own picture not collected yet reads as "missing"');
check(await add(guest, today) === 'ok', "a guest collects today's picture");
check(await add(member, today, { goldFrame: true }) === 'ok', 'a member collects with a gold frame');
check(await add(guest, daysAgo(6)) === 'ok', '6 days late is allowed');
check(await add(guest, daysAgo(9)) === 'denied', '9 days late refused');
check(await add(guest, upcoming) === 'denied', 'a future date refused');
const y = daysAgo(1);
check(await add(guest, y, { uid: other.uid }) === 'denied', "someone else's uid refused");
check(await add(guest, y, {}, `${other.uid}_${y}`) === 'denied', "someone else's doc id refused");
check(await add(guest, y, {}, `${guest.uid}_${today}x`) === 'denied', 'a doc id that does not match the date refused');
check(await add(guest, y, { games: FOUR.slice(0, 3) }) === 'denied', '3 games refused');
check(await add(guest, y, { games: ['sudoku', 'sudoku', 'quilt', 'pounce'] }) === 'denied', 'a repeated game refused');
check(await add(guest, y, { games: ['sudoku', '', 'quilt', 'pounce'] }) === 'denied', 'an empty square refused');
check(await add(guest, y, { games: 'abcd' }) === 'denied', 'games as text refused');
check(await add(guest, y, { goldFrame: 'yes' }) === 'denied', 'goldFrame must be true or false');
check(await add(guest, y, { note: 'x' }) === 'denied', 'an extra field refused');
check(await add(guest, y, { createdAt: new Date(run - DAY) }) === 'denied', 'a made-up time refused');
check(await add(banned, today) === 'denied', 'a banned member refused');
check(await add(noProfile, today) === 'denied', 'a login without a profile refused');
const own = `playerPictures/${guest.uid}_${today}`;
check(await write(other.token, own, { goldFrame: true }, 'update') === 'denied', 'another player cannot add the gold frame');
check(await write(guest.token, own, { goldFrame: true, date: y }, 'update') === 'denied', 'nothing else can change with the gold frame');
check(await write(guest.token, own, { goldFrame: true }, 'update') === 'ok', 'the gold frame can be added later');
check(await write(guest.token, own, { goldFrame: false }, 'update') === 'denied', 'and not removed');
check(await read(guest.token, own) === 'ok' && await queryByUid(guest.token, 'playerPictures', guest.uid) === 'ok', 'own collection is readable');
check(await read(other.token, own) === 'denied' && await read(null, own) === 'denied', 'nobody else can read it');
check(await queryByUid(other.token, 'playerPictures', guest.uid) === 'denied' && await queryByUid(other.token, 'playerPictures') === 'denied', "another player's collection cannot be listed");
check(await remove(guest.token, own) === 'denied', 'a player cannot delete a picture');
check(await queryByUid(admin.token, 'playerPictures', guest.uid) === 'ok' && await remove(admin.token, own) === 'ok', 'an admin can (guest clean-up)');

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
