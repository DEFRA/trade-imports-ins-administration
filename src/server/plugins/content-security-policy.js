const govukFrontendInlineScriptHash =
  "'sha256-GUQ5ad8JK5KmEWmROf3LZd9ge94daqNvd8xy9YS1iDw='"

const policy = [
  "base-uri 'self'",
  "connect-src 'self' wss data: https://www.google.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "default-src 'self'",
  "font-src 'self' data:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'frame-src https://www.googletagmanager.com',
  "img-src 'self' data:",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  `script-src 'self' ${govukFrontendInlineScriptHash} https://*.googletagmanager.com https://*.google-analytics.com`,
  "style-src 'self'",
  "worker-src 'self'"
].join(';')

const headersOf = (response) =>
  response.isBoom ? response.output.headers : response.headers

const mayHoldHtml = (response) => {
  const contentType = headersOf(response)['content-type']
  return !contentType || contentType === 'text/html'
}

const setPolicyOnHtmlResponses = (request, h) => {
  if (request.method !== 'options' && mayHoldHtml(request.response)) {
    headersOf(request.response)['Content-Security-Policy'] = policy
  }
  return h.continue
}

/**
 * Sets the service's Content-Security-Policy header on every response that
 * is HTML, or has no content type yet, apart from OPTIONS requests.
 * @satisfies {import('@hapi/hapi').Plugin}
 */
const contentSecurityPolicy = {
  plugin: {
    name: 'content-security-policy',
    register(server) {
      server.ext('onPreResponse', setPolicyOnHtmlResponses)
    }
  }
}

export { contentSecurityPolicy }
