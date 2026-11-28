// Best match of a name the AI wrote against library names: "shortsword +1 of the bastard" finds "Shortsword" before
// "Sword" or "Bastard". A library name matches when all of its words are in the AI's name (whole words, plurals
// ignored; "short sword" also matches "shortsword"); the longest (most specific) match wins, then the earliest one.

const single = (w) => (w.length > 3 ? w.replace(/ies$/, 'y').replace(/s$/, '') : w);
export const nameWords = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(single);

/** Where `need` (words) sits in `have` (words): the index of the first word, or -1. Joined words count too. */
function findWords(have, need) {
    if (!need.length) return -1;
    // every word somewhere (any order)
    const at = need.map(w => have.indexOf(w));
    if (at.every(i => i >= 0)) return Math.min(...at);
    // "short sword" in "shortsword", or "shortsword" in "short sword"
    const joined = need.join('');
    for (let i = 0; i < have.length; i++) {
        let s = '';
        for (let j = i; j < have.length && s.length < joined.length; j++) { s += have[j]; if (s === joined) return i; }
    }
    return -1;
}

/**
 * The best entry of `list` for `name` ({ entry, score, exact }), or null. `nameOf(entry)`: its name (default entry.name).
 * exact: the same words as the library name.
 */
export function bestMatch(name, list, nameOf = (e) => e?.name) {
    const have = nameWords(name);
    if (!have.length) return null;
    let best = null;
    for (const entry of list || []) {
        const need = nameWords(nameOf(entry));
        const at = findWords(have, need);
        if (at < 0) continue;
        const score = need.join('').length;
        const exact = need.join(' ') === have.join(' ') || need.join('') === have.join('');
        const better = !best || exact && !best.exact || (exact === best.exact && (score > best.score || (score === best.score && at < best.at)));
        if (better) best = { entry, score, at, exact };
    }
    return best ? { entry: best.entry, score: best.score, exact: best.exact } : null;
}
