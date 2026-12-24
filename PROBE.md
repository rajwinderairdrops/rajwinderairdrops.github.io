# Probe report

Environment probe run on 2026-12-24 from an OpenHands agent sandbox.

## Filesystem facts

`ls /workspace/sell/extensions-hub`

```
ls: cannot access '/workspace/sell/extensions-hub': No such file or directory
```

`ls /workspace/sell/extensions-hub/dist`

```
ls: cannot access '/workspace/sell/extensions-hub/dist': No such file or directory
```

`ls /workspace`

```
project
```

## Credential and API facts

`echo TOKEN_SET=${GH_PAT:+yes}`

```
TOKEN_SET=yes
```

`curl -s -o /dev/null -w "%{http_code}" -H "Authorization: Bearer $GH_PAT" https://api.github.com/user`

```
200
```

Interpretation: the `GH_PAT` secret is present and authenticates successfully against
the GitHub REST API (HTTP 200). The `/workspace/sell/extensions-hub` directory and its
`dist` subdirectory do not exist in this sandbox; `/workspace` contains only `project`
at the time of the probe. No token value is recorded in this file.
