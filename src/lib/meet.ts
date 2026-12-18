/** Turns a pasted Google Meet link or code into a clean link, or null when it isn't one. */
export function readMeet(typed: string): string | null {
  const code = /^(?:https?:\/\/)?(?:meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})(?:[/?#].*)?$/i.exec(typed.trim())?.[1]
  return code ? `https://meet.google.com/${code.toLowerCase()}` : null
}
