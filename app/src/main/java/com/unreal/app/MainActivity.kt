package com.unreal.app

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.widget.Toast
import android.view.View
import android.view.WindowInsets
import android.window.OnBackInvokedDispatcher
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private val updater by lazy { AppUpdater(this, BuildConfig.UPDATE_REPO, BuildConfig.VERSION_CODE) }
    private lateinit var blockerJs: String
    private var docStartSupported = false
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var lastBackAt = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        blockerJs = assets.open("blocker.js").bufferedReader().use { it.readText() }

        webView = WebView(this)
        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(webView, FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT)
        }
        setContentView(root)
        applySystemBarInsets(root)

        // targetSdk 36 enables predictive back: onBackPressed() is no longer called on
        // Android 13+, the system just finishes the activity. Handle back explicitly.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT
            ) { handleBack() }
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
        }
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        docStartSupported = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
        if (docStartSupported) {
            WebViewCompat.addDocumentStartJavaScript(webView, blockerJs, setOf(RouteRules.BASE))
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return false
                val url = request.url
                if (url.scheme != "https" && url.scheme != "http") {
                    openExternal(url)
                    return true
                }
                if (!RouteRules.isInstagramHost(url.host)) {
                    openExternal(url)
                    return true
                }
                return when (val d = RouteRules.decide(url.path)) {
                    is Decision.Redirect -> {
                        view.loadUrl(RouteRules.BASE + d.path)
                        true
                    }
                    Decision.Allow -> false
                }
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                if (!docStartSupported) view.evaluateJavascript(blockerJs, null)
            }

            override fun onPageFinished(view: WebView, url: String?) {
                if (!docStartSupported) view.evaluateJavascript(blockerJs, null)
                CookieManager.getInstance().flush()
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    startActivityForResult(params.createIntent(), FILE_REQUEST)
                    true
                } catch (e: ActivityNotFoundException) {
                    fileCallback = null
                    false
                }
            }
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(RouteRules.BASE + RouteRules.MAIN)
        }
    }

    override fun onResume() {
        super.onResume()
        // Reopening from recents only resumes the activity, so check here, not in onCreate.
        updater.checkAsync()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == FILE_REQUEST) {
            fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            fileCallback = null
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        handleBack()
    }

    /**
     * Off the main (Explore) page: back goes to the previous page, or to the main page when
     * there is no history. On the main page: the first press shows a hint and only a second
     * press within [EXIT_WINDOW_MS] exits.
     */
    private fun handleBack() {
        val path = webView.url?.let { Uri.parse(it).path }
        if (!RouteRules.isMain(path)) {
            if (webView.canGoBack()) webView.goBack() else webView.loadUrl(RouteRules.BASE + RouteRules.MAIN)
            return
        }
        val now = SystemClock.elapsedRealtime()
        if (now - lastBackAt < EXIT_WINDOW_MS) {
            finish()
        } else {
            lastBackAt = now
            Toast.makeText(this, "Press back again to exit", Toast.LENGTH_SHORT).show()
        }
    }

    /**
     * targetSdk 35+ forces edge-to-edge on Android 15+, so content would draw under the
     * status and navigation bars. Pad the container by the system bar, display cutout and
     * keyboard insets so the WebView sits between the bars and above the keyboard.
     */
    private fun applySystemBarInsets(container: View) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
        container.setOnApplyWindowInsetsListener { v, insets ->
            val bars = insets.getInsets(
                WindowInsets.Type.systemBars() or
                    WindowInsets.Type.displayCutout() or
                    WindowInsets.Type.ime()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsets.CONSUMED
        }
    }

    private fun openExternal(url: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, url))
        } catch (e: ActivityNotFoundException) {
            // nothing can handle it; ignore
        }
    }

    companion object {
        private const val FILE_REQUEST = 1001
        private const val EXIT_WINDOW_MS = 2000L
    }
}
