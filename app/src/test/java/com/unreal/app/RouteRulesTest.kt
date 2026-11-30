package com.unreal.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RouteRulesTest {
    @Test fun homeRedirectsToSearch() {
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide("/"))
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide(""))
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide(null))
    }

    @Test fun reelsTabRedirectsToSearch() {
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide("/reels/"))
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide("/reels"))
    }

    @Test fun exploreRedirectsToSearch() {
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide("/explore/"))
        assertEquals(Decision.Redirect("/explore/search/"), RouteRules.decide("/explore"))
    }

    @Test fun otherPathsAllowed() {
        listOf("/direct/inbox/", "/explore/search/", "/someuser/", "/someuser/reels/",
               "/reel/ABC/", "/reels/ABC/", "/p/ABC/", "/accounts/login/").forEach {
            assertEquals(it, Decision.Allow, RouteRules.decide(it))
        }
    }

    @Test fun mainPageIsSearch() {
        assertTrue(RouteRules.isMain("/explore/search/"))
        assertTrue(RouteRules.isMain("/explore/search"))
        assertFalse(RouteRules.isMain("/direct/inbox/"))
        assertFalse(RouteRules.isMain(null))
    }

    @Test fun instagramHosts() {
        assertTrue(RouteRules.isInstagramHost("www.instagram.com"))
        assertTrue(RouteRules.isInstagramHost("instagram.com"))
        assertTrue(RouteRules.isInstagramHost("l.instagram.com"))
        assertTrue(RouteRules.isInstagramHost("scontent.cdninstagram.com"))
        assertTrue(RouteRules.isInstagramHost("video.xx.fbcdn.net"))
        assertTrue(RouteRules.isInstagramHost("WWW.INSTAGRAM.COM"))
        assertFalse(RouteRules.isInstagramHost("example.com"))
        assertFalse(RouteRules.isInstagramHost("notinstagram.com"))
        assertFalse(RouteRules.isInstagramHost(null))
    }
}
