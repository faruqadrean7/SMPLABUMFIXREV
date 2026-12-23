# Runtime Manifest

This repository uses one production runtime at a time. The production host uses
the systemd/Apache stack; Docker Compose is reserved for development and
staging and must not run beside the production services on the same host.

## Production

| Service | Owner | Port/role | Count |
| --- | --- | --- | --- |
| `sistlabum-web` | systemd user service | web application on `3101` | 1 |
| `sistlabum-fpm` | systemd user service | PHP-FPM application pool | 1 pool |
| `sistlabum-caddy` | systemd user service | API gateway on `8000` | 1 |
| `sistlabum-queue` | systemd user service | queue worker | 1 logical worker group |
| scheduler | systemd timer/explicit single runner | scheduled jobs | exactly 1 |
| PostgreSQL | systemd user service | primary database | exactly 1 |
| Redis | systemd user service | cache, session, queue, locks | exactly 1 |

The CBT scheduler must use a distributed lock and run only on the primary
server. Web CBT nodes are stateless and must not run a second scheduler or a
second PostgreSQL/Redis instance.

## Development and staging

Docker Compose may provide isolated dependencies for development or staging.
It is not a second production deployment. Before switching runtime, stop the
previous stack and verify that ports `3101`, `8000`, PostgreSQL, and Redis are
owned by the selected stack.

## Release guardrails

- Deploy only from the protected `develop` workflow after CI succeeds.
- Do not change runtime ownership and application code in the same release
  without a rollback plan.
- Keep this manifest aligned with `deploy/systemd/`, `deploy/switch-runtime.sh`,
  and the deployment workflow.
