# Phone Country-Code Fix Specification

## 1. Purpose

Fix the phone-entry bug reported in the following flows:

- Admin/Owner Login → User Management → Send Setup Link → Add #
- Profile Page → Basic Information → Phone

The reported example is Israel. Israel is missing from the visible country selector, and entering an Israeli number beginning with `+972` can leave the selected flag and the typed number inconsistent. The same failure mode must be checked for every country, not only Israel.

This specification requires tests to be written and failing (or demonstrating the current bug) before production code is changed.

## 2. Current behavior

The frontend uses two phone-number packages:

- `react-phone-input-2` (`app/package.json`, currently `^2.14.0`) for the flag selector, formatting, and input UI.
- `libphonenumber-js` (`app/package.json`, currently `^1.12.40`) elsewhere in the application for phone parsing and validation.

Observed behavior in the running local application:

1. The country dropdown contains Mexico (`+52`) and many other countries, but Israel (`+972`) is not available.
2. If Mexico is manually selected, entering `526 387 156` produces a Mexico-looking value, even when the intended number is Israeli.
3. If a complete number beginning with `+972` is pasted, the selected flag can remain wrong or resolve to an unrelated country. In one live test it displayed the Marshall Islands flag while the text began with `+972`.
4. The current validation is mostly length-based. It does not reliably confirm that the selected country, calling code, prefix, and number structure agree.

Therefore, Mexico is not the root cause. It was one visible example of a broader country-mapping and validation problem.

### Confirmed root cause

The installed `react-phone-input-2` data does contain Israel as ISO `IL` with calling code `972`. The application passed this region filter to several phone inputs:

`['america', 'europe', 'asia', 'oceania', 'africa']`

In `react-phone-input-2`, Israel and several neighboring countries are tagged as `middle-east`. Because `middle-east` was omitted, our configuration filtered those countries out of the dropdown. The country-list defect is therefore in application configuration, not missing upstream library data. The implementation removes the restrictive region filter instead of upgrading the dependency solely for this bug.

## 3. Exact code locations

### 3.1 Setup/profile-entry flow

File: `app/src/components/SetupProfile/SetupProfileUserEntry.jsx`

Current phone UI:

- Uses `PhoneInput` from `react-phone-input-2`.
- Defaults to `country="US"`.
- Enables all listed regions.
- Uses `limitMaxLength="true"`.
- Stores the package's `phone` callback value directly.

Current validation only checks whether the value is present and whether its trimmed string length is at least 10. That is not country-aware validation.

### 3.2 Profile Basic Information flow

File: `app/src/components/UserProfile/BasicInformationTab/BasicInformationTab.jsx`

Current phone UI:

- Uses `PhoneInput` with `country="us"`.
- Stores the callback value as a string in `userProfile.phoneNumber`.
- Does not currently perform a country-aware validity check before saving.

### 3.3 User creation/setup-link-related flow

File: `app/src/components/UserProfile/AddNewUserProfile/UserProfileAdd.jsx`

Current phone UI:

- Uses `PhoneInput` with `country="US"` and the same regional configuration.
- `phoneChange` marks the field valid using `phone.length > 10`.
- The error message is based on that generic string-length check.

This is insufficient because different countries have different numbering plans, and a long string can still be invalid for the selected country.

### 3.4 Existing related implementation

`libphonenumber-js` is already used in parts of the frontend, including code that calls `parsePhoneNumberFromString`, `isPossible()`, and `isValid()`. The fix should reuse one shared phone-validation approach instead of adding separate country-length rules to each component.

The same restrictive region filter also existed in:

- `app/src/components/BMDashboard/Tools/AddToolForm.jsx`
- `app/src/components/CommunityPortal/Activities/AddActivityForm.jsx`

They are included in the configuration cleanup so the same omission does not remain elsewhere.

## 4. Scope and ownership

### Frontend changes: required

The primary fix is frontend work:

- Correct the country selector metadata or upgrade/replace the phone-input package if the installed package data is missing Israel.
- Capture both the selected country ISO code and the entered number.
- Normalize numbers with E.164 metadata, then submit international digits without the leading `+` to preserve the existing backend contract, for example `972526387156`.
- Validate the number using country-specific `libphonenumber-js` metadata.
- Prevent submission when the selected country and the entered number disagree.
- Display a clear validation message.
- Apply the shared behavior to all in-scope phone fields.

