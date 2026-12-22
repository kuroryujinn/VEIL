# Vault contract foundation

Run `npm ci`, `npm run compile`, and `npm test` from this directory.
Solidity 0.8.34 is pinned locally so compilation does not download a compiler.

Implemented:
- `ConfidentialAsset`: OpenZeppelin ERC-7984 wrapper with Zama configuration, reusable for the underlying and each tranche. Eighteen-decimal assets wrap into six-decimal encrypted balances at rate 1e12. Fractional dust stays with the sender.
- `TrancheShare`: Alpha/Core/Prime ERC-20 shares, only their deploying vault may mint or burn.
- `EphirumVault`: immutable per-tranche batcher authorization, aggregate deposit custody, exact incoming balance checks and one-time batcher refunds. Pending deposits are tracked separately; shares remain unissued.
- Local tests exercise encrypted transfers, owner-only decryption, wrong-contract input rejection, proof-checked unwrapping and replay prevention, custody authorization and share issuance restrictions.

This is a foundation, not a usable yield vault. Epoch settlement, coverage checks, strategies, confidential batchers/router, keeper and frontend integration are pending. No deployment or live network test has been performed. Tests use Zama's local FHEVM mock, not live coprocessors or KMS.

The pinned Zama config supports local chain 31337, Sepolia 11155111 and Ethereum 1; it rejects BSC 56/97. BSC support in PROJECT.md is a planning assumption and must be verified before implementing deployment configuration. No network or private key is configured here.

Shielding and unshielding reveal amounts publicly; confidential transfers hide amounts, not addresses. Future aggregate batches can reveal individuals when participation is low. Do not pass individual users' clear amounts to the vault's aggregate intake.

Upstream references: https://www.zama.org/confidential-vaults and https://github.com/OpenZeppelin/openzeppelin-confidential-contracts .
