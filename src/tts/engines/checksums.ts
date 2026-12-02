/**
 * SHA-256 of every file the speaker downloads from rhasspy/piper-voices at the pinned REVISION
 * (piper.ts). The revision fixes which files Hugging Face serves; these hashes make sure the bytes
 * that arrive are those files, whatever happens on the way or in the cache.
 *
 * Taken on 2026-12-02 and checked against Hugging Face at that revision: for the models, the
 * x-linked-etag of each file is its SHA-256; for the .json files, the etag is the git blob hash,
 * which matched the same bytes. When REVISION changes, these change with it.
 */
export const MODEL_SHA256: Readonly<Record<string, string>> = {
  'en_US-libritts_r-medium.onnx': '10bb85e071d616fcf4071f369f1799d0491492ab3c5d552ec19fb548fac13195',
  'en_US-libritts_r-medium.onnx.json': 'b471dc60d2d8335e819c393d196d6fbf792817f40051257b269878505bc9afb3',
  'uk_UA-ukrainian_tts-medium.onnx': '7920419ac5f6fd8b6450520f24b52ed5a319cb53dd018fbcd71c9e079cbac84f',
  'uk_UA-ukrainian_tts-medium.onnx.json': '4e96e72917ca9b94edc77d6ccfee03a73f450ba2fc1ca93c2e562bc014e5aa55',
};

/** The file name at the end of a download address. */
export function modelFileName(url: string): string {
  return url.split('?')[0].split('/').pop()!;
}

/** The expected SHA-256 of a download; throws for a file that has none, so nothing unchecked is ever used. */
export function expectedSha256(url: string): string {
  const name = modelFileName(url);
  const hash = MODEL_SHA256[name];
  if (!hash) throw new Error(`No checksum is known for ${name}; it will not be downloaded.`);
  return hash;
}

/** Throws when the bytes of `url` do not have the expected SHA-256. */
export function checkSha256(url: string, actual: string): void {
  if (actual.toLowerCase() !== expectedSha256(url)) {
    throw new Error(`Checksum mismatch for ${modelFileName(url)}: the file is not the pinned voice model, so it was not used.`);
  }
}
