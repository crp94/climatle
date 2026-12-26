"use client";

import { useId, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { exactMatch, nameOf, normalise, search } from "@/lib/countries";
import type { Country, Lang } from "@/lib/types";

interface Props {
  d: Dict;
  lang: Lang;
  used: (string | null)[];
  /** skipping now would end the round */
  last: boolean;
  onGuess: (id: string) => void;
  onSkip: () => void;
  onMessage: (text: string) => void;
}

export default function GuessInput({ d, lang, used, last, onGuess, onSkip, onMessage }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const options = open ? search(query, lang) : [];

  const choose = (c: Country) => {
    if (used.includes(c.id)) {
      onMessage(d.input.again);
      return;
    }
    setQuery("");
    setOpen(false);
    setActive(-1);
    onGuess(c.id);
    // On a touch screen the keyboard would cover the clue that just opened.
    if (matchMedia("(pointer: coarse)").matches) input.current?.blur();
    else input.current?.focus({ preventScroll: true });
  };

  const submit = () => {
    if (!normalise(query)) return;
    const found = search(query, lang);
    const picked = active >= 0 ? options[active] : undefined;
    const choice = picked ?? exactMatch(query) ?? (found.length === 1 ? found[0] : undefined);
    if (choice) choose(choice);
    else {
      onMessage(found.length ? d.input.many : d.input.none);
      if (found.length) {
        setOpen(true);
        setActive(0);
      }
    }
  };

  return (
    <form
      className="guess"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="combo">
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={d.input.label}
          aria-expanded={options.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 && options[active] ? `${id}-${options[active].id}` : undefined}
          placeholder={d.input.label}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
            onMessage("");
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && query) {
              e.preventDefault();
              const list = open ? options : search(query, lang);
              setOpen(true);
              const step = e.key === "ArrowDown" ? 1 : -1;
              setActive((a) => (list.length ? (a + step + list.length + (a < 0 && step < 0 ? 1 : 0)) % list.length : -1));
            }
          }}
        />
        <ul id={`${id}-list`} role="listbox" aria-label={d.input.label} hidden={options.length === 0}>
          {options.map((c, i) => (
            <li
              key={c.id}
              id={`${id}-${c.id}`}
              role="option"
              aria-selected={i === active}
              className={used.includes(c.id) ? "used" : undefined}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(c)}
            >
              {nameOf(c, lang)}
            </li>
          ))}
        </ul>
      </div>
      <button type="submit" className="primary">
        {d.input.guess}
      </button>
      <button type="button" onClick={onSkip}>
        {last ? d.input.giveUp : d.input.skip}
      </button>
    </form>
  );
}
