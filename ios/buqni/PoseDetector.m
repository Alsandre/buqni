#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(PoseDetector, NSObject)

RCT_EXTERN_METHOD(detectPose:(NSString *)imagePath
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

@end

