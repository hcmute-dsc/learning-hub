import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickArea } from './board-fill-area.mjs';

test('a PR takes the Area of the issue it closes, before any other rule', () => {
  const pick = pickArea({
    type: 'PullRequest',
    repo: 'learning-hub-docs',
    title: 'Docs: x',
    closingIssueAreas: [null, 'Ops'],
  });
  assert.deepEqual(pick, { area: 'Ops', reason: 'issue mà PR đóng' });
});

test('content and track repos are Content, the docs repo is Docs', () => {
  assert.equal(
    pickArea({ type: 'PullRequest', repo: 'learning-hub-track-docker-basics', title: 'x' }).area,
    'Content',
  );
  assert.equal(
    pickArea({ type: 'Issue', repo: 'learning-hub-content', title: '[Báo lỗi] x' }).area,
    'Content',
  );
  assert.equal(
    pickArea({ type: 'PullRequest', repo: 'learning-hub-docs', title: 'Runbook: x' }).area,
    'Docs',
  );
});

test('a learning-hub PR without a linked Area falls back to its title prefix', () => {
  const area = (title) => pickArea({ type: 'PullRequest', repo: 'learning-hub', title })?.area;
  assert.equal(area('Web: polish the roadmap'), 'Frontend');
  assert.equal(area('API: add review threads'), 'Backend');
  assert.equal(area('Deploy: retry SSH'), 'Ops');
  assert.equal(area('ci: cache pnpm'), 'Ops');
});

test('nothing fits: stays empty for a person to pick', () => {
  assert.equal(
    pickArea({ type: 'PullRequest', repo: 'learning-hub', title: 'Repo: rename the club' }),
    null,
  );
  // learning-hub issues are filled by start-task; a title prefix like [Bug] says nothing about Area
  assert.equal(pickArea({ type: 'Issue', repo: 'learning-hub', title: 'Web: x' }), null);
  assert.equal(
    pickArea({ type: 'PullRequest', repo: 'hcmute-dsc.github.io', title: 'Home: x' }),
    null,
  );
});
