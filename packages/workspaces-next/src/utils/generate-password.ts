// No look-alikes (0/O, 1/l/I) so a generated password can be read out or typed by hand.
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_+=?";

export const generatePassword = (length: number) => Array.from(crypto.getRandomValues(new Uint32Array(length)), (value) => PASSWORD_ALPHABET[value % PASSWORD_ALPHABET.length]).join("");
