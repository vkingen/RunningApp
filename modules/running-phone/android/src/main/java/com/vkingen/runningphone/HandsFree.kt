package com.vkingen.runningphone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.view.KeyEvent

/**
 * Keeps the microphone available while the screen is off, so a headphone button can start a voice command.
 * It doesn't listen or record by itself; Android only asks that the app shows a notification for it.
 */
class ListenService : Service() {
  // Without music or GPS going, the phone would fall asleep before it hears you.
  private var awake: PowerManager.WakeLock? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onDestroy() {
    awake?.let { if (it.isHeld) it.release() }
    awake = null
    if (status == "on") status = "off"
    super.onDestroy()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        startForeground(NOTIFICATION, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
      } else {
        startForeground(NOTIFICATION, notification())
      }
      status = "on"
      if (awake == null) {
        val power = getSystemService(Context.POWER_SERVICE) as PowerManager
        awake = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RunningApp:voice").apply { acquire(MOST_MS) }
      }
    } catch (e: Exception) {
      // Without permission or from the background Android refuses. The run itself goes on.
      status = "refused: ${e.message ?: e.javaClass.simpleName}"
      stopSelf()
    }
    return START_NOT_STICKY
  }

  private fun notification(): Notification {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val open = PendingIntent.getActivity(
      this,
      0,
      packageManager.getLaunchIntentForPackage(packageName) ?: Intent(),
      PendingIntent.FLAG_IMMUTABLE
    )
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL, "Voice commands", NotificationManager.IMPORTANCE_LOW)
      )
      Notification.Builder(this, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    return builder
      .setSmallIcon(android.R.drawable.ic_btn_speak_now)
      .setContentTitle("Voice commands are ready")
      .setContentText("Press your headphone button, then speak")
      .setContentIntent(open)
      .setOngoing(true)
      .build()
  }

  companion object {
    /** "on", "off", or why Android refused. Shown on the voice page. */
    @Volatile
    var status = "off"

    private const val CHANNEL = "voice_commands"
    private const val NOTIFICATION = 7301

    /** Longer than any run, so a forgotten one can't empty the battery. */
    private const val MOST_MS = 6 * 60 * 60 * 1000L
  }
}

/**
 * Receives headphone buttons while no music is loaded. Android sends them to the app that last made sound,
 * so this plays a moment of silence and says that it is playing.
 */
class HeadsetSession(context: Context, private val onPress: (String) -> Unit) {
  /** "any", or the name of the one button we want */
  @Volatile
  var wanted: String = "any"
  private val main = Handler(Looper.getMainLooper())
  private val session = MediaSession(context, "RunningAppHeadset").apply {
    setCallback(object : MediaSession.Callback() {
      override fun onMediaButtonEvent(intent: Intent): Boolean = handle(intent) || super.onMediaButtonEvent(intent)
    })
    setPlaybackState(state(PlaybackState.STATE_PLAYING))
  }

  fun start() {
    if (session.isActive) return
    session.isActive = true
    playSilence()
  }

  fun release() {
    session.isActive = false
    session.release()
  }

  private fun handle(intent: Intent): Boolean {
    @Suppress("DEPRECATION")
    val key = (
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT, KeyEvent::class.java)
      } else {
        intent.getParcelableExtra<KeyEvent>(Intent.EXTRA_KEY_EVENT)
      }
      ) ?: return false
    val button = when (key.keyCode) {
      KeyEvent.KEYCODE_HEADSETHOOK,
      KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
      KeyEvent.KEYCODE_MEDIA_PLAY,
      KeyEvent.KEYCODE_MEDIA_PAUSE -> "playPause"
      // Some headphones send these two while you hold for next or previous.
      KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> "next"
      KeyEvent.KEYCODE_MEDIA_PREVIOUS, KeyEvent.KEYCODE_MEDIA_REWIND -> "previous"
      // The only others that Android passes on.
      KeyEvent.KEYCODE_MEDIA_STOP, KeyEvent.KEYCODE_MEDIA_RECORD -> "other"
      else -> return false
    }
    if (wanted != "any" && wanted != button) return false
    if (key.action == KeyEvent.ACTION_DOWN && key.repeatCount == 0) {
      onPress(button)
      if (button == "playPause") inStep()
    }
    return true
  }

  /**
   * Headphones keep their own idea of whether music plays, and send "play" or "pause" to match. After our
   * button they think it stopped. Saying so, and then that it plays again, keeps them in step. Otherwise only
   * every second press comes through.
   */
  private fun inStep() {
    session.setPlaybackState(state(PlaybackState.STATE_PAUSED))
    main.postDelayed({ if (session.isActive) session.setPlaybackState(state(PlaybackState.STATE_PLAYING)) }, 250)
  }

  private fun state(now: Int): PlaybackState =
    PlaybackState.Builder()
      .setActions(
        PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or
          PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS
      )
      .setState(now, 0, 1f)
      .build()

  private fun playSilence() {
    val rate = 8000
    val silence = ShortArray(rate / 2)
    val track = AudioTrack.Builder()
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build()
      )
      .setAudioFormat(
        AudioFormat.Builder()
          .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
          .setSampleRate(rate)
          .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
          .build()
      )
      .setTransferMode(AudioTrack.MODE_STATIC)
      .setBufferSizeInBytes(silence.size * 2)
      .build()
    track.write(silence, 0, silence.size)
    track.notificationMarkerPosition = silence.size
    track.setPlaybackPositionUpdateListener(object : AudioTrack.OnPlaybackPositionUpdateListener {
      override fun onMarkerReached(done: AudioTrack) = done.release()
      override fun onPeriodicNotification(track: AudioTrack) = Unit
    })
    track.play()
  }
}
