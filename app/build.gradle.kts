plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// CI (GitHub Actions) builds get versionCode 100 + run number, so every push produces a
// higher version than the previous release and than any local build (versionCode 1).
val ciRunNumber: Int? = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull()

// GitHub repo ("owner/name") whose Releases the app checks for updates.
// CI provides GITHUB_REPOSITORY; local builds read `unreal.repo` from gradle.properties.
val updateRepo: String = System.getenv("GITHUB_REPOSITORY")
    ?: (project.findProperty("unreal.repo") as String?)
    ?: ""

// Release signing comes from environment variables so the key never lives in the repo.
val keystorePath: String? = System.getenv("UNREAL_KEYSTORE_PATH")

android {
    namespace = "com.unreal.app"
    compileSdk = 36
    buildToolsVersion = "36.1.0"

    defaultConfig {
        applicationId = "com.unreal.app"
        minSdk = 26
        targetSdk = 36
        versionCode = if (ciRunNumber != null) 100 + ciRunNumber else 1
        versionName = if (ciRunNumber != null) "1.${100 + ciRunNumber}" else "1.0-local"
        buildConfigField("String", "UPDATE_REPO", "\"$updateRepo\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        if (keystorePath != null) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("UNREAL_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("UNREAL_KEY_ALIAS")
                keyPassword = System.getenv("UNREAL_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystorePath != null) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core:1.13.1")
    testImplementation("junit:junit:4.13.2")
}
