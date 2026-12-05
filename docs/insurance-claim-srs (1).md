# Insurance Claim Tracking System

ACADEMIC SOFTWARE REQUIREMENTS

Insurance Claim Tracking System

Software Requirements Specification

Version 1.3 · 22 November 2026

C# · ASP.NET Core Razor Pages

Entity Framework Core · Microsoft SQL Server

| | |
|---|---|
| Project name | Insurance Claim Tracking System |
| Project type | Academic software development project |
| Programming language | C# |
| Application framework | ASP.NET Core Razor Pages |
| Data access | Entity Framework Core |
| Database | Microsoft SQL Server |
| Document version | 1.3 |
| Date | 22 November 2026 |
| Supersedes | Version 1.2, 22 November 2026 |

---

## Document purpose

This document defines the functional and non-functional requirements of the Insurance Claim Tracking System. It is the reference for analysis, design, development, implementation, and testing of the academic project.

The system is developed in C# on ASP.NET Core using Razor Pages, with Entity Framework Core and Microsoft SQL Server. That stack follows the lecturer requirement to use ASP.NET Core Razor Pages, and it follows the shape of the sample healthcare system: a web application, related tables, roles, and a workflow in which one group of users records work and another group approves it.

The purpose of the system is unchanged. Company employees register policyholders, manage branches and adjusters, register and track insurance claims, investigate incidents, approve or reject claims, and record compensation payments.

Version 1.1 does not remove the modules, requirements, business rules, or workflows from version 1.0. It records the required technology, completes two missing relationships, and adds the use cases, domain classes, and timeline requested by the proposal format.

## Document revision history

| Version | Date | Description | Author |
|---|---|---|---|
| 1.0 | 18 November 2026 | Initial requirements document. | Project team |
| 1.1 | 21 November 2026 | Technology set to ASP.NET Core Razor Pages and Entity Framework Core. Added Adjusters.UserId, Claims.BranchId, the Partially Paid status, investigation statuses, use cases, domain classes, and the project timeline. All version 1.0 modules and requirements are retained. | Project team |
| 1.2 | 22 November 2026 | Added Delete for a policyholder, branch, or adjuster that is not used by a claim, for an investigation that is still In Progress, and for a payment that is still Pending. Claims and completed payments stay. | Project team |
| 1.3 | 22 November 2026 | Each role can filter the claim report and, where allowed, the payment report, then download the filtered rows as a CSV file. | Project team |

## Contents

- 1. Introduction
- 2. Technology and application structure
- 3. System users and roles
- 4. Functional requirements
- 5. Use cases
- 6. Database requirements and design
- 7. Domain classes
- 8. Business rules
- 9. Claim processing and payment workflow
- 10. Non-functional requirements
- 11. Project timeline

---

## 1. Introduction

### 1.1 Project overview

The Insurance Claim Tracking System helps an insurance company manage and monitor claims submitted for its policyholders. Authorised employees use one web application to manage policyholders, branches, adjusters, claims, investigations, approvals, and compensation payments.

The application reduces manual record keeping, keeps one current status for every claim, and gives managers a dashboard of the work in progress. Policyholders do not log in. Employees act for them. This matches an internal company system, in the same way the sample healthcare system separates the work of staff from the records of patients.

### 1.2 Problem statement

Manual insurance claim management creates these problems:

- Staff cannot easily see how far a claim has progressed.
- Claim records are lost or entered twice.
- Assigning a claim to an adjuster is slow.
- Investigation findings are kept outside the claim file.
- Approval and rejection have no clear record of who decided, when, and why.
- Compensation payments are hard to reconcile with the approved amount.
- Management reports take too long to prepare.

The system addresses those problems with one database, a fixed claim status path, a history row for every important status change, and role-based pages.

### 1.3 Project objectives

- 1. Register and manage insurance policyholders.
- 2. Manage company branches and insurance adjusters.
- 3. Register claims and track each claim through a defined status path.
- 4. Assign a claim to an adjuster.
- 5. Let the assigned adjuster record investigation findings and a recommended amount.
- 6. Let an authorised claims manager approve or reject the claim.
- 7. Record payments against an approved claim, including part payments.
- 8. Show a dashboard of claim counts and amounts.
- 9. Keep claim records accurate, restricted by role, and available to the employees who need them.

### 1.4 Project scope

The project covers the internal management of insurance claims. It has nine modules:

- User authentication and authorization.
- Policyholder management.
- Branch management.
- Adjuster management.
- Claim management.
- Investigation management.
- Claim review and approval.
- Payment management.
- Dashboard and reports.

### 1.5 Out of scope

The first implementation does not include:

- An online payment gateway.
- SMS or email notification to policyholders.
- Integration with other insurance companies.
- A login for policyholders. Employees register the policyholder and the claim.
- More than one role on the same user account. Each employee has one role.

A separate InsurancePolicies table can be added later if one customer needs several policies. For this project each policyholder has one unique policy number.

---

