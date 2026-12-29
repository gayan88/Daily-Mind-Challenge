/** Two-pass evaluation so duplicate letters are scored the way Wordle actually scores them. */
export function evaluateGuess(guess, target) {
    const result = new Array(guess.length).fill('absent');
    const targetLetters = target.split('');
    const used = new Array(target.length).fill(false);

    for (let i = 0; i < guess.length; i++) {
        if (guess[i] === targetLetters[i]) {
            result[i] = 'correct';
            used[i] = true;
        }
    }
    for (let i = 0; i < guess.length; i++) {
        if (result[i] === 'correct') continue;
        const idx = targetLetters.findIndex((letter, j) => letter === guess[i] && !used[j]);
        if (idx !== -1) {
            result[i] = 'present';
            used[idx] = true;
        }
    }
    return result;
}
