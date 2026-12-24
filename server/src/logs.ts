import type { FastifyRequest } from 'fastify'

// Passed to Fastify, and inherited by every child logger.
export const LOG_OPTIONS = {
  serializers: {
    // No client IP address in the logs, which would keep a history of who used the server.
    req: ({ method, url, host }: FastifyRequest) => ({ method, url, host }),
    error: serializeError,
  },
}

// No other field of the error: the `detail` of a Postgres one holds the values of the row, email addresses included.
function serializeError(error: unknown): unknown {
  if (!(error instanceof Error)) return error

  const { message, stack, cause } = error
  const { code } = error as NodeJS.ErrnoException
  return { type: error.constructor.name, code, message, stack, cause: serializeError(cause) }
}
