# Security

Please **do not** open a public issue for vulnerabilities.

Report them privately with GitHub Security Advisories on this repository. Include
the quireth version you’re running and enough detail to reproduce.

quireth sends the passages and the question for a turn to the provider the
learner configured, using the key the learner stored. The key lives in the OS
keychain (or, on a headless Linux box, a `0600` file in the app config
directory); it is sent only in that provider’s request headers. There is no
quireth server and no account.

The lesson renderer treats model output as untrusted. A malformed lesson is
rejected by the schema before it reaches a renderer; embedded HTML is not
executed.

The provider you choose sees the text of the pages a lesson draws on. If a
course is confidential, that is the trust boundary to consider.
