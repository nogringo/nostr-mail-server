import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { DomainRepository } from '../types.js'
import { authenticateAdmin } from './auth.js'

type ReportRequest = FastifyRequest<{ Params: { id: string } }>

// Postgres integers.
const MAX_ID = 2 ** 31 - 1

// The messages sent to abuse@, as received.
export function registerAbuseRoutes(app: FastifyInstance, repo: DomainRepository, admins: string[]): void {
  app.get('/admin/abuse-reports/:id', async (request: ReportRequest, reply) => {
    if (authenticateAdmin(request, reply, admins) === null) return reply

    const id = parseId(request.params.id)
    const message = id ? await repo.findAbuseMessage(id) : null
    if (!message) return reply.code(404).send({ error: 'abuse_report_not_found' })

    return reply.type('message/rfc822').send(message)
  })

  app.delete('/admin/abuse-reports/:id', async (request: ReportRequest, reply) => {
    const admin = authenticateAdmin(request, reply, admins)
    if (admin === null) return reply

    const id = parseId(request.params.id)
    if (!id || !(await repo.deleteAbuseReport(id))) return reply.code(404).send({ error: 'abuse_report_not_found' })

    request.log.info({ id, admin }, 'Deleted an abuse report')
    return reply.code(204).send()
  })
}

function parseId(value: string): number | null {
  const id = Number(value)
  return /^\d+$/.test(value) && id >= 1 && id <= MAX_ID ? id : null
}
