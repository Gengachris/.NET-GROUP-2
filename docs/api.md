# API

The Insurance Claims API is an ASP.NET Core application. The React app calls it under `/api`. On this PC the API listens at `https://localhost:7113`. On the live site the same app serves the pages and the API.

A signed-in call sends `Authorization: Bearer <token>`. The token lasts 8 hours. It carries the user id, the username, and the role name. A missing or expired token returns 401. A signed-in user whose role is not allowed returns 403.

Errors are one sentence in `{ "message": "..." }`. A claim that someone else saved first returns 409: "Someone else saved this claim. Reload it and try again." Send the `rowVersion` from the latest claim read. Money is rounded to two decimal places.

While the API is running on this PC in Development, the generated OpenAPI file is `https://localhost:7113/openapi/v1.json`. The live site does not publish that file. There is no Swagger page.

`GET /api/version` needs no token. Locally, with no `version.txt`, it returns `{ "commit": "local" }`. On the live site it returns the Git commit that was deployed.

## Sign-in

| Method | Path | Who |
| --- | --- | --- |
| POST | `/api/Auth/login` | Anyone |
| POST | `/api/Auth/confirm` | Administrator, first authenticator setup |

Body: `{ "userName": "", "password": "", "code": "" }`. `code` is the authenticator code. Only an Administrator uses it.

A wrong username, password, or inactive account returns 401. Other roles receive `{ "token", "userId", "userName", "role" }` after the password. An Administrator who has not confirmed an authenticator receives `authenticatorSetup: true`, a `secret`, and an `otpauthUri`, and no token. Send that same username, password, and the first code to `POST /api/Auth/confirm`. After that, login requires the code.

## Public status

| Method | Path | Who |
| --- | --- | --- |
| POST | `/api/public/lookup` | No sign-in |

Body: `{ "policyNumber": "", "claimNumber": "", "phoneLast4": "" }`.

A match returns `{ "status": "" }` only. A mismatch returns 404. Five failed attempts from the same address in one minute return 429.

## Claims

Administrator, Claims Manager, and Claims Adjuster may read a claim. An adjuster only sees a claim assigned to that adjuster. Administrator and Claims Manager register a claim, change the early statuses, assign an adjuster, and approve.

| Method | Path | Who writes | Purpose |
| --- | --- | --- | --- |
| GET | `/api/Claims` | | List. Optional `status`, `claimNumber`, `branchId`. |
| GET | `/api/Claims/{id}` | | One claim, including `rowVersion`. |
| GET | `/api/Claims/{id}/cover` | | Cover amount, cover used, cover still left. |
| GET | `/api/Claims/{id}/notes` | | Diary notes. A note never changes status and is never deleted. |
| GET | `/api/Claims/{id}/history` | | Status history. `NewStatus` is returned as `newStatus`. |
| GET | `/api/Claims/{id}/evidence` | | File names and sizes. The file bytes stay on disk. |
| POST | `/api/Claims` | Administrator, Claims Manager | Register. Status becomes Submitted. |
| PUT | `/api/Claims/{id}/status` | Administrator, Claims Manager | Early status change. |
| POST | `/api/Claims/{id}/notes` | Administrator, Claims Manager, Claims Adjuster | Add a diary note. |
| POST | `/api/Claims/{id}/evidence` | Administrator, Claims Manager, Claims Adjuster | Upload one pdf, jpg, or png, at most 10 MB. |
| PUT | `/api/Claims/{id}/adjuster` | Administrator, Claims Manager | Assign the branch adjuster. Status becomes Under Investigation. |
| PUT | `/api/Claims/{id}/approve` | Administrator, Claims Manager | Approve, or reject when the loss is not above the excess. |

Register body:

```json
{
  "policyHolderId": 0,
  "branchId": 0,
  "incidentDate": "2026-12-07",
  "claimAmount": 0,
  "incidentDescription": "",
  "incidentLocation": ""
}
```

The incident date must fall inside the policy dates and cannot be after today. A second accident for the same policyholder in the past seven days still saves, and the response adds a warning.

Status body: `{ "status": "", "rejectionReason": "", "remarks": "", "rowVersion": "" }`.

These changes go through this path:

- Submitted to Under Review, or Rejected
- Under Review to Pending Documents, or Rejected
- Pending Documents back to Under Review, only after a file is attached

Rejected needs a reason. The employee who registered the claim cannot reject it. Partially Paid, Paid, Under Investigation, Pending Approval, and Approved are not set on this path.

Assign body: `{ "adjusterId": 0, "rowVersion": "" }`. The claim must be Under Review and have no adjuster. The adjuster must be active and in the claim's branch.

