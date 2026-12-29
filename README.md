# trade-imports-ins-administration

[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_trade-imports-ins-administration&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=DEFRA_trade-imports-ins-administration)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_trade-imports-ins-administration&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=DEFRA_trade-imports-ins-administration)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=DEFRA_trade-imports-ins-administration&metric=coverage)](https://sonarcloud.io/summary/new_code?id=DEFRA_trade-imports-ins-administration)

Core delivery platform Node.js Frontend Template.

- [Requirements](#requirements)
  - [Node.js](#nodejs)
- [Server-side Caching](#server-side-caching)
- [Redis](#redis)
- [The session page](#the-session-page)
- [The backends](#the-backends)
- [Local Development](#local-development)
  - [Setup](#setup)
  - [Development](#development)
  - [Production](#production)
  - [Npm scripts](#npm-scripts)
  - [Update dependencies](#update-dependencies)
  - [Formatting](#formatting)
    - [Windows prettier issue](#windows-prettier-issue)
- [Docker](#docker)
  - [Development image](#development-image)
  - [Production image](#production-image)
  - [Docker Compose](#docker-compose)
  - [Dependabot](#dependabot)
  - [SonarCloud](#sonarcloud)
- [Licence](#licence)
  - [About the licence](#about-the-licence)

## Requirements

### Node.js

Please install Node Version Manager [nvm](https://github.com/creationix/nvm)

To use the correct version of Node.js for this application, via nvm:

```bash
cd trade-imports-ins-administration
nvm use
```

## Server-side Caching

We use Catbox for server-side caching. By default the service will use CatboxRedis when deployed and CatboxMemory for
local development.
You can override the default behaviour by setting the `SESSION_CACHE_ENGINE` environment variable to either `redis` or
`memory`.

Please note: CatboxMemory (`memory`) is _not_ suitable for production use! The cache will not be shared between each
instance of the service and it will not persist between restarts.

## Redis

Redis is an in-memory key-value store. Every instance of a service has access to the same Redis key-value store similar
to how services might have a database (or MongoDB). All frontend services are given access to a namespaced prefixed that
matches the service name. e.g. `my-service` will have access to everything in Redis that is prefixed with `my-service`.

If your service does not require a session cache to be shared between instances or if you don't require Redis, you can
disable setting `SESSION_CACHE_ENGINE=false` or changing the default value in `src/config/index.js`.

On CDP the session cache is a Redis Cluster reached over TLS, trusted through a certificate in a `TRUSTSTORE_` variable
that `@defra/hapi-secure-context` adds. The stack and CI run one plain Redis, so `npm run test:redis-cluster` takes that
path instead: it starts a three-node Redis cluster that accepts only TLS in Testcontainers, trusted only through a
self-signed certificate in `TRUSTSTORE_REDIS_CLUSTER`, then writes a session too large for the cookie and reads it back
through the server `createServer` builds. It needs Docker and `openssl`, and host ports 6379 to 6381 free (the workspace
stack publishes its Redis on 6379, so stop the stack first), because each node announces its own port to the client. CI
runs it in Run Pull Request Checks; the default `npm test` skips it. The cluster's image is the `FROM` line of
[`test-helpers/containers/redis.Dockerfile`](test-helpers/containers/redis.Dockerfile), which Dependabot moves.

## Proxy

On CDP every outbound call goes through the forward proxy `HTTP_PROXY` names, and CDP sets it when it deploys the
service. [`setupProxy`](src/server/common/helpers/proxy/setup-proxy.js) wires it one way when it is set:

- `fetch`: npm undici's `ProxyAgent` is the global dispatcher, so every client's `fetch` goes through the proxy. An
  `http://` target is sent to the proxy as an absolute URL, and an `https://` target as a `CONNECT` tunnel.
- Wreck, and Bell through it: Node's own `http.Agent` and `https.Agent` with `proxyEnv`, so no package patches Node's
  HTTP modules for the whole process.

Only `HTTP_PROXY`, through config, decides whether a call goes through the proxy: `http_proxy`, `HTTPS_PROXY`,
`https_proxy` and `NO_PROXY` are not read, so every call, `cdp-int` hosts included, goes through the proxy as CDP designs
it. `NODE_USE_ENV_PROXY=1` was not chosen: it reaches only Node's default agents and the default fetch dispatcher, not
Wreck's own agents, and it is read once at process start, so no test could switch it.

With no proxy the clients' `fetch` and Wreck calls keep Node's defaults, and so do their connect timeouts. The stack and
CI set no proxy, so [`setup-proxy.real.test.js`](src/server/common/helpers/proxy/setup-proxy.real.test.js) sends a real
`fetch` and a real Wreck call, over HTTP and HTTPS, through a local recording proxy and checks the request lines it saw.

## Content security policy and shutdown

[`contentSecurityPolicy`](src/server/plugins/content-security-policy.js) sets one `Content-Security-Policy` header, in an
`onPreResponse` extension, on every response that is HTML or has no content type yet, apart from OPTIONS requests. It
sends no nonce, because no template reads one, and none of the old-browser variants (`X-WebKit-CSP`,
`X-Content-Security-Policy`), which only browsers that cannot reach a GOV.UK service read.

[`stopOnShutdownSignals`](src/server/plugins/graceful-stop.js) stops the server on SIGINT or SIGTERM, letting requests in
flight finish for up to ten seconds while it refuses new connections, then exits. It listens for the signals only while
the server runs, so tests that start and stop servers leave no listeners behind.

## The session page

`GET /next/session` shows the INS session the `__Host-ins-session` cookie names: the user's name, organisation, approved
roles and when the session was last used. Nothing links to it. It is served only when `TRADE_IMPORTS_AUTH_URL`, the INS
auth service, and `INS_PUBLIC_BASE_URL`, the routing proxy's address, are both set. It needs no Defra ID sign-in.

- It asks the auth service's `POST /sessions/checks`, passing on the cookie's value and the browser's `Sec-Fetch-Site`,
  `Sec-Fetch-Mode`, `Sec-Fetch-Dest` and `Accept` headers as `Ins-Browser-Fetch-Site`, `Ins-Browser-Fetch-Mode`,
  `Ins-Browser-Fetch-Dest` and `Ins-Browser-Accept`, so a page load moves the session's last-seen time on. Not under the
  browser's names: Node's `fetch` sends its own `Sec-Fetch-Mode: cors`.
- With no cookie, or a session the auth service refuses, it sends the browser to `/auth/next/sign-in` on
  `INS_PUBLIC_BASE_URL`, returning to the page. Through the routing proxy the page is at
  `/administration/next/session`: the proxy sends `X-Forwarded-Prefix: /administration`, and the page puts that prefix
  back on the return path. A prefix that is not a path is left out, and logged.
- It waits `TRADE_IMPORTS_AUTH_TIMEOUT_MS` (5 seconds by default) for the auth service, then answers 500 and logs it.

## The backends

- The animals and plants backends count their pages of notification reference numbers from 0, and so do the
  notification pages' calls to them.
- Replaying a notification asks the animals backend to publish its outbox events to SNS FIFO again, in aggregate version
  order. The backend holds the outbox and changes nothing in it.
- On the dead-letter queue page, "replay all" and "delete all" only start the work on the dynamics gateway: replay all
  starts an SQS message move back to the source queue, and delete all purges the queue, which can take up to 60 seconds
  to finish. Listing the queue sends no admin secret.

## Local Development

### Setup

Install application dependencies:

```bash
npm install
```

### Git hooks

Install git hooks (optional)

```bash
npm run git:hooks
```

### Development

To run the application in `development` mode run:

```bash
npm run dev
```

### Production

To mimic the application running in `production` mode locally run:

```bash
npm start
```

### Npm scripts

All available Npm scripts can be seen in [package.json](./package.json)
To view them in your command line run:

```bash
npm run
```

### Update dependencies

To update dependencies use [npm-check-updates](https://github.com/raineorshine/npm-check-updates):

> The following script is a good start. Check out all the options on
> the [npm-check-updates](https://github.com/raineorshine/npm-check-updates)

```bash
ncu --interactive --format group
```

### Formatting

#### Windows prettier issue

If you are having issues with formatting of line breaks on Windows update your global git config by running:

```bash
git config --global core.autocrlf false
```

## Docker

### Development image

> [!TIP]
> For Apple Silicon users, you may need to add `--platform linux/amd64` to the `docker run` command to ensure
> compatibility fEx: `docker build --platform=linux/arm64 --no-cache --tag trade-imports-ins-administration`

Build:

```bash
docker build --target development --no-cache --tag trade-imports-ins-administration:development .
```

Run:

```bash
docker run -p 3000:3000 trade-imports-ins-administration:development
```

### Production image

Build:

```bash
docker build --no-cache --tag trade-imports-ins-administration .
```

Run:

```bash
docker run -p 3000:3000 trade-imports-ins-administration
```

### Docker Compose

A local environment with:

- Floci (replacing Localstack) for AWS services (S3, SQS)
- Redis
- MongoDB
- This service.
- A commented out backend example.

```bash
docker compose up --build -d
```

### Dependabot

We have added an example dependabot configuration file to the repository. You can enable it by renaming
the [.github/example.dependabot.yml](.github/example.dependabot.yml) to `.github/dependabot.yml`

### SonarCloud

Instructions for setting up SonarCloud can be found in [sonar-project.properties](./sonar-project.properties).

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government license v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
