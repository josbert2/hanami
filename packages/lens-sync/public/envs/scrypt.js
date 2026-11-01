// scrypt (RFC 7914) for the Mis envs page: the browser has no scrypt, and the envs are encrypted with a key that
// Workspaces derives with Node's scryptSync (packages/workspaces/envs.mjs). PBKDF2-HMAC-SHA256 comes from WebCrypto;
// Salsa20/8, BlockMix and ROMix are here. Same inputs, same 32 bytes as Node.
(() => {
  const rotl = (value, shift) => (value << shift) | (value >>> (32 - shift));

  const salsa208 = (block) => {
    const x = block.slice();
    for (let round = 0; round < 8; round += 2) {
      x[4] ^= rotl(x[0] + x[12], 7); x[8] ^= rotl(x[4] + x[0], 9); x[12] ^= rotl(x[8] + x[4], 13); x[0] ^= rotl(x[12] + x[8], 18);
      x[9] ^= rotl(x[5] + x[1], 7); x[13] ^= rotl(x[9] + x[5], 9); x[1] ^= rotl(x[13] + x[9], 13); x[5] ^= rotl(x[1] + x[13], 18);
      x[14] ^= rotl(x[10] + x[6], 7); x[2] ^= rotl(x[14] + x[10], 9); x[6] ^= rotl(x[2] + x[14], 13); x[10] ^= rotl(x[6] + x[2], 18);
      x[3] ^= rotl(x[15] + x[11], 7); x[7] ^= rotl(x[3] + x[15], 9); x[11] ^= rotl(x[7] + x[3], 13); x[15] ^= rotl(x[11] + x[7], 18);
      x[1] ^= rotl(x[0] + x[3], 7); x[2] ^= rotl(x[1] + x[0], 9); x[3] ^= rotl(x[2] + x[1], 13); x[0] ^= rotl(x[3] + x[2], 18);
      x[6] ^= rotl(x[5] + x[4], 7); x[7] ^= rotl(x[6] + x[5], 9); x[4] ^= rotl(x[7] + x[6], 13); x[5] ^= rotl(x[4] + x[7], 18);
      x[11] ^= rotl(x[10] + x[9], 7); x[8] ^= rotl(x[11] + x[10], 9); x[9] ^= rotl(x[8] + x[11], 13); x[10] ^= rotl(x[9] + x[8], 18);
      x[12] ^= rotl(x[15] + x[14], 7); x[13] ^= rotl(x[12] + x[15], 9); x[14] ^= rotl(x[13] + x[12], 13); x[15] ^= rotl(x[14] + x[13], 18);
    }
    for (let index = 0; index < 16; index += 1) block[index] = (block[index] + x[index]) | 0;
  };

  // BlockMix over 2r blocks of 16 words: input in `b`, output (Y even blocks then odd) back into `b`.
  const blockMix = (b, y, r) => {
    const x = b.slice((2 * r - 1) * 16, 2 * r * 16);
    for (let index = 0; index < 2 * r; index += 1) {
      for (let word = 0; word < 16; word += 1) x[word] ^= b[index * 16 + word];
      salsa208(x);
      y.set(x, ((index & 1) * r + (index >> 1)) * 16);
    }
    b.set(y);
  };

  const roMix = (b, n, r) => {
    const words = 32 * r;
    const v = new Int32Array(words * n);
    const y = new Int32Array(words);
    for (let index = 0; index < n; index += 1) {
      v.set(b, index * words);
      blockMix(b, y, r);
    }
    for (let index = 0; index < n; index += 1) {
      const j = b[(2 * r - 1) * 16] & (n - 1);
      for (let word = 0; word < words; word += 1) b[word] ^= v[j * words + word];
      blockMix(b, y, r);
    }
  };

  const pbkdf2 = async (password, salt, length) => {
    const key = await crypto.subtle.importKey("raw", password, "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 1 }, key, length * 8));
  };

  // Words are little-endian, as the spec reads them.
  const toWords = (bytes) => {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const words = new Int32Array(bytes.byteLength / 4);
    for (let index = 0; index < words.length; index += 1) words[index] = view.getInt32(index * 4, true);
    return words;
  };
  const toBytes = (words) => {
    const bytes = new Uint8Array(words.length * 4);
    const view = new DataView(bytes.buffer);
    words.forEach((word, index) => view.setInt32(index * 4, word, true));
    return bytes;
  };

  window.scrypt = async (password, salt, { N, r, p, length }) => {
    const blockBytes = 128 * r;
    const b = await pbkdf2(password, salt, p * blockBytes);
    for (let index = 0; index < p; index += 1) {
      const words = toWords(b.subarray(index * blockBytes, (index + 1) * blockBytes));
      roMix(words, N, r);
      b.set(toBytes(words), index * blockBytes);
    }
    return pbkdf2(password, b, length);
  };
})();