## 2. Technology and application structure

The lecturer requires ASP.NET Core Razor Pages. The application is an ASP.NET Core Web App that uses the Razor Pages model, not ASP.NET Web Forms and not MVC controllers. Every teammate uses the same .NET version and the same project template.

| Layer | Choice | Where it lives |
|---|---|---|
| Language | C# | The Razor Page model and the domain classes |
| User interface | ASP.NET Core Razor Pages | Pages folder, one folder per module |
| Shared layout | Razor layout page | Pages/Shared/_Layout.cshtml |
| Page logic | PageModel handlers | OnGet loads a page. OnPost saves a form. |
| Authorization | ASP.NET Core roles | [Authorize(Roles = "...")] on each page |
| Passwords | A password hash | PasswordHash. The plain password is never stored. |
| Database | Microsoft SQL Server | One database for all nine modules |
| Data access | Entity Framework Core | One DbContext. Migrations create the tables. |
| Connection | Connection string | appsettings.json |

A page that changes data uses a parameterized save through Entity Framework Core. Queries that search or filter also go through the context, so user input is never concatenated into SQL. Approval and payment updates that must succeed or fail together run inside one database transaction.

### 2.1 Pages

Each module is a set of Razor Pages under Pages. The layout supplies the same navigation on every page after login.

| Area | Pages | Who can open them |
|---|---|---|
| Account | Login, Logout | Everyone can open Login. Logout requires a signed-in user. |
| Users | List, Create, Edit role and active flag | System Administrator |
| PolicyHolders | List, Create, Edit, Delete, Details, Search | Administrator and Claims Manager |
| Branches | List, Create, Edit, Delete | System Administrator. Others may view. |
| Adjusters | List, Create, Edit, Delete, Deactivate | System Administrator |
| Claims | List, Create, Edit, Details, Assign, Filter | Claims Manager. Adjuster sees assigned claims. |
| Investigations | Create, Delete a draft, and submit | Claims Adjuster |
| Approvals | Queue, Approve, Reject | Claims Manager |
| Payments | Queue, Record, Delete a pending payment, History, Receipt | Finance Officer |
| Dashboard | Totals, recent claims, branch filter | All signed-in roles, with branch figures for the Branch Manager |
| Reports | Filter, then download the claim report or the payment report | Each role downloads only the rows that role is allowed to see |

OnGet fills the lists and the form. OnPostCreate, OnPostUpdate, OnPostDelete, OnPostAssign, OnPostApprove, OnPostReject, and OnPostPay handle the actions. After a successful save the page reloads its list, so the user sees the new row without restarting the application.

---

## 3. System users and roles

Every employee has one account and one role. The role is a row in Roles, stored on the user as RoleId. The signed-in role is what the Authorize attribute checks. A user is not given several roles.

### 3.1 System Administrator

The administrator manages the application.

- Create and manage employee accounts.
- Assign the single role for each account and deactivate an account.
- Register and update branches.
- Register and update adjusters, and link each adjuster to a user account and a branch.
- View system records.

### 3.2 Claims Manager

The claims manager supervises claim processing.

- Register policyholders and view their claims.
- Register a claim and assign it to an active adjuster.
- Review the latest submitted investigation.
- Approve or reject the claim and record a rejection reason when the claim is rejected.
- Monitor claim processing and the dashboard.

### 3.3 Claims Adjuster

The adjuster investigates incidents that have been assigned to them.

- View only the claims assigned to their adjuster record.
- Record findings, the investigation date, remarks, and a recommended amount.
- Submit the investigation for managerial review.
- The adjuster cannot approve or reject the claim. Approval stays with the claims manager.

### 3.4 Branch Manager

The branch manager oversees one branch. This role is retained from version 1.0.

- View the branch record.
- View the adjusters assigned to that branch.
- View the claims lodged at that branch.
- View claim statistics for that branch on the dashboard.

### 3.5 Finance Officer

The finance officer records compensation after a claim is approved.

- View approved claims that still have a balance.
- Record a payment and its status.
- View payment history and search it.
- Open a receipt page for a completed payment. The browser print command produces the paper copy.

### 3.6 Permission summary

| Role | Claims | Decision | Main work |
|---|---|---|---|
| Administrator | View | No | Accounts, branches, adjusters |
| Claims Manager | Create, assign, update | Approve or reject | Claim supervision |
| Claims Adjuster | Assigned claims only | No | Investigation |
| Branch Manager | Claims for one branch | No | Branch supervision |
| Finance Officer | Approved claims | No | Payments and receipts |

---

## 4. Functional requirements

The requirement numbers from version 1.0 are unchanged.

### 4.1 Module 1: User authentication and authorization

Employees sign in before they open a protected page. Login accepts the username or the email, plus the password. The password check uses the stored hash. A failed login stays on the login page. Logout clears the authentication cookie.

