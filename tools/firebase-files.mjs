// Test helper: Firebase's own script files (fixed version, never change) come from a copy in the system's temp folder instead of
// being downloaded again for every test player, so a slow connection can't fail a test. The site's own files are not touched.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const folder = join(tmpdir(), 'dmc-firebase-files');
mkdirSync(folder, { recursive: true });
const loading = new Map();

async function body(url) {
    const path = join(folder, url.replace(/\W+/g, '_'));
    if (existsSync(path)) return readFileSync(path);
    if (!loading.has(url)) {
        loading.set(url, (async () => {
            for (let left = 4; ; left--) {
                try {
                    const res = await fetch(url);
                    if (!res.ok) throw new Error(`${url}: ${res.status}`);
                    const data = Buffer.from(await res.arrayBuffer());
                    writeFileSync(`${path}.${process.pid}`, data);
                    renameSync(`${path}.${process.pid}`, path);
                    return data;
                } catch (err) { if (!left) throw err; }
            }
        })());
    }
    return loading.get(url);
}
const answer = async (url) => ({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: await body(url) });

/** Playwright: call once per browser context. */
export const useFirebaseFiles = (context) => context.route('https://www.gstatic.com/firebasejs/**', async (route) => route.fulfill(await answer(route.request().url())));

/** Puppeteer: call once per page. */
export async function useFirebaseFilesPuppeteer(page) {
    await page.setRequestInterception(true);
    page.on('request', async (request) => {
        if (request.url().startsWith('https://www.gstatic.com/firebasejs/')) request.respond(await answer(request.url()));
        else request.continue();
    });
}
