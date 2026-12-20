import type { SideMenuItem } from '@/utils/icons';

function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Moves `activeId` onto `overId` inside whichever list holds both (top level or one group). */
export function reorderMenu(
  items: SideMenuItem[],
  activeId: string,
  overId: string,
): SideMenuItem[] {
  const top = items.findIndex((i) => i.key === activeId);
  const topOver = items.findIndex((i) => i.key === overId);
  if (top !== -1 && topOver !== -1) {
    return moveItem(items, top, topOver);
  }

  return items.map((item) => {
    const subs = item.subItems ?? [];
    const from = subs.findIndex((s) => s.href === activeId);
    const to = subs.findIndex((s) => s.href === overId);
    return from !== -1 && to !== -1 ? { ...item, subItems: moveItem(subs, from, to) } : item;
  });
}

/** Saved order = top-level keys, then every sub-item href in its group's order. */
export function menuOrderKeys(items: SideMenuItem[]): string[] {
  return [
    ...items.map((i) => i.key),
    ...items.flatMap((i) => (i.subItems ?? []).map((s) => s.href)),
  ];
}
