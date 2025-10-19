import Foundation
import Vision
import UIKit
import React

@objc(PoseDetector)
class PoseDetector: NSObject {
  
  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
  
  @objc
  func detectPose(_ imagePath: String,
                  resolver resolve: @escaping RCTPromiseResolveBlock,
                  rejecter reject: @escaping RCTPromiseRejectBlock) {
    
    // Load image from file path
    guard let image = UIImage(contentsOfFile: imagePath) else {
      reject("IMAGE_LOAD_ERROR", "Could not load image from path: \(imagePath)", nil)
      return
    }
    
    guard let ciImage = CIImage(image: image) else {
      reject("IMAGE_CONVERT_ERROR", "Could not convert UIImage to CIImage", nil)
      return
    }
    
    // Create Vision request
    let request = VNDetectHumanBodyPoseRequest { request, error in
      if let error = error {
        reject("POSE_DETECTION_ERROR", error.localizedDescription, error)
        return
      }
      
      guard let observations = request.results as? [VNHumanBodyPoseObservation],
            let observation = observations.first else {
        // No pose detected - this is not an error, just return nil
        resolve(NSNull())
        return
      }
      
      do {
        // Extract all keypoints we need
        let allPoints = try observation.recognizedPoints(.all)
        
        // Get image dimensions for coordinate scaling
        let imageWidth = ciImage.extent.width
        let imageHeight = ciImage.extent.height
        
        // Build pose data dictionary
        let poseData: [String: Any] = [
          "leftShoulder": self.pointToDict(allPoints[.leftShoulder], width: imageWidth, height: imageHeight),
          "rightShoulder": self.pointToDict(allPoints[.rightShoulder], width: imageWidth, height: imageHeight),
          "leftHip": self.pointToDict(allPoints[.leftHip], width: imageWidth, height: imageHeight),
          "rightHip": self.pointToDict(allPoints[.rightHip], width: imageWidth, height: imageHeight),
          "leftKnee": self.pointToDict(allPoints[.leftKnee], width: imageWidth, height: imageHeight),
          "rightKnee": self.pointToDict(allPoints[.rightKnee], width: imageWidth, height: imageHeight),
          "leftAnkle": self.pointToDict(allPoints[.leftAnkle], width: imageWidth, height: imageHeight),
          "rightAnkle": self.pointToDict(allPoints[.rightAnkle], width: imageWidth, height: imageHeight),
          "score": observation.confidence
        ]
        
        resolve(poseData)
      } catch {
        reject("KEYPOINT_EXTRACTION_ERROR", error.localizedDescription, error)
      }
    }
    
    // Perform the request
    let handler = VNImageRequestHandler(ciImage: ciImage, options: [:])
    
    do {
      try handler.perform([request])
    } catch {
      reject("REQUEST_EXECUTION_ERROR", error.localizedDescription, error)
    }
  }
  
  // Convert Vision framework normalized coordinates to pixel coordinates
  private func pointToDict(_ point: VNRecognizedPoint?, width: CGFloat, height: CGFloat) -> [String: Any] {
    guard let point = point else {
      return ["x": 0, "y": 0, "score": 0]
    }
    
    // Vision framework uses normalized coordinates (0-1) with origin at bottom-left
    // Convert to pixel coordinates with origin at top-left (match screen coordinates)
    let x = point.location.x * width
    let y = (1.0 - point.location.y) * height  // Flip Y axis
    
    return [
      "x": x,
      "y": y,
      "score": point.confidence
    ]
  }
}

