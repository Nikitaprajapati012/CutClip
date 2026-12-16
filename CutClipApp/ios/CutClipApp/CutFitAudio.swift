import AVFoundation
import Foundation
import PhotosUI
import UIKit
import UniformTypeIdentifiers

@objc(CutFitAudio)
class CutFitAudio: RCTEventEmitter, UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
  private var hasListeners = false

  private var pickResolve: RCTPromiseResolveBlock?
  private var pickReject: RCTPromiseRejectBlock?
  private var pickerMode: String = "audio"

  private var recorder: AVAudioRecorder?
  private var recordingURL: URL?
  private var recordingStartTime: Date?

  private let playerQueue = DispatchQueue(label: "com.cutclipapp.audio.preview")
  private var previewPlayer: AVPlayer?
  private var previewSessionId: Int64 = 0
  private var endObserver: NSObjectProtocol?
  private var failObserver: NSObjectProtocol?

  override init() {
    super.init()
    Self.pruneStaleTempCaches()
  }

  private static func pruneStaleTempCaches() {
    DispatchQueue.global(qos: .utility).async {
      let fm = FileManager.default
      let cutoff = Date().addingTimeInterval(-12 * 60 * 60)
      let tmpDir = fm.temporaryDirectory
      for folder in ["cutfit_videos", "cutfit_audio", "cutfit_voiceovers"] {
        let dir = tmpDir.appendingPathComponent(folder, isDirectory: true)
        guard let items = try? fm.contentsOfDirectory(
          at: dir,
          includingPropertiesForKeys: [.contentModificationDateKey, .isRegularFileKey],
          options: [.skipsHiddenFiles]
        ) else {
          continue
        }
        for url in items {
          let vals = try? url.resourceValues(forKeys: [.contentModificationDateKey, .isRegularFileKey])
          guard vals?.isRegularFile == true, let modified = vals?.contentModificationDate else {
            continue
          }
          if modified < cutoff {
            try? fm.removeItem(at: url)
          }
        }
      }
    }
  }

  override static func requiresMainQueueSetup() -> Bool {
    return false
  }

  override func supportedEvents() -> [String]! {
    return ["CutFitAudioPreviewEnded"]
  }

  override func startObserving() {
    hasListeners = true
  }

  override func stopObserving() {
    hasListeners = false
  }

  deinit {
    stopRecorderInternal()
    cleanupPlayerObservers()
  }

  private func emitPreviewEnded(uri: String, error: Bool) {
    guard hasListeners else { return }
    sendEvent(withName: "CutFitAudioPreviewEnded", body: ["uri": uri, "error": error])
  }

  private func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let keyWindow = scenes.flatMap { $0.windows }.first(where: { $0.isKeyWindow })
      ?? scenes.flatMap { $0.windows }.first
    var top = keyWindow?.rootViewController
    while let presented = top?.presentedViewController {
      top = presented
    }
    return top
  }

  private func probeAudioDurationSec(url: URL) -> Double {
    let asset = AVURLAsset(url: url)
    let seconds = CMTimeGetSeconds(asset.duration)
    if seconds.isFinite && seconds > 0 {
      return seconds
    }
    return 0.0
  }

  @objc(requestMicPermission:rejecter:)
  func requestMicPermission(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    if #available(iOS 17.0, *) {
      switch AVAudioApplication.shared.recordPermission {
      case .granted:
        resolve(true)
      case .denied:
        resolve(false)
      case .undetermined:
        AVAudioApplication.requestRecordPermission { granted in
          resolve(granted)
        }
      @unknown default:
        resolve(false)
      }
    } else {
      let session = AVAudioSession.sharedInstance()
      switch session.recordPermission {
      case .granted:
        resolve(true)
      case .denied:
        resolve(false)
      case .undetermined:
        session.requestRecordPermission { granted in
          resolve(granted)
        }
      @unknown default:
        resolve(false)
      }
    }
  }

  private func probeVideoAssetInfo(url: URL) -> (duration: Double, width: Int, height: Int) {
    let asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: false])
    let seconds = CMTimeGetSeconds(asset.duration)
    let dur = (seconds.isFinite && seconds > 0) ? seconds : 0.0
    return (dur, 0, 0)
  }

  private func mimeTypeForVideoExtension(_ ext: String) -> String {
    switch ext.lowercased() {
    case "mov": return "video/quicktime"
    case "m4v", "mp4": return "video/mp4"
    case "webm": return "video/webm"
    case "mkv": return "video/x-matroska"
    case "3gp": return "video/3gpp"
    case "avi": return "video/x-msvideo"
    default: return "video/mp4"
    }
  }

  @objc(pickOrderedVideos:resolver:rejecter:)
  func pickOrderedVideos(
    _ source: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }
      guard let presenter = self.topViewController() else {
        reject("NO_ACTIVITY", "No active iOS view controller", nil)
        return
      }
      if let prevReject = self.pickReject {
        prevReject("PICK_SUPERSEDED", "Replaced by new video picker", nil)
        self.pickResolve = nil
        self.pickReject = nil
      }
      self.pickResolve = resolve
      self.pickReject = reject
      self.pickerMode = "videos"

      if source == "folder" {
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [UTType.movie, UTType.video], asCopy: true)
        picker.delegate = self
        picker.allowsMultipleSelection = true
        presenter.present(picker, animated: true)
        return
      }

      var config = PHPickerConfiguration()
      config.selectionLimit = 0
      config.preferredAssetRepresentationMode = .current
      if #available(iOS 15.0, *) {
        config.selection = .ordered
      }
      config.filter = .videos
      let picker = PHPickerViewController(configuration: config)
      picker.delegate = self
      presenter.present(picker, animated: true)
    }
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    let resolve = pickResolve
    let reject = pickReject
    pickResolve = nil
    pickReject = nil

    if results.isEmpty {
      reject?("PICK_CANCELLED", "Video selection cancelled", nil)
      return
    }

    let group = DispatchGroup()
    let lock = NSLock()
    var ordered = Array<[String: Any]?>(repeating: nil, count: results.count)
    let destDir = FileManager.default.temporaryDirectory.appendingPathComponent("cutfit_videos", isDirectory: true)
    try? FileManager.default.createDirectory(at: destDir, withIntermediateDirectories: true)

    for (index, result) in results.enumerated() {
      let provider = result.itemProvider
      guard provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier) else {
        continue
      }
      group.enter()
      provider.loadFileRepresentation(forTypeIdentifier: UTType.movie.identifier) { [weak self] url, _ in
        defer { group.leave() }
        guard let self = self, let srcUrl = url else { return }
        let displayName = srcUrl.lastPathComponent.isEmpty ? "clip_\(index + 1).mp4" : srcUrl.lastPathComponent
        let ext = srcUrl.pathExtension.isEmpty ? "mp4" : srcUrl.pathExtension.lowercased()
        let destUrl = destDir.appendingPathComponent("pick_\(index)_\(Int(Date().timeIntervalSince1970 * 1000)).\(ext)")
        try? FileManager.default.removeItem(at: destUrl)
        do {
          do {
            try FileManager.default.linkItem(at: srcUrl, to: destUrl)
          } catch {
            try FileManager.default.copyItem(at: srcUrl, to: destUrl)
          }
          let info = self.probeVideoAssetInfo(url: destUrl)
          let item: [String: Any] = [
            "uri": destUrl.absoluteString,
            "fileName": displayName,
            "type": self.mimeTypeForVideoExtension(ext),
            "duration": info.duration,
            "width": info.width,
            "height": info.height,
            "selectionOrder": index,
          ]
          lock.lock()
          ordered[index] = item
          lock.unlock()
        } catch {
          // Skip unreadable item
        }
      }
    }

    group.notify(queue: .main) {
      let finalClips = ordered.compactMap { $0 }
      if finalClips.isEmpty {
        reject?("PICK_ERROR", "No readable video file was selected", nil)
      } else {
        resolve?(finalClips)
      }
    }
  }

  @objc(pickLocalAudio:rejecter:)
  func pickLocalAudio(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }
      guard let presenter = self.topViewController() else {
        reject("NO_ACTIVITY", "No active iOS view controller", nil)
        return
      }
      if let prevReject = self.pickReject {
        prevReject("PICK_SUPERSEDED", "Replaced by new audio picker", nil)
        self.pickResolve = nil
        self.pickReject = nil
      }
      self.pickResolve = resolve
      self.pickReject = reject
      self.pickerMode = "audio"

      let picker = UIDocumentPickerViewController(forOpeningContentTypes: [UTType.audio], asCopy: true)
      picker.delegate = self
      picker.allowsMultipleSelection = false
      presenter.present(picker, animated: true)
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    let reject = pickReject
    let mode = pickerMode
    pickResolve = nil
    pickReject = nil
    reject?("PICK_CANCELLED", mode == "videos" ? "Video selection cancelled" : "Audio selection cancelled", nil)
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    let resolve = pickResolve
    let reject = pickReject
    let mode = pickerMode
    pickResolve = nil
    pickReject = nil

    if urls.isEmpty {
      reject?("PICK_CANCELLED", mode == "videos" ? "Video selection cancelled" : "Audio selection cancelled", nil)
      return
    }

    if mode == "videos" {
      DispatchQueue.global(qos: .userInitiated).async { [weak self] in
        guard let self = self else { return }
        do {
          let dir = FileManager.default.temporaryDirectory.appendingPathComponent("cutfit_videos", isDirectory: true)
          try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
          var picked: [[String: Any]] = []
          for (index, srcUrl) in urls.enumerated() {
            let displayName = srcUrl.lastPathComponent.isEmpty ? "clip_\(index + 1).mp4" : srcUrl.lastPathComponent
            let ext = srcUrl.pathExtension.isEmpty ? "mp4" : srcUrl.pathExtension.lowercased()
            let destUrl = dir.appendingPathComponent("folder_\(index)_\(Int(Date().timeIntervalSince1970 * 1000)).\(ext)")
            if FileManager.default.fileExists(atPath: destUrl.path) {
              try FileManager.default.removeItem(at: destUrl)
            }
            let didAccess = srcUrl.startAccessingSecurityScopedResource()
            defer {
              if didAccess { srcUrl.stopAccessingSecurityScopedResource() }
            }
            do {
              try FileManager.default.linkItem(at: srcUrl, to: destUrl)
            } catch {
              try FileManager.default.copyItem(at: srcUrl, to: destUrl)
            }
            let info = self.probeVideoAssetInfo(url: destUrl)
            picked.append([
              "uri": destUrl.absoluteString,
              "fileName": displayName,
              "type": self.mimeTypeForVideoExtension(ext),
              "duration": info.duration,
              "width": info.width,
              "height": info.height,
              "selectionOrder": index,
            ])
          }
          DispatchQueue.main.async {
            resolve?(picked)
          }
        } catch {
          DispatchQueue.main.async {
            reject?("PICK_ERROR", error.localizedDescription, error)
          }
        }
      }
      return
    }

    guard let srcUrl = urls.first else {
      reject?("PICK_CANCELLED", "Audio selection cancelled", nil)
      return
    }

    do {
      let dir = FileManager.default.temporaryDirectory.appendingPathComponent("cutfit_audio", isDirectory: true)
      try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
      let displayName = srcUrl.lastPathComponent.isEmpty ? "local_audio.m4a" : srcUrl.lastPathComponent
      let ext = srcUrl.pathExtension.isEmpty ? "m4a" : srcUrl.pathExtension.lowercased()
      let destUrl = dir.appendingPathComponent("import_\(Int(Date().timeIntervalSince1970 * 1000)).\(ext)")
      if FileManager.default.fileExists(atPath: destUrl.path) {
        try FileManager.default.removeItem(at: destUrl)
      }
      let didAccess = srcUrl.startAccessingSecurityScopedResource()
      defer {
        if didAccess { srcUrl.stopAccessingSecurityScopedResource() }
      }
      try FileManager.default.copyItem(at: srcUrl, to: destUrl)
      let durSec = probeAudioDurationSec(url: destUrl)
      resolve?([
        "uri": destUrl.absoluteString,
        "name": displayName,
        "durationSec": durSec,
      ])
    } catch {
      reject?("PICK_ERROR", error.localizedDescription, error)
    }
  }

  @objc(startLiveRecording:rejecter:)
  func startLiveRecording(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let beginRecording = { [weak self] in
      guard let self = self else { return }
      self.stopRecorderInternal()
      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetooth])
        try session.setActive(true)

        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("cutfit_voiceovers", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let filename = "voiceover_\(Int(Date().timeIntervalSince1970 * 1000)).m4a"
        let fileURL = dir.appendingPathComponent(filename)

        let settings: [String: Any] = [
          AVFormatIDKey: Int(kAudioFormatMPEG4AAC),
          AVSampleRateKey: 44100,
          AVNumberOfChannelsKey: 1,
          AVEncoderAudioQualityKey: AVAudioQuality.high.rawValue,
          AVEncoderBitRateKey: 128000,
        ]
        let rec = try AVAudioRecorder(url: fileURL, settings: settings)
        rec.isMeteringEnabled = true
        guard rec.prepareToRecord(), rec.record() else {
          reject("RECORD_START_FAILED", "Unable to start audio recording", nil)
          return
        }
        self.recorder = rec
        self.recordingURL = fileURL
        self.recordingStartTime = Date()
        resolve([
          "uri": fileURL.absoluteString,
          "name": filename,
        ])
      } catch {
        self.stopRecorderInternal()
        reject("RECORD_START_FAILED", error.localizedDescription, error)
      }
    }

    if #available(iOS 17.0, *) {
      switch AVAudioApplication.shared.recordPermission {
      case .granted:
        beginRecording()
      case .undetermined:
        AVAudioApplication.requestRecordPermission { granted in
          if granted {
            beginRecording()
          } else {
            reject("PERMISSION_DENIED", "Microphone permission is required", nil)
          }
        }
      default:
        reject("PERMISSION_DENIED", "Microphone permission is required", nil)
      }
    } else {
      let session = AVAudioSession.sharedInstance()
      switch session.recordPermission {
      case .granted:
        beginRecording()
      case .undetermined:
        session.requestRecordPermission { granted in
          if granted {
            beginRecording()
          } else {
            reject("PERMISSION_DENIED", "Microphone permission is required", nil)
          }
        }
      default:
        reject("PERMISSION_DENIED", "Microphone permission is required", nil)
      }
    }
  }

  @objc(getRecordingAmplitude:rejecter:)
  func getRecordingAmplitude(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let rec = recorder, rec.isRecording else {
      resolve(0.0)
      return
    }
    rec.updateMeters()
    let db = Double(rec.averagePower(forChannel: 0))
    let normalized = max(0.0, min(1.0, (db + 55.0) / 55.0))
    resolve(normalized)
  }

  @objc(stopLiveRecording:rejecter:)
  func stopLiveRecording(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let rec = recorder, let fileURL = recordingURL else {
      reject("NOT_RECORDING", "No active voiceover recording", nil)
      return
    }
    let startedAt = recordingStartTime
    recorder = nil
    recordingURL = nil
    recordingStartTime = nil

    rec.stop()
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)

    let elapsed = max(0.2, Date().timeIntervalSince(startedAt ?? Date()))
    let probed = probeAudioDurationSec(url: fileURL)
    let finalDur = probed > 0.1 ? probed : elapsed

    resolve([
      "uri": fileURL.absoluteString,
      "name": fileURL.lastPathComponent,
      "durationSec": finalDur,
    ])
  }

  private func stopRecorderInternal() {
    if let rec = recorder {
      if rec.isRecording {
        rec.stop()
      }
    }
    recorder = nil
  }

  private func cleanupPlayerObservers() {
    if let obs = endObserver {
      NotificationCenter.default.removeObserver(obs)
      endObserver = nil
    }
    if let obs = failObserver {
      NotificationCenter.default.removeObserver(obs)
      failObserver = nil
    }
  }

  @objc(playSoundUri:volume:resolver:rejecter:)
  func playSoundUri(
    _ uri: String,
    volume: Double,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let trimmed = uri.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty {
      resolve(false)
      return
    }

    let targetURL: URL? = trimmed.contains("://") ? URL(string: trimmed) : URL(fileURLWithPath: trimmed)
    guard let url = targetURL else {
      resolve(false)
      return
    }

    playerQueue.async { [weak self] in
      guard let self = self else { return }
      self.previewSessionId += 1
      let mySession = self.previewSessionId

      DispatchQueue.main.async {
        self.cleanupPlayerObservers()
        self.previewPlayer?.pause()
        self.previewPlayer = nil

        do {
          let session = AVAudioSession.sharedInstance()
          try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
          try session.setActive(true)
        } catch {
          // Proceed even if session config fails
        }

        let item = AVPlayerItem(url: url)
        let player = AVPlayer(playerItem: item)
        let clampedVol = Float(max(0.0, min(1.0, volume)))
        player.volume = clampedVol

        self.endObserver = NotificationCenter.default.addObserver(
          forName: .AVPlayerItemDidPlayToEndTime,
          object: item,
          queue: .main
        ) { [weak self] _ in
          guard let self = self else { return }
          self.playerQueue.async {
            guard self.previewSessionId == mySession else { return }
            DispatchQueue.main.async {
              self.cleanupPlayerObservers()
              self.previewPlayer = nil
              self.emitPreviewEnded(uri: trimmed, error: false)
            }
          }
        }

        self.failObserver = NotificationCenter.default.addObserver(
          forName: .AVPlayerItemFailedToPlayToEndTime,
          object: item,
          queue: .main
        ) { [weak self] _ in
          guard let self = self else { return }
          self.playerQueue.async {
            guard self.previewSessionId == mySession else { return }
            DispatchQueue.main.async {
              self.cleanupPlayerObservers()
              self.previewPlayer = nil
              self.emitPreviewEnded(uri: trimmed, error: true)
            }
          }
        }

        self.previewPlayer = player
        player.play()
        resolve(true)
      }
    }
  }

  @objc(setPreviewVolume:resolver:rejecter:)
  func setPreviewVolume(
    _ volume: Double,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let clampedVol = Float(max(0.0, min(1.0, volume)))
    DispatchQueue.main.async { [weak self] in
      self?.previewPlayer?.volume = clampedVol
      resolve(true)
    }
  }

  @objc(stopPreviewSound:rejecter:)
  func stopPreviewSound(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    playerQueue.async { [weak self] in
      guard let self = self else { return }
      self.previewSessionId += 1
      DispatchQueue.main.async {
        self.cleanupPlayerObservers()
        self.previewPlayer?.pause()
        self.previewPlayer = nil
        resolve(true)
      }
    }
  }
}
