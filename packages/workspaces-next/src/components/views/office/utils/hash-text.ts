const HASH_SEED = 7;
const HASH_MULTIPLIER = 31;

// The legacy's stable string hash: picks a character, a tree offset or a lounge spot the same way every time.
export const hashText = (text: string) =>
  [...String(text)].reduce(
    (value, character) => (value * HASH_MULTIPLIER + character.charCodeAt(0)) >>> 0,
    HASH_SEED,
  );
