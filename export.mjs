import { readFile, writeFile } from 'node:fs/promises';

const usage = 'node export.mjs "My Clippings.txt" NEW_DIGEST.md';
async function main(args) {
  if (args.length === 1 && args[0] === '--help') return console.log(usage);
  if (args.length !== 2) throw Error(usage);
  const source = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(args[0]));
  const books = new Map(), seen = new Set();
  let duplicates = 0, number = 0;
  for (const raw of source.replaceAll('\r\n','\n').split(/^==========[ \t]*$/m)) {
    if (!raw.trim()) continue;
    number++;
    const [book, metadata, ...lines] = raw.trim().split('\n');
    if (!book.trim() || !metadata?.startsWith('- ')) throw Error('Invalid header in clipping ' + number);
    const body = lines.join('\n').trim();
    const position = metadata.slice(2).split(/\s*\|\s*Added on\b/i)[0].trim();
    // Merge dated repeats only when a page or location identifies the passage.
    const located = /\b(?:page|location|loc\.)\s*[\d,]+/i.test(position);
    const id = JSON.stringify([book, located ? position : metadata, body]);
    if (seen.has(id)) { duplicates++; continue; }
    seen.add(id);
    if (!books.has(book)) books.set(book, []);
    books.get(book).push({metadata:metadata.slice(2), body});
  }
  if (!books.size) throw Error('No clippings found.');
  const escape = s => s.replace(/[!-/:-@[-\x60{-~]/g, c => '\\' + c);
  const out = ['# Kindle clippings', ''];
  for (const [book, entries] of books) {
    out.push('## ' + escape(book), '');
    for (const {metadata, body} of entries) {
      out.push(escape(metadata), '');
      if (body) {
        for (const line of body.split('\n')) out.push('> ' + escape(line));
        out.push('');
      }
    }
  }
  await writeFile(args[1], out.join('\n'), {flag:'wx'});
  console.log(JSON.stringify({books:books.size, exported:seen.size, duplicates}));
}
main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
