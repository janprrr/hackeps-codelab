# Junie log

- Implemented Catalan, Spanish and English UI translations with persisted `localStorage.lang` and an immediate language-change event.
- Added inline SVG settings buttons on all frontend pages, a centered profile/language modal, and logout that preserves the language preference.
- Localized dynamic frontend messages and re-rendered page data from current state on language changes; added light/dark system theme fallback.
- Resolved the teacher dashboard merge while retaining internationalized diagnosis and material-management features; initialized material loading state.
- Replaced the wide gradient logout button in the settings dialog with a localized, accessible header icon next to the settings control; preserved logout behavior and added a restrained icon style. `git diff --check` passed, the diff is limited to the three intended files, and no `.settings-logout` references remain. Node is unavailable and the browser was not run.
- Restored six dashboard state declarations removed during merge `95885c0`; without them, module strict mode raised a `ReferenceError` in `loadDashboard()` before rendering. `git diff --check` passed and static inspection confirms all six declarations; the fix is limited to `frontend/js/teacher.js` and this log. JavaScript execution and browser behavior remain unverified because no JavaScript runtime is available.