/** The real message is injected at build time; the repository only holds a placeholder. */
export function resolveFinalMessage(fromEnv: string | undefined, placeholder: string): string {
  return fromEnv?.trim() || placeholder;
}
