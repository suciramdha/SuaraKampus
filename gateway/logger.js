function writeLog(level, message, metadata = {}) {
    const entry = {
        timestamp: new Date().toISOString(),
        level,
        service: 'api-gateway',
        message,
        ...metadata
    }

    console.log(JSON.stringify(entry))
}

export const logger = {
    info: (message, metadata) => writeLog('INFO', message, metadata),
    warn: (message, metadata) => writeLog('WARN', message, metadata),
    error: (message, metadata) => writeLog('ERROR', message, metadata)
}
