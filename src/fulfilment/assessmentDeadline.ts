import { assessmentTimeoutMs } from './assessmentPolicy.ts'

export class AssessmentDeadlineError extends Error {
  constructor() { super('Assessment timed out.') }
}

export async function withAssessmentDeadline<T>(dispatch: (signal: AbortSignal) => Promise<T>, timeoutMs = assessmentTimeoutMs): Promise<T> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new AssessmentDeadlineError())
        controller.abort()
      }, timeoutMs)
    })
    return await Promise.race([deadline, Promise.resolve().then(() => dispatch(controller.signal))])
  } finally {
    clearTimeout(timer)
  }
}
