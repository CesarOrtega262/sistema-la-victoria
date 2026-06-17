import { useState, useRef, useCallback } from 'react'
import { Upload, FileCheck, Loader2, Sparkles, X, IdCard, AlertCircle } from 'lucide-react'
import { advisor as advisorApi } from '../../services/api'

const STATES = { idle: 'idle', dragging: 'dragging', uploading: 'uploading', processing: 'processing', complete: 'complete', error: 'error' }

export default function DocumentUploader({ onOCRComplete, onFileSelected }) {
  const [state, setState]       = useState(STATES.idle)
  const [progress, setProgress] = useState(0)
  const [fileName, setFileName] = useState(null)
  const [ocrResult, setOcrResult] = useState(null)
  const [ocrError, setOcrError]   = useState(null)
  const inputRef = useRef(null)

  const runOCR = useCallback(async (file) => {
    setFileName(file.name)
    setOcrResult(null)
    setOcrError(null)
    setState(STATES.uploading)
    setProgress(0)

    // Animación de barra de progreso mientras sube
    const ticker = setInterval(() => {
      setProgress((p) => p >= 85 ? 85 : p + Math.random() * 15 + 5)
    }, 150)

    try {
      setState(STATES.processing)
      const fd = new FormData()
      fd.append('idDocument', file)
      const res = await advisorApi.extractOcr(fd)
      const data = res.data ?? {}

      clearInterval(ticker)
      setProgress(100)
      setState(STATES.complete)

      const extracted = {
        clientName: data.fullName  ?? null,
        cedula:     data.cedula    ?? null,
        raw:        data,
      }
      setOcrResult(extracted)
      if (extracted.clientName || extracted.cedula) {
        onOCRComplete?.(extracted)
      }
    } catch (err) {
      clearInterval(ticker)
      setProgress(100)
      setState(STATES.complete)
      setOcrError(err.message)
    }
  }, [onOCRComplete])

  const handleFile = useCallback((file) => {
    if (!file) return
    onFileSelected?.(file)
    runOCR(file)
  }, [runOCR, onFileSelected])

  const handleDrop = (e) => {
    e.preventDefault()
    setState(STATES.idle)
    handleFile(e.dataTransfer.files[0])
  }

  const reset = () => {
    setState(STATES.idle)
    setProgress(0)
    setFileName(null)
    setOcrResult(null)
    setOcrError(null)
    onFileSelected?.(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const isDragging = state === STATES.dragging
  const isWorking  = state === STATES.uploading || state === STATES.processing

  return (
    <div className="card p-5">
      <h2 className="text-sm font-bold text-brand-800 uppercase tracking-widest mb-4 flex items-center gap-2">
        <span className="w-1 h-4 bg-indigo-500 rounded-full" />
        Carga de Documento de Identidad
      </h2>

      {state === STATES.idle || state === STATES.dragging ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setState(STATES.dragging) }}
          onDragLeave={() => setState(STATES.idle)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed
                      cursor-pointer transition-all duration-200 py-10 px-6 text-center
                      ${isDragging
                        ? 'border-brand-800 bg-brand-50 scale-[1.01]'
                        : 'border-brand-100 hover:border-brand-400 hover:bg-brand-50/60'}`}
        >
          <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors duration-200
                          ${isDragging ? 'bg-brand-800 text-white' : 'bg-brand-100 text-brand-700'}`}>
            <IdCard className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-brand-800">
              {isDragging ? 'Suelta el archivo aquí' : 'Arrastra la Cédula / RIF aquí'}
            </p>
            <p className="text-xs text-brand-600 mt-1">
              o <span className="text-brand-800 font-semibold underline underline-offset-2">haz clic para explorar</span>
              <span className="mx-1">·</span>PNG, JPG, PDF — máx. 10 MB
            </p>
          </div>
          <div className="absolute top-3 right-3 bg-indigo-50 text-indigo-600 text-[10px] font-bold px-2 py-1 rounded-full
                          border border-indigo-200 flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> OCR AUTO-RELLENO
          </div>
          <input ref={inputRef} type="file" accept="image/*,application/pdf" className="sr-only"
                 onChange={(e) => handleFile(e.target.files[0])} />
        </div>
      ) : (
        <div className="rounded-xl border border-brand-100 bg-brand-50/40 p-5 space-y-4 animate-fade-in">
          {/* File info row */}
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0
                            ${state === STATES.complete ? 'bg-emerald-100' : 'bg-brand-100'}`}>
              {state === STATES.complete
                ? <FileCheck className="w-5 h-5 text-emerald-600" />
                : <Upload className="w-5 h-5 text-brand-600" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-brand-900 truncate">{fileName}</p>
              <p className="text-xs text-brand-600 mt-0.5">
                {isWorking
                  ? (state === STATES.uploading ? 'Subiendo archivo...' : 'Extrayendo datos con IA...')
                  : ocrError ? 'No se pudo extraer — revisa el documento'
                  : 'Datos extraídos correctamente'}
              </p>
            </div>
            {state === STATES.complete && (
              <button onClick={reset} className="text-brand-500 hover:text-brand-800 transition-colors cursor-pointer" aria-label="Eliminar">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Progress bar */}
          {isWorking && (
            <div>
              <div className="h-1.5 bg-brand-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-700 to-indigo-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(progress, 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-xs text-brand-600 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {state === STATES.uploading ? 'Cargando...' : 'Analizando con IA (Gemma Vision)...'}
                </span>
                <span className="text-xs font-mono text-brand-700">{Math.round(Math.min(progress, 100))}%</span>
              </div>
            </div>
          )}

          {/* OCR result — datos reales */}
          {state === STATES.complete && ocrResult && !ocrError && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 animate-slide-up">
              <p className="text-xs font-bold text-emerald-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Campos autocompletados por OCR
              </p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-emerald-800">
                {[
                  ['Titular',       ocrResult.clientName],
                  ['Cédula',        ocrResult.cedula],
                  ['F. Nacimiento', ocrResult.raw?.birthDate],
                  ['Estado civil',  ocrResult.raw?.civilStatus],
                  ['F. Expedición', ocrResult.raw?.expeditionDate],
                  ['Vencimiento',   ocrResult.raw?.expiryDate],
                ].filter(([, v]) => v).map(([k, v]) => (
                  <>
                    <span key={k+'-k'} className="font-medium">{k}:</span>
                    <span key={k+'-v'}>{v}</span>
                  </>
                ))}
                {ocrResult.raw?.confidence != null && (
                  <>
                    <span className="font-medium text-emerald-600">Confianza:</span>
                    <span className="text-emerald-600">{Math.round(ocrResult.raw.confidence * 100)}%</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* OCR error */}
          {state === STATES.complete && ocrError && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 animate-slide-up flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-700">OCR no disponible</p>
                <p className="text-xs text-amber-600 mt-0.5">
                  Completa los campos manualmente. El documento fue adjuntado correctamente.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
