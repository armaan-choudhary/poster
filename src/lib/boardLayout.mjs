// Fill successive square shells so adding a memory never reflows older ones.
export function defaults(p, i) {
  const side = Math.floor(Math.sqrt(i));
  const offset = i - side * side;
  const [column, row] = offset < side ? [side, offset] : [offset - side, side];
  return {
    x: p.x ?? column * 285,
    y: p.y ?? row * 310,
    angle: i % 2 ? 4 : -4,
    scale: 1,
    z: i + 1,
  };
}

export function boardCards(posts, positions) {
  return posts.map((p, i) => ({
    id: p.id,
    p,
    ...defaults(p, i),
    ...positions?.[p.id],
  }));
}
