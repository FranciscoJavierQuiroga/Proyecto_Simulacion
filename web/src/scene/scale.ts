export function interceptorScale(): number {
  return 2.0
}

export function threatScale(kind: string): number {
  return kind === 'skimmer' ? 2.35 : 2.85
}

export function threatLength(kind: string): number {
  return kind === 'skimmer' ? 2.4 : 3.1
}
