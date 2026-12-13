# Lumen release rules
-keepattributes *Annotation*, InnerClasses
-dontwarn kotlinx.serialization.**
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.lumen.music.**$$serializer { *; }
-keepclassmembers class com.lumen.music.** { *** Companion; }
-keepclasseswithmembers class com.lumen.music.** { kotlinx.serialization.KSerializer serializer(...); }
