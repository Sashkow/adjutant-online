import { describe, expect, it } from 'vitest';
import { checkSha256, expectedSha256, MODEL_SHA256, modelFileName } from './checksums';
import { MODEL_URL } from './piper';
import { UK_MODEL_URL } from './ukrainian';

describe('voice model checksums', () => {
  it('has a SHA-256 for every file the speaker downloads', () => {
    for (const url of [MODEL_URL, `${MODEL_URL}.json`, UK_MODEL_URL, `${UK_MODEL_URL}.json`]) {
      expect(expectedSha256(url)).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(Object.keys(MODEL_SHA256)).toHaveLength(4);
  });

  it('takes the file name from the address', () => {
    expect(modelFileName(`${MODEL_URL}.json`)).toBe('en_US-libritts_r-medium.onnx.json');
    expect(modelFileName(`${UK_MODEL_URL}?download=true`)).toBe('uk_UA-ukrainian_tts-medium.onnx');
  });

  it('accepts the pinned hash in either case', () => {
    expect(() => checkSha256(MODEL_URL, MODEL_SHA256['en_US-libritts_r-medium.onnx'].toUpperCase())).not.toThrow();
  });

  it('refuses bytes with another hash', () => {
    expect(() => checkSha256(MODEL_URL, '0'.repeat(64))).toThrow(/Checksum mismatch for en_US-libritts_r-medium\.onnx/);
  });

  it('refuses a file it has no hash for', () => {
    expect(() => expectedSha256('https://huggingface.co/x/resolve/abc/other.onnx')).toThrow(/No checksum is known for other\.onnx/);
  });
});
