# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:
-keep class com.cutclipapp.** { *; }
-keepclassmembers class com.cutclipapp.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod
-keepattributes *Annotation*

# Preserve React Native / Media3 / ImagePicker / SVG / Lottie native bridges
-keep class com.facebook.react.bridge.** { *; }
-keep class com.facebook.jni.** { *; }
-keep class com.brentvatne.** { *; }
-keep class androidx.media3.** { *; }
-keep class com.horcrux.svg.** { *; }
-keep class com.airbnb.android.lottie.** { *; }
-keep class com.ReactNativeBlobUtil.** { *; }
-keep class com.reactnativecommunity.cameraroll.** { *; }
-keep class com.imagepicker.** { *; }
