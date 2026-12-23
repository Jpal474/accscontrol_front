# Accs Control test matrix

Run `npm run test:browser` from the frontend. Playwright starts Angular on port 4300. Install its Chromium with `npx playwright install chromium` or set `ACCS_TEST_BROWSER_PATH` to an existing Chromium browser executable.

The public smoke checks run without Nest. For authenticated tests, point `ACCS_TEST_BACKEND_URL` at a separately started, disposable local NestJS instance. Provide `ACCS_TEST_EMAIL`, `ACCS_TEST_PASSWORD`, `ACCS_TEST_SKU`, and `ACCS_TEST_PAYMENT`. The fixture should have a staff account assigned to one store with permission to sell and read its sales, an active payment method with the given display name, and a non-serialized SKU with at least two units at one location. Use a fresh database or reset the fixtures between runs. The checkout test creates a real sale.

The backend HTTP smoke suite builds and boots the compiled AppModule, creates its required schemas in the supplied database, and checks authentication endpoints using Supertest. Add `-Api` to the runner with explicit disposable PostgreSQL settings. Set `PG_HOST` to a loopback host and provide `PG_PORT`, `PG_USERNAME`, `PG_PASSWORD`, `PG_DBNAME`, and `JWT_SECRET`. The database must already exist. TypeORM synchronizes its tables during startup.

| Journey | Observable outcome |
| --- | --- |
| Session and permissions | Signed-out visitors are redirected. Login succeeds with a fixture account. Extend coverage to expired sessions and role or store changes. |
| Checkout | A sale records the selected payment and persists after reload. Stock drops by one. Add PostgreSQL tests for last-unit contention and rollback. |
| Products and inventory | Cover variant creation, image upload, and stock movement reconciliation per store and location. |
| Repairs | Cover intake, status updates after reload, invalid transitions, and store scoping. |
| Store, staff, and clients | Cover onboarding, permission changes, and client create, edit, and search. |
| Catalogs and reports | Cover catalog propagation and dashboard totals by store and date. |
| Public requests | Verify required fields. Add delivery and failure checks using a local mail sink. |
