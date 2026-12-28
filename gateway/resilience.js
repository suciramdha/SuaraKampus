const breakers = new Map()

function getBreaker(serviceName) {
  if (!breakers.has(serviceName)) {
    breakers.set(serviceName, {
      state: 'CLOSED',
      failures: 0,
      openedAt: null,
      probeInProgress: false
    })
  }

  return breakers.get(serviceName)
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function resilientFetch({
  serviceName,
  url,
  options = {},
  timeoutMs = 5000,
  maxRetries = 2,
  failureThreshold = 3,
  resetTimeoutMs = 15000
}) {
  const breaker = getBreaker(serviceName)
  const now = Date.now()

  // ======================================
  // CIRCUIT BREAKER: OPEN
  // ======================================

  if (breaker.state === 'OPEN') {
    if (now - breaker.openedAt < resetTimeoutMs) {
      const error = new Error(`${serviceName} circuit sedang OPEN`)
      error.code = 'CIRCUIT_OPEN'
      throw error
    }

    breaker.state = 'HALF_OPEN'
  }

  // ======================================
  // CIRCUIT BREAKER: HALF_OPEN
  // Hanya satu request untuk menguji service
  // ======================================

  if (breaker.state === 'HALF_OPEN') {
    if (breaker.probeInProgress) {
      const error = new Error(`${serviceName} sedang diuji`)
      error.code = 'CIRCUIT_OPEN'
      throw error
    }

    breaker.probeInProgress = true
  }

  const method = (options.method || 'GET').toUpperCase()
  const canRetry = ['GET', 'HEAD'].includes(method)

  let lastError

  try {
    const attempts = canRetry ? maxRetries + 1 : 1

    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetch(url, {
          ...options,
          signal: AbortSignal.timeout(timeoutMs)
        })

        if (response.status >= 500) {
          throw new Error(
            `Upstream ${serviceName} mengembalikan HTTP ${response.status}`
          )
        }

        // Service merespons normal, tutup circuit.
        breaker.state = 'CLOSED'
        breaker.failures = 0
        breaker.openedAt = null

        return response
      } catch (error) {
        lastError = error

        if (attempt < attempts - 1) {
          const delay = 300 * (2 ** attempt)
          await sleep(delay)
        }
      }
    }

    throw lastError
  } catch (error) {
    breaker.failures++

    if (
      breaker.state === 'HALF_OPEN' ||
      breaker.failures >= failureThreshold
    ) {
      breaker.state = 'OPEN'
      breaker.openedAt = Date.now()
    }

    throw error
  } finally {
    breaker.probeInProgress = false
  }
}

export function getCircuitStatus() {
  return Object.fromEntries(
    [...breakers.entries()].map(([name, breaker]) => [
      name,
      {
        state: breaker.state,
        failures: breaker.failures
      }
    ])
  )
}