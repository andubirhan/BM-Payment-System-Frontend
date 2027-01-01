# POS Tax VAT System - Full Project Documentation

## 1. Purpose and scope

This document describes the current implementation of the POS Tax VAT System across two repositories:

- Backend: `C:\Users\andub\IdeaProjects\POS_Tax_VAT_System`
- Frontend: `D:\GitHubRepository\POS_TAX_VAT_Payment_frontend`

The system combines:

- POS transaction creation and lifecycle management
- Sale and purchase payment workflows
- Finance document lookup and approval
- Bank/terminal payment simulation or live bank integration
- VAT, withholding VAT, customer fee, and pricing calculations
- Pre-authorizations, capture, cancel, refund, and reversal
- Fiscal authority submission and fiscal receipt reporting
- Search, reports, dashboard, item inventory, settings, and system health
- Authentication and role-based access
- Fixture/live data modes

This document describes the current code behavior. It does not assume that every future external adapter is already implemented.

## 2. High-level architecture

```text
React frontend
  -> protected routes and authenticated UI
  -> Axios API client
  -> Spring Boot REST API
       -> controllers
       -> services
       -> repositories
       -> PostgreSQL
       -> Finance API client
       -> bank/payment processor
       -> fiscal authority client
       -> item/inventory sync client
```

The frontend uses:

- React
- React Router
- Axios
- Tailwind CSS
- Lucide icons
- local fixture mode or HTTP mode
- AuthContext and ProtectedRoute
- ErrorContext/ErrorDisplay

The backend uses:

- Spring Boot
- Spring MVC REST controllers
- Spring Data JPA
- PostgreSQL
- Flyway migrations
- Spring Security/JWT
- Finance API HTTP client
- fixture/live bank payment profiles
- fiscal authority client
- encryption/hash services
- scheduled retry/expiry services

## 3. Repository structure

### 3.1 Backend

Important backend paths:

- `src/main/java/.../controller` - REST endpoints
- `src/main/java/.../service` - transaction, pricing, approval, retry, fiscal, item, configuration logic
- `src/main/java/.../repository` - JPA/native queries
- `src/main/java/.../model` - database entities
- `src/main/java/.../dto` - request/response objects
- `src/main/java/.../client` - Finance/bank/fiscal HTTP clients
- `src/main/java/.../fixture` - fixture profile implementations
- `src/main/java/.../api/finance` - Finance API proxy/controller
- `src/main/java/.../security` - JWT, encryption, hash, security filters
- `src/main/java/.../exception` - domain exceptions
- `src/main/resources/db/migration` - Flyway schema migrations
- `src/main/resources/fixtures` - fixture terminal scenarios/test data
- `src/test/java` - unit/integration tests

### 3.2 Frontend

Important frontend paths:

- `src/App.jsx` - route registration
- `src/pages` - route-level screens
- `src/components` - shared UI/components
- `src/components/ui` - base button/input/card/table UI
- `src/lib/api.js` - API endpoints and client methods
- `src/lib/pricing.js` - VAT/fee calculation and tender validation helper
- `src/lib/withholding.js` - withholding amount extraction
- `src/lib/apiError.js` - API error normalization/reporting
- `src/lib/mockStore.js` - browser fixture transaction storage
- `src/lib/mockTransactionTemplates.js` - fixture template storage
- `src/contexts/AuthContext.jsx` - authentication state
- `src/contexts/ErrorContext.jsx` - global API error context
- `src/features/pos-terminal/deviceBridge.js` - terminal simulation bridge

## 4. Frontend routes

Protected routes:

- `/` - dashboard
- `/transactions/new` - create purchase or pre-authorization
- `/transaction-actions` - capture, cancel authorization, refund, reversal
- `/mock-transaction-files` - test transaction fixture builder
- `/payment-router` - choose sale/purchase and load Finance document
- `/terminal/purchase` - bank sale terminal flow
- `/transactions/:transactionId` - transaction details
- `/search` - filter transaction search
- `/bank-payments` - purchase/bank payment review
- `/sales` - sale review
- `/reports` - operational reports
- `/item-report` - item inventory report
- `/financial-report` - financial audit report
- `/fiscal-reports` - fiscal submissions
- `/fiscal-reports/:taxTransactionId` - fiscal receipt detail
- `/settings` - currency/pricing/payment settings
- `/system-health` - backend health

