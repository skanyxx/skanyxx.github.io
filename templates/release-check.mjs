/**
 * The flow on the home page, in the format of content/scenarios.json. Its places are set by hand, so that it keeps the
 * look it has had from the start; the scenarios are laid out by flow-layout.mjs.
 */
export const releaseCheck = {
  title: 'Release check',
  nodes: [
    { id: 'start', kind: 'start', title: 'Start' },
    { id: 'memory', kind: 'search', title: 'Find the release rules', sub: 'Search memory', done: 'Found 3 cards' },
    { id: 'review', kind: 'agent', title: 'Review the changes', sub: 'release-reviewer', tools: ['read_file'], done: 'Succeeded' },
    { id: 'branch', kind: 'branch', title: 'How risky is it?', sub: '2 cases', done: 'Took Otherwise' },
    { id: 'approval', kind: 'approval', title: 'Release sign-off', sub: 'Owner or supervisor' },
    { id: 'note', kind: 'agent', title: 'Log a small change', sub: 'log-keeper' },
    { id: 'rollout', kind: 'subflow', title: 'Rollout' },
    { id: 'notes', kind: 'agent', title: 'Write the notes', sub: 'release-writer', busy: ['Writing'], parent: 'rollout' },
    { id: 'rollback', kind: 'agent', title: 'Check rollback', sub: 'platform-helper', busy: ['Checking'], parent: 'rollout' },
    { id: 'report', kind: 'output', title: 'Report', sub: 'PDF' }
  ],
  // An answer that is not clearly SMALL goes to a person.
  links: [
    { from: 'start', to: 'memory' },
    { from: 'memory', to: 'review' },
    { from: 'review', to: 'branch' },
    { from: 'branch', to: 'approval', label: 'Otherwise' },
    { from: 'branch', to: 'note', label: 'SMALL' },
    { from: 'approval', to: 'rollout' },
    { from: 'note', to: 'report' },
    { from: 'rollout', to: 'report' }
  ],
  path: { takes: ['approval'] },
  places: {
    wide: {
      size: [1360, 420],
      boxes: {
        start: [0, 188, 92, 44], memory: [122, 167, 176, 86], review: [328, 167, 176, 86], branch: [534, 167, 176, 86],
        approval: [806, 26, 194, 132], note: [806, 282, 194, 86], rollout: [1038, 90, 196, 222],
        notes: [1052, 122, 168, 80], rollback: [1052, 218, 168, 80], report: [1262, 174, 98, 72]
      },
      spots: { 'rollout~in': [1018, 210], 'report~in': [1249, 210] },
      ways: { 'note>report~in': [[1038, 340], [1230, 340]] },
      labels: { 'branch>approval': [758, 151], 'branch>note': [758, 267] }
    },
    tall: {
      size: [360, 880],
      boxes: {
        start: [134, 0, 92, 40], memory: [86, 74, 188, 80], review: [86, 188, 188, 80], branch: [86, 302, 188, 80],
        approval: [0, 434, 208, 132], note: [222, 434, 138, 96], rollout: [0, 620, 336, 138],
        notes: [10, 652, 152, 94], rollback: [174, 652, 152, 94], report: [104, 816, 128, 64]
      },
      spots: { 'rollout~in': [168, 594], 'report~in': [168, 796] },
      ways: { 'note>report~in': [[349, 606], [349, 752]] },
      labels: { 'branch>approval': [120, 408], 'branch>note': [272, 408] }
    }
  }
};
