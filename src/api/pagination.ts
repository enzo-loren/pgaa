export async function collectPages<T>(
  load: (cursor?: string) => Promise<{ items: T[]; next_cursor: string | null }>,
  isCurrent: () => boolean,
): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await load(cursor);
    items.push(...page.items);
    cursor = page.next_cursor ?? undefined;
    if (cursor && seen.has(cursor)) throw new Error('The server repeated a pagination cursor.');
    if (cursor) seen.add(cursor);
  } while (cursor && isCurrent());
  return items;
}
