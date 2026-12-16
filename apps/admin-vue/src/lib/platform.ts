/** Returns the platform-appropriate label for the command palette shortcut. */
export function commandShortcutLabel(
  nav: { platform?: string; userAgent?: string } | undefined = typeof navigator !== 'undefined'
    ? navigator
    : undefined,
): string {
  const source = `${nav?.platform ?? ''} ${nav?.userAgent ?? ''}`;
  return /mac|iphone|ipad|ipod/i.test(source) ? '⌘K' : 'Ctrl K';
}
