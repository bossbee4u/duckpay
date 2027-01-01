# Keep code readable for static security scanners while shrinking dead code & resources
-dontobfuscate
-keepattributes SourceFile,LineNumberTable

# Keep Android entry points referenced from AndroidManifest.xml
-keep class com.duckpay.app.duckpay.DuckPayApplication { *; }
-keep class com.duckpay.app.duckpay.DuckPayMainActivity { *; }
-keep class com.duckpay.app.duckpay.PaymentNotificationListener { *; }
-keep class com.duckpay.app.duckpay.DuckPayForegroundService { *; }
-keep class com.duckpay.app.duckpay.DuckPayBootReceiver { *; }

# Keep OkHttp / Play Services Code Scanner reflection targets
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.common.annotation.** { *; }
