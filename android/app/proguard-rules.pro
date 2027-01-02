# Keep code readable for static security scanners while shrinking dead code & resources
-dontobfuscate
-keepattributes SourceFile,LineNumberTable

# Keep Android entry points referenced from AndroidManifest.xml
-keep class com.duckvg.pro.DuckVgApplication { *; }
-keep class com.duckvg.pro.DuckVgMainActivity { *; }
-keep class com.duckvg.pro.PaymentNotificationListener { *; }
-keep class com.duckvg.pro.DuckVgForegroundService { *; }
-keep class com.duckvg.pro.DuckVgBootReceiver { *; }

# Keep OkHttp / Play Services Code Scanner reflection targets
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.common.annotation.** { *; }