### Backend changes: verification first, code change only if needed

The backend does not appear to be the source of the missing dropdown country. First verify the API contract and database behavior:

- What format does the API currently accept and return for `phoneNumber`?
- Does it preserve the leading `+` and calling code?
- Does it validate or merely store the string?
- Are existing phone numbers stored in mixed formats?

The backend stores phone numbers as strings in the existing profile array and prepends `+` when rendering them in setup output. Therefore this frontend fix preserves the existing digits-only API contract and does not require a backend code change. Do not silently rewrite existing user data as part of this UI fix.

## 5. Test-first requirement

Before changing phone components or dependency versions:

1. Add regression tests that reproduce the current Israel failure.
2. Add tests proving the current generic length validation accepts invalid country/number combinations.
3. Add tests for the intended corrected behavior.
4. Run the tests and record the baseline failures.
5. Only then implement the fix.

The tests must fail for the old behavior and pass after the implementation. If a test cannot fail because the current component is difficult to mount, extract the behavior into a small shared utility and test that utility first, then add a component integration test.

## 6. Proposed test coverage

### 6.1 Shared phone utility unit tests

Add a shared utility, for example:

`app/src/utils/phoneValidation.js`

Add tests, for example:

`app/src/utils/__tests__/phoneValidation.test.js`

The utility should expose behavior equivalent to:

- Parse a number using the selected country when the user entered a national number.
- Parse an international number using its `+` prefix.
- Return the normalized E.164 value.
- Return a structured result such as `{ valid, reason, country, callingCode, e164 }`.
- Distinguish missing, too short, too long, invalid, and valid numbers.
- Never treat a generic minimum string length as proof of validity.

Required examples:

- Valid Israeli mobile: `+972526387156`.
- Israeli local form with the selected country set to Israel: `526387156` or the UI's accepted national representation.
- Invalid Israeli number with missing digits.
- Too-long Israeli number.
- A Mexican number validated as Mexico.
- A US number validated as the United States.
- A number whose `+` calling code conflicts with the selected country; this must be rejected or explicitly reinterpreted, never silently accepted as the wrong country.

Use `libphonenumber-js/max` metadata and its parsing/validation APIs. Prefer `validatePhoneNumberLength` for length reasons and `isValid()` for complete country-specific validity. Do not hard-code a universal digit count.

### 6.2 Country-code mapping tests

Add a mapping test that verifies the selector's country data against authoritative calling-code data.

At minimum, explicitly assert:

- Israel → `IL` → `+972`.
- Mexico → `MX` → `+52`.
- United States → `US` → `+1`.
- Canada → `CA` → `+1`.
- Marshall Islands → `MH` → `+692`.

Also verify that no displayed country has an incorrect calling code. Where possible, build this test from the package's country data rather than maintaining a hand-written list. If `react-phone-input-2` does not expose its data for testing, add a small adapter/configuration module that supplies the app's supported country list and test that adapter directly.

### 6.3 Exhaustive country audit

Create a data-driven audit over every country exposed by the selector:

1. Enumerate each selector country and its ISO code/calling code.
2. Compare its calling code with `libphonenumber-js`'s `getCountryCallingCode(iso2)`.
3. Flag missing, duplicate-with-wrong-ISO, or mismatched entries.
4. For countries with shared calling codes, verify the ISO-specific prefix behavior rather than assuming the calling code alone identifies the country.
5. Produce a readable failure list so a future package upgrade immediately reveals regressions.

This is more efficient and safer than manually opening the dropdown and checking countries one at a time.

### 6.4 Component integration tests

Add or extend tests for each in-scope component:

- `SetupProfileUserEntry`
- `BasicInformationTab`
- `UserProfileAdd`

Each integration test should verify:

- Israel is selectable.
- Selecting Israel shows `+972`.
- Entering a valid Israeli number is accepted.
- An invalid/short Israeli number is rejected.
- Pasting `+972526387156` results in Israel, not Mexico, Marshall Islands, or the previously selected flag.
- Pasting a number with a conflicting country selection is handled consistently and visibly.
- The submit/save action is disabled or blocked when the number is invalid.
- The submitted value contains canonical international digits without UI formatting spaces, parentheses, or a leading `+`, matching the existing backend contract.

### 6.5 Regression tests for existing behavior

Confirm that the fix does not break:

