export class SpatialHash<T extends { x: number; y: number }> {
  private cells = new Map<string, T[]>();
  constructor(private size = 160) {}
  insert(item: T) {
    const key = this.key(item.x, item.y);
    const c = this.cells.get(key);
    if (c) c.push(item);
    else this.cells.set(key, [item]);
  }
  private key(x: number, y: number) {
    return `${Math.floor(x / this.size)},${Math.floor(y / this.size)}`;
  }
  query(x: number, y: number, r: number) {
    const result: T[] = [];
    for (
      let i = Math.floor((x - r) / this.size);
      i <= Math.floor((x + r) / this.size);
      i++
    )
      for (
        let j = Math.floor((y - r) / this.size);
        j <= Math.floor((y + r) / this.size);
        j++
      ) {
        const c = this.cells.get(`${i},${j}`);
        if (c)
          for (const p of c)
            if ((p.x - x) ** 2 + (p.y - y) ** 2 <= r * r) result.push(p);
      }
    return result;
  }
}
