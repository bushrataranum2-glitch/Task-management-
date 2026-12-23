const DOMAIN_LIST_URL = 'https://disposable.github.io/disposable-email-domains/domains.json';
const DOMAIN_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const DOMAIN_FETCH_TIMEOUT_MS = 8_000;

class DisposableDomainListUnavailableError extends Error {
  constructor() {
    super('Email domain validation is temporarily unavailable. Please try again later.');
    this.name = 'DisposableDomainListUnavailableError';
  }
}

let cachedDomains = null;
let cacheExpiresAt = 0;
let pendingLoad = null;

async function loadDomains() {
  try {
    const response = await fetch(DOMAIN_LIST_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(DOMAIN_FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error('Disposable domain list request failed.');
    }

    const list = await response.json();
    if (!Array.isArray(list)) {
      throw new Error('Disposable domain list response was invalid.');
    }

    const domains = new Set(
      list
        .filter((domain) => typeof domain === 'string')
        .map((domain) => domain.trim().toLowerCase())
        .filter(Boolean)
    );

    if (domains.size === 0) {
      throw new Error('Disposable domain list was empty.');
    }

    cachedDomains = domains;
    cacheExpiresAt = Date.now() + DOMAIN_CACHE_TTL_MS;
    return domains;
  } catch {
    throw new DisposableDomainListUnavailableError();
  }
}

async function getDomains() {
  if (cachedDomains && cacheExpiresAt > Date.now()) {
    return cachedDomains;
  }

  if (!pendingLoad) {
    pendingLoad = loadDomains().finally(() => {
      pendingLoad = null;
    });
  }

  return pendingLoad;
}

function isListedDomain(domain, domains) {
  let candidate = domain;

  while (candidate.includes('.')) {
    if (domains.has(candidate)) {
      return true;
    }
    candidate = candidate.slice(candidate.indexOf('.') + 1);
  }

  return false;
}

async function isDisposableEmail(email) {
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  const domains = await getDomains();
  return isListedDomain(domain, domains);
}

module.exports = {
  DisposableDomainListUnavailableError,
  isDisposableEmail,
};
