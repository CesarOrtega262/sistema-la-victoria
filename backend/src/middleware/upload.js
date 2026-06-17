const multer  = require('multer')
const path    = require('path')
const crypto  = require('crypto')
const { upload: uploadCfg } = require('../config/env')

const ALLOWED_MIME = [
  'image/jpeg', 'image/png', 'image/webp', 'application/pdf',
]

function buildStorage(subfolder) {
  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(uploadCfg.dir, subfolder)),
    filename:    (req, file, cb) => {
      const rand = crypto.randomBytes(12).toString('hex')
      const ext  = path.extname(file.originalname).toLowerCase()
      cb(null, `${Date.now()}-${rand}${ext}`)
    },
  })
}

function fileFilter(req, file, cb) {
  if (ALLOWED_MIME.includes(file.mimetype)) return cb(null, true)
  cb(Object.assign(new Error('Tipo de archivo no permitido. Use JPG, PNG o PDF.'), { statusCode: 415 }))
}

const limitBytes = uploadCfg.maxMb * 1024 * 1024

const uploadIdentity = multer({
  storage:    buildStorage('identity'),
  fileFilter,
  limits:     { fileSize: limitBytes },
}).single('idDocument')

const uploadVoucher = multer({
  storage:    buildStorage('vouchers'),
  fileFilter,
  limits:     { fileSize: limitBytes },
}).single('voucher')

// Wrap multer callbacks as Express middleware that rejects on error.
function wrapMulter(handler) {
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (!err) return next()
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: `Archivo demasiado grande. Máximo ${uploadCfg.maxMb} MB.` })
      }
      next(err)
    })
  }
}

const uploadOcr = multer({
  storage:    multer.memoryStorage(),
  fileFilter,
  limits:     { fileSize: limitBytes },
}).single('idDocument')

// Selfie para verificación biométrica — guarda en disco (lo necesita face-service)
const uploadSelfie = multer({
  storage:    buildStorage('selfies'),
  fileFilter,
  limits:     { fileSize: limitBytes },
}).single('selfie')

module.exports = {
  uploadIdentity: wrapMulter(uploadIdentity),
  uploadVoucher:  wrapMulter(uploadVoucher),
  uploadOcr:      wrapMulter(uploadOcr),
  uploadSelfie:   wrapMulter(uploadSelfie),
}
