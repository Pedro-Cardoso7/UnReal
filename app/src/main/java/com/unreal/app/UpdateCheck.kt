package com.unreal.app

/** Pure version logic for self-update. Release tags look like `v105` (105 = versionCode). */
object UpdateCheck {
    fun versionFromTag(tag: String?): Int? =
        tag?.trim()?.removePrefix("v")?.removePrefix("V")?.toIntOrNull()

    private val TAG_IN_URL = Regex("/releases/tag/([^/?#]+)/?$")

    /** `https://github.com/o/r/releases/latest` redirects to `.../releases/tag/<tag>`. */
    fun tagFromRedirect(location: String?): String? =
        location?.let { TAG_IN_URL.find(it)?.groupValues?.get(1) }

    /** Direct download link of the APK the release workflow attaches to each tag. */
    fun apkUrl(repo: String, tag: String): String =
        "https://github.com/$repo/releases/download/$tag/UnReal-$tag.apk"

    fun isNewer(tag: String?, currentVersionCode: Int): Boolean {
        val version = versionFromTag(tag) ?: return false
        return version > currentVersionCode
    }
}
