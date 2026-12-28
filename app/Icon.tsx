const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  close: 'M6 6l12 12M18 6L6 18',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  filter: 'M4 7h16M7 12h10M10 17h4',
  check: 'M5 13l4 4L19 7',
  merge: 'M6 5v4a5 5 0 0 0 5 5h1M18 5v4a5 5 0 0 1-5 5h-1M12 14v5',
  hourglass: 'M7 4h10M7 20h10M8 4c0 5 8 6 8 10v6M16 4c0 5-8 6-8 10v6',
}

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
}
