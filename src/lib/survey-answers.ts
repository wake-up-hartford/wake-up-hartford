// Where Your Life keeps answers until the plan is made. They can be very
// personal, and phones get shared, so they last only as long as this tab. That
// still survives a reload or signing in. They're also cleared once the plan is
// made, and when someone uses Leave page (see clear-device.ts).

const KEY = "wuw:life:pendingSurvey";

/** The saved answers as JSON, or null. Also clears copies kept before December 2026, which outlived the tab. */
export function readSurveyAnswers(): string | null {
  try {
    window.localStorage.removeItem(KEY);
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null; // storage blocked
  }
}

export function saveSurveyAnswers(json: string) {
  try {
    window.sessionStorage.setItem(KEY, json);
  } catch {
    /* storage blocked or full */
  }
}

export function clearSurveyAnswers() {
  try {
    window.sessionStorage.removeItem(KEY);
    window.localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}
