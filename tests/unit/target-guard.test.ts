import { expect, test } from 'vitest';
import { fixture } from '../helpers/dom';
import {
  assertTargetPage,
  inspectVoteModal,
} from '../../src/content/target-guard';

const url =
  'https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html';

test('exact production contract passes and ignores other-project recommendations', () => {
  expect(assertTargetPage(fixture('ready'), url).ok).toBe(true);
  expect(assertTargetPage(fixture('production-eligible'), url).ok).toBe(true);
  expect(assertTargetPage(fixture('production-public'), url).ok).toBe(true);
  expect(assertTargetPage(fixture('production-waiting'), url).ok).toBe(true);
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

test('missing ID, duplicate overview, wrong article wrapper, and mismatched title rejected', () => {
  for (const mutation of [
    (d: Document) =>
      d
        .querySelector('button.vote_article_button')!
        .removeAttribute('data-submission-id'),
    (d: Document) =>
      d
        .querySelector('[data-vote-article]')!
        .setAttribute('data-vote-article', '999-6'),
    (d: Document) =>
      d
        .querySelector('[data-vote-article-week]')!
        .setAttribute('data-vote-article-week', '999'),
    (d: Document) =>
      d
        .querySelector('[data-vote-article-name]')!
        .setAttribute('data-vote-article-name', 'other_event'),
    (d: Document) =>
      d.body.append(
        d.querySelector('section.svthm-detail-top30-overview')!.cloneNode(true),
      ),
    (d: Document) => {
      d.querySelector('.svthm-detail-top30-info h1')!.textContent = 'Other';
    },
  ]) {
    const d = fixture('ready');
    mutation(d);
    expect(assertTargetPage(d, url).ok).toBe(false);
  }
});

test('vote modal inspection accepts target project and rejects wrong project', () => {
  expect(inspectVoteModal(fixture('modal-ready')).status).toBe('valid');
  expect(inspectVoteModal(fixture('modal-wrong-project')).status).toBe(
    'invalid',
  );
  expect(inspectVoteModal(fixture('ready')).status).toBe('absent');
});
