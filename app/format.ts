const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** 1997-10-23 -> 23 Oct 1997. Works on the text, so no time zone can move the day. */
export function date(iso: string) {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`

export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const companies = (n: number) => count(n, 'company', 'companies')
