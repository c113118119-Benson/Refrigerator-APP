// 在送進 OCR 前處理照片，提高包裝日期的辨識率
// 下方的影像運算都是純函式（輸入／輸出灰階陣列），不依賴瀏覽器，方便測試

const MAX_SIDE = 2000 // 手機照片常達 4000px 以上，縮小可加快辨識
const MIN_SIDE = 1200 // 太小的圖放大，讓文字有足夠的像素高度

/** RGBA → 灰階 */
export function toGray(rgba) {
  const gray = new Uint8ClampedArray(rgba.length / 4)
  for (let i = 0, j = 0; j < gray.length; i += 4, j += 1) {
    gray[j] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
  }
  return gray
}

function histogram(gray) {
  const hist = new Uint32Array(256)
  for (let i = 0; i < gray.length; i += 1) hist[gray[i]] += 1
  return hist
}

/** 自動拉高對比：把最暗 1% 拉到黑、最亮 1% 拉到白 */
export function stretchContrast(gray) {
  const hist = histogram(gray)
  const cut = gray.length * 0.01
  let low = 0
  let high = 255
  for (let sum = 0; low < 255 && sum + hist[low] <= cut; low += 1) sum += hist[low]
  for (let sum = 0; high > 0 && sum + hist[high] <= cut; high -= 1) sum += hist[high]
  if (high <= low) return gray.slice()

  const scale = 255 / (high - low)
  const out = new Uint8ClampedArray(gray.length)
  for (let i = 0; i < gray.length; i += 1) out[i] = (gray[i] - low) * scale
  return out
}

/** Otsu 法自動決定黑白分界 */
export function otsuThreshold(gray) {
  const hist = histogram(gray)
  const total = gray.length
  let sumAll = 0
  for (let i = 0; i < 256; i += 1) sumAll += i * hist[i]

  let sumBg = 0
  let weightBg = 0
  let best = 0
  let threshold = 128
  for (let t = 0; t < 256; t += 1) {
    weightBg += hist[t]
    if (weightBg === 0) continue
    const weightFg = total - weightBg
    if (weightFg === 0) break
    sumBg += t * hist[t]
    const meanBg = sumBg / weightBg
    const meanFg = (sumAll - sumBg) / weightFg
    const between = weightBg * weightFg * (meanBg - meanFg) ** 2
    if (between > best) {
      best = between
      threshold = t
    }
  }
  return threshold
}

/** 轉成黑白；若結果大多是黑色（深色底白字），自動反轉成白底黑字 */
export function binarize(gray, threshold = otsuThreshold(gray)) {
  const out = new Uint8ClampedArray(gray.length)
  let dark = 0
  for (let i = 0; i < gray.length; i += 1) {
    const v = gray[i] > threshold ? 255 : 0
    out[i] = v
    if (v === 0) dark += 1
  }
  if (dark > gray.length / 2) {
    for (let i = 0; i < out.length; i += 1) out[i] = 255 - out[i]
  }
  return out
}

/**
 * 沿水平與垂直方向各套用一次一維濾波（可分離濾波，速度與半徑無關太多）
 * reduce：'mean' 平均（模糊）、'min' 最小值（黑色變粗）
 */
function separable(gray, width, height, radius, reduce) {
  const pass = (src, horizontal) => {
    const out = new Uint8ClampedArray(src.length)
    const lines = horizontal ? height : width
    const len = horizontal ? width : height
    const at = (line, i) => (horizontal ? line * width + i : i * width + line)
    for (let line = 0; line < lines; line += 1) {
      for (let i = 0; i < len; i += 1) {
        const from = Math.max(0, i - radius)
        const to = Math.min(len - 1, i + radius)
        let acc = reduce === 'min' ? 255 : 0
        for (let k = from; k <= to; k += 1) {
          const v = src[at(line, k)]
          if (reduce === 'mean') acc += v
          else if (v < acc) acc = v
        }
        out[at(line, i)] = reduce === 'mean' ? acc / (to - from + 1) : acc
      }
    }
    return out
  }
  return pass(pass(gray, true), false)
}

/** 平均模糊，讓點陣字的點互相連在一起 */
export const boxBlur = (gray, width, height, radius = 1) => separable(gray, width, height, radius, 'mean')

/** 黑色筆畫往外加粗 radius 像素 */
export const thickenDark = (gray, width, height, radius = 1) => separable(gray, width, height, radius, 'min')


/**
 * 依序嘗試的處理方式，前一種找不到日期才會試下一種。
 * psm 為 Tesseract 版面分析模式：3＝自動分析版面，11＝零散文字（適合包裝上東一塊西一塊的字）
 */
export const VARIANTS = [
  {
    label: '增強對比',
    psm: '3',
    build: ({ gray }) => stretchContrast(gray),
  },
  {
    label: '黑白強化',
    psm: '11',
    build: ({ gray }) => binarize(stretchContrast(gray)),
  },
  // 噴墨／點陣字：先模糊讓點連起來，再二值化並加粗筆畫；分細點與粗點兩種強度
  {
    label: '點陣字',
    psm: '11',
    build: ({ gray, width, height }) =>
      thickenDark(binarize(boxBlur(stretchContrast(gray), width, height, 2)), width, height, 2),
  },
  {
    label: '點陣字加強',
    psm: '11',
    build: ({ gray, width, height }) =>
      thickenDark(binarize(boxBlur(stretchContrast(gray), width, height, 3)), width, height, 3),
  },
]

// ===== 以下需要瀏覽器環境 =====

async function decodeImage(file) {
  // 優先用 createImageBitmap，並依 EXIF 轉正手機直拍的照片
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // 部分舊瀏覽器不支援選項或格式，改用 <img>
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 讀取圖片檔，縮放到適合辨識的尺寸並轉為灰階 */
export async function loadGrayImage(file) {
  const source = await decodeImage(file)
  const srcW = source.width
  const srcH = source.height
  const longest = Math.max(srcW, srcH)
  let scale = 1
  if (longest > MAX_SIDE) scale = MAX_SIDE / longest
  else if (longest < MIN_SIDE) scale = MIN_SIDE / longest

  const width = Math.round(srcW * scale)
  const height = Math.round(srcH * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  source.close?.()

  const { data } = ctx.getImageData(0, 0, width, height)
  return { gray: toGray(data), width, height }
}

/** 灰階陣列 → canvas，可直接交給 Tesseract */
export function grayToCanvas(gray, width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  const imageData = ctx.createImageData(width, height)
  const { data } = imageData
  for (let i = 0, j = 0; j < gray.length; i += 4, j += 1) {
    data[i] = data[i + 1] = data[i + 2] = gray[j]
    data[i + 3] = 255
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}