| ID | Requirement |
|---|---|
| FR-001 | Allow an authorised employee to log in with username or email, and a password. |
| FR-002 | Validate the credentials against the hashed password. |
| FR-003 | Keep unsigned users out of protected pages. |
| FR-004 | Allow the administrator to create employee accounts. |
| FR-005 | Assign one role to each user. |
| FR-006 | Provide logout. |
| FR-007 | Restrict each operation to the roles in section 3. |
| FR-008 | Store passwords only as a hash. |

Users

| Field | Type | Description |
|---|---|---|
| UserId | INT | Primary key, identity |
| Username | VARCHAR(50) | Unique username |
| Email | VARCHAR(100) | Unique email |
| PasswordHash | VARCHAR(255) | Hashed password |
| RoleId | INT | Foreign key to Roles. One role. |
| IsActive | BIT | Account status. Inactive users cannot sign in. |
| CreatedAt | DATETIME | When the account was created |

Roles contains RoleId (primary key) and RoleName. The seeded names are Administrator, Claims Manager, Claims Adjuster, Branch Manager, and Finance Officer.

### 4.2 Module 2: Policyholder management

A policyholder is the person covered by the company. An employee registers the person. The policyholder has no login. For this project each policyholder has one policy number. A policyholder entered by mistake can be deleted while that person has no claims.

| ID | Requirement |
|---|---|
| FR-009 | Register a policyholder. |
| FR-010 | Display registered policyholders. |
| FR-011 | Update policyholder information. |
| FR-012 | Search policyholders by name, email, phone, or policy number. |
| FR-013 | From a policyholder, show every claim registered for that person. |
| FR-014 | Validate the email address and the phone number. |
| FR-015 | Reject a duplicate policy number. |
| FR-083 | Delete a policyholder who has no claims. If a claim exists, keep the row and tell the user it is in use. |

| Field | Type | Description |
|---|---|---|
| PolicyHolderId | INT | Primary key, identity |
| FirstName | VARCHAR(50) | First name |
| LastName | VARCHAR(50) | Last name |
| Email | VARCHAR(100) | Email address |
| Phone | VARCHAR(20) | Telephone number |
| PolicyNumber | VARCHAR(50) | Unique policy number |
| Address | VARCHAR(200) | Residential address |
| CreatedAt | DATETIME | Registration date |

### 4.3 Module 3: Branch management

| ID | Requirement |
|---|---|
| FR-016 | Register a branch. |
| FR-017 | Display all branches. |
| FR-018 | Update branch information. |
| FR-019 | Display the adjusters assigned to a branch. |
| FR-020 | Let users with permission view branch information. |
| FR-021 | Reject a duplicate branch number. |
| FR-084 | Delete a branch that has no adjusters and no claims. If either exists, keep the row and tell the user it is in use. |

| Field | Type | Description |
|---|---|---|
| BranchId | INT | Primary key, identity |
| BranchNumber | VARCHAR(30) | Unique branch number |
| BranchName | VARCHAR(100) | Branch name |
| Location | VARCHAR(200) | Branch address |
| Phone | VARCHAR(20) | Branch telephone |
| Email | VARCHAR(100) | Branch email |
| IsActive | BIT | Branch status |

### 4.4 Module 4: Adjuster management

An adjuster is both a professional record and a person who signs in. UserId links the adjuster row to exactly one user account with the Claims Adjuster role. BranchId places the adjuster at one branch.

| ID | Requirement |
|---|---|
| FR-022 | Register an adjuster. |
| FR-023 | Display registered adjusters. |
| FR-024 | Update adjuster information. |
| FR-025 | Associate each adjuster with one branch. |
| FR-026 | Display the claims assigned to an adjuster. |
| FR-027 | Deactivate an adjuster. A deactivated adjuster cannot receive new claims. |
| FR-028 | Reject a duplicate professional licence number. |
| FR-085 | Delete an adjuster who has no assigned claims and no investigations. An adjuster who already has work is deactivated instead, so the old claims still have a person on them. |

| Field | Type | Description |
|---|---|---|
| AdjusterId | INT | Primary key, identity |
| UserId | INT | Foreign key to Users. Unique. Added in version 1.1. |
| FirstName | VARCHAR(50) | First name |
| LastName | VARCHAR(50) | Last name |
| LicenseNumber | VARCHAR(50) | Unique licence number |
| Email | VARCHAR(100) | Email |
| Phone | VARCHAR(20) | Telephone |
| BranchId | INT | Foreign key to Branches |
| IsActive | BIT | Employment status |

### 4.5 Module 5: Claim management

Claim management is the centre of the system. An employee registers a claim for an existing policyholder, at a branch. The system generates the claim reference. The claim can stay unassigned until a manager selects an adjuster.

