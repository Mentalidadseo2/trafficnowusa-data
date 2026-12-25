# trafficnowusa-data

Collectors that read public traffic data feeds from US state agencies and send the normalized data to trafficnowusa.com. They run on GitHub Actions (US servers) because some feeds do not answer connections from outside the US.

| Workflow | Source | Schedule |
|---|---|---|
| `ca.yml` | California Highway Patrol CAD feed (incidents) | every 5 min |
| `keepalive.yml` | keeps scheduled workflows active | monthly |

Secrets: `TNU_KEY` (WordPress → Tools → TNU Data). Never commit keys.
