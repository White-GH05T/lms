interface Home {
  /** Country code, for example '91'. */
  code: string
  /** How many digits a number has after the country code. */
  digits: number
}

export const BAD_NUMBER = (home: Home) => `That number does not look right. Type all ${home.digits} digits, or start with + and the country code.`

/** Turns what someone typed into country code and digits, or null when it can't be a phone number. */
export function readPhone(typed: string, home: Home): string | null {
  if (/[^\d\s()+.-]/.test(typed)) return null
  const digits = typed.replace(/\D/g, '')
  const full = home.code.length + home.digits
  const abroad = /^\s*(\+|00)/.test(typed)
  const number = abroad ? digits.replace(/^00/, '')
    : digits.length === full && digits.startsWith(home.code) ? digits
    : home.code + digits.replace(/^0/, '')
  if ((!abroad || number.startsWith(home.code)) && number.length !== full) return null
  return /^[1-9]\d{7,14}$/.test(number) ? number : null
}

/** 919876543210 becomes +91 98765 43210 */
export function showPhone(number: string, home: Home) {
  if (!number.startsWith(home.code)) return `+${number}`
  const rest = number.slice(home.code.length)
  const half = Math.ceil(rest.length / 2)
  return `+${home.code} ${rest.slice(0, half)} ${rest.slice(half)}`
}
