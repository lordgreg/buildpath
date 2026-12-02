# PoE 2 build seeds

This directory is intentionally empty until a guide has authored, reviewed
progression steps and checkpoint evidence. Do not add synthetic seeds here:
fixtures for validator and infrastructure tests belong under
`scripts/poe2/builds/fixtures/`.

The compiler emits an empty verified catalogue while this directory has no
JSON seeds. The standalone verifier fails if the directory is missing or
empty, so a misconfigured verification run cannot be mistaken for success.