| ID | Requirement |
|---|---|
| FR-029 | Register a new claim. |
| FR-030 | Generate a unique claim reference number. |
| FR-031 | Associate every claim with an existing policyholder. |
| FR-032 | Assign an active adjuster to a claim. |
| FR-033 | Display registered claims. |
| FR-034 | Search by claim number or policyholder name or policy number. |
| FR-035 | Filter claims by status. |
| FR-036 | Display the full claim, its investigations, its history, and its payments. |
| FR-037 | Allow an authorised employee to update claim details while the claim is still early in the path. |
| FR-038 | Track the current status. |
| FR-039 | Reject a duplicate claim reference number. |
| FR-040 | Validate that the claim amount is greater than zero and that the incident date is not after the claim date. |

| Field | Type | Description |
|---|---|---|
| ClaimId | INT | Primary key, identity |
| ClaimNumber | VARCHAR(50) | Unique reference, generated by the system |
| ClaimDate | DATETIME | Date the claim was registered |
| IncidentDate | DATETIME | Date the incident occurred |
| ClaimAmount | DECIMAL(18,2) | Amount requested |
| ApprovedAmount | DECIMAL(18,2) | Amount approved. Empty until approval. |
| IncidentDescription | VARCHAR(MAX) | What happened |
| IncidentLocation | VARCHAR(200) | Where it happened |
| Status | VARCHAR(30) | Current status |
| RejectionReason | VARCHAR(MAX) | Required when status is Rejected. Otherwise empty. |
| PolicyHolderId | INT | Foreign key to PolicyHolders |
| BranchId | INT | Foreign key to Branches. Added in version 1.1. |
| AdjusterId | INT | Foreign key to Adjusters. Empty until the claim is assigned. |

#### 4.5.1 Claim status values

The status path, including Partially Paid from the payment workflow, is:

- Submitted. The claim has been registered.
- Under Review. A manager is looking at the new claim before assignment.
- Under Investigation. An adjuster has been assigned and the investigation is open.
- Pending Approval. The investigation has been submitted.
- Approved. The manager accepted the claim.
- Rejected. The manager declined the claim.
- Partially Paid. At least one completed payment exists and a balance remains. Added to this list in version 1.1.
- Paid. The approved amount has been paid in full.
- Pending Documents. Optional status when the file is waiting for more information.

The normal path is Submitted, Under Review, Under Investigation, Pending Approval, then Approved or Rejected. An approved claim may become Partially Paid and then Paid. A rejected claim stops. It cannot move to Partially Paid or Paid.

### 4.6 Module 6: Investigation management

The assigned adjuster records findings and a recommended settlement. A claim may have more than one investigation, for example a follow-up visit. The claims manager reviews the latest investigation whose status is Submitted. An adjuster cannot approve their own investigation.

| ID | Requirement |
|---|---|
| FR-041 | Let an adjuster view only claims assigned to them. |
| FR-042 | Record investigation findings. |
| FR-043 | Record the investigation date. |
| FR-044 | Record a recommended compensation amount. |
| FR-045 | Record remarks. |
| FR-046 | Submit a completed investigation, which moves the claim to Pending Approval. |
| FR-047 | Prevent the adjuster from approving the claim. |
| FR-086 | Delete an investigation that is still In Progress and belongs to the signed-in adjuster. A Submitted investigation stays, because a manager may already be reading it. |

| Field | Type | Description |
|---|---|---|
| InvestigationId | INT | Primary key, identity |
| ClaimId | INT | Foreign key to Claims |
| AdjusterId | INT | Foreign key to Adjusters. Must be the adjuster assigned to the claim. |
| InvestigationDate | DATETIME | Date of the investigation |
| Findings | VARCHAR(MAX) | Findings |
| RecommendedAmount | DECIMAL(18,2) | Recommended settlement |
| Remarks | VARCHAR(MAX) | Additional observations |
| InvestigationStatus | VARCHAR(30) | In Progress or Submitted |

### 4.7 Module 7: Claim review and approval

The claims manager decides a claim that is Pending Approval. The page shows the findings and the recommended amount. The manager enters the final approved amount, or a rejection reason.

| ID | Requirement |
|---|---|
| FR-048 | Display claims awaiting approval. |
| FR-049 | Display findings and the recommended amount. |
| FR-050 | Allow a claims manager to approve. |
| FR-051 | Allow a claims manager to reject. |
| FR-052 | Require a rejection reason. |
| FR-053 | Let the manager enter the final approved amount. |
| FR-054 | The approved amount must not exceed the requested claim amount. |
| FR-055 | Update the claim status to Approved or Rejected. |
| FR-056 | Record the manager who decided. This is stored on the ClaimHistory row as ChangedBy. |
| FR-057 | Record the date and time of the decision on that same history row. |

Approval rules

- Only a claim in Pending Approval can be approved or rejected.
- Only a claims manager can make that decision.
- The approved amount is greater than zero.
- The approved amount is less than or equal to the requested amount.
- A rejection includes a reason.
- A rejected claim cannot be paid.
- An approved claim can be paid.

### 4.8 Module 8: Payment management

The finance officer records payments for approved claims. The system stores the payment. It does not call a bank or a mobile-money gateway. A completed payment can be opened as a receipt page and printed from the browser.

