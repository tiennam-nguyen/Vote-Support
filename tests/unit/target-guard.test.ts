import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import { assertTargetPage } from '../../src/content/target-guard';
const url =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';
test('exact fixture contract passes', () => {
  expect(assertTargetPage(fixture('ready'), url).ok).toBe(true);
});
test.each([
  'http://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
  'https://evil.test/cuoc-thi-online/thuy-dinh-roi-so-1012.html',
  'https://sinhvienthehemoi.com/other.html',
])('wrong URL rejected: %s', (value) => {
  expect(assertTargetPage(fixture('ready'), value).ok).toBe(false);
});
test.each(['wrong-submission', 'changed-dom'])('%s rejected', (name) => {
  expect(assertTargetPage(fixture(name), url).ok).toBe(false);
});
test('missing ID, duplicate component and mismatched label rejected', () => {
  for (const mutation of [
    (d: Document) =>
      d
        .querySelector('[data-vote-component]')!
        .removeAttribute('data-submission-id'),
    (d: Document) =>
      d.body.append(d.querySelector('[data-vote-component]')!.cloneNode(true)),
    (d: Document) => {
      d.querySelector('h2')!.textContent = 'Other';
    },
  ]) {
    const d = fixture('ready');
    mutation(d);
    expect(assertTargetPage(d, url).ok).toBe(false);
  }
});
