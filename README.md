# Insurance Claims

Staff record an insurance claim, investigate it, approve a payable amount, and confirm payments. A policyholder does not sign in. The screen each person built is added by that person.

The written API list is [docs/api.md](docs/api.md). While the API is running on this PC, `https://localhost:7113/openapi/v1.json` is the generated OpenAPI file. The live site does not publish that file.

## Where it runs

On this PC the React app is `http://localhost:5173` and the API is `https://localhost:7113`. Vite forwards `/api` to that API. The database is SQL Server, database name InsuranceClaims. The connection string name is InsuranceClaims. The local password stays in `appsettings.Development.json`, which is not committed.

The live site is one Azure App Service. It serves the React pages and the API together:

https://insurance-claims-group2-apggfvb6fhe7gdfm.southafricanorth-01.azurewebsites.net

A push to the `dev` branch builds the API and the React app, then deploys them. `GET /api/version` returns the commit that is running. Evidence files are stored on the server disk, not in the database, so a file uploaded on this PC is not on the live site.

## Who uses the system

Five roles sign in: Administrator, Claims Manager, Claims Adjuster, Branch Manager, and Finance Officer. A branch manager is a Claims Manager with a branch. A policyholder does not sign in. A policyholder checks a claim with the policy number, the claim number, and the last four digits of the phone number.

```mermaid
flowchart LR
  manager[Claims Manager]
  adjuster[Claims Adjuster]
  finance[Finance Officer]
  admin[Administrator]
  holder[Policyholder]
  manager --> register[Register a claim]
  manager --> decide[Approve or reject]
  adjuster --> investigate[Investigate]
  finance --> pay[Record a payment]
  admin --> office[Manage the office]
  holder --> lookup[Check a claim status]
```

## How the React app reaches the API

The React app calls `/api`. While it is running locally, Vite forwards `/api` to the API at `https://localhost:7113`. The API reads and writes the InsuranceClaims database. A signed-in request carries the token from login. An Administrator receives that token only after the authenticator code is confirmed. The other roles receive a token from the password.

```mermaid
flowchart LR
  browser[Browser]
  react[React app]
  api[InsuranceClaims API]
  db[InsuranceClaims database]
  browser --> react
  react -->|"/api"| api
  api --> db
```

## How a claim moves through the office

A new claim is Submitted. A Claims Manager or an Administrator moves it to Under Review, or rejects it. Under Review can move to Pending Documents, or be rejected. Pending Documents returns to Under Review after a document is attached. Assigning an adjuster, while the claim is Under Review, moves it to Under Investigation. The assigned adjuster submits the investigation, and the claim becomes Pending Approval. Approval moves it to Approved. A loss at or below the excess is Rejected, with the reason "The loss is not above the excess." The employee who registered the claim cannot approve or reject it.

A payment is recorded only on Approved or Partially Paid. Nobody assigns a finance officer to a payment. An administrator or a finance officer records it and confirms it. A claims manager can open the payment screen and cannot change a payment. Confirming a payment sets Paid when the balance is zero, and Partially Paid when a balance remains.

Payable is the approved amount minus the excess. Cover used is the payable amount of other claims on that policy that are Approved, Partially Paid, or Paid, and whose incident date is inside the current policy dates. A rejected claim adds nothing. Cover still left is the cover amount minus cover used. The claim on the screen does not count its own payable. Paid so far is the sum of Confirmed payments. The balance is payable minus paid so far. A new payment is allowed only when that amount plus every Pending and Confirmed payment is still within the payable amount. Money is stored to two decimal places. There is no payment provider and no SMS.

A diary note does not change the status and is never deleted. Every status change writes a claim history row and a notice in the same save. Claims and policyholders carry a row version. If two people save the same row, the second save returns 409 and the screen reloads.

```mermaid
flowchart TD
  submitted[Submitted]
  review[Under Review]
  docs[Pending Documents]
  investigation[Under Investigation]
  approval[Pending Approval]
  approved[Approved]
  rejected[Rejected]
  partial[Partially Paid]
  paid[Paid]
  submitted --> review
  submitted --> rejected
  review --> docs
  review --> rejected
  docs --> review
  review --> investigation
  investigation --> approval
  approval --> approved
  approval --> rejected
  approved --> partial
  approved --> paid
  partial --> paid
```

# Screens

## Login

Staff sign in with a username and password. The public status check is opened from this page.

## Public status

A policyholder does not sign in. The page asks for the policy number, the claim number, and the last four digits of the phone number. It calls POST /api/public/lookup and shows the claim status.

## Employees, policyholders, branches, and adjusters

These pages list records and can create, update, and delete a record.

- Employees: /employees
- Policyholders: /policyholders
- Branches: /branches
- Adjusters: /adjusters

The same four links are in the left menu and in the mobile menu.

## Screens built by Genga chris

- **Application shell and navigation:** shared menu, unread notice count, responsive navigation, zoom, dark mode, and the five-minute inactivity lock.
- **Login and authenticator verification:** staff sign-in and Administrator authenticator setup/verification.
- **Dashboard:** claim metrics, status charts, late-claim follow-up, filters, and CSV download.
- **Claims and evidence:** claim lookup/status actions, claim details, evidence upload, and stored evidence listing.
- **Investigation:** enter findings, recommendation, and reserve.
- **Approval:** review claim and remaining cover, then approve or reject.
- **Payment:** record Pending payments for Approved or Partially Paid claims; view balances and history; confirm or delete Pending payments; and print receipts for Confirmed payments. The API lists claims that can be paid, searches by claim number or transaction reference, stores the phone, and returns a confirmed payment for a receipt. No payment provider or SMS is called.

Automated frontend tests are also still outstanding.

## How to run it

Start the API first, then the React app. Each one needs its own terminal, opened at the project folder.

API:

```bash
cd backend/InsuranceClaims
dotnet run --launch-profile https
```

The API listens at `https://localhost:7113`. The connection string name is InsuranceClaims. On this PC it is in `backend/InsuranceClaims/appsettings.Development.json`, and that file is not committed.

React app, in the second terminal:

```bash
cd insurance-claim-frontend
npm install
npm run dev
```

`npm install` is only needed the first time, or after the dependencies change. Open `http://localhost:5173`. The page calls `/api`, and Vite forwards those calls to the API.
