# Tranche reference calculations

`tranches.ts` implements the pre-settlement mark: fee waiver, pooled loss
carryforward, Alpha → Core → Prime losses, Prime → Core → Alpha income,
prorated annual targets and floor-rounded share quotes. Inputs and outputs use
bigint 18-decimal base units; rates use basis points. The baseline is the sum of
prior finalized tranche assets. Gross assets exclude pending deposits and funded
claims. No floating-point conversions are used.

From `frontend`, run `npm test` and `npm run typecheck` using the existing tools.
The illustrative annual fixture uses 15,000 / 45,000 / 40,000 starting assets,
4% Prime, 6% Core and a 10% performance fee. These are test parameters, not
approved launch economics.

This is a calculation reference, not an executable vault. Coverage-constrained
partial fills, per-request settlement/dust, deposit admission and terminal
reconciliation are not implemented yet. Share quotes do not admit requests or
update the ledger. A live zero-NAV tranche rejects deposits; requests must be
carried or canceled by the future settlement layer. Empty pools require explicit
reconciliation outside the mark function.
