import { linkGuestToPassword } from './auth.js';
import { convertGuestToMember, isUsernameTaken, rememberPendingConversion } from './user-profile.js';
import { containsBlockedWord } from '../utils/profanity.js';
import { looksLikeGuestName } from '../utils/guest-names.js';
import { trackCompleteRegistration } from '../utils/meta-pixel.js';

/** Sign-up rules, shared by the home page's Sign Up form and the guests' save popup. */
const USERNAME_RULE = /^[a-zA-Z0-9_]{3,24}$/;
const PASSWORD_RULE = /^(?=.*[A-Z])(?=.*\d).{8,}$/;

/** Checks the four fields and returns them trimmed, or throws an Error with a message for the player. */
export async function checkSignupFields({ username, displayName, password, email }) {
    const fields = { username: username.trim(), displayName: displayName.trim(), password, email: email.trim() };
    if (!fields.username || !fields.displayName || !password) throw new Error('Username, display name, and password are required.');
    if (!USERNAME_RULE.test(fields.username)) throw new Error('Username must be 3-24 characters: letters, numbers, underscores.');
    if (!PASSWORD_RULE.test(password)) throw new Error('Password needs at least 8 characters, 1 uppercase letter, and 1 number.');
    if (await containsBlockedWord(fields.displayName)) throw new Error('That display name isn\'t allowed. Please choose another.');
    if (looksLikeGuestName(fields.displayName)) throw new Error('That display name looks like a guest name. Please choose another.');
    if (await isUsernameTaken(fields.username.toLowerCase())) throw new Error('That username is already taken. If it\'s yours, log in instead.');
    return fields;
}

/**
 * Turns the signed-in guest into a member with the checked fields: same login, same uid, so every
 * point, badge, streak, score and picture carries over. If the second step fails (the login is
 * already attached), a reload finishes it (user-profile.js#rememberPendingConversion).
 */
export async function saveGuestAsMember({ username, displayName, password, email }) {
    const usernameLower = username.toLowerCase();
    rememberPendingConversion({ usernameLower, displayName, email: email || null, authEmail: email || `${usernameLower}@dmc.local` });
    const linked = await linkGuestToPassword(username, password, email);
    try {
        await convertGuestToMember(linked.user.uid, { usernameLower, displayName, email: email || null, authEmail: linked.authEmail });
    } catch (err) {
        console.error('Saving the guest will finish after a reload', err);
        window.location.reload();
        return new Promise(() => {}); // the page is already reloading
    }
    trackCompleteRegistration();
    return undefined;
}
