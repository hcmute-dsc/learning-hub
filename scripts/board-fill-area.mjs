// Fill the empty "Area" field on the org board (https://github.com/orgs/hcmute-dsc/projects/1).
// The add-to-project bot and the board's Auto-add only ADD issues and PRs; nobody fills
// their fields, so 134 of 507 items had no Area and filtering the board by Area missed a
// quarter of the work (learning-hub#295). This runs daily from .github/workflows/board-fill.yml.
//
// Area is chosen, in order, from:
//   1. the issue a PR closes (`Closes #n`), if that issue has an Area;
//   2. the repo: learning-hub-content and learning-hub-track-* → Content, learning-hub-docs → Docs;
//   3. the PR title prefix in learning-hub (`Web:` → Frontend, `API:` → Backend, `Deploy:` → Ops).
// Anything else stays empty and is listed, so a person picks it.
//
// Run: GH_TOKEN=… node scripts/board-fill-area.mjs [--dry-run]
// The token needs org Projects read/write and read access to the repos' issues and PRs.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ORG = 'hcmute-dsc';
export const PROJECT_NUMBER = 1;

/** First word of a learning-hub PR title (`Web: …`, see ship-pr §2) → Area. Lower case. */
const TITLE_PREFIX_AREA = {
  web: 'Frontend',
  ui: 'Frontend',
  ux: 'Frontend',
  catalog: 'Frontend',
  tracks: 'Frontend',
  api: 'Backend',
  db: 'Backend',
  auth: 'Backend',
  discord: 'Backend',
  worker: 'Backend',
  deploy: 'Ops',
  ci: 'Ops',
  ops: 'Ops',
  runbook: 'Ops',
  deps: 'Ops',
  docs: 'Docs',
};

/**
 * The Area for one board item, or null when no rule fits.
 * @param {{ type: 'Issue' | 'PullRequest', repo: string, title: string, closingIssueAreas?: (string|null)[] }} item
 * @returns {{ area: string, reason: string } | null}
 */
export function pickArea({ type, repo, title, closingIssueAreas = [] }) {
  if (type === 'PullRequest') {
    const fromIssue = closingIssueAreas.find(Boolean);
    if (fromIssue) return { area: fromIssue, reason: 'issue mà PR đóng' };
  }
  if (repo === 'learning-hub-content' || repo.startsWith('learning-hub-track-')) {
    return { area: 'Content', reason: `repo ${repo}` };
  }
  if (repo === 'learning-hub-docs') return { area: 'Docs', reason: `repo ${repo}` };
  if (type === 'PullRequest' && repo === 'learning-hub') {
    const prefix = title.split(':')[0].trim().toLowerCase();
    const area = TITLE_PREFIX_AREA[prefix];
    if (area) return { area, reason: `tiêu đề "${prefix}:"` };
  }
  return null;
}

async function graphql(token, query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? body));
  return body.data;
}

const ITEMS_QUERY = `
query($org: String!, $number: Int!, $after: String) {
  organization(login: $org) {
    projectV2(number: $number) {
      id
      field(name: "Area") { ... on ProjectV2SingleSelectField { id options { id name } } }
      items(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          area: fieldValueByName(name: "Area") { ... on ProjectV2ItemFieldSingleSelectValue { name } }
          content {
            __typename
            ... on Issue { url title repository { name } }
            ... on PullRequest {
              url title repository { name }
              closingIssuesReferences(first: 5) { nodes { url } }
            }
          }
        }
      }
    }
  }
}`;

const SET_AREA = `
mutation($project: ID!, $item: ID!, $field: ID!, $option: String!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $project, itemId: $item, fieldId: $field, value: { singleSelectOptionId: $option }
  }) { projectV2Item { id } }
}`;

async function main() {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error('GH_TOKEN is not set');
  const dryRun = process.argv.includes('--dry-run');

  let project;
  const items = [];
  for (let after = null; ;) {
    const data = await graphql(token, ITEMS_QUERY, { org: ORG, number: PROJECT_NUMBER, after });
    project = data.organization.projectV2;
    items.push(...project.items.nodes);
    if (!project.items.pageInfo.hasNextPage) break;
    after = project.items.pageInfo.endCursor;
  }

  const areaByIssueUrl = new Map(
    items
      .filter((i) => i.content?.__typename === 'Issue' && i.area?.name)
      .map((i) => [i.content.url, i.area.name]),
  );
  const optionId = new Map(project.field.options.map((o) => [o.name, o.id]));

  const empty = items.filter((i) => !i.area?.name && i.content?.url);
  let filled = 0;
  const left = [];
  for (const item of empty) {
    const { __typename: type, url, title, repository } = item.content;
    const closingIssueAreas = (item.content.closingIssuesReferences?.nodes ?? []).map(
      (n) => areaByIssueUrl.get(n.url) ?? null,
    );
    const pick = pickArea({ type, repo: repository.name, title, closingIssueAreas });
    if (!pick || !optionId.has(pick.area)) {
      left.push(url);
      continue;
    }
    console.log(`${dryRun ? '[dry-run] ' : ''}${url} → ${pick.area} (${pick.reason})`);
    if (!dryRun) {
      await graphql(token, SET_AREA, {
        project: project.id,
        item: item.id,
        field: project.field.id,
        option: optionId.get(pick.area),
      });
    }
    filled++;
  }

  console.log(
    `${items.length} mục, ${empty.length} thiếu Area, ${dryRun ? 'sẽ điền' : 'đã điền'} ${filled}.`,
  );
  if (left.length) {
    console.log(
      `::notice::${left.length} mục chưa chọn được Area, cần người điền:\n${left.join('\n')}`,
    );
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