| ID | Requirement |
|---|---|
| FR-058 | Display approved claims that still have a balance, including Partially Paid claims. |
| FR-059 | Allow a finance officer to record a payment. |
| FR-060 | Associate every payment with an existing approved claim. |
| FR-061 | Record the payment amount. |
| FR-062 | Record the payment date. |
| FR-063 | Record the payment method. |
| FR-064 | Record a transaction reference when one is available. |
| FR-065 | Support payment statuses Pending, Completed, and Failed. |
| FR-066 | Show payment history. |
| FR-067 | Search payments by claim number or transaction reference. |
| FR-068 | Provide a receipt page for a completed payment. |
| FR-069 | Calculate the remaining balance. |
| FR-070 | Set the claim to Paid when completed payments equal the approved amount. |
| FR-087 | Delete a payment whose status is still Pending, so a payment typed by mistake can be removed before it counts. A Completed or Failed payment stays. |

| Field | Type | Description |
|---|---|---|
| PaymentId | INT | Primary key, identity |
| ClaimId | INT | Foreign key to Claims |
| PaymentAmount | DECIMAL(18,2) | Amount of this payment |
| PaymentDate | DATETIME | Payment date |
| PaymentMethod | VARCHAR(30) | Bank Transfer, Cash, or Mobile Money |
| PaymentStatus | VARCHAR(30) | Pending, Completed, or Failed |
| TransactionReference | VARCHAR(100) | Reference, when available |
| RecordedBy | INT | Foreign key to Users. The finance officer. |

Payment rules

- Only an Approved or Partially Paid claim can receive a payment.
- The payment amount is greater than zero.
- The sum of Completed payments cannot exceed the approved amount.
- Failed payments are not included in that sum.
- A Pending payment is not treated as completed.
- The claim becomes Paid only when the completed sum equals the approved amount.
- If a payment fails, the claim stays Approved or Partially Paid, depending on the completed sum so far.
- A Pending payment may be deleted. A Completed or Failed payment is not deleted.

Remaining balance = Approved amount minus the sum of completed payments.

Example. Approved amount 500,000 RWF. First completed payment 200,000 RWF. Second completed payment 100,000 RWF. Remaining balance 200,000 RWF. The claim stays Partially Paid until the balance is zero.

### 4.9 Module 9: Dashboard and reports

The dashboard is the home page after login. Figures respect the signed-in role. A branch manager sees the branch they are responsible for.

| ID | Requirement |
|---|---|
| FR-071 | Total number of claims. |
| FR-072 | Number of claims that are not yet Approved, Rejected, or Paid. |
| FR-073 | Number of approved claims. |
| FR-074 | Number of rejected claims. |
| FR-075 | Number of paid claims. |
| FR-076 | A list of recent claims. |
| FR-077 | Total requested amount. |
| FR-078 | Total approved amount. |
| FR-079 | Total of completed payments. |
| FR-080 | A claim report and a payment report. |
| FR-081 | Filter either report by a start date, an end date, and a status. |
| FR-082 | A branch manager sees and downloads figures for one branch only. |
| FR-088 | Download the rows that match the current filter as a CSV file. The file contains the filtered list, not the whole database. |
| FR-089 | The claim report columns are claim number, dates, policyholder, branch, adjuster, status, amount requested, and amount approved. |
| FR-090 | The payment report columns are claim number, payment date, amount, method, status, and transaction reference. An adjuster does not receive this report. |

The dashboard shows: total claims, pending claims, approved claims, rejected claims, paid claims, total requested amount, total approved amount, total amount paid, and recent claim activity.

The Reports page has two filters and a Download button. The download is a CSV file of whatever is on the screen after the filter.

| Role | Claim report | Payment report |
|---|---|---|
| Administrator | All claims that match the filter | All payments that match the filter |
| Claims Manager | All claims that match the filter | All payments that match the filter |
| Finance Officer | Approved, Partially Paid, and Paid claims | All payments that match the filter |
| Branch Manager | Claims lodged at that branch | Payments for claims at that branch |
| Claims Adjuster | Claims assigned to that adjuster | No payment report |

The signed-in role is applied before the filter. An adjuster who chooses status Approved still receives only their own approved claims.

---

## 5. Use cases

Policyholders are records, not actors. An employee starts every use case. The diagram below is the actor-to-goal view of the nine modules.