Public routes:

- `/login`
- `/about`
- `/contact`

`ProtectedRoute` checks authentication and optional roles.

## 5. Frontend pages and responsibilities

### 5.1 Dashboard

Displays:

- date range
- net total
- transaction count
- VAT collected
- average transaction
- recent transactions
- payment method totals

Data comes from dashboard summary and report APIs.

### 5.2 PaymentChannelRouter

User chooses:

- SALE
- PURCHASE

For a sale:

- loads Finance receipt by reference
- routes to `/terminal/purchase`

For a purchase:

- loads Finance bill by payment ID
- routes to `/transactions/new`

The router maps Finance data into frontend transaction format:

- `net_due` is the final payable amount
- `netAmount` is set to `net_due`
- default tender amount is set to `net_due`
- line items are mapped
- customer/vendor TIN is mapped
- withholding amount is extracted
- currency is mapped

Due amount fallback:

- Purchase: `net_due` -> `unpaid_amount` -> `due`
- Sale: `net_due` -> `unreceived_amount` -> `amount`

The invoice total is separate from the amount due.

### 5.3 TerminalPurchase

The terminal page handles sale payment/pre-authorization.

It:

- loads a Finance document by BEFA reference
- accepts preloaded router data
- calculates line item totals
- applies VAT, customer fee, withholding VAT
- displays invoice total
- displays cash/card due / authorization hold
- manages payment tenders
- selects terminal test scenario
- creates payment/pre-authorization
- checks status
- displays result

The amount due calculation:

- router-preloaded `payment.netAmount` is treated as final amount due
- if unavailable, `amountInCents` or gross amount is used
- withholding is subtracted only when the source is not already final `netAmount`
- invoice total remains separate for display

The first preloaded tender is synchronized directly from `preloadedData.netAmount`:

- `amountTendered` = final due
- `amountApplied` = final due

This prevents the router's invoice-total tender amount from remaining in the default tender.

### 5.4 NewTransaction

Used for:

- purchase creation
- pre-authorization creation
- transaction actions

For a purchase/pre-auth:

- loads BEFA payment details
- calculates pricing
- manages line items
- manages payment tenders
- validates tender total
- submits purchase/pre-auth

For transaction actions:

- choose action
- enter transaction ID, BEFA payment ID, or bank transaction ID
- load transaction
- capture/cancel/refund/reverse

### 5.5 Transaction actions lookup

`bankPaymentAPI.lookupTransaction(identifier)`:

1. unified lookup endpoint by identifier
2. fallback transaction ID endpoint
3. fallback search by BEFA payment ID
4. fallback search by bank transaction ID

The unified backend lookup is case-insensitive.

Path-sensitive identifiers containing `/`:

- unified path lookup may return HTTP 400
- transaction-ID path lookup may return HTTP 400
- frontend catches 400/404 and continues
- query-param search fallback handles slash-containing values

Expected 400 path probes are suppressed from the global raw error toast.

### 5.6 Search

Search page supports filters:

- customer name
- BEFA payment ID
- customer TIN
- bank payment/transaction ID
- transaction ID
- status
- transaction type
- cash register ID
- cashier ID
- date range

The native search endpoint uses case-insensitive partial matching for identifiers.

Full-text search pages also search:

- transaction ID
- BEFA payment ID
- bank transaction ID
- fiscal reference
- customer name

### 5.7 TransactionDetail

Displays:

- transaction ID
- BEFA payment ID
- idempotency key
- bank transaction ID
- status/type
- customer/TIN
- amounts
- withholding
- fiscal submission details
- line items
- payment tenders
- audit logs
- related transactions

Payment tender card column displays DB-provided:

- card brand
- card last four

No PAN/CVV is entered or stored.

### 5.8 Sales and BankPayments

Sales page:

