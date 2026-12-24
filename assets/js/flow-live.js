// Which steps of a flow still take part. Shared by the build, for the still picture, and by the player.

/**
 * `steps` are in running order. `choices` says for each approval whether it was approved or rejected; an open one counts
 * as approved. A step without a live link into it is off the path.
 */
export const liveSteps = ({ steps, links }, choices = {}) => {
  const live = new Set();
  for (const { id } of steps) {
    const into = links.filter(link => link.to === id);
    if (!into.length || into.some(link => live.has(link.from) && isLive(link, choices))) live.add(id);
  }
  return live;
};

/** `link.when`: "never" for a case the example does not take, "approve" or "reject" for the ways out of an approval. */
export const isLive = ({ from, when }, choices = {}) =>
  when !== 'never' && (!when || when === (choices[from] ?? 'approve'));