| Actor | Use case | Result |
|---|---|---|
| Any employee | UC-01 Sign in | A valid active user reaches the dashboard. The role decides which links appear. |
| Any employee | UC-02 Sign out | The authentication cookie is cleared. |
| Administrator | UC-03 Create an employee | A user row is stored with one role and a password hash. |
| Administrator | UC-04 Maintain a branch | The branch is created, updated, or deleted when it has no adjusters and no claims. |
| Administrator | UC-05 Maintain an adjuster | The adjuster is linked to one user and one branch. Delete is allowed only before any claim or investigation exists. |
| Claims Manager | UC-06 Register a policyholder | A policyholder is stored with a unique policy number. |
| Claims Manager | UC-17 Delete an unused policyholder | The row is removed only when that person has no claims. Otherwise the page says the record is in use. |
| Claims Manager | UC-07 Register a claim | A claim is stored as Submitted, with a generated claim number, a policyholder, and a branch. |
| Claims Manager | UC-08 Search and filter claims | The list shows the matching claims. |
| Claims Manager | UC-09 Assign an adjuster | AdjusterId is set and the claim moves to Under Investigation. A history row is written. |
| Claims Adjuster | UC-10 Record and submit findings | An investigation is stored as Submitted. The claim moves to Pending Approval. A draft still In Progress can be deleted. |
| Claims Manager | UC-11 Approve a claim | ApprovedAmount is stored. Status becomes Approved. A history row stores the manager and the time. |
| Claims Manager | UC-12 Reject a claim | A reason is required. Status becomes Rejected. The claim cannot be paid. |
| Finance Officer | UC-13 Record a payment | A payment row is stored. A Pending row can be deleted. Once Completed, the balance is recalculated and the claim becomes Partially Paid or Paid. |
| Finance Officer | UC-14 Open a receipt | A completed payment is shown on a page that the browser can print. |
| Branch Manager | UC-15 Monitor a branch | The page shows that branch's adjusters, claims, and totals. |
| Authorised roles | UC-16 Read the dashboard | Counts and amounts match the claims the role is allowed to see. |
| Authorised roles | UC-18 Filter and download a report | The CSV file contains only the filtered rows that role is allowed to see. |

> **[Figure 1 — image not included in the converted text]**

Figure 1. Use cases by actor. Each use case is one Razor Page action.

---

## 6. Database requirements and design

### 6.1 Database overview

Microsoft SQL Server stores the data. Entity Framework Core is the only data-access path used by the Razor Pages. The first migration creates the tables, the primary keys, the foreign keys, and the unique indexes.

### 6.2 Tables

- Users
- Roles
- PolicyHolders
- Branches
- Adjusters
- Claims
- Investigations
- ClaimHistory
- Payments

Version 1.1 adds columns. It does not add or remove a table.

### 6.3 Relationships

| From | To | Relationship | Rule |
|---|---|---|---|
| Roles | Users | One to many | Users.RoleId |
| Users | Adjusters | One to one | Adjusters.UserId, unique |
| Branches | Adjusters | One to many | Adjusters.BranchId |
| PolicyHolders | Claims | One to many | Claims.PolicyHolderId |
| Branches | Claims | One to many | Claims.BranchId |
| Adjusters | Claims | One to many | Claims.AdjusterId, optional until assignment |
| Claims | Investigations | One to many | Investigations.ClaimId |
| Adjusters | Investigations | One to many | Investigations.AdjusterId |
| Claims | ClaimHistory | One to many | ClaimHistory.ClaimId |
| Users | ClaimHistory | One to many | ClaimHistory.ChangedBy |
| Claims | Payments | One to many | Payments.ClaimId |
| Users | Payments | One to many | Payments.RecordedBy |

> **[Figure 2 — image not included in the converted text]**

Figure 2. Database diagram as the foreign-key map. Reading down the claim column gives the working chain: a policyholder and a branch own a claim, an adjuster may be assigned, investigations and history and payments hang off that claim.

### 6.4 Keys and uniqueness

Every table has an integer identity primary key. Foreign keys reference an existing row. The database also enforces these unique values:

- Users.Username and Users.Email.
- Roles.RoleName.
- PolicyHolders.PolicyNumber.
- Branches.BranchNumber.
- Adjusters.LicenseNumber and Adjusters.UserId.
- Claims.ClaimNumber.

### 6.5 Claim history

ClaimHistory records a status change. The page inserts a history row in the same transaction as the status update. The previous status is not discarded. It remains in the older history rows, and the claim row holds the current status.

| Field | Type | Description |
|---|---|---|
| HistoryId | INT | Primary key, identity |
| ClaimId | INT | Foreign key to Claims |
| OldStatus | VARCHAR(30) | Status before the change |
| NewStatus | VARCHAR(30) | Status after the change |
| ChangedBy | INT | Foreign key to Users |
| ChangeDate | DATETIME | When the change was saved |
| Remarks | VARCHAR(MAX) | Why the status changed |

### 6.6 Status transitions that are refused

- Rejected cannot move to Partially Paid or Paid.
- Paid cannot go back to Approved.
- A claim cannot reach Pending Approval without a Submitted investigation.
- A claim cannot be approved from Submitted. It has to pass through investigation.
- A payment cannot be recorded against a Submitted, Under Review, Under Investigation, Pending Approval, or Rejected claim.

---

## 7. Domain classes

Each table has one C# class. The property names match the columns. Entity Framework Core maps these classes. Identity primary keys are generated by the database, so the create pages do not ask the user for them.

Role