- recent sales
- pending sales
- search
- details links

BankPayments page:

- recent purchases
- pending purchases
- search
- details links

### 5.9 Reports

Frontend report pages:

- operational reports
- financial report
- fiscal reports
- fiscal receipt detail
- item report

Backend report endpoints provide:

- revenue
- VAT
- service fees
- refunds
- cashier performance
- payment method breakdown
- daily/monthly summaries
- transaction stats
- top cashiers/registers
- failed/unsettled/high-value transactions
- hourly volume
- average transaction value
- gross vs net
- refund rate
- fiscal submission report

### 5.10 Settings

Settings manages:

- currency
- VAT rates
- service fee
- sale withholding rate
- payment methods
- payment integration endpoint/settings
- company profile

### 5.11 SystemHealth

Displays backend health and transaction metrics.

## 6. Frontend shared components

- `Layout` - navigation/sidebar
- `ProtectedRoute` - authentication/roles
- `PaymentMethodSelector` - split payment methods/tenders
- `CurrencySelect` - currency selection
- `ErrorNotice` / `ErrorDisplay` - API errors
- `Notification` / `PersistentNotification` - notices
- `PaymentNotice` - payment outcome notice
- `ErrorBoundary` - React render error fallback
- `CompanyLogo/Footer/PublicLayout` - company UI
- `ui/button/input/card/table` - base components

## 7. Frontend API client

`src/lib/api.js` contains:

- `API_BASE_URL`
- `API_ENDPOINTS`
- Axios `api`
- Axios `integrationClient`
- response interceptors
- mock/local mode handling
- `transactionAPI`
- `bankPaymentAPI`
- `searchAPI`
- `reportsAPI`
- `pricingAPI`
- `paymentMethodAPI`
- `itemReportsAPI`

`VITE_POS_DATA_MODE=fixtures` selects browser mock storage.

HTTP mode uses backend API.

## 8. Backend controllers

### 8.1 AuthController

- login
- token validation

### 8.2 POSTransactionController

- create purchase
- create pre-auth
- capture
- refund
- reverse
- get transaction
- cancel
- pending transactions

### 8.3 PaymentController

- preview payment
- execute payment
- status by BEFA ID
- unified lookup
- lookup all

### 8.4 POSTransactionSearchController

- native filtered transaction search
- full-text search
- refunds/reversals/children
- customer name/TIN
- amount range
- card last four
- payment method
- VAT category
- item code
- recent transactions

### 8.5 POSTransactionReportController

- operational report endpoints

### 8.6 FinancialReportController

- financial audit report

### 8.7 FiscalSubmissionReportController

- fiscal submissions
- fiscal submission detail

### 8.8 DashboardController

- dashboard summary

### 8.9 POSConfigurationController

- currency
- pricing configuration

### 8.10 PaymentMethodController

- active payment methods
- create/update/delete

### 8.11 ItemManagementController

- items
- item report

### 8.12 FinanceApiController

- Finance bill/invoice/receipt lookup proxy
- Finance document list
- Finance auth proxy

### 8.13 SystemHealthController

- system health

### 8.14 Admin/Migration

- reconciliation
- key rotation

## 9. Backend services

### 9.1 POSTransactionService

Core transaction service:

- create purchase
- create pre-auth
- capture
- cancel
- refund
- reversal
- transaction lookup
- payment tender validation
- payment authorization simulation
- transaction status updates

Purchase/pre-auth tender validation:

- total tendered must not be less than amount due
- exact amount is allowed
- overpayment is allowed only with CASH
- cash change must be less than 200 birr
- non-cash payment tender applied amount must equal tendered amount for completed purchases

### 9.2 BankPaymentService

Bank payment processing:

- duplicate BEFA check
- live Finance document resolution
- pending transaction creation
- bank API submission
- status/finalization

### 9.3 TransactionStateManager

Creates pending transaction state:

- calculates gross/VAT/service fee/net
- applies withholding
- stores Finance data
- creates payment tenders
- sets tender target to resolved amount due
- adjusts tenders to amount due

For terminal scenario card tender:

