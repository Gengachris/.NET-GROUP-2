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


## Petroni – Management and Registration Screens

The following six pages were implemented and integrated into the Insurance Claims System:

1. Login: Provides the login interface for system users.
2. Employee Management: Allows administrators to manage employee records.
3. Policyholder Management: Allows users to register, view, update, and delete policyholder records.
4. Branch Management: Supports branch information management.
5. Adjuster Management: Supports insurance adjuster record management.
6. Public Claim Status: Allows the public to check claim status using the required claim information.

The management pages were integrated into the application's navigation and tested locally to verify their functionality.