```csharp
public class Role
{
    public int RoleId { get; set; }
    public string RoleName { get; set; }
}
```

User

```csharp
public class User
{
    public int UserId { get; set; }
    public string Username { get; set; }
    public string Email { get; set; }
    public string PasswordHash { get; set; }
    public int RoleId { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
}
```

PolicyHolder

```csharp
public class PolicyHolder
{
    public int PolicyHolderId { get; set; }
    public string FirstName { get; set; }
    public string LastName { get; set; }
    public string Email { get; set; }
    public string Phone { get; set; }
    public string PolicyNumber { get; set; }
    public string Address { get; set; }
    public DateTime CreatedAt { get; set; }
}
```

Branch

```csharp
public class Branch
{
    public int BranchId { get; set; }
    public string BranchNumber { get; set; }
    public string BranchName { get; set; }
    public string Location { get; set; }
    public string Phone { get; set; }
    public string Email { get; set; }
    public bool IsActive { get; set; }
}
```

Adjuster

```csharp
public class Adjuster
{
    public int AdjusterId { get; set; }
    public int UserId { get; set; }
    public string FirstName { get; set; }
    public string LastName { get; set; }
    public string LicenseNumber { get; set; }
    public string Email { get; set; }
    public string Phone { get; set; }
    public int BranchId { get; set; }
    public bool IsActive { get; set; }
}
```

Claim

```csharp
public class Claim
{
    public int ClaimId { get; set; }
    public string ClaimNumber { get; set; }
    public DateTime ClaimDate { get; set; }
    public DateTime IncidentDate { get; set; }
    public decimal ClaimAmount { get; set; }
    public decimal? ApprovedAmount { get; set; }
    public string IncidentDescription { get; set; }
    public string IncidentLocation { get; set; }
    public string Status { get; set; }
    public string RejectionReason { get; set; }
    public int PolicyHolderId { get; set; }
    public int BranchId { get; set; }
    public int? AdjusterId { get; set; }
}
```

Investigation

```csharp
public class Investigation
{
    public int InvestigationId { get; set; }
    public int ClaimId { get; set; }
    public int AdjusterId { get; set; }
    public DateTime InvestigationDate { get; set; }
    public string Findings { get; set; }
    public decimal RecommendedAmount { get; set; }
    public string Remarks { get; set; }
    public string InvestigationStatus { get; set; }
}
```

ClaimHistory

```csharp
public class ClaimHistory
{
    public int HistoryId { get; set; }
    public int ClaimId { get; set; }
    public string OldStatus { get; set; }
    public string NewStatus { get; set; }
    public int ChangedBy { get; set; }
    public DateTime ChangeDate { get; set; }
    public string Remarks { get; set; }
}
```

Payment

```csharp
public class Payment
{
    public int PaymentId { get; set; }
    public int ClaimId { get; set; }
    public decimal PaymentAmount { get; set; }
    public DateTime PaymentDate { get; set; }
    public string PaymentMethod { get; set; }
    public string PaymentStatus { get; set; }
    public string TransactionReference { get; set; }
    public int RecordedBy { get; set; }
}
```

---

## 8. Business rules

- 1. Every claim belongs to an existing policyholder.
- 2. Every claim belongs to an existing branch.
- 3. Every claim has a unique claim reference number.
- 4. A claim amount is greater than zero.
- 5. The incident date is on or before the claim registration date.
- 6. An adjuster belongs to a valid branch and to exactly one user account.
- 7. A claim may remain unassigned until a manager selects an adjuster.
- 8. Only the assigned adjuster may submit findings for that claim.
- 9. Only a claims manager may approve or reject a claim.
- 10. A claim needs a submitted investigation before it can be approved or rejected.
- 11. The approved amount does not exceed the requested amount.
- 12. A rejected claim has a rejection reason.
- 13. Only an approved or partially paid claim may receive a payment.
- 14. The sum of completed payments does not exceed the approved amount.
- 15. A claim is Paid only when that sum equals the approved amount.
- 16. Every important status change inserts a ClaimHistory row in the same save as the claim update.
- 17. A user performs only the operations of their one role.
- 18. An inactive user cannot sign in, and an inactive adjuster cannot be assigned.
- 19. A policyholder, branch, or adjuster can be deleted only when no claim depends on that row.
- 20. An investigation can be deleted only while its status is In Progress.
- 21. A payment can be deleted only while its status is Pending.
- 22. A claim, a submitted investigation, a completed payment, and a history row are not deleted.
- 23. A downloaded report contains only the rows the signed-in role is allowed to see, after the date and status filter.

---

## 9. Claim processing and payment workflow

### 9.1 Claim processing