- payment method CARD
- provider POS_TERMINAL_SIMULATOR
- amount tendered/applied = amount due
- status PENDING

For BEFA payment tenders:

- copies payment method/provider
- copies tender amount
- adjusts proportional tender amounts to amount due

### 9.4 FinanceApprovalService

Automatic Finance approval:

- purchase -> bill collection
- sale -> receipt collection
- resolves Finance document by reference
- approval options/history
- approval steps
- reconciliation
- retry state

### 9.5 FinanceApprovalRetryService

Queues and retries Finance approval:

- PENDING
- RETRY_WAIT
- next attempt time
- attempt count
- last error
- approved time

### 9.6 FiscalReceiptService

Submits fiscal receipt:

- authority client
- fiscal reference/signature
- submission status
- authority response
- submission mode

### 9.7 VATCalculationService

Calculates:

- VAT
- gross/net
- service fee
- line item totals

### 9.8 PricingConfigurationService

Loads/updates:

- VAT rates
- service fee rate
- sale withholding rate

### 9.9 PreAuthExpiryService

Expires authorized pre-auths after expiry.

### 9.10 ItemManagementService

Applies inventory changes after successful transaction:

- purchase increases inventory
- sale decreases inventory
- refund/reversal adjusts inventory

### 9.11 PaymentMethodService

Manages active payment methods.

### 9.12 CompanyProfileService

Manages company profile.

## 10. Database entities and relationships

### 10.1 POSTransaction

Main transaction table `pos_transactions`.

Key fields:

- transaction ID
- parent transaction ID
- status
- transaction type
- business transaction type
- currency
- cashier/register
- idempotency key
- BEFA payment ID
- bank transaction ID
- gross/VAT/service fee/net
- total paid
- withholding
- customer/TIN
- Finance company
- approval state
- pre-auth expiry/capture
- fiscal submission fields

Relationships:

- one transaction -> many line items
- one transaction -> many payment tenders
- one transaction -> many audit logs
- one transaction -> many bank payment audit logs
- one transaction -> many captures
- one transaction -> many tax/fiscal transactions
- parent transaction ID links refund/reversal/capture to original

### 10.2 POSPaymentTender

`pos_payment_tenders`.

Fields:

- payment method
- provider
- amount tendered
- amount applied
- cash change
- card brand
- card last four
- auth code
- RRN
- transaction reference
- status
- error

Card fields are DB-fed. The current system does not implement UI card input.

### 10.3 POSTransactionLineItem

Line item snapshot:

- item code/name
- unit price
- quantity
- discount
- VAT category/rate
- gross/VAT/service fee/net
- inventory adjustment

### 10.4 POSTransactionCapture

Capture operation:

- capture amount
- operation type
- idempotency key
- created time

### 10.5 TaxTransaction

Fiscal authority submission:

- tax transaction ID
- POS transaction ID
- authority transaction ID
- fiscal reference/signature
- authority response
- submission status
- gross/VAT

### 10.6 VATRate

VAT category/rate configuration.

### 10.7 PaymentMethodEntity

Payment method code/name/active.

### 10.8 InventoryItem

Inventory item and quantity.

### 10.9 POSConfiguration

Key/value configuration:

- currency
- pricing settings

### 10.10 CompanyProfile

Company public profile.

## 11. Transaction status flow

TransactionStatus current enum:

- PENDING
- AUTHORIZED
- AUTHORISED
- SETTLED
- COMPLETED
- SUCCESS
- PAID
- PARTIALLY_CAPTURED
- PARTIALLY_REFUNDED
- REFUNDED
- REVERSED
- CANCELLED
- CANCELED
- FAILED
- FAILURE
- DECLINED
- REJECTED

Typical:

```text
Purchase:
PENDING -> SETTLED/COMPLETED

Pre-auth:
PENDING -> AUTHORIZED -> PARTIALLY_CAPTURED/SETTLED
AUTHORIZED -> CANCELLED

Refund:
original SETTLED -> REFUND transaction -> original PARTIALLY_REFUNDED/REFUNDED

Reversal:
original -> REVERSAL transaction -> original REVERSED
```

