import { clamp } from '@/utilities/operations'

const GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search',
  FORECAST = 'https://api.open-meteo.com/v1/forecast',
  TIMEOUT = 6000,
  MEMORY_KEY = 'a_ng_d.weather',
  MEMORY_SPAN = 3600000

export const FULL_SUN = 1000

export interface LocalWeather {
  place: string
  rain: number
  code: number
  cloud: number
  temperature: number | null
  humidity: number | null
  luminosity: number | null
  isStorm: boolean
  isFoggy: boolean
  isDay: boolean
}

const measure = (value: unknown): number | null => {
  const read = Number(value)

  return value === null || value === undefined || Number.isNaN(read)
    ? null
    : read
}

export const luminosityIndex = (luminosity: number | null): number | null =>
  luminosity === null ? null : clamp(luminosity / FULL_SUN, 0, 1)

const ask = async (url: string) => {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), TIMEOUT)

  try {
    const response = await fetch(url, { signal: controller.signal })
    return response.ok ? await response.json() : null
  } catch (error) {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export const placeFromTimeZone = (): string | null => {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!zone) return null

    const parts = zone.split('/')
    if (parts.length < 2 || parts[0] === 'Etc') return null

    const city = parts[parts.length - 1]
    if (city === '' || /[+0-9]/.test(city)) return null

    return city.replace(/_/g, ' ')
  } catch (error) {
    return null
  }
}

export const rainFromCode = (code: number, millimetres: number): number => {
  if (code >= 95) return 1
  if (code >= 80) return 0.75
  if (code >= 71) return 0.5
  if (code >= 61) return clamp(0.45 + millimetres * 0.2, 0.45, 1)
  if (code >= 51) return 0.3

  return 0
}

const request = async (): Promise<LocalWeather | null> => {
  const place = placeFromTimeZone()
  if (place === null) return null

  const found = await ask(
    `${GEOCODING}?name=${encodeURIComponent(place)}&count=1&format=json`
  )
  const spot = found && found.results && found.results[0]
  if (!spot) return null

  const reading = await ask(
    `${FORECAST}?latitude=${spot.latitude}&longitude=${spot.longitude}` +
      '&current=precipitation,weather_code,cloud_cover,is_day' +
      ',temperature_2m,relative_humidity_2m,shortwave_radiation'
  )
  const current = reading && reading.current
  if (!current) return null

  const code = Number(current.weather_code) || 0

  return {
    place,
    code,
    rain: rainFromCode(code, Number(current.precipitation) || 0),
    cloud: clamp((Number(current.cloud_cover) || 0) / 100, 0, 1),
    temperature: measure(current.temperature_2m),
    humidity: measure(current.relative_humidity_2m),
    luminosity: measure(current.shortwave_radiation),
    isStorm: code >= 95,
    isFoggy: code === 45 || code === 48,
    isDay: Number(current.is_day) === 1,
  }
}

export interface RecalledWeather {
  reading: LocalWeather
  at: number
}

const memorize = (reading: LocalWeather) => {
  try {
    localStorage.setItem(
      MEMORY_KEY,
      JSON.stringify({ reading, at: Date.now() })
    )
  } catch (error) {
    // Storage unavailable (private mode, quota): the next visit starts cold.
  }
}

export const recallWeather = (): RecalledWeather | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(MEMORY_KEY) || 'null')

    if (
      kept === null ||
      typeof kept.at !== 'number' ||
      Date.now() - kept.at > MEMORY_SPAN ||
      kept.at > Date.now() ||
      kept.reading === null ||
      typeof kept.reading !== 'object' ||
      typeof kept.reading.cloud !== 'number'
    )
      return null

    return kept as RecalledWeather
  } catch (error) {
    return null
  }
}

let pending: Promise<LocalWeather | null> | null = null

export const fetchLocalWeather = (): Promise<LocalWeather | null> => {
  if (pending === null)
    pending = request().then((reading) => {
      pending = null
      if (reading !== null) memorize(reading)

      return reading
    })

  return pending
}

export const settleWeather = (patience: number): Promise<void> =>
  recallWeather() !== null
    ? Promise.resolve()
    : Promise.race([
        fetchLocalWeather(),
        new Promise((resolve) => setTimeout(resolve, patience)),
      ]).then(() => undefined)
