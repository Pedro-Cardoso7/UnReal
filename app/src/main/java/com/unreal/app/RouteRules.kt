package com.unreal.app

sealed interface Decision {
    data object Allow : Decision
    data class Redirect(val path: String) : Decision
}

object RouteRules {
    const val BASE = "https://www.instagram.com"
    /** Main page of the app: the Explore grid (scrolling there is blocked by blocker.js). */
    const val MAIN = "/explore/"

    fun decide(path: String?): Decision = when (normalize(path)) {
        "/", "/reels/" -> Decision.Redirect(MAIN)
        else -> Decision.Allow
    }

    fun isMain(path: String?): Boolean = normalize(path) == MAIN

    fun isInstagramHost(host: String?): Boolean {
        val h = host?.lowercase() ?: return false
        return h == "instagram.com" ||
            h.endsWith(".instagram.com") ||
            h.endsWith(".cdninstagram.com") ||
            h.endsWith(".fbcdn.net")
    }

    private fun normalize(path: String?): String {
        val p = if (path.isNullOrEmpty()) "/" else path
        return if (p.endsWith("/")) p else "$p/"
    }
}
