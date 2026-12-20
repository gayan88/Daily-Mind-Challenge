// Shared helpers for the video makers: the voice (macOS `say`), lip-sync loudness, the sound mix
// and turning rendered frames into an MP4. Needs ffmpeg/ffprobe (brew install ffmpeg).
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export const FPS = 30;

export const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).toString();
export const duration = (file) => parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

/** First installed voice from `wanted` (Premium/Enhanced voices sound far more natural), else Samantha. */
export function pickVoice(wanted) {
    const installed = run('say', ['-v', '?']).split('\n');
    return [].concat(wanted || []).concat(['Samantha']).find((v) => installed.some((l) => l.startsWith(v + ' ')));
}

/** Speaks `text` into an .aiff in `work`; returns { wav, dur }. */
export function speak(text, { voice, rate = 170, work, name }) {
    const wav = join(work, `${name}.aiff`);
    run('say', ['-v', voice, '-r', String(rate), '-o', wav, text]);
    return { wav, dur: duration(wav) };
}

/** Voice loudness per video frame (0..1) for lip sync. `lines` = [{ wav, at }] (seconds). */
export function envelope(lines, total) {
    const RATE = 24000, PER = RATE / FPS;
    const env = new Array(Math.ceil(total * FPS) + 2).fill(0);
    for (const s of lines) {
        const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', s.wav, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 });
        const n = pcm.length / 2;
        for (let f = 0; f * PER < n; f++) {
            let sum = 0, cnt = 0;
            for (let k = Math.floor(f * PER); k < Math.min(n, Math.floor((f + 1) * PER)); k++) { const v = pcm.readInt16LE(k * 2) / 32768; sum += v * v; cnt++; }
            const idx = Math.round(s.at * FPS) + f;
            if (idx < env.length) env[idx] = Math.sqrt(sum / Math.max(1, cnt));
        }
    }
    const peak = Math.max(...env) || 1;
    return env.map((v) => Math.min(1, v / (peak * 0.7)));
}

// Small synthesized sound effects (no audio files needed).
const SFX = {
    pop: ['sine=frequency=1320:duration=0.09', 'afade=t=out:st=0.01:d=0.08,volume=0.26'],
    tick: ['sine=frequency=2400:duration=0.025', 'afade=t=out:st=0:d=0.025,volume=0.3'],
    tap: ['sine=frequency=900:duration=0.05', 'afade=t=out:st=0:d=0.05,volume=0.25'],
    flip: ['sine=frequency=740:duration=0.08', 'afade=t=out:st=0:d=0.08,volume=0.22'],
    ding: ['sine=frequency=1568:duration=0.9', 'afade=t=out:st=0:d=0.9,volume=0.22'],
    buzz: ['sine=frequency=180:duration=0.25', 'afade=t=out:st=0.05:d=0.2,volume=0.3'],
    chime: ['sine=frequency=1046:duration=0.6', 'afade=t=out:st=0:d=0.6,volume=0.2'],
};

/** Mixes the voice lines and sound events into an .m4a. events = [{ name, t }]. */
export function mixAudio(work, lines, events, total) {
    const inputs = [], parts = [];
    lines.forEach((s, k) => {
        inputs.push('-i', s.wav);
        parts.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=mono,adelay=delays=${Math.round(s.at * 1000)}:all=1[v${k}]`);
    });
    const evs = events.filter((e) => SFX[e.name] && e.t < total);
    const names = [...new Set(evs.map((e) => e.name))];
    const mixIns = lines.map((_, k) => `[v${k}]`);
    names.forEach((name, j) => {
        const file = join(work, `sfx-${name}.wav`);
        run('ffmpeg', ['-y', '-f', 'lavfi', '-i', SFX[name][0], '-af', SFX[name][1], file]);
        inputs.push('-i', file);
        const mine = evs.filter((e) => e.name === name);
        parts.push(`[${lines.length + j}:a]aformat=sample_rates=44100:channel_layouts=mono,asplit=${mine.length}${mine.map((_, k) => `[${name}${k}]`).join('')}`);
        mine.forEach((e, k) => { parts.push(`[${name}${k}]adelay=delays=${Math.round(e.t * 1000)}:all=1[${name}d${k}]`); mixIns.push(`[${name}d${k}]`); });
    });
    parts.push(`${mixIns.join('')}amix=inputs=${mixIns.length}:normalize=0,apad=whole_dur=${total.toFixed(2)}[out]`);
    const audio = join(work, 'audio.m4a');
    run('ffmpeg', ['-y', ...inputs, '-filter_complex', parts.join(';'), '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', '-t', total.toFixed(2), audio]);
    return audio;
}

/** Renders every frame with window.render(t) and screenshots it. */
export async function renderFrames(page, total, work, onProgress) {
    const frames = Math.ceil(total * FPS);
    for (let f = 0; f < frames; f++) {
        await page.evaluate((x) => window.render(x), f / FPS);
        await page.screenshot({ path: join(work, 'frames', `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
        if (onProgress && f % 300 === 0) onProgress(f, frames);
    }
    return frames;
}

export function encode(work, audio, out) {
    run('ffmpeg', ['-y', '-framerate', String(FPS), '-i', join(work, 'frames', '%05d.jpg'), '-i', audio,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS),
        '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out]);
}
