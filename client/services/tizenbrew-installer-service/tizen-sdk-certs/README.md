# Tizen SDK certificates

Unmodified files from Samsung's `certificate-generator`, published in the official Tizen git
(https://git.tizen.org/cgit/sdk/tools/certificate-generator, branch `tizen_studio`) under the
Apache License 2.0 (see `LICENSE` and `NOTICE`). Tizen Studio ships the same files.

| File | Used for |
|---|---|
| `tizen-developer-ca.cer`, `tizen-developer-ca-privatekey.pem` | "Tizen Developers CA": issues the author certificate created on the TV. |
| `tizen-distributor-signer.p12` | "Tizen Public Distributor Signer": the distributor signature. |

These keys and their passwords are public and protect nothing. The secret part is the author key
each TV creates for itself; it is never in this repo.

Do not swap in the newer files (`tizen-distributor-signer-new.p12`, or the CA from
certificate-generator 0.1.5 and later): TVs below Tizen 7 are reported to refuse them.
