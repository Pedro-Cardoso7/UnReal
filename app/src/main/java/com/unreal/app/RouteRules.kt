package com.unreal.app

sealed interface Decision {
    data object Allow : Decision
    data class Redirect(val path: String) : Decision
}

object RouteRules {
    const val BASE = "https://www.instagram.com"
    const val INBOX = "/direct/inbox/"
    const val SEARCH = "/explore/search/"

    fun decide(path: String?): Decision = when (normalize(path)) {
        "/", "/reels/" -> Decision.Redirect(INBOX)
        "/explore/" -> Decision.Redirect(SEARCH)
        else -> Decision.Allow
    }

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
