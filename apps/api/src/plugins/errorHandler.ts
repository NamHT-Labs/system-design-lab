import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError | ZodError | Error, req: FastifyRequest, reply: FastifyReply) => {
    const requestId = req.id;

    if ((err as FastifyError).validation) {
      return reply.status(400).type('application/problem+json').send({
        type: 'https://codetoscale.dev/problems/validation-error',
        title: 'Validation Failed',
        status: 400,
        code: 'VALIDATION_ERROR',
        detail: err.message,
        instance: req.url,
        requestId,
      });
    }

    if (err instanceof ZodError) {
      return reply.status(400).type('application/problem+json').send({
        type: 'https://codetoscale.dev/problems/validation-error',
        title: 'Validation Failed',
        status: 400,
        code: 'VALIDATION_ERROR',
        detail: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '),
        instance: req.url,
        requestId,
      });
    }

    const status = typeof (err as FastifyError).statusCode === 'number' ? (err as FastifyError).statusCode! : 500;
    if (status >= 500) {
      req.log.error({ err, requestId }, 'Unhandled server error');
    }

    return reply.status(status).type('application/problem+json').send({
      type:
        status >= 500
          ? 'https://codetoscale.dev/problems/internal-error'
          : 'https://codetoscale.dev/problems/request-error',
      title: status >= 500 ? 'Internal Server Error' : err.message || 'Request Error',
      status,
      code: (err as FastifyError).code || (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST'),
      detail: status >= 500 ? 'An unexpected error occurred.' : err.message,
      instance: req.url,
      requestId,
    });
  });
}
