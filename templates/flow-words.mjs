/** What a step says while it works, and the longest things it may have to say, so that its card is large enough. */
const WORK = { search: 'Searching', branch: 'Reading', output: 'Writing' };

export const busyWords = node => node.busy ?? (node.tools?.length ? node.tools.map(tool => `Calling ${tool}`) : [WORK[node.kind] ?? 'Working']);

export const doneWord = node => node.done ?? (node.kind === 'output' ? 'Ready' : 'Succeeded');
/** An approval is never done by itself, so its `done` is what it says while it waits. */
export const waitWord = node => node.done ?? 'Waiting';

export const sayings = node => (node.kind === 'approval' ? [waitWord(node), 'Approved by you', 'Rejected by you'] : [...busyWords(node), doneWord(node), 'Not taken']);
