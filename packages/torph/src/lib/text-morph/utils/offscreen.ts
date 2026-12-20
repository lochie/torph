const targets = new WeakMap<Element, (outside: boolean) => void>();
let observer: IntersectionObserver | undefined;

export function watchOffscreen(
  element: HTMLElement,
  notify: (outside: boolean) => void,
) {
  if (typeof IntersectionObserver === "undefined") return;
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries)
      targets.get(entry.target)?.(!entry.isIntersecting);
  });
  targets.set(element, notify);
  observer.observe(element);
  return () => {
    targets.delete(element);
    observer!.unobserve(element);
  };
}