Status behavior is enforced by service checks.

## 12. Transaction types

TransactionType:

- SALE
- PURCHASE
- PRE_AUTH
- REFUND
- REVERSAL
- CAPTURE
- CANCEL_AUTH

Business transaction type:

- SALE
- PURCHASE

The business type determines Finance approval collection:

- PURCHASE -> bill
- SALE -> receipt

## 13. Sale payment flow

1. User selects SALE in PaymentChannelRouter.
2. User enters BEFA payment reference/company.
3. Frontend calls receipt lookup.
4. Finance receipt is resolved by `ref`.
5. Router maps:
   - net due
   - invoice total
   - line items
   - customer
   - currency
   - default tender
6. Router navigates to `/terminal/purchase`.
7. Terminal receives preloaded data.
8. Terminal sets `payment.netAmount` to final due.
9. Terminal sets first preloaded tender amount/applied to final due.
10. User reviews/changes payment methods.
11. Tender validation:
   - exact total
   - underpayment invalid
   - overpayment cash only
   - change <200
12. User selects terminal scenario.
13. Backend executes bank payment.
14. Backend resolves live Finance document again.
15. Pending transaction is stored.
16. Terminal processor returns outcome.
17. Transaction finalizes:
   - settled
   - failed
   - pending
18. Fiscal submission may run.
19. Finance approval may queue.

## 14. Purchase flow

1. User selects PURCHASE.
2. User enters BEFA bill reference/company.
3. Frontend calls bill lookup.
4. Finance bill is resolved by `invoice_number`.
5. Router maps due, line items, vendor, currency.
6. Router navigates to `/transactions/new`.
7. NewTransaction loads pricing.
8. User reviews line items/tenders.
9. Tender validation applies.
10. Backend creates purchase.
11. Backend validates duplicate BEFA/idempotency.
12. Backend calculates pricing.
13. Backend processes payment authorization.
14. Transaction becomes settled/authorized depending flow.
15. Fiscal/Finance approval may run.

## 15. Pre-authorization flow

1. Create pre-auth from NewTransaction or terminal.
2. `preauthHoldAmount` is amount due.
3. `expiresInHours` controls expiry.
4. `autoCaptureAmount` controls automatic capture.
5. Tender validation applies.
6. Transaction status AUTHORIZED.
7. Capture:
   - full/partial per policy
   - capture amount cannot exceed remaining hold
8. Cancel:
   - uncaptured authorized pre-auth only
9. Expiry scheduler expires old pre-auth.

## 16. Transaction actions flow

Capture:

- authorized pre-auth only
- amount <= remaining hold
- idempotency key

Cancel authorization:

- authorized uncaptured pre-auth
- reason optional

Refund:

- captured Sale transaction
- remaining refundable balance
- amount positive
- refund amount <= remaining

Reversal:

- eligible transaction
- reason optional

## 17. Tender and amount validation

### 17.1 Exact payment rule

The payment total must equal amount due.

Allowed:

- exact total with any payment method

Invalid:

- total less than amount due
- total greater than amount due with no CASH tender
- total greater than amount due with CASH and change >=200

### 17.2 Cash overpayment

Overpayment is allowed only if:

- at least one tender payment method is CASH
- change due is less than 200 birr

Change 200 exactly is rejected because the rule requires change less than 200.

### 17.3 Non-cash exact amount

For completed purchases:

- non-cash tender `amountTendered` must equal `amountApplied`
- cash tender may have change

### 17.4 Frontend helper

`validateTenderTotal(tenders, amountDue)`:

- sums tendered amounts
- rounds to cents
- underpaid -> invalid
- exact -> valid
- overpaid + no cash -> invalid
- overpaid + cash + change >=200 -> invalid
- overpaid + cash + change <200 -> valid

### 17.5 Backend validation

`POSTransactionService.validatePaymentTenders`:

- underpaid -> InsufficientPaymentException
- overpaid + no cash -> InsufficientPaymentException
- overpaid + cash + change >=200 -> InsufficientPaymentException
- exact -> valid
- non-cash applied/tendered exact for completed purchases

