package com.gizra35.boardvideo

import android.appwidget.AppWidgetManager
import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class EncodeOptions : Record {
  @Field val images: List<String> = emptyList()
  @Field val seconds: Double = 6.0
  @Field val audio: String? = null
  @Field val output: String = ""
  @Field val width: Int = 1080
  @Field val height: Int = 1920
}

class VideoException(message: String, cause: Throwable?) : CodedException("ERR_BOARD_VIDEO", "Video oluşturulamadı: $message", cause)

class BoardVideoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BoardVideo")
    Events("onProgress")

    Function("pinWidget") { name: String ->
      val ctx = appContext.reactContext ?: return@Function false
      val m = AppWidgetManager.getInstance(ctx)
      if (!m.isRequestPinAppWidgetSupported) return@Function false
      val p = m.getInstalledProvidersForPackage(ctx.packageName, null).firstOrNull { it.provider.className.contains(name) }
        ?: return@Function false
      m.requestPinAppWidget(p.provider, null, null)
    }

    AsyncFunction("encode") Coroutine { o: EncodeOptions ->
      withContext(Dispatchers.Default) {
        try {
          SlideEncoder(
            o.images.map { path(it) }, o.seconds, o.audio?.let { path(it) }, path(o.output), o.width, o.height
          ) { p -> sendEvent("onProgress", mapOf("progress" to p)) }.run()
          o.output
        } catch (e: Throwable) {
          throw VideoException(e.message ?: e.javaClass.simpleName, e)
        }
      }
    }
  }

  private fun path(uri: String): String = if (uri.startsWith("file:")) Uri.parse(uri).path!! else uri
}
