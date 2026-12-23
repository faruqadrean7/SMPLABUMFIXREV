# SISTLABUM Mobile Portal

Mobile Android portal for students and guardians. This module intentionally contains
school services outside the operational CBT exam flow. Students open CBT from the
dedicated web exam room, so no exam token, question, answer, or proctor screen is
available from this app.

## Included mobile areas

- Student: home, courses/materials, assignments, schedule, grades, digital card,
  documents, library, discussions/messages, counseling, special programs, points,
  notifications, and profile.
- Guardian: multi-child switcher, attendance, leave requests, grades/e-report,
  progress reports, character/points, invoices/payment receipts, counseling,
  teacher contact, notifications, and profile.

The navigation and API contract are centralized in `core/navigation` and
`core/network/ApiClient.kt`. All non-CBT screens use the same portal shell and
bottom navigation so Android phones and tablets keep a predictable layout.

## Build

Run from this directory with the Gradle wrapper supplied by the Android build
environment:

```bash
./gradlew :app:assembleDebug
```

The checked-in repository currently has no `gradlew` wrapper binary, so CI or the
Android build runner must provide Gradle before compiling.
