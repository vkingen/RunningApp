package com.vkingen.runningphone

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.request.LocalDataReadRequest
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/** The parts of the phone that no ready-made package covers: steps, songs with their folder, and a voice for one ear. */
class RunningPhoneModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private val waiting = mutableListOf<() -> Unit>()
  private val speaking = ConcurrentHashMap<String, Promise>()
  private var spoken = 0
  private var stepListener: SensorEventListener? = null
  private var headset: HeadsetSession? = null
  private var screenWatch: BroadcastReceiver? = null
  private var deleting: Promise? = null
  private var deletingUris: List<String> = emptyList()
  private val main = Handler(Looper.getMainLooper())

  override fun definition() = ModuleDefinition {
    Name("RunningPhone")

    Events("onSteps", "onHeadset", "onScreenOff", "onScreenOn")

    // Steps

    Function("hasStepSensor") {
      stepSensor() != null
    }

    AsyncFunction("requestStepPermission") { promise: Promise ->
      if (stepsAllowed()) {
        promise.resolve(true)
      } else {
        val permissions = appContext.permissions
        if (permissions == null) {
          promise.resolve(false)
        } else {
          permissions.askForPermissions(
            { promise.resolve(stepsAllowed()) },
            Manifest.permission.ACTIVITY_RECOGNITION
          )
        }
      }
    }

    Function("isStepsAllowed") {
      stepsAllowed()
    }

    /** Asks Google Play services to keep counting all day, also when this app is closed. */
    AsyncFunction("startDailySteps") { promise: Promise ->
      val available = GoogleApiAvailability.getInstance()
        .isGooglePlayServicesAvailable(context, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE)
      if (available != ConnectionResult.SUCCESS || !stepsAllowed()) {
        promise.resolve(false)
      } else {
        FitnessLocal.getLocalRecordingClient(context)
          .subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
          .addOnSuccessListener { promise.resolve(true) }
          .addOnFailureListener { promise.reject("E_STEPS", it.message ?: "Couldn't start counting steps", it) }
      }
    }

    /** Steps per hour, as [start in milliseconds, steps]. Google keeps about ten days. */
    AsyncFunction("readHourlySteps") { from: Double, to: Double, promise: Promise ->
      val request = LocalDataReadRequest.Builder()
        .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
        .bucketByTime(1, TimeUnit.HOURS)
        .setTimeRange((from / 1000).toLong(), (to / 1000).toLong(), TimeUnit.SECONDS)
        .build()
      FitnessLocal.getLocalRecordingClient(context)
        .readData(request)
        .addOnSuccessListener { response ->
          val hours = response.buckets
            .flatMap { it.dataSets }
            .flatMap { it.dataPoints }
            .map { point ->
              val steps = point.dataType.fields.sumOf { field -> point.getValue(field).asInt() }
              listOf(point.getStartTime(TimeUnit.MILLISECONDS).toDouble(), steps.toDouble())
            }
          promise.resolve(hours)
        }
        .addOnFailureListener { promise.reject("E_STEPS", it.message ?: "Couldn't read steps", it) }
    }

    /** During a run: sends the phone's own step total (counted since it was switched on) as it goes up. */
    Function("startLiveSteps") {
      startLiveSteps()
    }

    Function("stopLiveSteps") {
      stopLiveSteps()
    }

    // Music

    /** Every sound file Android knows about, with its folder. The app must already be allowed to see music. */
    AsyncFunction("listSongs") { promise: Promise ->
      promise.resolve(listSongs())
    }

    /** Deletes music files for good. Android shows its own question first. Gives back the ones that are gone. */
    AsyncFunction("deleteSongs") { uris: List<String>, promise: Promise ->
      main.post { deleteSongs(uris, promise) }
      Unit
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode == DELETE_REQUEST) {
        val gone = if (payload.resultCode == Activity.RESULT_OK) deletingUris else emptyList()
        deleting?.resolve(gone)
        deleting = null
      }
    }

    // Locked screen

    /** Keeps the app visible on top of the lock screen, and reports when the screen turns off. */
    Function("setOverLockScreen") { on: Boolean ->
      setOverLockScreen(on)
    }

    /** Tells the app when the screen goes off and on. Android has no way to hear the power button itself. */
    Function("watchScreen") { on: Boolean ->
      main.post { watchScreen(on) }
      Unit
    }

    /** Asks for the fingerprint or code when the phone is locked. False when that was cancelled. */
    AsyncFunction("unlock") { promise: Promise ->
      main.post { unlock(promise) }
    }

    /** Xiaomi hides "Show on Lock screen" in its own settings page; other phones show the normal one. */
    Function("openLockScreenPermission") {
      openLockScreenPermission()
    }

    // Headphones

    /**
     * Sends headphone presses to the app. `alone` means no music is loaded, so this module has to catch
     * the buttons itself; otherwise the music player does.
     */
    Function("setHeadset") { on: Boolean, alone: Boolean ->
      main.post { setHeadset(on, alone) }
      Unit
    }

    /** Keeps the microphone available with the screen off. Only works when called while the app is open. */
    Function("setMicrophoneReady") { on: Boolean ->
      setMicrophoneReady(on)
    }

    /** A short tone, so you know a press was noticed without looking. */
    Function("beep") { start: Boolean ->
      beep(start)
    }

    /** A timer that keeps going with the screen off, when the app's own timers can stop. */
    AsyncFunction("wait") { ms: Double, promise: Promise ->
      main.postDelayed({ promise.resolve(null) }, ms.toLong())
      Unit
    }

    // Voice

    /** Speaks after anything already being said. `pan` is -1 for the left ear, 0 for both, 1 for the right. */
    AsyncFunction("speak") { text: String, pan: Double, promise: Promise ->
      withVoice { say(text, pan.toFloat(), promise) }
    }

    Function("stopSpeaking") {
      tts?.stop()
      Unit
    }

    OnDestroy {
      setMicrophoneReady(false)
      stopScreenWatch()
      main.post {
        headset?.release()
        headset = null
      }
      stopLiveSteps()
      tts?.shutdown()
      tts = null
    }
  }

  private fun deleteSongs(uris: List<String>, promise: Promise) {
    val activity = appContext.currentActivity
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && activity != null) {
      deleting?.resolve(emptyList<String>())
      deleting = promise
      deletingUris = uris
      try {
        val request = MediaStore.createDeleteRequest(context.contentResolver, uris.map { Uri.parse(it) })
        activity.startIntentSenderForResult(request.intentSender, DELETE_REQUEST, null, 0, 0, 0)
      } catch (e: Exception) {
        deleting = null
        promise.reject("E_DELETE", e.message ?: "Couldn't delete", e)
      }
      return
    }
    // Older phones have no such question. Files made by other apps may be refused there.
    promise.resolve(uris.filter { uri ->
      try {
        context.contentResolver.delete(Uri.parse(uri), null, null) > 0
      } catch (e: Exception) {
        false
      }
    })
  }

  private fun setOverLockScreen(on: Boolean) {
    appContext.currentActivity?.let { activity ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        activity.runOnUiThread { activity.setShowWhenLocked(on) }
      }
    }
  }

  private fun watchScreen(on: Boolean) {
    if (!on) {
      stopScreenWatch()
    } else if (screenWatch == null) {
      val watch = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
          if (intent.action == Intent.ACTION_SCREEN_OFF) {
            sendEvent("onScreenOff", Bundle())
            return
          }
          // A phone call wakes the screen too.
          val sound = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
          if (sound.mode == AudioManager.MODE_NORMAL) sendEvent("onScreenOn", Bundle())
        }
      }
      val filter = IntentFilter(Intent.ACTION_SCREEN_OFF)
      filter.addAction(Intent.ACTION_SCREEN_ON)
      context.registerReceiver(watch, filter)
      screenWatch = watch
    }
  }

  private fun stopScreenWatch() {
    screenWatch?.let { watch -> appContext.reactContext?.unregisterReceiver(watch) }
    screenWatch = null
  }

  private fun unlock(promise: Promise) {
    val keyguard = context.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
    val activity = appContext.currentActivity
    if (!keyguard.isKeyguardLocked || activity == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      promise.resolve(true)
      return
    }
    keyguard.requestDismissKeyguard(
      activity,
      object : KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() = promise.resolve(true)
        override fun onDismissCancelled() = promise.resolve(false)
        override fun onDismissError() = promise.resolve(false)
      }
    )
  }

  private fun openLockScreenPermission() {
    val xiaomi = Intent("miui.intent.action.APP_PERM_EDITOR")
      .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
      .putExtra("extra_pkgname", context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(xiaomi)
    } catch (e: Exception) {
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }
  }

  private fun setHeadset(on: Boolean, alone: Boolean) {
    if (!on || !alone) {
      headset?.release()
      headset = null
      return
    }
    val session = headset ?: HeadsetSession(context) { button, hold ->
      sendEvent("onHeadset", Bundle().apply {
        putString("button", button)
        putBoolean("hold", hold)
      })
    }.also { headset = it }
    session.start()
  }

  private fun setMicrophoneReady(on: Boolean) {
    val service = Intent(context, ListenService::class.java)
    val allowed =
      context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    try {
      if (on && allowed) context.startService(service) else context.stopService(service)
    } catch (e: Exception) {
      // Not possible from the background. It is tried again when the app opens.
    }
  }

  private fun beep(start: Boolean) {
    try {
      val tone = ToneGenerator(AudioManager.STREAM_MUSIC, 60)
      tone.startTone(if (start) ToneGenerator.TONE_PROP_BEEP else ToneGenerator.TONE_PROP_BEEP2, if (start) 120 else 240)
      main.postDelayed({ tone.release() }, 400)
    } catch (e: RuntimeException) {
      // The phone is out of sound channels. A missing beep is no problem.
    }
  }

  private fun listSongs(): List<Map<String, Any?>> {
    val table = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
    // Android 10 replaced the full path by one that starts at the phone's own storage, such as "Music/Running/".
    val byFolder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    val pathColumn = if (byFolder) "relative_path" else "_data"
    val columns = arrayOf("_id", "_display_name", "title", "artist", "duration", pathColumn)
    val songs = mutableListOf<Map<String, Any?>>()
    context.contentResolver.query(table, columns, null, null, null)?.use { row ->
      while (row.moveToNext()) {
        val path = row.getString(5) ?: ""
        songs.add(
          mapOf(
            "uri" to ContentUris.withAppendedId(table, row.getLong(0)).toString(),
            "file" to row.getString(1),
            "title" to row.getString(2),
            "artist" to row.getString(3),
            "duration" to row.getLong(4).toDouble(),
            "folder" to if (byFolder) path else (File(path).parent ?: "")
          )
        )
      }
    }
    return songs
  }

  private fun sensorManager() = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager

  private fun stepSensor(): Sensor? = sensorManager().getDefaultSensor(Sensor.TYPE_STEP_COUNTER)

  // Before Android 10 no permission was needed.
  private fun stepsAllowed() = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q ||
    context.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

  private fun startLiveSteps(): Boolean {
    if (stepListener != null) return true
    val sensor = stepSensor()
    if (sensor == null || !stepsAllowed()) return false
    val listener = object : SensorEventListener {
      override fun onSensorChanged(event: SensorEvent) {
        sendEvent("onSteps", Bundle().apply { putDouble("total", event.values[0].toDouble()) })
      }

      override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
    }
    stepListener = listener
    return sensorManager().registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
  }

  private fun stopLiveSteps() {
    stepListener?.let { sensorManager().unregisterListener(it) }
    stepListener = null
  }

  /** The voice takes a moment to start the first time, so whatever comes before that waits in line. */
  @Synchronized
  private fun withVoice(task: () -> Unit) {
    if (ttsReady) {
      task()
      return
    }
    waiting.add(task)
    if (tts != null) return
    val voice = TextToSpeech(context) { status -> onVoiceStarted(status == TextToSpeech.SUCCESS) }
    // Nobody waiting any more means it already failed.
    if (waiting.isNotEmpty()) tts = voice
  }

  @Synchronized
  private fun onVoiceStarted(started: Boolean) {
    val works = started && tts != null
    if (works) {
      tts?.setLanguage(Locale.ENGLISH)
      tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
        override fun onStart(id: String) = Unit
        override fun onDone(id: String) = finished(id)
        override fun onStop(id: String, interrupted: Boolean) = finished(id)

        @Deprecated("Android still calls this one")
        override fun onError(id: String) = finished(id)
        override fun onError(id: String, code: Int) = finished(id)
      })
      ttsReady = true
    }
    val tasks = waiting.toList()
    waiting.clear()
    tasks.forEach { it() }
    // Without a working voice, try again from the start next time.
    if (!works) tts = null
  }

  private fun say(text: String, pan: Float, promise: Promise) {
    val id = "say-${spoken++}"
    speaking[id] = promise
    val options = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_PAN, pan) }
    val result = if (ttsReady) tts?.speak(text, TextToSpeech.QUEUE_ADD, options, id) else null
    if (result != TextToSpeech.SUCCESS) finished(id)
  }

  private fun finished(id: String) {
    speaking.remove(id)?.resolve(null)
  }

  private companion object {
    const val DELETE_REQUEST = 7302
  }
}
