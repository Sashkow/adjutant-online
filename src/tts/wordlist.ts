import { hasPath, hasWordList, setWordList } from './text';

let loading: Promise<void> | null = null;

/**
 * Make the word list available for splitting glued file names, if `text` holds a path (nothing is
 * read otherwise). `fetchBytes` returns the bytes of `data/words.txt.gz`: the browser fetches it,
 * Node reads it from disk. Without the list names are still split at capitals, digits and
 * separators, so a failed load only costs the glued-word split.
 */
export async function ensureWordList(text: string, fetchBytes: () => Promise<ArrayBuffer>): Promise<void> {
  if (hasWordList() || !hasPath(text)) return;
  loading ??= (async () => {
    try {
      const stream = new Blob([await fetchBytes()]).stream().pipeThrough(new DecompressionStream('gzip'));
      setWordList((await new Response(stream).text()).split('\n').filter(Boolean));
    } catch {
      loading = null; // try again next time
    }
  })();
  await loading;
}
