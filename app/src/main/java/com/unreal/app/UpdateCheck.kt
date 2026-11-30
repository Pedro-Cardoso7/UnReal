package com.unreal.app

/** Pure version logic for self-update. Release tags look like `v105` (105 = versionCode). */
object UpdateCheck {
    fun versionFromTag(tag: String?): Int? =
        tag?.trim()?.removePrefix("v")?.removePrefix("V")?.toIntOrNull()

    fun isNewer(tag: String?, currentVersionCode: Int): Boolean {
        val version = versionFromTag(tag) ?: return false
        return version > currentVersionCode
    }
}
