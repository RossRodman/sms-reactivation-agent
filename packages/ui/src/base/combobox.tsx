'use client';

import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { cn } from '../cn';
import type { ControlProps } from './field';

export type ComboboxOption = { value: string; label: string; hint?: string };

export type ComboboxProps = ControlProps & {
  options: readonly ComboboxOption[];
  defaultValue: string;
  searchLabel: string;
  emptyText?: string;
};

const searchable = (option: ComboboxOption) =>
  `${option.label} ${option.hint ?? ''} ${option.value}`.replaceAll('_', ' ').toLowerCase();

export function Combobox({
  options,
  defaultValue,
  searchLabel,
  emptyText = 'Nothing found',
  id,
  name,
  ...aria
}: ComboboxProps) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const selected = options.find((option) => option.value === value);
  const listId = `${id}-listbox`;
  const optionId = (index: number) => `${id}-option-${String(index)}`;

  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return options.filter((option) => {
      const text = searchable(option);
      return words.every((word) => text.includes(word));
    });
  }, [options, query]);

  const showActive = (box: HTMLUListElement | null) => {
    const item = box?.children[active];
    if (!box || !(item instanceof HTMLElement)) return;
    if (item.offsetTop < box.scrollTop) box.scrollTop = item.offsetTop;
    const bottom = item.offsetTop + item.offsetHeight - box.clientHeight;
    if (bottom > box.scrollTop) box.scrollTop = bottom;
  };

  const toggle = (next: boolean) => {
    setOpen(next);
    setQuery('');
    setActive(
      Math.max(
        options.findIndex((option) => option.value === value),
        0,
      ),
    );
  };

  const choose = (option: ComboboxOption | undefined) => {
    if (option === undefined) return;
    setValue(option.value);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const moves: Record<string, number> = {
      ArrowDown: active + 1,
      ArrowUp: active - 1,
      PageDown: active + 8,
      PageUp: active - 8,
    };
    const move = moves[event.key];
    if (move !== undefined) {
      event.preventDefault();
      setActive(Math.min(Math.max(move, 0), matches.length - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(matches[active]);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={toggle}>
      <input type="hidden" name={name} value={value} />
      <Popover.Trigger
        id={id}
        type="button"
        aria-haspopup="listbox"
        {...aria}
        className="flex h-10 w-full items-center gap-2 rounded-sm border border-border-strong bg-surface-2 px-3 text-left text-body text-text shadow-[var(--shadow-inset)] hover:border-text-muted aria-[invalid=true]:border-danger"
      >
        <span className="truncate">{selected?.label ?? value}</span>
        {selected?.hint ? (
          <span className="truncate text-small text-text-muted">{selected.hint}</span>
        ) : null}
        <ChevronsUpDown aria-hidden className="ml-auto size-4 shrink-0 text-text-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={16}
          className="z-50 grid w-[var(--radix-popover-trigger-width)] min-w-64 gap-1 rounded-md border border-border bg-surface p-1.5 shadow-overlay"
        >
          <div className="flex items-center gap-2 rounded-sm border border-border-strong bg-surface-2 px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
            <Search aria-hidden className="size-4 shrink-0 text-text-muted" />
            <input
              role="combobox"
              aria-label={searchLabel}
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={matches.length > 0 ? optionId(active) : undefined}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search"
              className="h-9 w-full bg-transparent text-body text-text outline-none placeholder:text-text-subtle"
            />
          </div>
          <ul
            ref={showActive}
            id={listId}
            role="listbox"
            aria-label={searchLabel}
            className="relative max-h-80 overflow-y-auto"
          >
            {matches.length === 0 ? (
              <li className="px-3 py-2 text-small text-text-muted">{emptyText}</li>
            ) : (
              matches.map((option, index) => (
                <li
                  key={option.value}
                  id={optionId(index)}
                  role="option"
                  aria-selected={option.value === value}
                  onMouseMove={() => {
                    setActive(index);
                  }}
                  onClick={() => {
                    choose(option);
                  }}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-xs px-3 py-2 text-body',
                    index === active && 'bg-surface-2',
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn('size-4 shrink-0', option.value !== value && 'invisible')}
                  />
                  <span className="truncate">{option.label}</span>
                  {option.hint ? (
                    <span className="ml-auto truncate text-small text-text-muted">
                      {option.hint}
                    </span>
                  ) : null}
                </li>
              ))
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
