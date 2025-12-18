function isObjectLike(value) {
  return value !== null && typeof value === 'object';
}

export function getAtPath(root, pathSegments) {
  let current = root;
  for (const seg of pathSegments) {
    if (!isObjectLike(current)) return undefined;
    current = current[seg];
  }
  return current;
}

export function setAtPath(root, pathSegments, value) {
  if (pathSegments.length === 0) throw new Error('setAtPath: pathSegments ist leer');
  let current = root;
  for (let i = 0; i < pathSegments.length - 1; i += 1) {
    const seg = pathSegments[i];
    const nextSeg = pathSegments[i + 1];
    if (!isObjectLike(current[seg])) {
      current[seg] = typeof nextSeg === 'number' ? [] : {};
    }
    current = current[seg];
  }
  current[pathSegments[pathSegments.length - 1]] = value;
}