- 1. An employee registers the policyholder if that person is not already stored.
- 2. The employee submits a claim at a branch.
- 3. The system generates the claim number and sets the status to Submitted.
- 4. The claims manager reviews the claim.
- 5. The manager assigns an active adjuster. The status becomes Under Investigation.
- 6. The adjuster records findings and a recommended amount.
- 7. The adjuster submits the investigation. The status becomes Pending Approval.
- 8. The manager reviews the latest submitted investigation.
- 9. The manager approves, entering an approved amount, or rejects, entering a reason.
- 10. A rejected claim stops. The reason is kept on the claim and in history.
- 11. An approved claim becomes eligible for payment.

### 9.2 Payment

- 1. The finance officer opens approved and partially paid claims.
- 2. The officer selects a claim.
- 3. The page shows the approved amount, the completed payments, and the remaining balance.
- 4. The officer enters the amount, the method, and the transaction reference.
- 5. The payment is stored with its status.
- 6. When the status is Completed, the balance is recalculated.
- 7. If the balance is zero, the claim becomes Paid.
- 8. If the balance is still above zero, the claim becomes Partially Paid.
- 9. The officer can open the receipt for a completed payment.

### 9.3 Status path

Submitted → Under Review → Under Investigation → Pending Approval → Approved or Rejected.

From Approved the path continues to Partially Paid when a balance remains, and to Paid when the balance is zero. Pending Documents may be used when the file is waiting. It returns to the review path. It never jumps to Paid.

---

## 10. Non-functional requirements

### 10.1 Security

- Passwords are stored as hashes.
- Protected pages require a signed-in user.
- Role checks restrict each page and each post handler.
- Entity Framework Core parameterizes commands, which blocks SQL injection from form input.
- A page shows only the records that role is allowed to see. An adjuster does not receive another adjuster's claims.
- Error pages do not show connection strings, SQL, or password hashes.

### 10.2 Performance

- Ordinary pages load the rows they display, not the whole database.
- Search and status filters run in the database query.
- Lists used by a form, such as active adjusters and branches, are loaded once for that page request.

### 10.3 Reliability

- A saved row remains stored after the user leaves the page.
- The claim update and its history row commit together. If one fails, neither is kept.
- The payment insert and the claim status update commit together.

### 10.4 Data integrity

- Required fields are rejected when they are empty, both on the form and in the model.
- Primary keys are unique and generated as identities.
- Foreign keys reference existing rows.
- Amounts are decimals with two places. A non-numeric amount is rejected.
- Duplicate policy numbers, branch numbers, licence numbers, usernames, emails, and claim numbers are rejected.

### 10.5 Usability

- The layout, navigation, and form labels stay the same on every module.
- A failed save shows a message next to the form, and the values the user typed remain on the page.
- A successful save shows a confirmation and the refreshed list.
- Destructive actions, such as rejecting a claim, ask for the required reason before they save.

### 10.6 Maintainability

- Pages are grouped by module under the Pages folder.
- Domain classes and the DbContext are separate from the page models.
- Names of classes, pages, and properties match the tables in this document.
- Shared checks, such as the remaining-balance calculation and the history insert, live in one place and are called by the pages.

---

## 11. Project timeline

Four people build the system from this document. The first block is shared, because every later page needs the project, the database, and login. After that, each person owns a module from the page through the save. Work follows the dependency order so that assignment can select a real adjuster and payment can select a real approved claim.

| Order | Work | Depends on | Done when |
|---|---|---|---|
| 1. Shared | Razor Pages project, SQL Server database, Entity Framework Core model, migration, five roles, login, logout, layout, and role checks. | This document | A seeded administrator can sign in and an unsigned visitor cannot open a module page. |
| 2. Records | Policyholders and branches, including search, unique numbers, and delete when the row is unused. | Shared login | A manager can register a policyholder and delete one who has no claims. An unused branch can be deleted. |
| 3. Adjusters | Adjuster pages with UserId and BranchId, deactivation, and delete before any assignment. | Users and branches | An adjuster can sign in and is tied to one branch. An unused adjuster can be deleted. |
| 4. Claims | Register, search, filter, assign, investigation, and claim history. | Policyholders, branches, adjusters | A claim can move from Submitted to Pending Approval with a history row at each change. |
| 5. Decision and money | Approval, rejection, payments, delete of a pending payment, balance, Paid and Partially Paid, receipt page. | A claim in Pending Approval | A pending payment can be removed. An approved amount can be paid in two parts and the second part sets the claim to Paid. |
| 6. Dashboard and reports | The eight totals, recent claims, date and status filters, and a CSV download of the filtered claim report and payment report. | Claims and payments | Each role can filter its own rows and download that list. An adjuster cannot download another adjuster's claims. |
| 7. Demonstration | Sample data for one claim that is approved and paid, one claim that is rejected, and one claim still under investigation. | All modules | Each role can be demonstrated from login to its own pages. |

The suggested calendar is five working blocks: shared foundation, master records, claims and investigations, approval and payments, then dashboard and demonstration. The team can overlap blocks 2 and 3 once the migration in block 1 has created the tables.

End of version 1.3. The requirements in version 1.0 remain in force. Version 1.3 lets each role filter a report and download that filtered list.
