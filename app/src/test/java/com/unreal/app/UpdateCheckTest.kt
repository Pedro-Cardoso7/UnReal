package com.unreal.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UpdateCheckTest {
    @Test fun parsesVersionFromTag() {
        assertEquals(105, UpdateCheck.versionFromTag("v105"))
        assertEquals(105, UpdateCheck.versionFromTag("105"))
        assertEquals(7, UpdateCheck.versionFromTag(" V7 "))
        assertNull(UpdateCheck.versionFromTag("v1.2"))
        assertNull(UpdateCheck.versionFromTag("latest"))
        assertNull(UpdateCheck.versionFromTag(null))
    }

    @Test fun tagFromLatestReleaseRedirect() {
        assertEquals("v107", UpdateCheck.tagFromRedirect("https://github.com/o/r/releases/tag/v107"))
        assertEquals("v107", UpdateCheck.tagFromRedirect("/o/r/releases/tag/v107/"))
        assertNull(UpdateCheck.tagFromRedirect("https://github.com/o/r/releases"))
        assertNull(UpdateCheck.tagFromRedirect(null))
    }

    @Test fun apkUrlFollowsReleaseNaming() {
        assertEquals(
            "https://github.com/o/r/releases/download/v107/UnReal-v107.apk",
            UpdateCheck.apkUrl("o/r", "v107")
        )
    }

    @Test fun newerOnlyWhenTagVersionIsHigher() {
        assertTrue(UpdateCheck.isNewer("v102", 101))
        assertFalse(UpdateCheck.isNewer("v101", 101))
        assertFalse(UpdateCheck.isNewer("v100", 101))
        assertFalse(UpdateCheck.isNewer("garbage", 1))
    }
}
