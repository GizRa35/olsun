import AVFoundation
import CoreImage
import ExpoModulesCore
import UIKit

struct EncodeOptions: Record {
  @Field var images: [URL] = []
  @Field var seconds: Double = 6
  @Field var audio: URL?
  @Field var output: URL?
  @Field var width: Int = 1080
  @Field var height: Int = 1920
}

final class VideoException: GenericException<String> {
  override var reason: String { "Video oluşturulamadı: \(param)" }
}

public class BoardVideoModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BoardVideo")
    Events("onProgress")

    AsyncFunction("encode") { (o: EncodeOptions, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          let url = try self.encode(o)
          promise.resolve(url.absoluteString)
        } catch {
          promise.reject(VideoException(error.localizedDescription))
        }
      }
    }
  }

  private func fail(_ m: String) -> NSError {
    NSError(domain: "BoardVideo", code: 1, userInfo: [NSLocalizedDescriptionKey: m])
  }

  private func encode(_ o: EncodeOptions) throws -> URL {
    guard let output = o.output, !o.images.isEmpty else { throw fail("eksik bilgi") }
    try? FileManager.default.removeItem(at: output)
    let fps = 30
    let w = o.width
    let h = o.height
    let per = Int(o.seconds * Double(fps))
    let fade = Int(min(0.8, o.seconds * 0.3) * Double(fps))
    let total = per * o.images.count

    let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true
    let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: w,
      AVVideoHeightKey: h,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 5_000_000,
        AVVideoExpectedSourceFrameRateKey: fps,
        AVVideoMaxKeyFrameIntervalKey: fps * 2,
        AVVideoAllowFrameReorderingKey: false,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel
      ]
    ])
    video.expectsMediaDataInRealTime = false
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: w,
      kCVPixelBufferHeightKey as String: h,
      kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
      kCVPixelBufferMetalCompatibilityKey as String: true
    ])
    writer.add(video)

    // Ses: AAC dosyası yeniden kodlanmadan kopyalanır
    var audioInput: AVAssetWriterInput?
    var audioReader: AVAssetReader?
    var audioOut: AVAssetReaderTrackOutput?
    if let a = o.audio {
      let asset = AVURLAsset(url: a)
      if let track = asset.tracks(withMediaType: .audio).first {
        let reader = try AVAssetReader(asset: asset)
        reader.timeRange = CMTimeRange(start: .zero, duration: CMTime(value: CMTimeValue(total), timescale: CMTimeScale(fps)))
        let out = AVAssetReaderTrackOutput(track: track, outputSettings: nil)
        reader.add(out)
        let hint = track.formatDescriptions.first.map { $0 as! CMFormatDescription }
        let input = AVAssetWriterInput(mediaType: .audio, outputSettings: nil, sourceFormatHint: hint)
        input.expectsMediaDataInRealTime = false
        if writer.canAdd(input) {
          writer.add(input)
          audioInput = input
          audioReader = reader
          audioOut = out
        }
      }
    }

    guard writer.startWriting() else { throw writer.error ?? fail("yazıcı açılmadı") }
    writer.startSession(atSourceTime: .zero)

    let audioDone = DispatchSemaphore(value: 0)
    if let input = audioInput, let reader = audioReader, let out = audioOut {
      reader.startReading()
      let q = DispatchQueue(label: "olsun.audio")
      var finished = false
      input.requestMediaDataWhenReady(on: q) {
        while input.isReadyForMoreMediaData && !finished {
          if let s = out.copyNextSampleBuffer() {
            if !input.append(s) { finished = true }
          } else {
            finished = true
          }
        }
        if finished {
          input.markAsFinished()
          audioDone.signal()
        }
      }
    } else {
      audioDone.signal()
    }

    // Kareler ekran kartında (Metal) çizilir; renk dönüşümü yapılmadığı için hızlıdır
    let gpu = CIContext(options: [.workingColorSpace: NSNull(), .cacheIntermediates: false])
    let frame = CGRect(x: 0, y: 0, width: w, height: h)
    let srgb = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    var cache: [Int: CIImage] = [:]
    var known: [URL: CIImage] = [:]
    func image(_ i: Int) throws -> CIImage {
      if let c = cache[i] { return c }
      let url = o.images[i]
      if let k = known[url] { cache[i] = k; return k }
      guard let img = UIImage(contentsOfFile: url.path)?.cgImage else { throw fail("görsel okunamadı") }
      // Görsel bir kez açılıp ekran kartının okuyabildiği belleğe konur
      var store: CVPixelBuffer?
      CVPixelBufferCreate(nil, w, h, kCVPixelFormatType_32BGRA, [
        kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
        kCVPixelBufferMetalCompatibilityKey as String: true
      ] as CFDictionary, &store)
      guard let pb = store else { throw fail("bellek") }
      CVPixelBufferLockBaseAddress(pb, [])
      guard let ctx = CGContext(
        data: CVPixelBufferGetBaseAddress(pb), width: w, height: h, bitsPerComponent: 8,
        bytesPerRow: CVPixelBufferGetBytesPerRow(pb), space: srgb,
        bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
      ) else { CVPixelBufferUnlockBaseAddress(pb, []); throw fail("çizim") }
      ctx.interpolationQuality = .high
      ctx.draw(img, in: frame)
      CVPixelBufferUnlockBaseAddress(pb, [])
      let ci = CIImage(cvPixelBuffer: pb, options: [.colorSpace: NSNull()])
      known[url] = ci
      cache[i] = ci
      return ci
    }

    func slide(_ i: Int, _ local: Int) throws -> CIImage {
      let t = CGFloat(local) / CGFloat(per + fade)
      let z = i % 2 == 0 ? 1 + 0.06 * t : 1.06 - 0.06 * t
      let move = CGAffineTransform(translationX: CGFloat(w) / 2 * (1 - z), y: CGFloat(h) / 2 * (1 - z)).scaledBy(x: z, y: z)
      return try image(i).clampedToExtent().transformed(by: move).cropped(to: frame)
    }

    for f in 0..<total {
      try autoreleasepool {
        while !video.isReadyForMoreMediaData {
          if writer.status == .failed { throw writer.error ?? fail("yazma durdu") }
          Thread.sleep(forTimeInterval: 0.001)
        }
        guard let pool = adaptor.pixelBufferPool else { throw writer.error ?? fail("bellek") }
        var buffer: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer)
        guard let pb = buffer else { throw fail("bellek") }
        let i = f / per
        let local = f % per
        var out = try slide(i, local)
        // önceki görsel sönerken yenisi belirir
        if i > 0 && local < fade, let mix = CIFilter(name: "CIDissolveTransition") {
          mix.setValue(try slide(i - 1, per + local), forKey: kCIInputImageKey)
          mix.setValue(out, forKey: kCIInputTargetImageKey)
          mix.setValue(NSNumber(value: Double(local) / Double(fade)), forKey: kCIInputTimeKey)
          out = mix.outputImage?.cropped(to: frame) ?? out
        }
        gpu.render(out, to: pb, bounds: frame, colorSpace: nil)
        if !adaptor.append(pb, withPresentationTime: CMTime(value: CMTimeValue(f), timescale: CMTimeScale(fps))) {
          throw writer.error ?? fail("kare yazılamadı")
        }
      }
      if f % 15 == 0 { sendEvent("onProgress", ["progress": Double(f) / Double(total)]) }
    }
    video.markAsFinished()
    _ = audioDone.wait(timeout: .now() + 20)
    let end = DispatchSemaphore(value: 0)
    writer.finishWriting { end.signal() }
    end.wait()
    if writer.status != .completed { throw writer.error ?? fail("tamamlanamadı") }
    return output
  }
}
