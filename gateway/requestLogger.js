import { randomUUID } from 'node:crypto'
import { logger } from './logger.js'

export function requestLogger(req, res, next) {
    const requestId = randomUUID()
    const startTime = process.hrtime.bigint()

    req.requestId = requestId

    res.setHeader('X-Request-Id', requestId)

    res.on('finish', () => {
        const durationMs = Number(
            process.hrtime.bigint() - startTime
        ) / 1_000_000

        logger.info('HTTP request completed', {
            request_id: requestId,
            method: req.method,
            path: req.path,
            status_code: res.statusCode,
            duration_ms: Number(durationMs.toFixed(2))
        })
    })

    next()
}
