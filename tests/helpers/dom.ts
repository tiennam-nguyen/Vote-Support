import { readFileSync } from 'node:fs';
export function fixture(name: string): Document {
  const doc = document.implementation.createHTMLDocument();
  doc.body.innerHTML = readFileSync(
    new URL('../fixtures/' + name + '.html', import.meta.url),
    'utf8',
  );
  return doc;
}