## 18. Pricing and VAT

`calculateTotals`:

- line item gross
- VAT
- service fee
- net

Pricing behavior:

- prices include VAT option
- VAT category/rate
- customer fee
- service fee rate
- withholding VAT rate/amount
- withholding certificate
- currency

Amount due:

- invoice total - withholding amount
- except router-preloaded `netAmount` is already final due

## 19. Withholding VAT

Finance `net_due` is treated as final payable amount.

Router:

- extracts withholding amount
- sets `netAmount` to netDue
- default tender amount to netDue

Terminal:

- if `payment.netAmount` exists, it uses final due directly
- no second withholding subtraction
- if source is amountInCents/gross, withholding may be subtracted

## 20. Finance document lookup

### 20.1 Bill

Finance lookup:

- `GET /api/bill/by-payment-id?befaPaymentId=...`
- resolves bill/invoice collection
- matches `invoice_number`
- fetches details/items

### 20.2 Receipt

Finance lookup:

- `GET /api/receipt/by-payment-id?befaPaymentId=...`
- resolves receipt collection
- matches `ref`
- fetches details/items

### 20.3 Outstanding amount

Backend `BefaPrivateClient`:

- Sale: `net_due` -> `unreceived_amount` -> `amount`
- Purchase: `unpaid_amount` -> `net_due`

The due amount is used as tender target.

## 21. Finance approval

Purchase:

- approve bill

Sale:

- approve receipt

Approval flow:

1. transaction reaches settled state
2. queue approval if eligible
3. resolve Finance document
4. fetch approval options/history
5. advance approval step
6. reconcile ambiguous patch failures
7. queue retry if non-final
8. mark approved when final

Approval status:

- NOT_REQUIRED
- PENDING
- RETRY_WAIT
- APPROVED
- FAILED

## 22. Fiscal submission

FiscalReceiptService:

- submits receipt to authority
- stores fiscal reference/signature
- stores authority response
- stores submission status/mode/time

Fiscal report pages:

- fiscal submissions
- fiscal receipt detail
- print

## 23. Search and lookup

### 23.1 Unified identifier lookup

Backend `findByAnyIdentifier`:

- transaction ID
- BEFA payment ID
- bank transaction ID
- case-insensitive

### 23.2 All-history lookup

`findAllByAnyIdentifier`:

- transaction ID
- BEFA payment ID
- bank transaction ID
- parent transaction ID

### 23.3 Full-text search

Full-text search includes:

- transaction ID
- BEFA payment ID
- bank transaction ID
- fiscal reference
- customer name

### 23.4 Native filter search

Native search supports:

- status
- exclude pending
- transaction type
- business transaction type
- cash register
- cashier
- customer name
- BEFA payment ID
- bank transaction ID
- transaction ID
- customer TIN hash/plain
- date range
- pagination

## 24. Card data behavior

Current card handling:

- database columns exist for card brand and last four
- transaction detail displays DB-provided card fields
- no PAN/CVV is entered or stored
- UI card input is not implemented
- real card processor is not implemented

Current fixture/simulation behavior:

- terminal scenario outcome is simulated
- no hardcoded card brand/last-four is assigned
- new simulated purchase/pre-auth card fields are null
- existing known simulation rows were cleared:
  - `****%` random last-four values
  - old fixture VISA 4242/9995
  - old fixture MASTERCARD 0002

Future real card integration should:

- receive tokenized/masked card data from processor/device
- store only allowed masked brand/last-four
- never store PAN/CVV
- write DB through UI/processor adapter
- keep transaction detail DB-fed

## 25. Authentication and security

Backend:

- JWT login
- token validation
- role checks
- encryption converter for sensitive fields
- hash service for TIN
- key rotation service
- hash backfill service
- rate limit filter
- unauthorized exception handling

Frontend:

- AuthContext
- ProtectedRoute
- login page
- role checks
- session expiration handling
- global error context

## 26. Error handling

Frontend:

