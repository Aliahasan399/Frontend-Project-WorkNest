export function describeStorageError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Browser storage is full. Export your workspace, remove large attachments, then try again.'
  }
  if (error instanceof Error) return error.message
  return 'Browser storage is unavailable.'
}
