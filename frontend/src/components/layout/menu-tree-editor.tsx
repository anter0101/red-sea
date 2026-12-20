'use client';

import { useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { usePermissions } from '@/hooks/auth/use-permissions';
import { useMenuPreferences, type MenuPreferences } from '@/hooks/menu/use-menu-preferences';
import { sideMenuIcons, type SideMenuItem } from '@/utils/icons';

import { filterMenuByPermissions } from './filter-menu-by-permissions';
import { applyMenuOrder } from './menu-preferences';
import { menuOrderKeys, reorderMenu } from './menu-tree';

function Row({
  id,
  label,
  checked,
  disabled,
  onChecked,
  nested,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChecked: (shown: boolean) => void;
  nested?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-md border bg-white px-2 py-1.5 ${
        nested ? 'text-sm text-muted-foreground' : 'font-semibold'
      } ${isDragging ? 'z-10 shadow-lg' : ''}`}
    >
      <button
        type="button"
        className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
        aria-label={`drag ${label}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <Checkbox
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChecked(v === true)}
        aria-label={`show ${label}`}
      />
      <span className="flex-1">{label}</span>
    </div>
  );
}

/** Side-menu customisation as a draggable tree: drag to reorder, tick to show or hide. */
export default function MenuTreeEditor() {
  const { data: session } = useSession();
  const { permissions } = usePermissions();
  const { hidden, order, save } = useMenuPreferences();
  const allowed = useMemo(
    () => filterMenuByPermissions(sideMenuIcons, permissions, session?.user?.role),
    [permissions, session?.user?.role],
  );

  // The draft starts from the saved preferences and is re-seeded when they change on the server.
  const seed = JSON.stringify({ hidden, order });
  const [seeded, setSeeded] = useState('');
  const [items, setItems] = useState<SideMenuItem[]>([]);
  const [draftHidden, setDraftHidden] = useState<string[]>([]);
  if (seeded !== seed || (items.length === 0 && allowed.length > 0)) {
    setSeeded(seed);
    setItems(applyMenuOrder(allowed, order));
    setDraftHidden(hidden);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      setItems((prev) => reorderMenu(prev, String(active.id), String(over.id)));
    }
  };

  const toggle = (key: string, shown: boolean) =>
    setDraftHidden((prev) => (shown ? prev.filter((k) => k !== key) : [...prev, key]));

  const next: MenuPreferences = { hidden: draftHidden, order: menuOrderKeys(items) };

  return (
    <div className="mx-auto max-w-xl p-4" dir="rtl">
      <h1 className="text-xl font-bold">تخصيص القائمة</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        اسحب العناصر لترتيبها، وأزل العلامة لإخفاء عنصر من القائمة.
      </p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map((i) => i.key)} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {items.map((item) => {
              const shown = !draftHidden.includes(item.key);
              return (
                <div key={item.key} className="flex flex-col gap-1">
                  <Row
                    id={item.key}
                    label={item.alt}
                    checked={shown}
                    onChecked={(v) => toggle(item.key, v)}
                  />
                  {item.subItems && item.subItems.length > 0 && (
                    <SortableContext
                      items={item.subItems.map((s) => s.href)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="flex flex-col gap-1 border-s-2 ps-0 pe-6">
                        {item.subItems.map((sub) => (
                          <Row
                            key={sub.href}
                            id={sub.href}
                            label={sub.alt}
                            nested
                            checked={shown && !draftHidden.includes(sub.href)}
                            disabled={!shown}
                            onChecked={(v) => toggle(sub.href, v)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  )}
                </div>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>

      <div className="mt-4 flex gap-2">
        <Button type="button" onClick={() => save.mutate(next)} loading={save.isPending}>
          حفظ
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => save.mutate({ hidden: [], order: [] })}
          disabled={save.isPending}
        >
          إعادة الضبط
        </Button>
      </div>
    </div>
  );
}
