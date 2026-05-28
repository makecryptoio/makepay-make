# Security Policy

## Reporting

Report security issues to info@makepay.io.

## Handling credentials

- Store MakePay key secrets only in Make connection password fields.
- Do not include partner keys in examples, tests, support logs, or screenshots.
- Keep `makecomapp.json` origins and local API key files out of shared commits.
- Rotate MakePay partner keys if a Make connection credential is exposed.

## Webhook data

Webhook request records can include merchant or payer metadata. Treat scenario run logs as sensitive when sharing support material.