- US numbers.
- Mexico numbers.
- Countries sharing a calling code, especially US/Canada and NANP countries.
- Numbers already saved in the user profile.
- Public/private phone visibility behavior.
- Required-field behavior when the phone is blank.

## 7. Implementation plan

### Step 1: Confirm package and data behavior

Record the installed versions of `react-phone-input-2` and `libphonenumber-js`. Write a small diagnostic test/script that checks whether Israel exists in the rendered selector data and whether `+972` maps to `IL` in `libphonenumber-js`.

Do not assume the two packages share the same country metadata. They may have different lists and update schedules.

### Step 2: Add the baseline regression tests

Add the utility, mapping, exhaustive-audit, and component tests described above. Run the relevant frontend test command and capture the failures that demonstrate the current issue.

### Step 3: Decide the country-data correction

The diagnostic confirmed that the package already contains the correct Israel metadata. Remove the application-level region restriction and route the affected fields through one shared, unfiltered phone input. No dependency upgrade is required for this defect. Check the full country audit before proceeding.

### Step 4: Build one shared validation/normalization utility

Implement parsing and validation once. The utility should:

- Accept the raw input and selected ISO country.
- Detect an international `+` prefix.
- Reject a conflict between the explicit `+` country code and the selected country, unless the product decision is to auto-switch the selector.
- Validate country-specific possible length and actual validity.
- Return E.164 internally, then strip the leading `+` only at the API boundary to preserve the existing backend contract.
- Return an error reason suitable for the UI.

The utility should not expose package-specific details to every component.

### Step 5: Update the phone components

Update the three in-scope components to use the shared utility. Capture the selected country object/ISO code from `PhoneInput`'s callback rather than storing only the formatted string. Remove generic checks such as `phone.length > 10` and `trim().length < 10` for these phone fields.

Keep E.164 formatting in the UI, but store/submit canonical international digits without the leading `+` to match the backend contract.

### Step 6: Verify the backend contract

Inspect the request/response contract. The backend currently stores digits and adds `+` for display, so submit `972526387156` and confirm it survives create, update, read, and profile-display flows. Change backend validation only if that established contract changes separately.

### Step 7: Run the full test suite

Run:

- Phone utility tests.
- All affected component tests.
- Country audit tests.
- Frontend lint/type checks, if configured.
- Full frontend test suite.
- Backend tests if the API contract was changed.

Use Node 20 for backend testing, as required by the repository's backend `.nvmrc`. Keep frontend and backend changes separate in the final report.

### Step 8: Manual acceptance test

In a local environment:

1. Open the setup-link/add-number flow.
2. Confirm Israel appears and displays `+972`.
3. Select Israel and enter `526387156`; verify the displayed international value is `+972526387156`.
4. Paste `+972526387156` while another country is selected; verify the defined behavior is followed—preferably auto-select Israel or show a clear conflict error.
5. Try short and too-long Israeli numbers; verify they are rejected.
6. Repeat with Mexico and the United States.
7. Open Profile → Basic Information and repeat the same checks.
8. Verify no create/save action occurs for invalid numbers.

### Step 9: Review and release safety

Before merging:

- Review the dependency diff and lockfile changes.
- Review the complete country audit output.
- Confirm no credentials or local environment files are committed.
- Confirm stored phone values are not mass-migrated unintentionally.
- Confirm the UI error text is understandable to users.

## 8. Acceptance criteria

The work is complete when:

- Israel is present in every in-scope phone selector.
- Israel maps to ISO `IL` and calling code `+972`.
- `+972` cannot silently display as Mexico, Marshall Islands, or another unrelated country.
- A selected-country/typed-prefix conflict is rejected or automatically reconciled according to the documented product decision.
- Country-specific possible-length and validity checks are used.
- Valid Israeli, Mexican, US, Canadian, and shared-calling-code examples pass.
- Invalid, short, and too-long examples fail with a useful message.
- All in-scope components use the shared validation behavior.
- The exhaustive country mapping test passes.
- The backend contract is verified and changed only if necessary.
- Tests were written and run before implementation, and all tests pass after implementation.

## 9. Product decisions implemented

- An explicit country selection wins over automatic country guessing. The shared input disables country guessing so Israeli local numbers beginning with `52` do not silently switch the flag to Mexico.
- A number that does not validate for the selected country is rejected with a country-aware message.
- Existing stored phone data is not migrated.
- The shared input is applied to the ticket flows and the two additional phone fields that used the same restrictive region filter.