Approve body: `{ "approvedAmount": 0, "rowVersion": "" }`. The claim must be Pending Approval. The person who registered it cannot approve it. An account with no approval limit is refused. Payable is approved amount minus excess. Payable must be within the cover still left and within that account's approval limit. Approved amount cannot be above the claim amount. If the approved amount is not above the excess, the claim becomes Rejected with the reason "The loss is not above the excess."

Cover still left is the policy cover minus the payable amounts of other claims on that policy that are Approved, Partially Paid, or Paid, and whose incident date is inside the current policy dates. The claim being read does not count itself. A rejected claim adds nothing.

Every status change writes one ClaimHistory row and one Notice in the same save. A diary note does not.

## Investigations

Claims Adjuster only. The adjuster must be the one assigned to the claim.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/Investigations` | Claims assigned to the signed-in adjuster that are Under Investigation, or that already have that adjuster's investigation. |
| POST | `/api/Investigations/{claimId}` | Save findings. Status stays Under Investigation. |
| PUT | `/api/Investigations/{claimId}/submit` | Submit. The claim becomes Pending Approval. |

Save body: `{ "findings": "", "recommendedAmount": 0, "remarks": "" }`.

Submit body: `{ "reserveAmount": 0, "rowVersion": "" }`.

## Payments

Read: Administrator, Claims Manager, Finance Officer. Record, delete, and confirm: Administrator and Finance Officer. A Claims Manager can read and cannot change a payment. Nobody assigns a finance officer to a payment.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/Payments/eligible` | Claims in Approved or Partially Paid, with balances. |
| GET | `/api/Payments/search?q=` | Match a claim number or a transaction reference. At most 50 claims. |
| GET | `/api/Payments/claim/{claimId}` | Pending and Confirmed payments, totals, and the claim `rowVersion`. |
| POST | `/api/Payments/claim/{claimId}` | Record a Pending payment. |
| DELETE | `/api/Payments/{id}` | Delete a Pending payment. Returns 204. |
| PUT | `/api/Payments/{id}/confirm` | Confirm it. The claim becomes Paid or Partially Paid. |
| GET | `/api/Payments/{id}/receipt` | One Confirmed payment. A Pending payment is not returned. |

Record body: `{ "amount": 0, "payeeName": "", "phone": "", "paymentMethod": "" }`. The phone may be omitted and cannot be longer than 50 characters. The new amount plus every Pending and Confirmed payment must stay within the payable amount. The claim must be Approved or Partially Paid.

Confirm body: `{ "rowVersion": "", "transactionReference": "" }`. `rowVersion` is the claim's, not the payment's. Paid so far is the sum of Confirmed payments. A zero balance sets Paid. A remaining balance sets Partially Paid.

## Notices

Any signed-in user sees only that user's notices.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/Notices` | That user's notices, newest first. |
| GET | `/api/Notices/unread` | `{ "unread": 0 }`. |
| PUT | `/api/Notices/{id}/read` | Mark one notice read. |

## Dashboard

Any of the five roles.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/Dashboard` | Counts by status, open claims, and claims with no change for 7 days. Optional `status`, `branchId`, `late`. |
| GET | `/api/Dashboard/csv` | The same rows as a CSV file. |

A Claims Adjuster does not receive the payment totals.

## Employees

Administrator only.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/Employees` | List. |
| GET | `/api/Employees/{id}` | One employee. The password is never returned. |
| POST | `/api/Employees` | Create. The password is at least 6 characters and is stored as a hash. |
| PUT | `/api/Employees/{id}` | Update. An empty password leaves the old one. |
| DELETE | `/api/Employees/{id}` | Delete. Returns 204. An employee who already has work must be turned off instead. |

Body fields: `userName`, `email`, `password`, `roleId`, `branchId`, `approvalLimit`, `isActive`. The signed-in administrator cannot delete that same account, turn it off, or remove its Administrator role.

## Policyholders, branches, and adjusters

| Method | Path | Who may read | Who may create, update, delete |
| --- | --- | --- | --- |
| `/api/PolicyHolders` | Administrator, Claims Manager | same |
| `/api/Branches` | Any signed-in user | Administrator |
| `/api/Adjusters` | Administrator, Claims Manager, Branch Manager | Administrator |

Each of the three supports `GET`, `GET /{id}`, `POST`, `PUT /{id}`, and `DELETE /{id}`. Delete returns 204. Adjusters also have `GET /api/Adjusters/{id}/claims`.

A policyholder has one policy. Required fields are first name, last name, policy number, start date, end date, cover above zero, and excess of zero or more. The end date must be after the start date. An update sends the policyholder `rowVersion`.

A branch needs a branch number and a branch name.

An adjuster is linked to a user whose role is Claims Adjuster, and to one branch.
