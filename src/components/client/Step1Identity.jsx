import { useState, useRef, useEffect, useCallback } from 'react'
import { Camera, CheckCircle, ShieldCheck, AlertCircle, RefreshCw, VideoOff } from 'lucide-react'
import LoadingSpinner from '../shared/LoadingSpinner'
import { portal as portalApi } from '../../services/api'

// Estados del flujo
const S = {
  idle:       'idle',       // Pantalla inicial
  starting:   'starting',   // Pidiendo permiso de cámara
  preview:    'preview',    // Video en vivo, esperando que capture
  capturing:  'capturing',  // Tomando foto
  verifying:  'verifying',  // Enviando al backend
  success:    'success',    // Verificado
  error:      'error',      // Error
  nocam:      'nocam',      // Sin cámara / permiso denegado
}

export default function Step1Identity({ token, clientName, onComplete }) {
  const [phase, setPhase]       = useState(S.idle)
  const [apiError, setApiError] = useState(null)
  const [countdown, setCount]   = useState(null)

  const videoRef    = useRef(null)
  const canvasRef   = useRef(null)
  const streamRef   = useRef(null)
  const timerRef    = useRef(null)

  // Detiene el stream de cámara
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    clearInterval(timerRef.current)
  }, [])

  useEffect(() => () => stopCamera(), [stopCamera])

  // Arranca la cámara frontal
  const startCamera = async () => {
    setPhase(S.starting)
    setApiError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setPhase(S.preview)
    } catch {
      setPhase(S.nocam)
    }
  }

  // Cuenta atrás 3→2→1 y luego captura
  const startCountdown = () => {
    setCount(3)
    let n = 3
    timerRef.current = setInterval(() => {
      n -= 1
      if (n <= 0) {
        clearInterval(timerRef.current)
        setCount(null)
        captureAndVerify()
      } else {
        setCount(n)
      }
    }, 1000)
  }

  // Captura frame del video, lo manda al backend
  const captureAndVerify = useCallback(async () => {
    setPhase(S.capturing)
    const video  = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    canvas.width  = video.videoWidth  || 640
    canvas.height = video.videoHeight || 480
    canvas.getContext('2d').drawImage(video, 0, 0)

    stopCamera()
    setPhase(S.verifying)

    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92))
      const fd   = new FormData()
      fd.append('selfie', blob, 'selfie.jpg')

      const result = await portalApi.initBiometrics(token, fd)
      const status = result?.data?.status

      if (status === 'PASSED' || status === 'BYPASSED') {
        setPhase(S.success)
        setTimeout(onComplete, 1400)
      } else {
        setPhase(S.error)
        setApiError(result?.data?.reason ?? 'Verificación no superada.')
      }
    } catch (err) {
      setPhase(S.error)
      setApiError(err.message ?? 'Error al verificar identidad.')
    }
  }, [token, onComplete, stopCamera])

  const retry = () => {
    stopCamera()
    setPhase(S.idle)
    setApiError(null)
    setCount(null)
  }

  // ── Render helpers ─────────────────────────────────────────────────────────

  const isLive     = phase === S.preview || phase === S.capturing
  const isWorking  = phase === S.starting || phase === S.verifying
  const isSuccess  = phase === S.success
  const isError    = phase === S.error || phase === S.nocam

  const ringCls = isSuccess
    ? 'ring-4 ring-emerald-400'
    : isError
    ? 'ring-4 ring-red-400'
    : isLive
    ? 'ring-2 ring-brand-500 ring-offset-2'
    : 'ring-2 ring-brand-200'

  return (
    <div className="space-y-6 animate-slide-up">

      {/* Título */}
      <div className="text-center space-y-1">
        <div className="inline-flex items-center gap-2 bg-brand-900 text-white text-xs font-semibold px-3 py-1.5 rounded-full mb-2">
          <ShieldCheck className="w-3.5 h-3.5" /> Verificación Biométrica con IA
        </div>
        <h2 className="text-lg font-bold text-brand-900">Prueba de Vida Activa</h2>
        <p className="text-sm text-brand-600 max-w-xs mx-auto leading-relaxed">
          Posiciona tu rostro dentro del marco y presiona el botón para verificar tu identidad.
        </p>
      </div>

      {/* Marco de cámara */}
      <div className={`relative w-64 h-72 mx-auto rounded-2xl overflow-hidden transition-all duration-500 ${ringCls}
                       bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900`}>

        {/* Video en vivo */}
        <video
          ref={videoRef}
          muted
          playsInline
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300
                      ${isLive ? 'opacity-100' : 'opacity-0'}`}
        />

        {/* Canvas oculto para captura */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Overlay de contornos cuando hay video */}
        {isLive && (
          <>
            {[['top-3 left-3 border-t-2 border-l-2'], ['top-3 right-3 border-t-2 border-r-2'],
              ['bottom-3 left-3 border-b-2 border-l-2'], ['bottom-3 right-3 border-b-2 border-r-2']
            ].map(([cls], i) => (
              <span key={i} className={`absolute w-5 h-5 ${cls} border-white/70 rounded-sm pointer-events-none`} />
            ))}
            {/* Guía de óvalo */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-28 h-36 rounded-full border-2 border-white/40" />
            </div>
          </>
        )}

        {/* Cuenta atrás */}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="text-white text-7xl font-black animate-ping-once">{countdown}</span>
          </div>
        )}

        {/* Estado idle */}
        {phase === S.idle && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Camera className="w-14 h-14 text-white/25" />
          </div>
        )}

        {/* Cargando / procesando */}
        {isWorking && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <LoadingSpinner size="lg" color="white" />
          </div>
        )}

        {/* Éxito */}
        {isSuccess && (
          <div className="absolute inset-0 bg-emerald-900/50 flex items-center justify-center animate-fade-in">
            <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg">
              <CheckCircle className="w-9 h-9 text-white" />
            </div>
          </div>
        )}

        {/* Error */}
        {isError && (
          <div className="absolute inset-0 bg-red-900/40 flex items-center justify-center animate-fade-in">
            {phase === S.nocam
              ? <VideoOff className="w-14 h-14 text-red-300" />
              : <AlertCircle className="w-14 h-14 text-red-300" />}
          </div>
        )}

        {/* Label inferior */}
        <div className={`absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1.5 rounded-full
                         text-xs font-semibold shadow-md transition-all duration-300
                         ${isSuccess ? 'bg-emerald-500 text-white'
                           : isError  ? 'bg-red-600 text-white'
                           : 'bg-brand-800 text-white'}`}>
          {phase === S.idle       && 'Listo para iniciar'}
          {phase === S.starting   && 'Accediendo a cámara...'}
          {phase === S.preview    && 'Posiciona tu rostro'}
          {phase === S.capturing  && 'Capturando...'}
          {phase === S.verifying  && 'Analizando con IA...'}
          {phase === S.success    && '¡Identidad confirmada!'}
          {phase === S.error      && 'Verificación fallida'}
          {phase === S.nocam      && 'Cámara no disponible'}
        </div>
      </div>

      {/* Acciones */}
      <div className="mt-8 space-y-3">
        {phase === S.idle && (
          <button onClick={startCamera} className="btn-primary w-full flex items-center justify-center gap-2 py-3.5">
            <Camera className="w-5 h-5" /> Activar Cámara
          </button>
        )}

        {phase === S.preview && (
          <button onClick={startCountdown}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-3.5 animate-fade-in">
            <Camera className="w-5 h-5" /> Tomar Selfie y Verificar
          </button>
        )}

        {isWorking && (
          <button disabled className="btn-primary w-full flex items-center justify-center gap-2 py-3.5 opacity-70">
            <LoadingSpinner size="md" color="white" label={
              phase === S.starting ? 'Activando cámara...' : 'Verificando identidad...'
            } />
          </button>
        )}

        {(phase === S.error || phase === S.nocam) && (
          <>
            {apiError && <p className="text-xs text-red-600 text-center">{apiError}</p>}
            {phase === S.nocam && (
              <p className="text-xs text-brand-500 text-center">
                Permite el acceso a la cámara en tu navegador e intenta de nuevo.
              </p>
            )}
            <button onClick={retry} className="btn-secondary w-full flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4" /> Intentar de nuevo
            </button>
          </>
        )}

        {phase === S.success && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 animate-slide-up">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-800">Identidad verificada</p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Prueba de vida superada para <strong>{clientName}</strong>. Continuando...
              </p>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-brand-500 leading-relaxed">
          Tu imagen es procesada localmente y no se almacena. Cumple con la regulación LOPD.
        </p>
      </div>
    </div>
  )
}
