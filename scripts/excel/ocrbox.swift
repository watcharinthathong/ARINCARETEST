// usage: ocrbox <image>  → บรรทัดละกล่อง: x y w h text (พิกัดพิกเซล, origin มุมซ้ายบน)
import Foundation
import Vision
import AppKit
let url = URL(fileURLWithPath: CommandLine.arguments[1])
guard let img = NSImage(contentsOf: url), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { exit(1) }
let W = Double(cg.width), H = Double(cg.height)
let req = VNRecognizeTextRequest()
req.recognitionLevel = .accurate
req.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: cg).perform([req])
for o in req.results ?? [] {
  guard let c = o.topCandidates(1).first else { continue }
  let b = o.boundingBox
  print(String(format: "%.0f %.0f %.0f %.0f ", b.minX*W, (1-b.maxY)*H, b.width*W, b.height*H) + c.string)
}
