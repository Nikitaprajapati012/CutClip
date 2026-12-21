package com.cutclipapp

import android.Manifest
import android.app.Activity
import android.content.ContentUris
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class CutFitAudioModule(private val reactCtx: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactCtx) {

  private val pickAudioRequestCode = 9412
  private val pickVideosRequestCode = 9413
  private var pickPromise: Promise? = null
  private var pickVideosPromise: Promise? = null
  private val pickerExecutor = Executors.newSingleThreadExecutor()

  private var recorder: MediaRecorder? = null
  private var recordingFile: File? = null
  private var recordingStartMs: Long = 0L

  private val playerLock = Any()
  private var previewPlayer: MediaPlayer? = null
  private var previewSessionId: Long = 0L

  private val activityListener: ActivityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?,
    ) {
      if (requestCode == pickVideosRequestCode) {
        val promise = pickVideosPromise
        pickVideosPromise = null
        if (promise == null) return

        if (resultCode != Activity.RESULT_OK || data == null) {
          promise.reject("PICK_CANCELLED", "Video selection cancelled")
          return
        }

        val uris = ArrayList<Uri>()
        val clipData = data.clipData
        if (clipData != null && clipData.itemCount > 0) {
          for (i in 0 until clipData.itemCount) {
            clipData.getItemAt(i)?.uri?.let { uris.add(it) }
          }
        } else {
          data.data?.let { uris.add(it) }
        }

        if (uris.isEmpty()) {
          promise.reject("PICK_CANCELLED", "No video selected")
          return
        }

        pickerExecutor.submit {
          try {
            val outArray = Arguments.createArray()
            uris.forEachIndexed { index, uri ->
              try {
                reactCtx.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION,
                )
              } catch (_: Exception) {
              }
              val rawMime = reactCtx.contentResolver.getType(uri)
              val isImage = rawMime?.startsWith("image/") == true
              val fallbackName = if (isImage) "photo_${index + 1}.jpg" else "clip_${index + 1}.mp4"
              val fastMeta = queryVideoMetaFast(uri, fallbackName)
              val mime = rawMime?.takeIf { it.startsWith("video/") || it.startsWith("image/") }
                  ?: if (isImage) "image/jpeg" else "video/mp4"
              val item = Arguments.createMap().apply {
                putString("uri", uri.toString())
                putString("fileName", fastMeta.first)
                putString("type", mime)
                putDouble("duration", if (isImage && fastMeta.second <= 0.0) 3.0 else fastMeta.second)
                putInt("width", fastMeta.third)
                putInt("height", 0)
                putInt("selectionOrder", index)
              }
              outArray.pushMap(item)
            }
            promise.resolve(outArray)
          } catch (e: Exception) {
            promise.reject("PICK_VIDEOS_ERROR", e.message ?: "Failed to read selected videos", e)
          }
        }
        return
      }

      if (requestCode != pickAudioRequestCode) return
      val promise = pickPromise
      pickPromise = null
      if (promise == null) return

      if (resultCode != Activity.RESULT_OK || data?.data == null) {
        promise.reject("PICK_CANCELLED", "Audio selection cancelled")
        return
      }

      try {
        val srcUri = data.data!!
        pickerExecutor.submit {
          try {
            val displayName = resolveDisplayName(srcUri)
            val ext = displayName.substringAfterLast('.', "").lowercase().let {
              if (it in setOf("mp3", "m4a", "aac", "wav", "ogg", "flac", "3gp")) it else "m4a"
            }
            val destDir = File(reactCtx.cacheDir, "cutfit_audio").apply { mkdirs() }
            val destFile = File(destDir, "import_${System.currentTimeMillis()}.$ext")
            reactCtx.contentResolver.openInputStream(srcUri)?.use { input ->
              FileOutputStream(destFile).use { output ->
                input.copyTo(output)
              }
            } ?: throw IllegalStateException("Unable to read selected audio file")

            val durSec = probeAudioDurationSec(destFile)
            val map = Arguments.createMap().apply {
              putString("uri", "file://${destFile.absolutePath}")
              putString("name", displayName)
              putDouble("durationSec", durSec)
            }
            promise.resolve(map)
          } catch (e: Exception) {
            promise.reject("PICK_ERROR", e.message ?: "Failed to import local audio", e)
          }
        }
      } catch (e: Exception) {
        promise.reject("PICK_ERROR", e.message ?: "Failed to import local audio", e)
      }
    }
  }

  init {
    reactCtx.addActivityEventListener(activityListener)
    pruneStaleTempCaches()
  }

  private fun pruneStaleTempCaches() {
    pickerExecutor.submit {
      val cutoffMs = System.currentTimeMillis() - (12L * 60L * 60L * 1000L)
      val folders = arrayOf("cutfit_audio", "cutfit_voiceovers")
      for (folder in folders) {
        val dir = File(reactCtx.cacheDir, folder)
        if (!dir.exists() || !dir.isDirectory) continue
        dir.listFiles()?.forEach { file ->
          try {
            if (file.isFile && file.lastModified() in 1L until cutoffMs) {
              file.delete()
            }
          } catch (_: Exception) {
          }
        }
      }
    }
  }

  override fun getName(): String = "CutFitAudio"

  private fun resolveDisplayName(uri: Uri, fallback: String = "local_audio.m4a"): String {
    var name = fallback
    try {
      reactCtx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
        if (c.moveToFirst()) {
          val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (idx >= 0) {
            val fetched = c.getString(idx)
            if (!fetched.isNullOrBlank()) name = fetched
          }
        }
      }
    } catch (_: Exception) {
    }
    return name
  }

  private fun queryVideoMetaFast(uri: Uri, fallback: String): Triple<String, Double, Int> {
    var name = fallback
    var durSec = 0.0
    var width = 0
    try {
      val cols = arrayOf(
          OpenableColumns.DISPLAY_NAME,
          MediaStore.Video.Media.DURATION,
          MediaStore.Video.Media.WIDTH,
      )
      reactCtx.contentResolver.query(uri, cols, null, null, null)?.use { c ->
        if (c.moveToFirst()) {
          val nIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (nIdx >= 0) {
            val fetched = c.getString(nIdx)
            if (!fetched.isNullOrBlank()) name = fetched
          }
          val dIdx = c.getColumnIndex(MediaStore.Video.Media.DURATION)
          if (dIdx >= 0) {
            val ms = c.getLong(dIdx)
            if (ms > 0L) durSec = ms / 1000.0
          }
          val wIdx = c.getColumnIndex(MediaStore.Video.Media.WIDTH)
          if (wIdx >= 0) {
            width = c.getInt(wIdx)
          }
        }
      }
    } catch (_: Exception) {
      name = resolveDisplayName(uri, fallback)
    }
    if (durSec <= 0.0) {
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(reactCtx, uri)
        val msStr = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
        val ms = msStr?.toLongOrNull() ?: 0L
        if (ms > 0L) durSec = ms / 1000.0
        if (width <= 0) {
          width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
        }
      } catch (_: Exception) {
      } finally {
        try {
          retriever.release()
        } catch (_: Exception) {
        }
      }
    }
    return Triple(name, durSec, width)
  }

  private fun probeAudioDurationSec(file: File): Double {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(file.absolutePath)
      val msStr = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
      val ms = msStr?.toLongOrNull() ?: 0L
      ms / 1000.0
    } catch (_: Exception) {
      0.0
    } finally {
      try {
        retriever.release()
      } catch (_: Exception) {
      }
    }
  }

  @ReactMethod
  fun queryDeviceMedia(mediaFilter: String, limit: Int, promise: Promise) {
    val maxItems = limit.coerceIn(1, 300)
    val filter = mediaFilter.lowercase()
    pickerExecutor.submit {
      try {
        data class MediaRow(
            val uri: String,
            val fileName: String,
            val type: String,
            val mediaKind: String,
            val duration: Double,
            val width: Int,
            val height: Int,
            val dateModified: Long,
        )

        val rows = ArrayList<MediaRow>()
        val cr = reactCtx.contentResolver

        if (filter == "all" || filter == "video") {
          val vCols = arrayOf(
              MediaStore.Video.Media._ID,
              MediaStore.Video.Media.DISPLAY_NAME,
              MediaStore.Video.Media.MIME_TYPE,
              MediaStore.Video.Media.DURATION,
              MediaStore.Video.Media.WIDTH,
              MediaStore.Video.Media.HEIGHT,
              MediaStore.Video.Media.DATE_MODIFIED,
          )
          cr.query(
              MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
              vCols,
              null,
              null,
              "${MediaStore.Video.Media.DATE_MODIFIED} DESC",
          )?.use { c ->
            val idIdx = c.getColumnIndex(MediaStore.Video.Media._ID)
            val nameIdx = c.getColumnIndex(MediaStore.Video.Media.DISPLAY_NAME)
            val mimeIdx = c.getColumnIndex(MediaStore.Video.Media.MIME_TYPE)
            val durIdx = c.getColumnIndex(MediaStore.Video.Media.DURATION)
            val wIdx = c.getColumnIndex(MediaStore.Video.Media.WIDTH)
            val hIdx = c.getColumnIndex(MediaStore.Video.Media.HEIGHT)
            val dateIdx = c.getColumnIndex(MediaStore.Video.Media.DATE_MODIFIED)
            var count = 0
            while (c.moveToNext() && count < maxItems) {
              if (idIdx < 0) continue
              val id = c.getLong(idIdx)
              val uri = ContentUris.withAppendedId(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, id)
              val name = if (nameIdx >= 0) c.getString(nameIdx) ?: "clip_$id.mp4" else "clip_$id.mp4"
              val mime = if (mimeIdx >= 0) c.getString(mimeIdx) ?: "video/mp4" else "video/mp4"
              val durMs = if (durIdx >= 0) c.getLong(durIdx) else 0L
              val w = if (wIdx >= 0) c.getInt(wIdx) else 0
              val h = if (hIdx >= 0) c.getInt(hIdx) else 0
              val dateMod = if (dateIdx >= 0) c.getLong(dateIdx) else 0L
              rows.add(
                  MediaRow(
                      uri = uri.toString(),
                      fileName = name,
                      type = mime,
                      mediaKind = "video",
                      duration = durMs / 1000.0,
                      width = w,
                      height = h,
                      dateModified = dateMod,
                  ),
              )
              count += 1
            }
          }
        }

        if (filter == "all" || filter == "photo") {
          val iCols = arrayOf(
              MediaStore.Images.Media._ID,
              MediaStore.Images.Media.DISPLAY_NAME,
              MediaStore.Images.Media.MIME_TYPE,
              MediaStore.Images.Media.WIDTH,
              MediaStore.Images.Media.HEIGHT,
              MediaStore.Images.Media.DATE_MODIFIED,
          )
          cr.query(
              MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
              iCols,
              null,
              null,
              "${MediaStore.Images.Media.DATE_MODIFIED} DESC",
          )?.use { c ->
            val idIdx = c.getColumnIndex(MediaStore.Images.Media._ID)
            val nameIdx = c.getColumnIndex(MediaStore.Images.Media.DISPLAY_NAME)
            val mimeIdx = c.getColumnIndex(MediaStore.Images.Media.MIME_TYPE)
            val wIdx = c.getColumnIndex(MediaStore.Images.Media.WIDTH)
            val hIdx = c.getColumnIndex(MediaStore.Images.Media.HEIGHT)
            val dateIdx = c.getColumnIndex(MediaStore.Images.Media.DATE_MODIFIED)
            var count = 0
            while (c.moveToNext() && count < maxItems) {
              if (idIdx < 0) continue
              val id = c.getLong(idIdx)
              val uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)
              val name = if (nameIdx >= 0) c.getString(nameIdx) ?: "photo_$id.jpg" else "photo_$id.jpg"
              val mime = if (mimeIdx >= 0) c.getString(mimeIdx) ?: "image/jpeg" else "image/jpeg"
              val w = if (wIdx >= 0) c.getInt(wIdx) else 0
              val h = if (hIdx >= 0) c.getInt(hIdx) else 0
              val dateMod = if (dateIdx >= 0) c.getLong(dateIdx) else 0L
              rows.add(
                  MediaRow(
                      uri = uri.toString(),
                      fileName = name,
                      type = mime,
                      mediaKind = "photo",
                      duration = 3.0,
                      width = w,
                      height = h,
                      dateModified = dateMod,
                  ),
              )
              count += 1
            }
          }
        }

        rows.sortByDescending { it.dateModified }
        val out = Arguments.createArray()
        rows.take(maxItems).forEach { r ->
          val map = Arguments.createMap().apply {
            putString("uri", r.uri)
            putString("fileName", r.fileName)
            putString("type", r.type)
            putString("mediaKind", r.mediaKind)
            putDouble("duration", r.duration)
            putInt("width", r.width)
            putInt("height", r.height)
            putDouble("dateModified", r.dateModified.toDouble())
          }
          out.pushMap(map)
        }
        promise.resolve(out)
      } catch (e: Exception) {
        promise.reject("QUERY_MEDIA_FAILED", e.message ?: "Failed to query device media", e)
      }
    }
  }

  @ReactMethod
  fun pickOrderedVideos(source: String, mediaFilter: String, promise: Promise) {
    val activity = reactCtx.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No active Android activity")
      return
    }
    if (pickVideosPromise != null) {
      pickVideosPromise?.reject("PICK_SUPERSEDED", "Replaced by new video picker")
      pickVideosPromise = null
    }
    pickVideosPromise = promise
    val filter = mediaFilter.lowercase()
    val mimeType = when (filter) {
      "photo" -> "image/*"
      "video" -> "video/*"
      else -> "*/*"
    }
    val extraMimes = when (filter) {
      "all" -> arrayOf("image/*", "video/*")
      else -> null
    }
    val chooserTitle = when (filter) {
      "photo" -> "Select Photos in Order"
      "video" -> "Select Video Clips in Order"
      else -> "Select Photos & Videos in Order"
    }
    try {
      val useOrderedLibrary = source != "folder" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
      if (useOrderedLibrary) {
        val pickIntent = Intent("android.provider.action.PICK_IMAGES").apply {
          type = mimeType
          if (extraMimes != null) {
            putExtra(Intent.EXTRA_MIME_TYPES, extraMimes)
          }
          putExtra("android.provider.extra.PICK_IMAGES_IN_ORDER", true)
          try {
            putExtra("android.provider.extra.PICK_IMAGES_MAX", MediaStore.getPickImagesMaxLimit())
          } catch (_: Exception) {
            putExtra("android.provider.extra.PICK_IMAGES_MAX", 100)
          }
        }
        if (pickIntent.resolveActivity(activity.packageManager) != null) {
          activity.startActivityForResult(pickIntent, pickVideosRequestCode)
          return
        }
      }

      val docIntent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        type = mimeType
        if (extraMimes != null) {
          putExtra(Intent.EXTRA_MIME_TYPES, extraMimes)
        }
        addCategory(Intent.CATEGORY_OPENABLE)
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      activity.startActivityForResult(
          Intent.createChooser(docIntent, chooserTitle),
          pickVideosRequestCode,
      )
    } catch (e: Exception) {
      pickVideosPromise = null
      promise.reject("PICK_LAUNCH_FAILED", e.message ?: "Cannot open media picker", e)
    }
  }

  @ReactMethod
  fun pickLocalAudio(promise: Promise) {
    val activity = reactCtx.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "No active Android activity")
      return
    }
    if (pickPromise != null) {
      pickPromise?.reject("PICK_SUPERSEDED", "Replaced by new audio picker")
      pickPromise = null
    }
    pickPromise = promise
    try {
      val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
        type = "audio/*"
        addCategory(Intent.CATEGORY_OPENABLE)
      }
      activity.startActivityForResult(
          Intent.createChooser(intent, "Select Audio Track"),
          pickAudioRequestCode,
      )
    } catch (e: Exception) {
      pickPromise = null
      promise.reject("PICK_LAUNCH_FAILED", e.message ?: "Cannot open audio picker", e)
    }
  }

  @ReactMethod
  fun startLiveRecording(promise: Promise) {
    val perm = ContextCompat.checkSelfPermission(reactCtx, Manifest.permission.RECORD_AUDIO)
    if (perm != PackageManager.PERMISSION_GRANTED) {
      promise.reject("PERMISSION_DENIED", "Microphone permission is required")
      return
    }
    stopRecorderInternal()
    try {
      val dir = File(reactCtx.cacheDir, "cutfit_voiceovers").apply { mkdirs() }
      val file = File(dir, "voiceover_${System.currentTimeMillis()}.m4a")
      val rec = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        MediaRecorder(reactCtx)
      } else {
        @Suppress("DEPRECATION")
        MediaRecorder()
      }
      rec.setAudioSource(MediaRecorder.AudioSource.MIC)
      rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
      rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
      rec.setAudioSamplingRate(44100)
      rec.setAudioEncodingBitRate(128000)
      rec.setOutputFile(file.absolutePath)
      rec.prepare()
      rec.start()
      recorder = rec
      recordingFile = file
      recordingStartMs = System.currentTimeMillis()
      val map = Arguments.createMap().apply {
        putString("uri", "file://${file.absolutePath}")
        putString("name", file.name)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      stopRecorderInternal()
      promise.reject("RECORD_START_FAILED", e.message ?: "Failed to start recording", e)
    }
  }

  @ReactMethod
  fun getRecordingAmplitude(promise: Promise) {
    val rec = recorder
    if (rec == null) {
      promise.resolve(0.0)
      return
    }
    try {
      val amp = rec.maxAmplitude
      promise.resolve((amp.toDouble() / 32767.0).coerceIn(0.0, 1.0))
    } catch (_: Exception) {
      promise.resolve(0.0)
    }
  }

  @ReactMethod
  fun stopLiveRecording(promise: Promise) {
    val rec = recorder
    val file = recordingFile
    val startedAt = recordingStartMs
    recorder = null
    recordingFile = null
    recordingStartMs = 0L

    if (rec == null || file == null) {
      promise.reject("NOT_RECORDING", "No active voiceover recording")
      return
    }

    try {
      rec.stop()
      rec.release()
      val elapsedSec = ((System.currentTimeMillis() - startedAt) / 1000.0).coerceAtLeast(0.2)
      val probedSec = probeAudioDurationSec(file)
      val finalDur = if (probedSec > 0.1) probedSec else elapsedSec
      val map = Arguments.createMap().apply {
        putString("uri", "file://${file.absolutePath}")
        putString("name", file.name)
        putDouble("durationSec", finalDur)
      }
      promise.resolve(map)
    } catch (e: Exception) {
      try {
        rec.release()
      } catch (_: Exception) {
      }
      promise.reject("RECORD_STOP_FAILED", e.message ?: "Failed to save recording", e)
    }
  }

  private fun stopRecorderInternal() {
    recorder?.let { rec ->
      try {
        rec.stop()
      } catch (_: Exception) {
      }
      try {
        rec.release()
      } catch (_: Exception) {
      }
    }
    recorder = null
  }

  private fun emitPreviewEnded(uri: String, error: Boolean) {
    try {
      if (!reactCtx.hasActiveReactInstance()) return
      val map = Arguments.createMap().apply {
        putString("uri", uri)
        putBoolean("error", error)
      }
      reactCtx
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("CutFitAudioPreviewEnded", map)
    } catch (_: Exception) {
    }
  }

  private fun releasePlayerSafely(player: MediaPlayer?) {
    if (player == null) return
    try {
      if (player.isPlaying) {
        player.stop()
      }
    } catch (_: Exception) {
    }
    try {
      player.reset()
    } catch (_: Exception) {
    }
    try {
      player.release()
    } catch (_: Exception) {
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter / DeviceEventEmitter compatibility
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter / DeviceEventEmitter compatibility
  }

  @ReactMethod
  fun playSoundUri(uri: String, volume: Double, promise: Promise) {
    var settled = false
    try {
      val trimmed = uri.trim()
      if (trimmed.isEmpty()) {
        promise.resolve(false)
        return
      }
      val mySession: Long
      val prev: MediaPlayer?
      synchronized(playerLock) {
        previewSessionId += 1L
        mySession = previewSessionId
        prev = previewPlayer
        previewPlayer = null
      }
      releasePlayerSafely(prev)

      val clampedVol = volume.toFloat().coerceIn(0.0f, 1.0f)
      val mp = MediaPlayer().apply {
        setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build(),
        )
        val parsed = Uri.parse(trimmed)
        if (!parsed.scheme.isNullOrBlank()) {
          setDataSource(reactCtx, parsed)
        } else {
          setDataSource(trimmed)
        }
        setVolume(clampedVol, clampedVol)
        setOnCompletionListener { player ->
          synchronized(playerLock) {
            if (previewPlayer === player) {
              previewPlayer = null
            }
          }
          releasePlayerSafely(player)
          emitPreviewEnded(trimmed, false)
        }
        setOnErrorListener { player, what, extra ->
          synchronized(playerLock) {
            if (previewPlayer === player) {
              previewPlayer = null
            }
          }
          releasePlayerSafely(player)
          emitPreviewEnded(trimmed, true)
          if (!settled) {
            settled = true
            promise.reject("PLAY_PREVIEW_ERROR", "MediaPlayer error $what/$extra for $trimmed")
          }
          true
        }
        setOnPreparedListener { player ->
          val active = synchronized(playerLock) { previewSessionId == mySession }
          if (!active) {
            releasePlayerSafely(player)
            if (!settled) {
              settled = true
              promise.resolve(false)
            }
            return@setOnPreparedListener
          }
          try {
            player.setVolume(clampedVol, clampedVol)
            player.start()
            if (!settled) {
              settled = true
              promise.resolve(true)
            }
          } catch (e: Exception) {
            releasePlayerSafely(player)
            if (!settled) {
              settled = true
              promise.reject("PLAY_START_FAILED", e.message ?: "Failed to start audio preview", e)
            }
          }
        }
        prepareAsync()
      }
      synchronized(playerLock) {
        if (previewSessionId == mySession) {
          previewPlayer = mp
        } else {
          releasePlayerSafely(mp)
        }
      }
    } catch (e: Exception) {
      if (!settled) {
        settled = true
        promise.reject("PLAY_PREVIEW_FAILED", e.message ?: "Could not preview sound", e)
      }
    }
  }

  @ReactMethod
  fun setPreviewVolume(volume: Double, promise: Promise) {
    try {
      val clamped = volume.toFloat().coerceIn(0.0f, 1.0f)
      synchronized(playerLock) {
        previewPlayer?.setVolume(clamped, clamped)
      }
      promise.resolve(true)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun stopPreviewSound(promise: Promise) {
    try {
      val prev: MediaPlayer?
      synchronized(playerLock) {
        previewSessionId += 1L
        prev = previewPlayer
        previewPlayer = null
      }
      releasePlayerSafely(prev)
      promise.resolve(true)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  override fun invalidate() {
    stopRecorderInternal()
    val prev: MediaPlayer?
    synchronized(playerLock) {
      previewSessionId += 1L
      prev = previewPlayer
      previewPlayer = null
    }
    releasePlayerSafely(prev)
    reactCtx.removeActivityEventListener(activityListener)
    super.invalidate()
  }
}
