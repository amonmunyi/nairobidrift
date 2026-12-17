export function comparePlayerHashes(previous, incoming) {
  const added = [], changed = [], unchanged = [], removed = [];
  for (const [id, hash] of Object.entries(incoming)) {
    if (!(id in previous)) added.push(id);
    else if (previous[id] !== hash) changed.push(id);
    else unchanged.push(id);
  }
  for (const id of Object.keys(previous)) if (!(id in incoming)) removed.push(id);
  return { added, changed, unchanged, removed };
}
