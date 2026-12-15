# {{Feature title}}: {{service name from the service map}}

Source: {{Confluence page link, or path of the requirements draft or spec used as the source, identical in every spec for the feature}}

## Acceptance criteria

{{Numbered, one testable statement each, about what this service does, with the source criteria in brackets, e.g. "[req 9]" or "[req 9, 11]". Use exact values: paths, parameters, status codes, message texts, limits. Cover empty, invalid-input and failure cases.}}

## Contract changes

{{One bullet per route, event or table this service provides or depends on for the feature. "None" if none. For each:

- **Provides** or **Depends on** `<route, event or table>` (consumer or provider: <service>). What changes, and whether it is breaking.
  - Input: each parameter or field with its type, whether it is required, and its default.
  - Output: the full shape, with units, formats and ordering.
  - Errors: each status or failure, and when it happens.
  - Other side: path of the other service's spec.

Both sides' specs state the same shapes.}}

## Files expected to change

{{One per line, path relative to the service folder: "`<path>`, new: <why>" or "`<path>`, changed: <why>". List every file, including tests, config, seeds and docs: `implement` stops at any file not listed here.}}

## Open questions

{{Numbered, each with who decides. Once answered, move the answer into the criteria or contract and remove the question. "None." when settled: `to-tickets` stops while any remain.}}
