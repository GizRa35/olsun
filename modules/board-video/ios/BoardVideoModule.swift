import AVFoundation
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
    let fade = Int(0.8 * Double(fps))
    let total = per * o.images.count

    let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true
    let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
      AVVideoCodecKey: AVVideoCodecType.h264,
      AVVideoWidthKey: w,
      AVVideoHeightKey: h,
      AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: 5_000_000,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel
      ]
    ])
    video.expectsMediaDataInRealTime = false
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
      kCVPixelBufferWidthKey as String: w,
      kCVPixelBufferHeightKey as String: h,
      kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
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

    var cache: [Int: CGImage] = [:]
    func image(_ i: Int) throws -> CGImage {
      if let c = cache[i] { return c }
      guard let img = UIImage(contentsOfFile: o.images[i].path)?.cgImage else { throw fail("görsel okunamadı") }
      cache = cache.filter { abs($0.key - i) <= 1 }
      cache[i] = img
      return img
    }

    func draw(_ ctx: CGContext, _ i: Int, _ local: Int, _ alpha: CGFloat) throws {
      let t = CGFloat(local) / CGFloat(per + fade)
      let z = i % 2 == 0 ? 1 + 0.06 * t : 1.06 - 0.06 * t
      let dw = CGFloat(w) * z
      let dh = CGFloat(h) * z
      ctx.setAlpha(alpha)
      ctx.draw(try image(i), in: CGRect(x: (CGFloat(w) - dw) / 2, y: (CGFloat(h) - dh) / 2, width: dw, height: dh))
    }

    for f in 0..<total {
      try autoreleasepool {
        while !video.isReadyForMoreMediaData {
          if writer.status == .failed { throw writer.error ?? fail("yazma durdu") }
          Thread.sleep(forTimeInterval: 0.004)
        }
        guard let pool = adaptor.pixelBufferPool else { throw writer.error ?? fail("bellek") }
        var buffer: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer)
        guard let pb = buffer else { throw fail("bellek") }
        CVPixelBufferLockBaseAddress(pb, [])
        defer { CVPixelBufferUnlockBaseAddress(pb, []) }
        guard let ctx = CGContext(
          data: CVPixelBufferGetBaseAddress(pb), width: w, height: h, bitsPerComponent: 8,
          bytesPerRow: CVPixelBufferGetBytesPerRow(pb), space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
        ) else { throw fail("çizim") }
        ctx.interpolationQuality = .medium
        let i = f / per
        let local = f % per
        // önceki görsel sönerken yenisi belirir
        if i > 0 && local < fade {
          try draw(ctx, i - 1, per + local, 1)
          try draw(ctx, i, local, CGFloat(local) / CGFloat(fade))
        } else {
          try draw(ctx, i, local, 1)
        }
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
