# System overview

The screen each person built is added by that person.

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

A payment is recorded only on Approved or Partially Paid. Confirming a payment sets Paid when the balance is zero, and Partially Paid when a balance remains. A diary note does not change the status. Every status change writes a claim history row and a notice.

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
- **Reusable sample list:** list rows and API error messages as a pattern for register screens.
- **Login and authenticator verification:** staff sign-in and Administrator authenticator setup/verification.
- **Policyholder and branch registers:** search, view, create, update, and delete records.
- **Dashboard:** claim metrics, status charts, late-claim follow-up, filters, and CSV download.
- **Claims and evidence:** claim lookup/status actions, claim details, evidence upload, and stored evidence listing.
- **Investigation:** enter findings, recommendation, and reserve.
- **Approval:** review claim and remaining cover, then approve or reject.
- **Payment:** record payments for approved claims, view payment history and remaining balance, confirm or delete pending payments, and open/print completed-payment receipts. This screen is still in progress; the frontend work is paused until the backend provides the endpoints needed for the full payment flow.

Automated frontend tests are also still outstanding.