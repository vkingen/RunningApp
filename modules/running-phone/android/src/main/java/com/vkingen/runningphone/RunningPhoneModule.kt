package com.vkingen.runningphone

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Bundle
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
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/** The parts of the phone that no ready-made package covers: steps, and a voice that can speak in one ear. */
class RunningPhoneModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private val waiting = mutableListOf<() -> Unit>()
  private val speaking = ConcurrentHashMap<String, Promise>()
  private var spoken = 0
  private var stepListener: SensorEventListener? = null

  override fun definition() = ModuleDefinition {
    Name("RunningPhone")

    Events("onSteps")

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
      stopLiveSteps()
      tts?.shutdown()
      tts = null
    }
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
}
