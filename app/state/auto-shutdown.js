// Turning the console off once the downloads are done, the player's choice (Settings, off by default). A
// schedule, not an action: it says when the countdown starts, how long is left and when to go, from the queue's
// jobs; the dialog and the payload that does it are elsewhere. As Orbit Store's, merely turning the setting on
// with the console idle never shuts it down: something has to finish after it was turned on.

  var COMPLETE = ["downloaded", "file-downloaded", "installer-required", "installed", "extraction-required", "extracted"];
  var ACTIVE = ["queued", "resolving", "connecting", "downloading", "verifying", "extracting", "installing", "pausing"];
  // A paused download, or one waiting for the player's verification, is the player's to finish: not a time to go.
  var WAITING = ["paused", "awaiting-browser"];
  var GRACE_SECONDS = 60;
  function createAutoShutdown({ grace = GRACE_SECONDS } = {}) {
    // The jobs already finished when the schedule was armed: only a job finishing after that counts.
    let baseline = null;
    let finished = false;
    let deadline = null;
    const reset = () => {
      baseline = null;
      finished = false;
      deadline = null;
    };
    return {
      // One look at the queue. enabled: the setting; jobs: the queue's snapshot; seconds: a clock in seconds.
      // Returns { phase: "off" | "waiting" | "countdown" | "fire", secondsLeft }.
      update({ enabled, jobs, seconds }) {
        if (!enabled) {
          reset();
          return { phase: "off", secondsLeft: 0 };
        }
        if (!baseline) baseline = new Set(jobs.filter((job) => COMPLETE.includes(job.state)).map((job) => job.id));
        if (jobs.some((job) => COMPLETE.includes(job.state) && !baseline.has(job.id))) finished = true;
        const unfinished = jobs.some((job) => ACTIVE.includes(job.state) || WAITING.includes(job.state));
        if (!finished || unfinished) {
          deadline = null;
          return { phase: "waiting", secondsLeft: 0 };
        }
        deadline ??= seconds + grace;
        if (seconds >= deadline) {
          reset();
          return { phase: "fire", secondsLeft: 0 };
        }
        return { phase: "countdown", secondsLeft: Math.ceil(deadline - seconds) };
      },
      // The player said no: nothing more happens until something else finishes.
      cancel(jobs = []) {
        baseline = new Set(jobs.filter((job) => COMPLETE.includes(job.state)).map((job) => job.id));
        finished = false;
        deadline = null;
      }
    };
  }

export { GRACE_SECONDS, createAutoShutdown };
