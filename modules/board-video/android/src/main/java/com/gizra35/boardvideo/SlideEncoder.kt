package com.gizra35.boardvideo

import android.graphics.BitmapFactory
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLExt
import android.opengl.EGLSurface
import android.opengl.GLES20
import android.opengl.GLUtils
import android.view.Surface
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Görselleri OpenGL ile yumuşak geçişli H.264 videoya çevirir, AAC müziği olduğu gibi ekler. */
class SlideEncoder(
  private val images: List<String>,
  private val seconds: Double,
  private val audio: String?,
  private val output: String,
  private val w: Int,
  private val h: Int,
  private val onProgress: (Double) -> Unit
) {
  private val fps = 30
  private val per = (seconds * fps).toInt()
  private val fade = (minOf(0.8, seconds * 0.3) * fps).toInt()
  private val total = per * images.size

  private lateinit var codec: MediaCodec
  private lateinit var surface: Surface
  private lateinit var muxer: MediaMuxer
  private var display: EGLDisplay = EGL14.EGL_NO_DISPLAY
  private var context: EGLContext = EGL14.EGL_NO_CONTEXT
  private var eglSurface: EGLSurface = EGL14.EGL_NO_SURFACE
  private var program = 0
  private val textures = HashMap<Int, Int>()
  private var videoTrack = -1
  private var audioTrack = -1
  private var muxing = false
  private var extractor: MediaExtractor? = null
  private val info = MediaCodec.BufferInfo()

  fun run() {
    require(images.isNotEmpty()) { "görsel yok" }
    File(output).delete()
    val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, w, h).apply {
      setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
      setInteger(MediaFormat.KEY_BIT_RATE, 6_000_000)
      setInteger(MediaFormat.KEY_FRAME_RATE, fps)
      setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
    }
    codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    muxer = MediaMuxer(output, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    var ok = false
    try {
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
      surface = codec.createInputSurface()
      codec.start()
      openAudio()
      initGl()
      for (f in 0 until total) {
        drain(false)
        drawFrame(f)
        EGLExt.eglPresentationTimeANDROID(display, eglSurface, f * 1_000_000_000L / fps)
        check(EGL14.eglSwapBuffers(display, eglSurface)) { "kare gönderilemedi" }
        if (f % 15 == 0) onProgress(f.toDouble() / total)
      }
      codec.signalEndOfInputStream()
      drain(true)
      copyAudio()
      ok = true
    } finally {
      releaseGl()
      runCatching { codec.stop() }
      runCatching { codec.release() }
      runCatching { extractor?.release() }
      if (muxing) runCatching { muxer.stop() }.onFailure { if (ok) throw it }
      runCatching { muxer.release() }
      if (!ok) File(output).delete()
    }
  }

  private fun openAudio() {
    val a = audio ?: return
    val ex = MediaExtractor()
    ex.setDataSource(a)
    for (i in 0 until ex.trackCount) {
      val mime = ex.getTrackFormat(i).getString(MediaFormat.KEY_MIME) ?: continue
      if (mime == MediaFormat.MIMETYPE_AUDIO_AAC) {
        ex.selectTrack(i)
        audioTrack = i
        extractor = ex
        return
      }
    }
    ex.release()
  }

  private fun drain(end: Boolean) {
    while (true) {
      val i = codec.dequeueOutputBuffer(info, if (end) 10_000 else 0)
      when {
        i == MediaCodec.INFO_TRY_AGAIN_LATER -> if (!end) return
        i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
          videoTrack = muxer.addTrack(codec.outputFormat)
          extractor?.let { audioTrack = muxer.addTrack(it.getTrackFormat(audioTrack)) }
          muxer.start()
          muxing = true
        }
        i >= 0 -> {
          val buf = codec.getOutputBuffer(i)!!
          if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
          if (info.size > 0 && muxing) {
            buf.position(info.offset)
            buf.limit(info.offset + info.size)
            muxer.writeSampleData(videoTrack, buf, info)
          }
          codec.releaseOutputBuffer(i, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
        }
      }
    }
  }

  private fun copyAudio() {
    val ex = extractor ?: return
    val limit = total * 1_000_000L / fps
    val buf = ByteBuffer.allocateDirect(256 * 1024)
    val bi = MediaCodec.BufferInfo()
    while (true) {
      val n = ex.readSampleData(buf, 0)
      if (n < 0 || ex.sampleTime > limit) return
      bi.set(0, n, maxOf(0L, ex.sampleTime), MediaCodec.BUFFER_FLAG_KEY_FRAME)
      muxer.writeSampleData(audioTrack, buf, bi)
      ex.advance()
    }
  }

  // --- OpenGL ---
  private val quad = ByteBuffer.allocateDirect(64).order(ByteOrder.nativeOrder()).asFloatBuffer().apply {
    // x, y, u, v
    put(floatArrayOf(-1f, -1f, 0f, 1f, 1f, -1f, 1f, 1f, -1f, 1f, 0f, 0f, 1f, 1f, 1f, 0f))
  }

  private fun initGl() {
    display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
    val v = IntArray(2)
    check(EGL14.eglInitialize(display, v, 0, v, 1)) { "EGL açılmadı" }
    val attrs = intArrayOf(
      EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
      EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, 0x3142, 1, EGL14.EGL_NONE
    )
    val configs = arrayOfNulls<EGLConfig>(1)
    val n = IntArray(1)
    check(EGL14.eglChooseConfig(display, attrs, 0, configs, 0, 1, n, 0) && n[0] > 0) { "EGL ayarı yok" }
    context = EGL14.eglCreateContext(display, configs[0], EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
    eglSurface = EGL14.eglCreateWindowSurface(display, configs[0], surface, intArrayOf(EGL14.EGL_NONE), 0)
    check(EGL14.eglMakeCurrent(display, eglSurface, eglSurface, context)) { "EGL bağlanmadı" }

    val vs = shader(GLES20.GL_VERTEX_SHADER, "attribute vec4 p;uniform float z;varying vec2 uv;void main(){uv=p.zw;gl_Position=vec4(p.xy*z,0.0,1.0);}")
    val fs = shader(GLES20.GL_FRAGMENT_SHADER, "precision mediump float;varying vec2 uv;uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(texture2D(t,uv).rgb,a);}")
    program = GLES20.glCreateProgram()
    GLES20.glAttachShader(program, vs)
    GLES20.glAttachShader(program, fs)
    GLES20.glLinkProgram(program)
    GLES20.glUseProgram(program)
    GLES20.glViewport(0, 0, w, h)
    GLES20.glEnable(GLES20.GL_BLEND)
    GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA)
    val loc = GLES20.glGetAttribLocation(program, "p")
    quad.position(0)
    GLES20.glEnableVertexAttribArray(loc)
    GLES20.glVertexAttribPointer(loc, 4, GLES20.GL_FLOAT, false, 16, quad)
  }

  private fun shader(type: Int, src: String): Int {
    val s = GLES20.glCreateShader(type)
    GLES20.glShaderSource(s, src)
    GLES20.glCompileShader(s)
    val ok = IntArray(1)
    GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0)
    check(ok[0] != 0) { "shader: " + GLES20.glGetShaderInfoLog(s) }
    return s
  }

  private fun texture(i: Int): Int {
    textures[i]?.let { return it }
    textures.keys.filter { it < i - 1 }.forEach { GLES20.glDeleteTextures(1, intArrayOf(textures.remove(it)!!), 0) }
    val bmp = BitmapFactory.decodeFile(images[i]) ?: error("görsel okunamadı")
    val id = IntArray(1)
    GLES20.glGenTextures(1, id, 0)
    GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, id[0])
    for ((k, v) in listOf(
      GLES20.GL_TEXTURE_MIN_FILTER to GLES20.GL_LINEAR, GLES20.GL_TEXTURE_MAG_FILTER to GLES20.GL_LINEAR,
      GLES20.GL_TEXTURE_WRAP_S to GLES20.GL_CLAMP_TO_EDGE, GLES20.GL_TEXTURE_WRAP_T to GLES20.GL_CLAMP_TO_EDGE
    )) GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, k, v)
    GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bmp, 0)
    bmp.recycle()
    textures[i] = id[0]
    return id[0]
  }

  private fun drawSlide(i: Int, local: Int, alpha: Float) {
    val t = local.toFloat() / (per + fade)
    val z = if (i % 2 == 0) 1f + 0.06f * t else 1.06f - 0.06f * t
    GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texture(i))
    GLES20.glUniform1f(GLES20.glGetUniformLocation(program, "z"), z)
    GLES20.glUniform1f(GLES20.glGetUniformLocation(program, "a"), alpha)
    GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
  }

  private fun drawFrame(f: Int) {
    GLES20.glClearColor(0f, 0f, 0f, 1f)
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
    val i = f / per
    val local = f % per
    if (i > 0 && local < fade) {
      drawSlide(i - 1, per + local, 1f)
      drawSlide(i, local, local.toFloat() / fade)
    } else {
      drawSlide(i, local, 1f)
    }
  }

  private fun releaseGl() {
    if (display != EGL14.EGL_NO_DISPLAY) {
      EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
      if (eglSurface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(display, eglSurface)
      if (context != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(display, context)
      EGL14.eglTerminate(display)
    }
    if (::surface.isInitialized) surface.release()
  }
}
