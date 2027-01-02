# Keep code readable for static security scanners while shrinking dead code & resources
-dontobfuscate
-keepattributes SourceFile,LineNumberTable

# Keep Android entry points referenced from AndroidManifest.xml
-keep class com.duckvg.pro.duckpay.DuckPayApplication { *; }
-keep class com.duckvg.pro.duckpay.DuckPayMainActivity { *; }
-keep class com.duckvg.pro.duckpay.PaymentNotificationListener { *; }
-keep class com.duckvg.pro.duckpay.DuckPayForegroundService { *; }
-keep class com.duckvg.pro.duckpay.DuckPayBootReceiver { *; }

# Keep OkHttp / Play Services Code Scanner reflection targets
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.common.annotation.** { *; }
