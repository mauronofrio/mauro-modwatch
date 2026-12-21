// ---------------------------------------------------------------
//  TIMER (lo stato è in 52-sched.js)
// ---------------------------------------------------------------
function setTimer(end, paused) {
  timerEnd = end; timerPaused = paused;
  saveState(); syncSched();
}
function startTimer(min) { timerDur = min * 60000; setTimer(Date.now() + timerDur, 0); haptic("start"); }
function stopTimer() { setTimer(0, 0); haptic("stop"); }
function pauseTimer() { setTimer(0, Math.max(1000, timerEnd - Date.now())); haptic("pause"); }
function resumeTimer() { setTimer(Date.now() + timerPaused, 0); haptic("resume"); }
