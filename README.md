# Insurance Claims

Staff sign in, register a claim, investigate it, approve a payable amount, and confirm payments. A policyholder checks a status without an account.

- [System overview](docs/system-overview.md) describes the roles, the claim path, the money rules, and the live site.
- [API](docs/api.md) lists every route, who may call it, and what the body contains.

On this PC, run the API with `dotnet run --launch-profile https` from `backend/InsuranceClaims`. It listens at `https://localhost:7113`. In a second terminal, run `npm run dev` from `insurance-claim-frontend` and open `http://localhost:5173`.

The live site is https://insurance-claims-group2-apggfvb6fhe7gdfm.southafricanorth-01.azurewebsites.net . `GET /api/version` shows the commit that is deployed.
