import { type RefObject, useEffect } from 'react';

/** Reports the topmost `[data-spy]` section in view. `sections` is only what rebuilds the watch. */
export function useScrollSpy(
  root: RefObject<HTMLElement | null>,
  sections: unknown,
  onReach: (id: string) => void,
): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: `sections` changes when the watched elements do.
  useEffect(() => {
    const elements = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-spy]') ?? []);
    if (elements.length === 0) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (changes) => {
        for (const { target, isIntersecting } of changes) {
          if (isIntersecting) visible.add(target);
          else visible.delete(target);
        }
        const id = elements.find((element) => visible.has(element))?.dataset.spy;
        if (id) onReach(id);
      },
      // Below the pinned title row, above the lower part of the page.
      { rootMargin: '-120px 0px -60% 0px' },
    );
    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [root, sections, onReach]);
}