- `ApiError.from`
- `getApiErrorMessage`
- `reportApiError`
- global error event
- ErrorContext/ErrorDisplay
- ErrorNotice
- expected 404 not shown
- expected 400 path probes suppressed

Backend:

- GlobalExceptionHandler
- ErrorResponseDTO
- domain exceptions
- validation errors
- HTTP status mapping
- duplicate transaction exception
- insufficient payment exception
- exact amount exception
- not found exception

## 27. Fixture/live modes

Frontend:

- `VITE_POS_DATA_MODE=fixtures` uses browser mock storage
- HTTP mode uses backend

Backend:

- `fixture` profile uses fixture bank/terminal processor
- live profile uses configured bank/payment processor
- Finance document lookup remains live for fixture profile

Fixture terminal scenarios:

- approved
- declined
- pending

No card brand/last-four is assigned by fixture scenario.

## 28. Item inventory

ItemManagementService:

- purchase applies inventory increase
- sale applies inventory decrease
- refund/reversal adjusts

Inventory refresh:

- Finance inventory sync client
- persistence sync service
- item refresh controller
- item report

## 29. Reports and dashboard

Dashboard:

- summary
- recent transactions
- payment methods

Financial report:

- audit totals
- transaction groups
- payment methods
- outstanding activity

Operational reports:

- revenue
- VAT
- service fee
- refund
- cashier performance
- daily/monthly
- transaction stats
- top cashiers/registers
- failed/unsettled/high-value
- hourly volume
- average transaction
- gross/net
- refund rate

## 30. Deployment and configuration

Backend configuration:

- PostgreSQL datasource
- DB password
- JWT secret
- encryption key
- hash key
- Finance API URL/company/token/email/password
- item sync token
- fiscal authority configuration
- payment integration profile

Frontend configuration:

- `VITE_POS_API_BASE_URL`
- `VITE_POS_DATA_MODE`
- `VITE_PAYMENT_INTEGRATION_MODE`
- `VITE_BANK_PAYMENT_URL`

## 31. Known limitations/current boundaries

- Real card UI input is not implemented.
- Real card processor/device adapter is not implemented.
- Current fixture terminal scenario has no card data.
- Existing database demo card values were cleared.
- Live bank payment adapter may require vendor-specific implementation.
- Finance API external behavior depends on configured company/token.
- Some fixture/live behavior is profile-dependent.
- Search/native queries depend on PostgreSQL.
- Full-text search excludes encrypted fields.
- Exact tender validation is frontend and backend for purchase/pre-auth.
- Terminal sale execute flow uses terminal scenario/BEFA tender target; UI payment tender display is not sent directly to bank execute.
- Approval retries depend on scheduler/configuration.
- Fiscal authority client may be unconfigured.
- Current system should not store PAN/CVV.

## 32. Operational checks

### 32.1 Payment

1. confirm amount due source
2. confirm invoice total separate
3. confirm default tender amount equals due
4. confirm exact tender total
5. confirm cash overpay change <200
6. confirm non-cash overpay rejected
7. confirm transaction status
8. confirm payment tender amounts

### 32.2 Identifier lookup

1. transaction ID works
2. BEFA payment ID works
3. bank transaction ID works
4. slash-containing reference works through search fallback
5. mixed-case reference works case-insensitively

### 32.3 Card data

1. card column blank for new simulated transactions
2. old demo `****%` rows cleared
3. real card data is DB-fed
4. no PAN/CVV in UI/API/database

### 32.4 Finance approval

1. transaction settled
2. BEFA reference present
3. approval status
4. attempt count
5. next attempt
6. last error
7. Finance document ID

### 32.5 Fiscal submission

1. submission status
2. authority response
3. fiscal reference/signature
4. submission mode/time

## 33. Recommended future implementation

- real card processor/device adapter
- tokenized card input UI
- masked card data write from processor
- bank vendor adapter
- stronger audit/report access control
- automated end-to-end tests for exact tender validation
- automated tests for slash-containing identifiers
- automated tests for preloaded due tender synchronization
- database cleanup migration for known demo card values
- API contract documentation/OpenAPI
- production monitoring
